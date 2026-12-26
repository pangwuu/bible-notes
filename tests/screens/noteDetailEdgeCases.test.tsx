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
import { findFriendNoteOverlaps, segmentsOverlap } from '../../src/services/noteOverlapService';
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
jest.mock('../../src/components/NoteCard', () => {
  const { Pressable, Text } = require('react-native');
  return ({ note, onPress }: any) => (
    <Pressable onPress={onPress}>
      <Text>{note.title}</Text>
    </Pressable>
  );
});
const mockOpenPreview = jest.fn();
jest.mock('../../src/hooks/useVersePreview', () => ({
  useVersePreview: () => ({ openVersePreview: mockOpenPreview, renderVersePreviewModal: () => null }),
}));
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
        expect.objectContaining({ title: 'Apostolic Fellowship', headerRight: expect.any(Function) })
      );
    });

    const HeaderActions = mockSetOptions.mock.calls[mockSetOptions.mock.calls.length - 1][0].headerRight;
    const header = await render(<HeaderActions />);
    expect(header.queryByLabelText('Edit note')).toBeNull();
    expect(header.queryByText('Delete Note')).toBeNull();
    expect(header.queryByTestId('header-overflow-menu')).toBeNull();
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

  describe('reading a note', () => {
    const passage = {
      display: 'Romans 8:1-4',
      books: ['Romans'],
      segments: [{ book: 'Romans', startChapter: 8, startVerse: 1, endChapter: 8, endVerse: 4 }],
    };
    const mine = {
      id: 'test_note_id',
      user_id: 'me',
      title: 'No condemnation',
      passage,
      sections: [
        { id: 'light', title: 'Key Idea', content: 'See [Rom 8:2] and [John 3:16-17]' },
        { id: 'question', title: 'Question', content: '  ' },
      ],
      tags: [],
      visibility: 'friends',
    };
    const overlap = (n: number) => ({
      friendProfile: { uid: `f${n}`, display_name: `Friend ${n}` },
      note: { ...mine, id: `overlap${n}` },
    });
    const show = async (note: object, enable_friends = true) => {
      (useAuth as jest.Mock).mockReturnValue({ user: { uid: 'me' }, profile: { settings: { enable_friends } } });
      (notesService.getNote as jest.Mock).mockResolvedValue(note);
      const screen = await render(
        <PaperProvider>
          <NoteDetailScreen />
        </PaperProvider>
      );
      await waitFor(() => expect(screen.queryByText('Loading note...')).toBeNull());
      return screen;
    };

    test('opens a preview for the verse that was tapped, and hides empty sections', async () => {
      const screen = await show(mine);
      expect(screen.getByText('Key Idea')).toBeTruthy();
      expect(screen.queryByText('Question')).toBeNull();

      await fireEvent.press(screen.getByText('John 3:16-17', { exact: false }));
      expect(mockOpenPreview).toHaveBeenLastCalledWith(
        16,
        17,
        expect.objectContaining({ book: 'John', chapter: 3, verses: [16, 17] }),
        false
      );
      await fireEvent.press(screen.getByText('Rom 8:2', { exact: false }));
      expect(mockOpenPreview).toHaveBeenLastCalledWith(
        2,
        2,
        expect.objectContaining({ book: 'Romans', chapter: 8 }),
        true
      );
    });

    test('still shows notes written before templates existed', async () => {
      const screen = await show({ ...mine, sections: undefined, lightContent: 'Old idea', arrowContent: 'Old step' });
      expect(screen.getByText('Old idea')).toBeTruthy();
      expect(screen.getByText('Application')).toBeTruthy();
      expect(screen.queryByText('Question')).toBeNull();
    });

    test('lists three friend notes, expands to all, and opens one', async () => {
      (findFriendNoteOverlaps as jest.Mock).mockResolvedValueOnce([1, 2, 3, 4].map(overlap));
      const screen = await show(mine);
      expect(await screen.findByLabelText('Friend 3 also noted Romans 8:1-4')).toBeTruthy();
      expect(screen.queryByLabelText(/Friend 4/)).toBeNull();
      await fireEvent.press(screen.getByLabelText('Show all 4 friend notes'));
      await fireEvent.press(screen.getByLabelText(/Friend 4/));
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/note/[id]', params: { id: 'overlap4' } });
    });

    test('does not look for friend notes when social features are off', async () => {
      const screen = await show(mine, false);
      expect(findFriendNoteOverlaps).not.toHaveBeenCalled();
      expect(screen.queryByText('No friend reflections yet')).toBeNull();
    });

    test('the note stays readable when friend and related notes fail to load', async () => {
      const warned = jest.spyOn(console, 'warn').mockImplementation(() => {});
      (findFriendNoteOverlaps as jest.Mock).mockRejectedValueOnce(new Error('offline'));
      (notesService.getUserNotes as jest.Mock).mockRejectedValueOnce(new Error('offline'));
      const screen = await show(mine);
      expect(await screen.findByText('No friend reflections yet')).toBeTruthy();
      expect(screen.getByText('No condemnation')).toBeTruthy();
      warned.mockRestore();
    });

    test('links your other notes on the same passage, not this one', async () => {
      (segmentsOverlap as jest.Mock).mockReturnValue(true);
      (notesService.getUserNotes as jest.Mock).mockResolvedValueOnce([mine, { ...mine, id: 'other', title: 'Earlier note' }]);
      const screen = await show(mine);
      await fireEvent.press(await screen.findByText('Earlier note'));
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/note/[id]', params: { id: 'other' } });
      expect(screen.getAllByText('No condemnation')).toHaveLength(1);
    });
  });
});
