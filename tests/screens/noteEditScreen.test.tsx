/**
 * Integration Test for NoteEditScreen (app/note/edit.tsx)
 * Validates initialization for new vs existing note, dirty tracking,
 * back navigation discard confirmation, template switching,
 * explicit save & friend overlap notification dispatch.
 */

import React from 'react';
import { KeyboardAvoidingView, ScrollView, StyleSheet } from 'react-native';
import renderer, { act as renderTree } from 'react-test-renderer';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import NoteEditScreen from '../../app/note/edit';
import * as notesService from '../../src/services/notesService';
import * as noteOverlapService from '../../src/services/noteOverlapService';
import { Alert } from '../../src/utils/alert';
import { Note } from '../../src/types/note';
import safeStorage from '../../src/utils/safeStorage';
import {
  saveDraft,
  loadDraft,
  listNewNoteDrafts,
  draftKeyForNote,
} from '../../src/services/noteDraftStore';

// Like the real stack, leaving the screen emits beforeRemove to the editor.
let mockBeforeRemove: ((e: any) => void) | null = null;
const mockBack = jest.fn(() => mockBeforeRemove?.({ data: { action: { type: 'GO_BACK' } } }));
const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockCanGoBack = jest.fn(() => true);

let lastNavOptions: any = {};
const mockNavigationSetOptions = jest.fn((opts) => {
  lastNavOptions = { ...lastNavOptions, ...opts };
});

// Paper's Menu needs real layout measurement to open, so render the items flat.
jest.mock('../../src/components/HeaderOverflowMenu', () => {
  const { Pressable, Text, View } = require('react-native');
  return {
    __esModule: true,
    default: ({ items }: { items: { label: string; onPress: () => void }[] }) => (
      <View>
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
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
    push: mockPush,
  }),
  useNavigation: () => ({
    setOptions: mockNavigationSetOptions,
    addListener: jest.fn((event: string, listener: (e: any) => void) => {
      if (event === 'beforeRemove') mockBeforeRemove = listener;
      return () => {
        if (mockBeforeRemove === listener) mockBeforeRemove = null;
      };
    }),
    removeListener: jest.fn(),
  }),
  useLocalSearchParams: () => mockLocalSearchParams,
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb]),
}));

let mockLocalSearchParams: { id?: string; draft?: string } = {};

const mockAuthUser = {
  uid: 'author_1',
  displayName: 'Author Display',
};

const mockAuthProfile = {
  uid: 'author_1',
  username: 'authoruser',
  display_name: 'Author Display',
  default_visibility: 'friends' as const,
};

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: mockAuthUser,
    profile: mockAuthProfile,
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../../src/services/notesService', () => ({
  getNote: jest.fn(),
  getNoteById: jest.fn(),
  createNote: jest.fn(),
  updateNote: jest.fn(),
  getUserTags: jest.fn().mockResolvedValue(['prayer', 'faith']),
}));

jest.mock('../../src/services/bibleService', () => ({
  fetchPassage: jest.fn().mockResolvedValue({
    reference: 'Romans 8:28-30',
    verses: [
      { book: 'Romans', chapter: 8, verse: 28, text: 'And we know that in all things God works for the good...' },
    ],
    translation: 'ESV',
    copyright: 'Crossway',
  }),
  fetchPassageText: jest.fn().mockResolvedValue({
    reference: 'Romans 8:28-30',
    verses: [
      { book: 'Romans', chapter: 8, verse: 28, text: 'And we know that in all things God works for the good...' },
    ],
    translation: 'ESV',
    copyright: 'Crossway',
  }),
  SUPPORTED_TRANSLATIONS: ['ESV', 'KJV', 'NIV', 'NASB', 'NLT'],
}));

jest.mock('../../src/services/noteOverlapService', () => ({
  notifyFriendsOfNoteOverlap: jest.fn().mockResolvedValue(1),
  shouldNotifyOnEdit: jest.requireActual('../../src/services/noteOverlapService').shouldNotifyOnEdit,
}));

jest.spyOn(Alert, 'alert');

const mockExistingNote: Note = {
  id: 'existing_note_123',
  userId: 'author_1',
  user_id: 'author_1',
  authorUsername: 'authoruser',
  title: 'My Romans Study',
  passage: {
    display: 'Romans 8:28-30',
    books: ['Romans'],
    segments: [
      { book: 'Romans', startChapter: 8, startVerse: 28, endChapter: 8, endVerse: 30 },
    ],
  },
  templateId: 'swedish',
  templateName: 'Swedish Method',
  sections: [
    { id: 'light', title: 'Key Idea', icon: 'bulb-outline', content: 'God works for good' },
    { id: 'question', title: 'Question', icon: 'help-circle-outline', content: 'What about suffering?' },
    { id: 'arrow', title: 'Application', icon: 'footsteps-outline', content: 'Trust in trials' },
  ],
  lightContent: 'God works for good',
  questionContent: 'What about suffering?',
  arrowContent: 'Trust in trials',
  content: 'God works for good\n\nWhat about suffering?\n\nTrust in trials',
  tags: ['faith', 'perseverance'],
  visibility: 'friends',
  createdAt: Date.now(),
  updatedAt: Date.now(),
  created_at: Date.now(),
  updated_at: Date.now(),
};

describe('NoteEditScreen (app/note/edit.tsx)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    lastNavOptions = {};
    mockLocalSearchParams = {};
    return safeStorage.getAllKeys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('note_draft')).map((k) => safeStorage.removeItem(k)))
    );
  });

  test('insets the note scroll view and does not pad the iOS keyboard', async () => {
    let tree: renderer.ReactTestRenderer | undefined;
    await renderTree(async () => {
      tree = renderer.create(<NoteEditScreen />);
    });

    const scrollViews = tree!.root.findAllByType(ScrollView);
    const bodyScrollView = scrollViews.find((sv) => sv.props.keyboardDismissMode === 'on-drag');
    expect(bodyScrollView).toBeTruthy();
    expect(bodyScrollView!.props.automaticallyAdjustKeyboardInsets).toBe(true);

    const noteAvoider = tree!.root.findAllByType(KeyboardAvoidingView).find((view) =>
      view.findAllByType(ScrollView).some((sv) => sv.props.automaticallyAdjustKeyboardInsets)
    );
    expect(noteAvoider).toBeTruthy();
    expect(noteAvoider!.props.behavior).toBeUndefined();
  });

  test('initializes new note with default template (Swedish Method) and empty fields', async () => {
    const { getByText, getByPlaceholderText } = await render(<NoteEditScreen />);

    expect(getByText('Key Idea')).toBeTruthy();
    expect(getByText('Question')).toBeTruthy();
    expect(getByText('Application')).toBeTruthy();
    expect(getByText('Choose a passage')).toBeTruthy();
    expect(getByPlaceholderText('Title (optional)')).toBeTruthy();
  });

  test('title text starts at the same inset as the passage text', async () => {
    const { getByLabelText } = await render(<NoteEditScreen />);
    const inset = (style: any) => {
      const s = StyleSheet.flatten(style);
      return (s.paddingLeft ?? s.paddingHorizontal ?? s.padding ?? 0) + (s.borderLeftWidth ?? s.borderWidth ?? 0);
    };
    const titleInset = inset(getByLabelText('Note title').props.style);
    const passageInset = inset(getByLabelText('Select passage reference').props.style);
    expect(titleInset).toBeGreaterThan(0);
    expect(titleInset).toBe(passageInset);
  });

  test('attaches verses picked in the Bible tab to the chosen section', async () => {
    mockLocalSearchParams = {
      book: 'Romans',
      chapter: '8',
      verseStart: '1',
      verseEnd: '39',
      templateId: 'swedish',
      attachSection: 'question',
      attachVerses: '28,29',
    } as any;

    const { findByDisplayValue, getAllByText } = await render(<NoteEditScreen />);

    expect(getAllByText('Romans 8').length).toBeGreaterThan(0);
    expect(await findByDisplayValue(/\[Rom 8:28-29\]/)).toBeTruthy();
  });

  test('loads existing note by id and populates title, passage, and sections', async () => {
    mockLocalSearchParams = { id: 'existing_note_123' };
    (notesService.getNote as jest.Mock).mockResolvedValueOnce(mockExistingNote);

    const { getByDisplayValue, getAllByText } = await render(<NoteEditScreen />);

    await waitFor(() => {
      expect(notesService.getNote).toHaveBeenCalledWith('existing_note_123');
      expect(getByDisplayValue('My Romans Study')).toBeTruthy();
      expect(getAllByText('Romans 8:28-30').length).toBeGreaterThan(0);
      expect(getByDisplayValue('God works for good')).toBeTruthy();
    });
  });

  test('opens the Bible versions guide from the translation selector', async () => {
    mockLocalSearchParams = { id: 'existing_note_123' };
    (notesService.getNote as jest.Mock).mockResolvedValueOnce(mockExistingNote);

    const { findByLabelText } = await render(<NoteEditScreen />);

    const translationButton = await findByLabelText(/Change translation/);
    await act(async () => {
      fireEvent.press(translationButton);
    });
    const guideButton = await findByLabelText('About Bible versions');
    await act(async () => {
      fireEvent.press(guideButton);
    });

    expect(mockPush).toHaveBeenCalledWith('/bible-versions');
  });

  test('Back on a new note without a passage leaves and keeps it as an unfinished draft', async () => {
    const { getByPlaceholderText } = await render(<NoteEditScreen />);

    await act(async () => {
      fireEvent.changeText(getByPlaceholderText('Title (optional)'), 'No passage title');
    });

    const HeaderLeft = lastNavOptions.headerLeft;
    const { getByText } = await render(<HeaderLeft />);
    await act(async () => {
      fireEvent.press(getByText('Back'));
    });

    expect(mockBack).toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(notesService.createNote).not.toHaveBeenCalled();
    await waitFor(async () => {
      const drafts = await listNewNoteDrafts('author_1');
      expect(drafts[0]?.payload.title).toBe('No passage title');
    });
  });

  test('the tick on a new note without a passage asks for one instead of losing the writing', async () => {
    const { getByPlaceholderText } = await render(<NoteEditScreen />);

    await act(async () => {
      fireEvent.changeText(getByPlaceholderText('Title (optional)'), 'No passage title');
    });

    const HeaderRight = lastNavOptions.headerRight;
    const { getByLabelText } = await render(<HeaderRight />);
    await act(async () => {
      fireEvent.press(getByLabelText('Done, save note'));
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Choose a passage to save',
      expect.stringContaining('kept on this device'),
      expect.arrayContaining([
        expect.objectContaining({ text: 'Choose passage' }),
        expect.objectContaining({ text: 'Keep as draft' }),
        expect.objectContaining({ text: 'Discard note' }),
      ])
    );
    expect(notesService.createNote).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();
  });

  test('header shows a tick after the menu and puts delete in the menu', async () => {
    await render(<NoteEditScreen />);
    const HeaderRight = lastNavOptions.headerRight;
    const { queryByText, getByText, getByLabelText } = await render(<HeaderRight />);
    expect(queryByText('Done')).toBeNull();
    expect(getByLabelText('Done, save note')).toBeTruthy();
    expect(getByText('Delete Note')).toBeTruthy();
    expect(lastNavOptions.headerBackVisible).toBe(false);
  });

  test('Back on an untouched new note just leaves', async () => {
    await render(<NoteEditScreen />);
    const HeaderLeft = lastNavOptions.headerLeft;
    const { getByText } = await render(<HeaderLeft />);
    await act(async () => {
      fireEvent.press(getByText('Back'));
    });
    expect(notesService.createNote).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalled();
  });

  test('Back syncs an edited existing note and leaves', async () => {
    mockLocalSearchParams = { id: 'existing_note_123' };
    (notesService.getNote as jest.Mock).mockResolvedValueOnce(mockExistingNote);
    (notesService.updateNote as jest.Mock).mockResolvedValue(mockExistingNote);

    const { getByDisplayValue } = await render(<NoteEditScreen />);
    await waitFor(() => expect(getByDisplayValue('My Romans Study')).toBeTruthy());

    await act(async () => {
      fireEvent.changeText(getByDisplayValue('My Romans Study'), 'Romans, revised');
    });

    const HeaderLeft = lastNavOptions.headerLeft;
    const { getByText } = await render(<HeaderLeft />);
    await act(async () => {
      fireEvent.press(getByText('Back'));
    });

    await waitFor(() => {
      expect(notesService.updateNote).toHaveBeenCalledWith(
        'existing_note_123',
        expect.objectContaining({ title: 'Romans, revised', visibility: 'friends' })
      );
      expect(mockBack).toHaveBeenCalled();
    });
  });

  test('autosaves an existing note without pressing Done', async () => {
    mockLocalSearchParams = { id: 'existing_note_123' };
    (notesService.getNote as jest.Mock).mockResolvedValueOnce(mockExistingNote);
    (notesService.updateNote as jest.Mock).mockResolvedValue(mockExistingNote);

    const { getByDisplayValue } = await render(<NoteEditScreen />);
    await waitFor(() => expect(getByDisplayValue('God works for good')).toBeTruthy());

    await act(async () => {
      fireEvent.changeText(getByDisplayValue('God works for good'), 'God works all things for good');
    });

    await waitFor(
      () => {
        expect(notesService.updateNote).toHaveBeenCalledWith(
          'existing_note_123',
          expect.objectContaining({
            sections: expect.arrayContaining([
              expect.objectContaining({ id: 'light', content: 'God works all things for good' }),
            ]),
          })
        );
      },
      { timeout: 6000 }
    );
    expect(mockBack).not.toHaveBeenCalled();
  }, 10000);

  test('keeps a device draft of a new note while typing', async () => {
    const { getByPlaceholderText } = await render(<NoteEditScreen />);
    await act(async () => {
      fireEvent.changeText(getByPlaceholderText('Title (optional)'), 'Half-written thought');
    });

    await waitFor(
      async () => {
        const drafts = await listNewNoteDrafts('author_1');
        expect(drafts[0]?.payload.title).toBe('Half-written thought');
      },
      { timeout: 3000 }
    );
    expect(notesService.createNote).not.toHaveBeenCalled();
  });

  test('offers to resume an unfinished new note', async () => {
    await saveDraft({
      key: 'note_draft:author_1:new:test1',
      payload: {
        title: 'Recovered title',
        passage: mockExistingNote.passage,
        templateId: 'swedish',
        sections: mockExistingNote.sections!,
        tags: [],
        visibility: 'friends',
      },
      savedAt: Date.now(),
    });

    const { findByText, getByText, getByDisplayValue } = await render(<NoteEditScreen />);
    expect(await findByText(/Unfinished note on Romans 8:28/)).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByText('Resume'));
    });
    expect(getByDisplayValue('Recovered title')).toBeTruthy();
  });

  test('restores unsynced changes when reopening an existing note', async () => {
    mockLocalSearchParams = { id: 'existing_note_123' };
    (notesService.getNote as jest.Mock).mockResolvedValueOnce(mockExistingNote);
    (notesService.updateNote as jest.Mock).mockResolvedValue(mockExistingNote);
    await saveDraft({
      key: draftKeyForNote('author_1', 'existing_note_123'),
      noteId: 'existing_note_123',
      payload: {
        title: 'Edited offline',
        passage: mockExistingNote.passage,
        templateId: 'swedish',
        sections: mockExistingNote.sections!,
        tags: mockExistingNote.tags,
        visibility: 'friends',
      },
      savedAt: Date.now(),
      lastKnownServerAt: mockExistingNote.updated_at as number,
    });

    const { findByText, getByDisplayValue } = await render(<NoteEditScreen />);
    expect(await findByText(/Restored changes that had not synced/)).toBeTruthy();
    expect(getByDisplayValue('Edited offline')).toBeTruthy();
  });

  test('Back creates a new note once and notifies friends', async () => {
    await saveDraft({
      key: 'note_draft:author_1:new:create1',
      payload: {
        title: 'Fresh note',
        passage: mockExistingNote.passage,
        templateId: 'swedish',
        sections: mockExistingNote.sections!,
        tags: [],
        visibility: 'friends',
      },
      savedAt: Date.now(),
    });
    mockLocalSearchParams = { draft: 'note_draft:author_1:new:create1' } as any;
    (notesService.createNote as jest.Mock).mockResolvedValue({ ...mockExistingNote, id: 'created_1' });

    const { findByDisplayValue } = await render(<NoteEditScreen />);
    await findByDisplayValue('Fresh note');

    const HeaderLeft = lastNavOptions.headerLeft;
    const { getByText } = await render(<HeaderLeft />);
    await act(async () => {
      fireEvent.press(getByText('Back'));
    });

    await waitFor(() => {
      expect(notesService.createNote).toHaveBeenCalledTimes(1);
      expect(noteOverlapService.notifyFriendsOfNoteOverlap).toHaveBeenCalledTimes(1);
      expect(mockBack).toHaveBeenCalled();
    });
    expect(await loadDraft('note_draft:author_1:new:create1')).toBeNull();
  });

  test('editing an existing note from private to friends notifies friends after save', async () => {
    const privateNote: Note = { ...mockExistingNote, visibility: 'private' };
    mockLocalSearchParams = { id: 'existing_note_123' };
    (notesService.getNote as jest.Mock).mockResolvedValueOnce(privateNote);
    (notesService.updateNote as jest.Mock).mockResolvedValue({ ...privateNote, visibility: 'friends' });

    const { getByDisplayValue, getByLabelText } = await render(<NoteEditScreen />);
    await waitFor(() => expect(getByDisplayValue('My Romans Study')).toBeTruthy());

    await act(async () => {
      fireEvent.press(getByLabelText('Note visibility: friends'));
    });

    const HeaderRight = lastNavOptions.headerRight;
    const { getByLabelText: getHeaderByLabelText } = await render(<HeaderRight />);
    await act(async () => {
      fireEvent.press(getHeaderByLabelText('Done, save note'));
    });

    await waitFor(() => {
      expect(notesService.updateNote).toHaveBeenCalledWith(
        'existing_note_123',
        expect.objectContaining({ visibility: 'friends' })
      );
      expect(noteOverlapService.notifyFriendsOfNoteOverlap).toHaveBeenCalledWith(
        'author_1',
        'Author Display',
        expect.objectContaining({
          id: 'existing_note_123',
          visibility: 'friends',
        })
      );
    });
  });
});

describe('NoteEditScreen tick', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    lastNavOptions = {};
    mockLocalSearchParams = {};
  });

  test('saves a new note with a passage and leaves without saving it twice', async () => {
    await saveDraft({
      key: 'note_draft:author_1:new:tick1',
      payload: {
        title: 'Ticked note',
        passage: mockExistingNote.passage,
        templateId: 'swedish',
        sections: mockExistingNote.sections!,
        tags: [],
        visibility: 'friends',
      },
      savedAt: Date.now(),
    });
    mockLocalSearchParams = { draft: 'note_draft:author_1:new:tick1' } as any;
    (notesService.createNote as jest.Mock).mockResolvedValue({ ...mockExistingNote, id: 'created_tick' });

    const { findByDisplayValue } = await render(<NoteEditScreen />);
    await findByDisplayValue('Ticked note');

    const HeaderRight = lastNavOptions.headerRight;
    const { getByLabelText } = await render(<HeaderRight />);
    await act(async () => {
      fireEvent.press(getByLabelText('Done, save note'));
    });

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(notesService.createNote).toHaveBeenCalledTimes(1);
    expect(await loadDraft('note_draft:author_1:new:tick1')).toBeNull();
  });
});

describe('NoteEditScreen template switching', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    lastNavOptions = {};
    mockLocalSearchParams = {};
  });

  test('switches immediately, keeps the writing, and offers Undo', async () => {
    const { getAllByPlaceholderText, getByLabelText, findByText, getByText, getByDisplayValue, queryByDisplayValue } =
      await render(<NoteEditScreen />);

    const firstSection = getAllByPlaceholderText(/./).find((el) => el.props.multiline)!;
    await act(async () => {
      fireEvent.changeText(firstSection, 'God is faithful');
    });

    await act(async () => {
      fireEvent.press(getByLabelText('Select template SOAP Study'));
    });

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(await findByText(/Switched to SOAP Study/)).toBeTruthy();
    expect(getByDisplayValue('Key Idea:\nGod is faithful')).toBeTruthy();

    await act(async () => {
      fireEvent.press(getByText('Undo'));
    });
    expect(getByDisplayValue('God is faithful')).toBeTruthy();
    expect(queryByDisplayValue('Key Idea:\nGod is faithful')).toBeNull();
  });

  test('uses system sans for title and passage prompts while keeping section body serif', async () => {
    const { getByPlaceholderText, getByText, getByLabelText } = await render(<NoteEditScreen />);

    const titleStyle = StyleSheet.flatten(getByPlaceholderText('Title (optional)').props.style);
    expect(titleStyle.fontFamily).toBeUndefined();
    expect(titleStyle.fontWeight).toBe('600');

    const passagePromptStyle = StyleSheet.flatten(getByText('Choose a passage').props.style);
    expect(passagePromptStyle.fontFamily ?? '').not.toMatch(/SourceSerifPro/);

    const sectionInputStyle = StyleSheet.flatten(getByLabelText('Key Idea').props.style);
    expect(sectionInputStyle.fontFamily).toBe('SourceSerifPro');
    expect(sectionInputStyle.fontWeight).toBe('400');
  });
});

describe('NoteEditScreen when saving goes wrong', () => {
  const newKey = 'note_draft:author_1:new:fail1';
  const existingKey = draftKeyForNote('author_1', 'existing_note_123');
  const draftPayload = {
    title: 'Precious writing',
    passage: mockExistingNote.passage,
    templateId: 'swedish',
    sections: mockExistingNote.sections!,
    tags: [],
    visibility: 'friends' as const,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    lastNavOptions = {};
    mockLocalSearchParams = {};
    const keys = await safeStorage.getAllKeys();
    await Promise.all(keys.filter((k) => k.startsWith('note_draft')).map((k) => safeStorage.removeItem(k)));
  });

  const openNewDraft = async () => {
    await saveDraft({ key: newKey, payload: draftPayload, savedAt: Date.now() });
    mockLocalSearchParams = { draft: newKey };
    const screen = await render(<NoteEditScreen />);
    await screen.findByDisplayValue('Precious writing');
    return screen;
  };

  const openExisting = async () => {
    mockLocalSearchParams = { id: 'existing_note_123' };
    (notesService.getNote as jest.Mock).mockResolvedValueOnce(mockExistingNote);
    const screen = await render(<NoteEditScreen />);
    await screen.findByDisplayValue('My Romans Study');
    return screen;
  };

  const pressDone = async () => {
    const HeaderRight = lastNavOptions.headerRight;
    const header = await render(<HeaderRight />);
    await act(async () => {
      fireEvent.press(header.getByLabelText('Done, save note'));
    });
  };

  const lastAlertButton = (label: string) =>
    (Alert.alert as jest.Mock).mock.calls.at(-1)[2].find((b: { text: string }) => b.text === label);

  test('a rejected create keeps the draft, stays put, and a retry saves it', async () => {
    (notesService.createNote as jest.Mock)
      .mockRejectedValueOnce(new Error('permission-denied'))
      .mockResolvedValueOnce({ ...mockExistingNote, id: 'created_retry' });
    await openNewDraft();

    await pressDone();
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(mockBack).not.toHaveBeenCalled();
    expect((await loadDraft(newKey))?.payload.title).toBe('Precious writing');

    await pressDone();
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(notesService.createNote).toHaveBeenCalledTimes(2);
    expect(await loadDraft(newKey)).toBeNull();
  });

  test('a rejected update keeps the edit as a draft, and Leave anyway still leaves', async () => {
    (notesService.updateNote as jest.Mock).mockRejectedValue(new Error('permission-denied'));
    const { getByDisplayValue } = await openExisting();
    await act(async () => {
      fireEvent.changeText(getByDisplayValue('My Romans Study'), 'Unsynced title');
    });

    await pressDone();
    await waitFor(() => expect(Alert.alert).toHaveBeenCalled());
    expect(mockBack).not.toHaveBeenCalled();

    await act(async () => lastAlertButton('Leave anyway').onPress());
    expect(mockBack).toHaveBeenCalled();
    expect((await loadDraft(existingKey))?.payload.title).toBe('Unsynced title');
  });

  test('a create that times out is reused on retry, so it never makes a duplicate', async () => {
    let finishCreate!: (note: Note) => void;
    (notesService.createNote as jest.Mock).mockReturnValue(
      new Promise<Note>((resolve) => {
        finishCreate = resolve;
      })
    );
    await openNewDraft();

    jest.useFakeTimers();
    try {
      await pressDone();
      await act(async () => {
        await jest.advanceTimersByTimeAsync(10_000);
      });
      expect(Alert.alert).toHaveBeenCalled();
      expect(await loadDraft(newKey)).not.toBeNull();

      await pressDone();
      await act(async () => {
        finishCreate({ ...mockExistingNote, id: 'created_late' });
        await jest.advanceTimersByTimeAsync(0);
      });
    } finally {
      jest.useRealTimers();
    }

    expect(notesService.createNote).toHaveBeenCalledTimes(1);
    expect(mockBack).toHaveBeenCalled();
    expect(await loadDraft(newKey)).toBeNull();
  });

  test('typing while an autosave is in flight sends the newer text afterwards', async () => {
    const finishers: (() => void)[] = [];
    (notesService.updateNote as jest.Mock).mockImplementation(
      () => new Promise<Note>((resolve) => finishers.push(() => resolve(mockExistingNote)))
    );
    const { getByDisplayValue } = await openExisting();

    jest.useFakeTimers();
    try {
      await act(async () => {
        fireEvent.changeText(getByDisplayValue('My Romans Study'), 'First');
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(3_000);
      });
      expect(notesService.updateNote).toHaveBeenCalledTimes(1);

      await act(async () => {
        fireEvent.changeText(getByDisplayValue('First'), 'Second');
      });
      await act(async () => {
        await jest.advanceTimersByTimeAsync(1_000);
      });
      await act(async () => {
        finishers[0]();
        await jest.advanceTimersByTimeAsync(0);
      });
      expect((await loadDraft(existingKey))?.payload.title).toBe('Second');

      await act(async () => {
        await jest.advanceTimersByTimeAsync(3_000);
      });
      expect(notesService.updateNote).toHaveBeenLastCalledWith(
        'existing_note_123',
        expect.objectContaining({ title: 'Second' })
      );
      await act(async () => {
        finishers.forEach((finish) => finish());
        await jest.advanceTimersByTimeAsync(0);
      });
    } finally {
      jest.useRealTimers();
    }
    expect(await loadDraft(existingKey)).toBeNull();
  });

  test('removing a linked verse takes its tag out of the section text', async () => {
    mockLocalSearchParams = { id: 'existing_note_123' };
    (notesService.getNote as jest.Mock).mockResolvedValueOnce({
      ...mockExistingNote,
      sections: [
        {
          ...mockExistingNote.sections![0],
          content: 'All things [Rom 8:28] together',
          verseReferences: [{ book: 'Romans', chapter: 8, startVerse: 28, endVerse: 28, verses: [28] }],
        },
        ...mockExistingNote.sections!.slice(1),
      ],
    });
    const { findByLabelText, getByLabelText, queryByLabelText } = await render(<NoteEditScreen />);
    const remove = await findByLabelText(/^Remove reference to/);
    await act(async () => {
      fireEvent.press(remove);
    });
    expect(getByLabelText('Key Idea').props.value).not.toContain('8:28');
    expect(getByLabelText('Key Idea').props.value).toContain('All things');
    expect(queryByLabelText(/^Remove reference to/)).toBeNull();
  });

  describe('when the note also changed on another device', () => {
    const openConflict = async () => {
      await saveDraft({
        key: existingKey,
        noteId: 'existing_note_123',
        payload: draftPayload,
        savedAt: Date.now(),
        lastKnownServerAt: (mockExistingNote.updated_at as number) - 60_000,
      });
      const screen = await openExisting();
      await waitFor(() =>
        expect(Alert.alert).toHaveBeenCalledWith(
          'This note changed on another device',
          expect.any(String),
          expect.any(Array)
        )
      );
      return screen;
    };

    test('keeping this device applies the draft', async () => {
      const { getByDisplayValue } = await openConflict();
      await act(async () => lastAlertButton("Keep this device's changes").onPress());
      expect(getByDisplayValue('Precious writing')).toBeTruthy();
    });

    test('using the saved version drops the draft', async () => {
      const { getByDisplayValue } = await openConflict();
      await act(async () => lastAlertButton('Use saved version').onPress());
      expect(getByDisplayValue('My Romans Study')).toBeTruthy();
      expect(await loadDraft(existingKey)).toBeNull();
    });
  });

  test('a note that fails to load shows an error instead of an empty editor to overwrite it', async () => {
    mockLocalSearchParams = { id: 'existing_note_123' };
    (notesService.getNote as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    const { findByText } = await render(<NoteEditScreen />);
    expect(await findByText(/Couldn't load this note/)).toBeTruthy();
    expect(notesService.updateNote).not.toHaveBeenCalled();
  });
});
