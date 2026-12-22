/**
 * The editor and the real notesService together, with Firestore rejecting writes.
 * noteEditScreen.test.tsx mocks notesService, so it can't see a service that
 * swallows a failure and lets the editor delete its local draft.
 */

import React from 'react';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import NoteEditScreen from '../../app/note/edit';
import { Alert } from '../../src/utils/alert';
import safeStorage from '../../src/utils/safeStorage';
import { notifyFriendsOfNoteOverlap } from '../../src/services/noteOverlapService';
import {
  draftKeyForNote,
  listNewNoteDrafts,
  loadDraft,
  saveDraft,
} from '../../src/services/noteDraftStore';

const UID = 'author_1';
const NOTE_ID = 'existing_1';
const NEW_KEY = `note_draft:${UID}:new:rejected`;

const mockSetDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockGetDoc = jest.fn();

jest.mock('firebase/firestore', () => ({
  collection: () => ({}),
  doc: (...args: any[]) => ({ id: args[2] || 'generated_id' }),
  setDoc: (...args: any[]) => mockSetDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  getDocs: jest.fn(async () => ({ forEach: () => {} })),
  query: jest.fn(),
  where: jest.fn(),
  limit: jest.fn(),
  startAfter: jest.fn(),
  deleteDoc: jest.fn(),
  writeBatch: jest.fn(),
  serverTimestamp: () => 0,
  deleteField: () => '__DELETE__',
}));

jest.mock('../../src/services/firebase', () => ({
  db: {},
  auth: { currentUser: { uid: 'author_1', displayName: 'Author' } },
}));

jest.mock('../../src/services/noteOverlapService', () => ({
  notifyFriendsOfNoteOverlap: jest.fn().mockResolvedValue(1),
  shouldNotifyOnEdit: () => false,
}));

jest.mock('../../src/services/bibleService', () => {
  const passage = { reference: '', verses: [], translation: 'ESV', copyright: '' };
  return {
    fetchPassage: jest.fn().mockResolvedValue(passage),
    fetchPassageText: jest.fn().mockResolvedValue(passage),
    SUPPORTED_TRANSLATIONS: ['ESV'],
  };
});

jest.mock('../../src/components/HeaderOverflowMenu', () => ({ __esModule: true, default: () => null }));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockUser = { uid: 'author_1', displayName: 'Author' };
const mockProfile = { uid: 'author_1', username: 'author', default_visibility: 'friends' };
jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, profile: mockProfile }),
}));

let mockParams: { id?: string; draft?: string } = {};
let mockBeforeRemove: ((e: any) => void) | null = null;
const mockBack = jest.fn(() => mockBeforeRemove?.({}));
let navOptions: any = {};
const mockSetOptions = jest.fn((opts: any) => {
  navOptions = { ...navOptions, ...opts };
});
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: jest.fn(), push: jest.fn(), canGoBack: () => true }),
  useNavigation: () => ({
    setOptions: mockSetOptions,
    addListener: (_event: string, listener: any) => {
      mockBeforeRemove = listener;
      return () => {};
    },
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (cb: () => void) => require('react').useEffect(cb, [cb]),
}));

const segment = { start_chapter: 8, start_verse: 28, end_chapter: 8, end_verse: 30 };
const serverNote = {
  user_id: UID,
  title: 'Server title',
  passage: { display: 'Romans 8:28-30', books: ['Romans'], segments: [{ book: 'Romans', ...segment }] },
  template_id: 'swedish',
  sections: [{ id: 'light', title: 'Key Idea', content: 'Server text' }],
  tags: [],
  visibility: 'friends',
  created_at: 1000,
  updated_at: 1000,
};

async function openNewNote() {
  await saveDraft({
    key: NEW_KEY,
    payload: {
      title: 'Unsent note',
      passage: {
        display: 'Romans 8:28',
        books: ['Romans'],
        segments: [{ book: 'Romans', startChapter: 8, startVerse: 28, endChapter: 8, endVerse: 28 }],
      },
      templateId: 'swedish',
      sections: [{ id: 'light', title: 'Key Idea', content: 'Precious words' }],
      tags: [],
      visibility: 'friends',
    },
    savedAt: Date.now(),
  });
  mockParams = { draft: NEW_KEY };
  const screen = await render(<NoteEditScreen />);
  await screen.findByDisplayValue('Unsent note');
  return screen;
}

async function openExistingNoteAndEdit() {
  mockParams = { id: NOTE_ID };
  const screen = await render(<NoteEditScreen />);
  const title = await screen.findByDisplayValue('Server title');
  await act(async () => {
    fireEvent.changeText(title, 'Edited title');
  });
  return screen;
}

async function pressDone() {
  const HeaderRight = navOptions.headerRight;
  const header = await render(<HeaderRight />);
  await act(async () => {
    fireEvent.press(header.getByLabelText('Done, save note'));
  });
}

describe('NoteEditScreen when Firestore rejects the save', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    await safeStorage.clear();
    navOptions = {};
    mockBeforeRemove = null;
    const rejection = Object.assign(new Error('Missing permissions'), { code: 'permission-denied' });
    mockSetDoc.mockRejectedValue(rejection);
    mockUpdateDoc.mockRejectedValue(rejection);
    mockGetDoc.mockResolvedValue({ exists: () => true, id: NOTE_ID, data: () => serverNote });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('tick on a new note warns, stays open and keeps the draft', async () => {
    await openNewNote();
    await pressDone();

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    expect((await loadDraft(NEW_KEY))?.payload.title).toBe('Unsent note');
    expect(Alert.alert).toHaveBeenCalledWith("Couldn't save your note", expect.any(String), expect.any(Array));
    expect(mockBack).not.toHaveBeenCalled();
    expect(notifyFriendsOfNoteOverlap).not.toHaveBeenCalled();
  });

  test('Back on a new note keeps it listed as an unfinished note', async () => {
    await openNewNote();
    await act(async () => {
      mockBack();
    });

    await waitFor(() => expect(mockSetDoc).toHaveBeenCalledTimes(1));
    await act(async () => {});
    const drafts = await listNewNoteDrafts(UID);
    expect(drafts.map((d) => d.payload.sections[0].content)).toEqual(['Precious words']);
    expect(notifyFriendsOfNoteOverlap).not.toHaveBeenCalled();
  });

  test('tick on an existing note keeps the draft, and reopening restores it', async () => {
    const screen = await openExistingNoteAndEdit();
    await pressDone();

    expect(mockUpdateDoc).toHaveBeenCalledTimes(1);
    expect((await loadDraft(draftKeyForNote(UID, NOTE_ID)))?.payload.title).toBe('Edited title');
    expect(mockBack).not.toHaveBeenCalled();

    await screen.unmount();
    const reopened = await render(<NoteEditScreen />);
    expect(await reopened.findByDisplayValue('Edited title')).toBeTruthy();
    expect(reopened.getByText('Restored changes that had not synced yet.')).toBeTruthy();
  });

  test('autosave of an existing note shows "Not synced" and keeps the draft', async () => {
    await openExistingNoteAndEdit();
    await waitFor(() => expect(mockUpdateDoc).toHaveBeenCalledTimes(1), { timeout: 4500 });
    await act(async () => {});

    expect((await loadDraft(draftKeyForNote(UID, NOTE_ID)))?.payload.title).toBe('Edited title');
    const HeaderRight = navOptions.headerRight;
    const header = await render(<HeaderRight />);
    expect(header.getByLabelText('Not synced. Tap to retry')).toBeTruthy();
  }, 10000);
});
