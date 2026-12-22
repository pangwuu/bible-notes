/**
 * Integration Test for Note Detail Screen Edge Cases, Missing Notes & Authorization Bounds
 * Covers Area 3 of the Failure Modes Test Plan:
 * - app/note/[id].tsx:
 *   - Remote 404 / Note not found: renders error UI and Go Back button
 *   - Network failure on initial load: renders error message
 *   - Non-author authorization: hides Edit and Delete header action icons
 *   - Delete failure handling: displays Alert.alert error when delete fails without navigating back
 *   - Delete success flow: deletes straight away (undoable), announces it, and navigates back
 */

import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import NoteDetailScreen from '../../app/note/[id]';
import * as notesService from '../../src/services/notesService';
import { useAuth } from '../../src/context/AuthContext';
import { Alert } from '../../src/utils/alert';
import { onNoteDeleted } from '../../src/state/noteTrash';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockCanGoBack = jest.fn().mockReturnValue(true);
const mockSetOptions = jest.fn((options) => {
  // console.log('mockSetOptions call:', options.title, typeof options.headerRight);
});

// Paper's Menu needs real layout measurement to open, so render the items flat.
jest.mock('../../src/components/HeaderOverflowMenu', () => {
  const { Pressable, Text, View } = require('react-native');
  return {
    __esModule: true,
    default: ({ items }: { items: { label: string; onPress: () => void }[] }) => (
      <View>
        <Pressable testID="header-overflow-menu" />
        {items.map((item) => (
          <Pressable key={item.label} onPress={item.onPress}>
            <Text>{item.label}</Text>
          </Pressable>
        ))}
      </View>
    ),
  };
});

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'test_note_id' }),
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    push: mockPush,
    canGoBack: mockCanGoBack,
  }),
  useNavigation: () => ({
    setOptions: mockSetOptions,
  }),
  useFocusEffect: (cb: () => void) => {
    const React = require('react');
    React.useEffect(() => {
      cb();
    }, [cb]);
  },
}));

jest.mock('../../src/services/notesService', () => ({
  parseNoteId: jest.fn((id?: string) => id || 'test_note_id'),
  getNote: jest.fn(),
  getUserNotes: jest.fn().mockResolvedValue([]),
  deleteNote: jest.fn(),
}));

jest.mock('../../src/services/noteOverlapService', () => ({
  findFriendNoteOverlaps: jest.fn().mockResolvedValue([]),
  segmentsOverlap: jest.fn().mockReturnValue(false),
}));

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: jest.fn(),
}));

jest.mock('../../src/components/bibleReader/BibleReader', () => () => null);
jest.mock('../../src/components/FriendActivityLoadingIndicator', () => () => null);
jest.mock('../../src/components/NoteCard', () => () => null);
jest.mock('../../src/components/note/TOCSegmentBar', () => ({
  TOCSegmentBar: () => null,
  default: () => null,
}));

jest.mock('@expo/vector-icons', () => {
  const React = require('react');
  const RN = require('react-native');
  return {
    Ionicons: (props: any) => React.createElement(RN.Text, { testID: `ionicon-${props.name}`, ...props }),
  };
});

jest.spyOn(Alert, 'alert');

describe('Area 3: Note Detail Screen 404 & Authorization Bounds', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSetOptions.mockClear();
  });

  test('renders "Note not found" error state and Go Back button when getNote returns null', async () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { uid: 'user_123' },
      profile: { settings: { enable_friends: false } },
    });
    (notesService.getNote as jest.Mock).mockResolvedValueOnce(null);

    const { getByText, queryByText } = await render(
      <PaperProvider>
        <NoteDetailScreen />
      </PaperProvider>
    );

    await waitFor(() => {
      expect(getByText('Note not found')).toBeTruthy();
    });

    expect(queryByText('Loading note...')).toBeNull();

    const goBackBtn = getByText('Go Back');
    fireEvent.press(goBackBtn);

    expect(mockBack).toHaveBeenCalled();
  });

  test('renders error message when getNote throws network rejection', async () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { uid: 'user_123' },
      profile: { settings: { enable_friends: false } },
    });
    (notesService.getNote as jest.Mock).mockRejectedValueOnce(
      new Error('Firestore network timeout')
    );

    const { getByText } = await render(
      <PaperProvider>
        <NoteDetailScreen />
      </PaperProvider>
    );

    await waitFor(() => {
      expect(getByText('Firestore network timeout')).toBeTruthy();
    });
  });

  test('hides Edit and Delete header actions when current user is not the note author', async () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { uid: 'other_user_456' }, // Note authored by 'author_user_123'
      profile: { settings: { enable_friends: false } },
    });

    const mockNote = {
      id: 'test_note_id',
      userId: 'author_user_123',
      user_id: 'author_user_123',
      title: 'Apostolic Fellowship',
      passage: {
        display: 'Acts 2:42',
        books: ['Acts'],
        segments: [{ book: 'Acts', startChapter: 2, startVerse: 42, endChapter: 2, endVerse: 42 }],
      },
      sections: [
        { id: 'light', title: 'Key Idea', content: 'Devoted to apostles teaching', color: '#D4AF37' },
      ],
      tags: ['church', 'koinonia'],
      visibility: 'friends' as const,
      createdAt: 1000,
      updatedAt: 1000,
    };

    (notesService.getNote as jest.Mock).mockResolvedValueOnce(mockNote);

    await render(
      <PaperProvider>
        <NoteDetailScreen />
      </PaperProvider>
    );

    await waitFor(() => {
      expect(mockSetOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Apostolic Fellowship',
          headerRight: undefined, // Non-author must NOT have headerRight actions
        })
      );
    });
  });

  test('renders Edit and Delete actions when user is the author and triggers delete error Alert if deleteNote rejects', async () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { uid: 'author_user_123' },
      profile: { settings: { enable_friends: false } },
    });

    const mockNote = {
      id: 'test_note_id',
      userId: 'author_user_123',
      user_id: 'author_user_123',
      title: 'Author Private Note',
      passage: {
        display: 'Romans 1:1',
        books: ['Romans'],
        segments: [{ book: 'Romans', startChapter: 1, startVerse: 1, endChapter: 1, endVerse: 1 }],
      },
      sections: [],
      tags: [],
      visibility: 'private' as const,
      createdAt: 1000,
      updatedAt: 1000,
    };

    (notesService.getNote as jest.Mock).mockResolvedValueOnce(mockNote);

    const screen = await render(
      <PaperProvider>
        <NoteDetailScreen />
      </PaperProvider>
    );

    await waitFor(() => {
      expect(mockSetOptions).toHaveBeenCalled();
    });

    const lastCall = mockSetOptions.mock.calls[mockSetOptions.mock.calls.length - 1][0];
    expect(lastCall.title).toBe('Author Private Note');
    expect(lastCall.headerRight).toBeDefined();

    // Render header actions component
    const HeaderActions = lastCall.headerRight;
    const headerScreen = await render(
      <PaperProvider>
        <HeaderActions />
      </PaperProvider>
    );

    expect(headerScreen.getByText('Edit')).toBeTruthy();
    // Delete lives in the "…" menu rather than next to Edit.
    const pressDelete = async () => {
      await act(async () => {
        fireEvent.press(headerScreen.getByTestId('header-overflow-menu'));
      });
      await act(async () => {
        fireEvent.press(headerScreen.getByText('Delete Note'));
      });
    };

    // Deleting is undoable (Undo bar + Recently Deleted), so there's no confirmation step.
    (notesService.deleteNote as jest.Mock).mockRejectedValueOnce(
      new Error('Cloud Firestore delete failed')
    );

    await pressDelete();

    expect(Alert.alert).toHaveBeenCalledWith(
      'Error',
      "Couldn't delete this note. Check your connection and try again."
    );
    expect(mockBack).not.toHaveBeenCalled();

    // Now test successful deletion flow
    (notesService.deleteNote as jest.Mock).mockResolvedValueOnce(undefined);
    (Alert.alert as jest.Mock).mockClear();
    const deletedNotices: any[] = [];
    const stopListening = onNoteDeleted((n) => deletedNotices.push(n));

    await pressDelete();

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(notesService.deleteNote).toHaveBeenCalledWith('test_note_id');
    expect(deletedNotices).toEqual([{ id: 'test_note_id', label: '"Author Private Note"' }]);
    expect(mockBack).toHaveBeenCalled();
    stopListening();
  });
});
