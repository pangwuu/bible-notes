/**
 * Unit Tests for NotesService Offline Fallback, Network Drops, and Storage Resilience
 * Covers Area 2 of the Failure Modes Test Plan:
 * - createNote / updateNote rejected write -> throws, local caches unchanged
 *   (the editor's local draft keeps the writing: see noteEditRejectedSave.test.tsx)
 * - deleteNote network failure -> resilient local cache cleanup
 * - corrupt local storage JSON handling -> returns null / empty array safely without crash
 * - getUserNotes network failure -> falls back cleanly to local user cache
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const mockStorageMap = new Map<string, string>();
jest.mock('@react-native-async-storage/async-storage', () => ({
  setItem: jest.fn(async (key: string, value: string) => {
    mockStorageMap.set(key, value);
  }),
  getItem: jest.fn(async (key: string) => {
    return mockStorageMap.has(key) ? mockStorageMap.get(key)! : null;
  }),
  removeItem: jest.fn(async (key: string) => {
    mockStorageMap.delete(key);
  }),
  clear: jest.fn(async () => {
    mockStorageMap.clear();
  }),
  getAllKeys: jest.fn(async () => {
    return Array.from(mockStorageMap.keys());
  }),
}));

import {
  createNote,
  updateNote,
  deleteNote,
  getNote,
  getUserNotes,
  getUserNotesPaginated,
} from '../../src/services/notesService';
import { CreateNoteInput, UpdateNoteInput, PassageReference } from '../../src/types/note';

const mockSetDoc = jest.fn();
const mockGetDoc = jest.fn();
const mockGetDocs = jest.fn();
const mockUpdateDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockDoc = jest.fn((...args: any[]) => ({ id: args[2] || 'offline_generated_id' }));
const mockCollection = jest.fn((...args: any[]) => ({ path: args[1] }));
const mockQuery = jest.fn((...args: any[]) => ({ args }));
const mockWhere = jest.fn((...args: any[]) => ({ field: args[0], op: args[1], val: args[2] }));
const mockLimit = jest.fn((...args: any[]) => ({ limit: args[0] }));
const mockStartAfter = jest.fn((...args: any[]) => ({ startAfter: args[0] }));
const mockServerTimestamp = jest.fn(() => 1700000000);
const mockDeleteField = jest.fn(() => '__DELETE_FIELD__');

jest.mock('firebase/firestore', () => ({
  doc: (...args: any[]) => mockDoc(...args),
  collection: (...args: any[]) => mockCollection(...args),
  setDoc: (...args: any[]) => mockSetDoc(...args),
  getDoc: (...args: any[]) => mockGetDoc(...args),
  getDocs: (...args: any[]) => mockGetDocs(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
  query: (...args: any[]) => mockQuery(...args),
  where: (...args: any[]) => mockWhere(...args),
  limit: (...args: any[]) => mockLimit(...args),
  startAfter: (...args: any[]) => mockStartAfter(...args),
  serverTimestamp: () => mockServerTimestamp(),
  deleteField: () => mockDeleteField(),
  writeBatch: () => ({ set: jest.fn(), delete: jest.fn(), commit: jest.fn(async () => {}) }),
}));

jest.mock('../../src/services/firebase', () => ({
  db: { app: 'mock_app' },
  auth: {
    currentUser: {
      uid: 'offline_user_999',
      displayName: 'Offline Apostle',
    },
  },
}));

describe('Area 2: Notes Service Offline Fallback & Network Failures', () => {
  const samplePassage: PassageReference = {
    display: 'Romans 8:28',
    displayString: 'Romans 8:28',
    books: ['Romans'],
    segments: [
      {
        book: 'Romans',
        startChapter: 8,
        startVerse: 28,
        endChapter: 8,
        endVerse: 28,
      },
    ],
  };

  const sampleInput: CreateNoteInput = {
    userId: 'offline_user_999',
    passage: samplePassage,
    lightContent: 'All things work together for good',
    questionContent: 'Even during suffering?',
    arrowContent: 'Trust God through hardship',
    tags: ['providence', 'sovereignty'],
    visibility: 'private',
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    await AsyncStorage.clear();
  });

  describe('createNote network failures', () => {
    test('throws and leaves the caches alone, so an unsaved note never looks saved', async () => {
      mockSetDoc.mockRejectedValueOnce(new Error('Network connection lost'));
      const existing = JSON.stringify([{ id: 'pre_existing_note_1', passage: samplePassage }]);
      await AsyncStorage.setItem('user_notes_offline_user_999', existing);

      await expect(createNote(sampleInput)).rejects.toThrow('Network connection lost');

      expect(Object.fromEntries(mockStorageMap)).toEqual({ user_notes_offline_user_999: existing });
    });

    test('adds the note to the cached list once the write succeeds', async () => {
      await AsyncStorage.setItem('user_notes_offline_user_999', JSON.stringify([{ id: 'older' }]));
      mockSetDoc.mockResolvedValueOnce(undefined);

      await createNote(sampleInput);

      const list = JSON.parse((await AsyncStorage.getItem('user_notes_offline_user_999'))!);
      expect(list.map((n: { id: string }) => n.id)).toEqual(['offline_generated_id', 'older']);
    });
  });

  describe('updateNote network failures', () => {
    test('throws and leaves the cached note as it was when updateDoc rejects', async () => {
      const cached = JSON.stringify({
        id: 'note_update_123',
        userId: 'offline_user_999',
        passage: samplePassage,
        title: 'Original Title',
        tags: ['original'],
        visibility: 'private',
      });
      await AsyncStorage.setItem('note_note_update_123', cached);
      mockUpdateDoc.mockRejectedValueOnce(new Error('Network timeout'));
      const updates: UpdateNoteInput = { title: 'Updated Offline Title', tags: ['updated'] };

      await expect(updateNote('note_update_123', updates)).rejects.toThrow('Network timeout');

      expect(Object.fromEntries(mockStorageMap)).toEqual({ note_note_update_123: cached });
    });

    test('throws descriptive error if updating note that exists neither on Firestore nor in local cache', async () => {
      mockGetDoc.mockResolvedValueOnce({
        exists: () => false,
      });

      await expect(
        updateNote('non_existent_note', { title: 'Ghost Note' })
      ).rejects.toThrow('Note non_existent_note not found');
    });
  });

  describe('deleteNote network failures and local resilience', () => {
    test('reports the failure and keeps local copies when the note cannot be read from the server', async () => {
      const noteToDelete = {
        id: 'note_del_999',
        userId: 'offline_user_999',
        passage: samplePassage,
        tags: [],
        visibility: 'private' as const,
      };
      await AsyncStorage.setItem('note_note_del_999', JSON.stringify(noteToDelete));
      await AsyncStorage.setItem(
        'user_notes_offline_user_999',
        JSON.stringify([noteToDelete, { id: 'other_note', passage: samplePassage }])
      );

      mockGetDoc.mockRejectedValueOnce(new Error('client is offline'));

      // Deleting only locally would make the note vanish and then reappear on the next sync.
      await expect(deleteNote('note_del_999')).rejects.toThrow('client is offline');

      expect(await AsyncStorage.getItem('note_note_del_999')).not.toBeNull();
      const parsedList = JSON.parse((await AsyncStorage.getItem('user_notes_offline_user_999'))!);
      expect(parsedList).toHaveLength(2);
    });
  });

  describe('Corrupted local storage handling', () => {
    test('getNote gracefully returns null when local cache contains corrupted JSON', async () => {
      mockGetDoc.mockRejectedValueOnce(new Error('Network offline'));
      await AsyncStorage.setItem('note_corrupt_id', '{ malformed_json:::');

      const result = await getNote('corrupt_id');
      expect(result).toBeNull();
    });

    test('getUserNotes gracefully returns empty array when cached list contains corrupted JSON', async () => {
      mockGetDocs.mockRejectedValueOnce(new Error('Network offline'));
      await AsyncStorage.setItem('user_notes_offline_user_999', 'INVALID_JSON_CONTENT!!!');

      const result = await getUserNotes('offline_user_999');
      expect(result).toEqual([]);
    });

    test('getUserNotesPaginated falls back safely to getUserNotes on network failure', async () => {
      mockGetDocs.mockRejectedValueOnce(new Error('Network error on cursor query'));

      const cachedUserNotes = [
        {
          id: 'note_paginated_1',
          userId: 'offline_user_999',
          passage: samplePassage,
          tags: [],
          visibility: 'private' as const,
          updated_at: 1000,
        },
      ];
      await AsyncStorage.setItem(
        'user_notes_offline_user_999',
        JSON.stringify(cachedUserNotes)
      );

      const paginatedResult = await getUserNotesPaginated('offline_user_999', 10);
      expect(paginatedResult.notes).toHaveLength(1);
      expect(paginatedResult.notes[0].id).toBe('note_paginated_1');
      expect(paginatedResult.lastDoc).toBeNull();
    });
  });
});
