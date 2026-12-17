/**
 * Unit Test for Note Overlap Service (findFriendNoteOverlaps & notifyFriendsOfNoteOverlap)
 * Validates Firestore friend queries, passage segment intersection filtering,
 * and idempotent notification creation.
 */

import {
  findFriendNoteOverlaps,
  notifyFriendsOfNoteOverlap,
  shouldNotifyOnEdit,
} from '../../src/services/noteOverlapService';
import * as friendService from '../../src/services/friendService';
import * as notificationService from '../../src/services/notificationService';
import { Note, PassageReference } from '../../src/types/note';
import { UserProfile } from '../../src/types/user';

const mockGetDocs = jest.fn();
const mockQuery = jest.fn();
const mockCollection = jest.fn();
const mockWhere = jest.fn();

jest.mock('firebase/firestore', () => ({
  collection: (...args: any[]) => mockCollection(...args),
  query: (...args: any[]) => mockQuery(...args),
  where: (...args: any[]) => mockWhere(...args),
  getDocs: (...args: any[]) => mockGetDocs(...args),
}));

jest.mock('../../src/services/firebase', () => ({
  db: {},
}));

jest.mock('../../src/services/friendService', () => ({
  getFriends: jest.fn(),
}));

jest.mock('../../src/services/notificationService', () => ({
  createOverlapNotification: jest.fn(),
}));

const mockFriendProfile: UserProfile = {
  id: 'friend_1',
  uid: 'friend_1',
  email: 'friend@test.com',
  display_name: 'Friend One',
  full_name: 'Friend One',
  username: 'friendone',
  default_visibility: 'friends',
  created_at: Date.now(),
  updated_at: Date.now(),
};

const mockPassage: PassageReference = {
  display: 'Romans 8:28-30',
  books: ['Romans'],
  segments: [
    {
      book: 'Romans',
      startChapter: 8,
      startVerse: 28,
      endChapter: 8,
      endVerse: 30,
    },
  ],
};

const mockFriendNoteDoc = {
  id: 'friend_note_99',
  data: () => ({
    user_id: 'friend_1',
    book: 'Romans',
    chapter_start: 8,
    verse_start: 26,
    chapter_end: 8,
    verse_end: 29,
    passage: {
      display: 'Romans 8:26-29',
      books: ['Romans'],
      segments: [
        {
          book: 'Romans',
          startChapter: 8,
          startVerse: 26,
          endChapter: 8,
          endVerse: 29,
        },
      ],
    },
    content: 'Intercession note',
    tags: ['prayer'],
    visibility: 'friends',
    created_at: 1000,
    updated_at: 1000,
  }),
};

describe('Note Overlap Service Integration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('findFriendNoteOverlaps', () => {
    test('returns empty array when currentUid or passage is missing', async () => {
      const res1 = await findFriendNoteOverlaps('', mockPassage);
      expect(res1).toEqual([]);

      const res2 = await findFriendNoteOverlaps('user_1', null as any);
      expect(res2).toEqual([]);
    });

    test('returns empty array if user has zero friends', async () => {
      (friendService.getFriends as jest.Mock).mockResolvedValueOnce([]);

      const res = await findFriendNoteOverlaps('user_1', mockPassage);
      expect(res).toEqual([]);
      expect(mockGetDocs).not.toHaveBeenCalled();
    });

    test('returns overlapping friend notes matching passage segment bounds', async () => {
      (friendService.getFriends as jest.Mock).mockResolvedValueOnce([
        {
          friendshipId: 'u1_f1',
          friendUid: 'friend_1',
          friendProfile: mockFriendProfile,
          createdAt: Date.now(),
        },
      ]);

      mockGetDocs.mockResolvedValueOnce([mockFriendNoteDoc]);

      const res = await findFriendNoteOverlaps('user_1', mockPassage);

      expect(res).toHaveLength(1);
      expect(res[0].friendProfile.uid).toBe('friend_1');
      expect(res[0].note.id).toBe('friend_note_99');
      expect(res[0].overlapSegments).toHaveLength(1);
      expect(res[0].overlapSegments[0].book).toBe('Romans');
    });

    test('excludes the note being viewed so a friend note does not match itself', async () => {
      (friendService.getFriends as jest.Mock).mockResolvedValueOnce([
        {
          friendshipId: 'u1_f1',
          friendUid: 'friend_1',
          friendProfile: mockFriendProfile,
          createdAt: Date.now(),
        },
      ]);

      mockGetDocs.mockResolvedValueOnce([mockFriendNoteDoc]);

      const res = await findFriendNoteOverlaps('user_1', mockPassage, {
        excludeNoteId: 'friend_note_99',
      });
      expect(res).toHaveLength(0);
    });

    test('filters out friend notes that do not overlap in verse numbers', async () => {
      (friendService.getFriends as jest.Mock).mockResolvedValueOnce([
        {
          friendshipId: 'u1_f1',
          friendUid: 'friend_1',
          friendProfile: mockFriendProfile,
          createdAt: Date.now(),
        },
      ]);

      const disjointFriendNoteDoc = {
        id: 'friend_note_disjoint',
        data: () => ({
          user_id: 'friend_1',
          book: 'Romans',
          chapter_start: 12,
          verse_start: 1,
          chapter_end: 12,
          verse_end: 2,
          passage: {
            display: 'Romans 12:1-2',
            books: ['Romans'],
            segments: [
              {
                book: 'Romans',
                startChapter: 12,
                startVerse: 1,
                endChapter: 12,
                endVerse: 2,
              },
            ],
          },
          content: 'Disjoint note',
          tags: ['service'],
          visibility: 'friends',
        }),
      };

      mockGetDocs.mockResolvedValueOnce([disjointFriendNoteDoc]);

      const res = await findFriendNoteOverlaps('user_1', mockPassage);
      expect(res).toHaveLength(0);
    });
  });

  describe('notifyFriendsOfNoteOverlap', () => {
    const authorNote: Note = {
      id: 'author_note_1',
      userId: 'author_uid',
      user_id: 'author_uid',
      passage: mockPassage,
      lightContent: '',
      questionContent: '',
      arrowContent: '',
      content: 'Author note content',
      tags: ['faith'],
      visibility: 'friends',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      created_at: Date.now(),
      updated_at: Date.now(),
    };

    test('skips notification if note visibility is private', async () => {
      const privateNote = { ...authorNote, visibility: 'private' as const };
      const count = await notifyFriendsOfNoteOverlap('author_uid', 'Author', privateNote);
      expect(count).toBe(0);
      expect(friendService.getFriends).not.toHaveBeenCalled();
    });

    test('creates notification when overlap is detected and no prior notification exists', async () => {
      (friendService.getFriends as jest.Mock).mockResolvedValueOnce([
        {
          friendshipId: 'auth_f1',
          friendUid: 'friend_1',
          friendProfile: mockFriendProfile,
          createdAt: Date.now(),
        },
      ]);

      // Query for friend notes returns overlap; never queries notifications
      mockGetDocs.mockResolvedValueOnce([mockFriendNoteDoc]);

      (notificationService.createOverlapNotification as jest.Mock).mockResolvedValueOnce(true);

      const count = await notifyFriendsOfNoteOverlap('author_uid', 'Author Name', authorNote);

      expect(count).toBe(1);
      expect(mockCollection).toHaveBeenCalledTimes(1);
      expect(mockCollection).toHaveBeenCalledWith(expect.anything(), 'notes');
      expect(mockCollection).not.toHaveBeenCalledWith(expect.anything(), 'notifications');
      expect(mockGetDocs).toHaveBeenCalledTimes(1);
      expect(notificationService.createOverlapNotification).toHaveBeenCalledWith(
        expect.objectContaining({
          recipientUid: 'friend_1',
          noteId: 'author_note_1',
          authorUid: 'author_uid',
          authorName: 'Author Name',
          passageSummary: 'Romans 8:28-30',
        })
      );
    });

    test('counts only true results and continues to other friends when one returns false', async () => {
      const friendTwoProfile: UserProfile = {
        ...mockFriendProfile,
        id: 'friend_2',
        uid: 'friend_2',
        display_name: 'Friend Two',
        username: 'friendtwo',
      };
      const mockFriendTwoNoteDoc = {
        ...mockFriendNoteDoc,
        id: 'friend_note_100',
        data: () => ({
          ...mockFriendNoteDoc.data(),
          user_id: 'friend_2',
        }),
      };

      (friendService.getFriends as jest.Mock).mockResolvedValueOnce([
        {
          friendshipId: 'auth_f1',
          friendUid: 'friend_1',
          friendProfile: mockFriendProfile,
          createdAt: Date.now(),
        },
        {
          friendshipId: 'auth_f2',
          friendUid: 'friend_2',
          friendProfile: friendTwoProfile,
          createdAt: Date.now(),
        },
      ]);

      mockGetDocs
        .mockResolvedValueOnce([mockFriendNoteDoc])
        .mockResolvedValueOnce([mockFriendTwoNoteDoc]);

      (notificationService.createOverlapNotification as jest.Mock)
        .mockResolvedValueOnce(false) // e.g. permission-denied for friend_1 (already notified)
        .mockResolvedValueOnce(true); // friend_2 succeeds

      const count = await notifyFriendsOfNoteOverlap('author_uid', 'Author Name', authorNote);

      expect(count).toBe(1);
      expect(notificationService.createOverlapNotification).toHaveBeenCalledTimes(2);
      expect(notificationService.createOverlapNotification).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ recipientUid: 'friend_1', noteId: 'author_note_1' })
      );
      expect(notificationService.createOverlapNotification).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ recipientUid: 'friend_2', noteId: 'author_note_1' })
      );
    });
  });

  describe('shouldNotifyOnEdit', () => {
    const basePassage: PassageReference = {
      display: 'Romans 8:28-30',
      books: ['Romans'],
      segments: [
        { book: 'Romans', startChapter: 8, startVerse: 28, endChapter: 8, endVerse: 30 },
      ],
    };

    test('returns true when visibility transitions from private to friends', () => {
      expect(
        shouldNotifyOnEdit(
          { visibility: 'private', passage: basePassage },
          { visibility: 'friends', passage: basePassage }
        )
      ).toBe(true);
    });

    test('returns true when visibility stays friends and a segment changed', () => {
      const changedPassage: PassageReference = {
        display: 'Romans 8:28-31',
        books: ['Romans'],
        segments: [
          { book: 'Romans', startChapter: 8, startVerse: 28, endChapter: 8, endVerse: 31 },
        ],
      };
      expect(
        shouldNotifyOnEdit(
          { visibility: 'friends', passage: basePassage },
          { visibility: 'friends', passage: changedPassage }
        )
      ).toBe(true);
    });

    test('returns false when visibility stays friends and passage is a new object with identical segments', () => {
      const identicalCopy: PassageReference = {
        display: 'Romans 8:28–30',
        books: ['Romans'],
        segments: [
          { book: 'Romans', startChapter: 8, startVerse: 28, endChapter: 8, endVerse: 30 },
        ],
      };
      expect(
        shouldNotifyOnEdit(
          { visibility: 'friends', passage: basePassage },
          { visibility: 'friends', passage: identicalCopy }
        )
      ).toBe(false);
    });

    test('returns false when visibility changes from friends to private', () => {
      expect(
        shouldNotifyOnEdit(
          { visibility: 'friends', passage: basePassage },
          { visibility: 'private', passage: basePassage }
        )
      ).toBe(false);
    });

    test('returns false when visibility stays private even if passage changes', () => {
      const changedPassage: PassageReference = {
        display: 'Romans 12:1-2',
        books: ['Romans'],
        segments: [
          { book: 'Romans', startChapter: 12, startVerse: 1, endChapter: 12, endVerse: 2 },
        ],
      };
      expect(
        shouldNotifyOnEdit(
          { visibility: 'private', passage: basePassage },
          { visibility: 'private', passage: changedPassage }
        )
      ).toBe(false);
    });

    test('returns false when baseline is null', () => {
      expect(
        shouldNotifyOnEdit(null, { visibility: 'friends', passage: basePassage })
      ).toBe(false);
    });

    test('returns false when next passage is null', () => {
      expect(
        shouldNotifyOnEdit(
          { visibility: 'private', passage: basePassage },
          { visibility: 'friends', passage: null }
        )
      ).toBe(false);
    });
  });
});
