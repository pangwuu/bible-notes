import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createNote,
  deleteNote,
  getDeletedNotes,
  getNote,
  getUserNotes,
  restoreNote,
  updateNote,
} from '../../src/services/notesService';
import {
  acceptFriendRequest,
  getFriendNotes,
  getFriends,
  getPendingRequests,
  sendFriendRequest,
  unfriend,
} from '../../src/services/friendService';
import { findFriendNoteOverlaps, notifyFriendsOfNoteOverlap } from '../../src/services/noteOverlapService';
import { getNotifications, markAllNotificationsAsRead } from '../../src/services/notificationService';
import { createPassageReference } from '../../src/utils/passageParser';
import { reset, seed } from './inMemoryFirestore';

const mockAuth = { currentUser: null as { uid: string; displayName: string } | null };

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('firebase/firestore', () => require('./inMemoryFirestore').firestoreModule);
jest.mock('../../src/services/firebase', () => ({
  db: {},
  get auth() {
    return mockAuth;
  },
}));

/** Switches device as well as account, so nothing can be answered from the other user's cache. */
const signInAs = async (uid: string) => {
  await AsyncStorage.clear();
  mockAuth.currentUser = { uid, displayName: uid };
};

const romans8 = (startVerse: number, endVerse: number) =>
  createPassageReference([{ book: 'Romans', startChapter: 8, startVerse, endChapter: 8, endVerse }]);

const write = async (userId: string, startVerse: number, endVerse: number, extra = {}) => {
  await signInAs(userId);
  return createNote({
    userId,
    title: `${userId} on Romans 8:${startVerse}`,
    passage: romans8(startVerse, endVerse),
    templateId: 'swedish',
    sections: [{ id: 'light', title: 'Key Idea', content: 'No condemnation' }],
    tags: ['Grace'],
    visibility: 'friends',
    ...extra,
  } as Parameters<typeof createNote>[0]);
};

const befriend = async (from: string, to: string) => {
  const id = await sendFriendRequest(from, to);
  await acceptFriendRequest(id);
  return id;
};

beforeEach(async () => {
  reset();
  for (const uid of ['anna', 'ben', 'cara']) {
    seed(`users/${uid}`, { uid, username: uid, display_name: uid });
  }
  await signInAs('anna');
});

test('write a note, edit it, and reopen it on another device', async () => {
  const note = await write('anna', 1, 4);
  await updateNote(note.id, {
    title: '',
    passage: romans8(1, 11),
    sections: [
      {
        id: 'light',
        title: 'Key Idea',
        content: 'Life in the Spirit [Rom 8:2]',
        verseReferences: [{ book: 'Romans', chapter: 8, startVerse: 2, endVerse: 2 }],
      },
    ],
  });

  await signInAs('anna');
  const reopened = (await getNote(note.id))!;
  expect(reopened.title).toBeFalsy();
  expect(reopened.passage.segments).toEqual([expect.objectContaining({ book: 'Romans', startVerse: 1, endVerse: 11 })]);
  expect(reopened.sections![0]).toMatchObject({
    content: 'Life in the Spirit [Rom 8:2]',
    verseReferences: [expect.objectContaining({ book: 'Romans', startVerse: 2 })],
  });
  expect(reopened.content).toContain('Life in the Spirit');
  expect(reopened.tags).toEqual(['grace']);
  expect((await getUserNotes('anna')).map((n) => n.id)).toEqual([note.id]);
});

test('delete a note, find it in Recently Deleted, and restore it unchanged', async () => {
  const note = await write('anna', 1, 4);
  const before = await getNote(note.id);

  await deleteNote(note.id);
  expect(await getNote(note.id)).toBeNull();
  expect(await getUserNotes('anna')).toEqual([]);
  expect((await getDeletedNotes('anna')).map((n) => n.id)).toEqual([note.id]);

  await restoreNote(note.id);
  expect(await getDeletedNotes('anna')).toEqual([]);
  expect(await getNote(note.id)).toMatchObject({
    id: note.id,
    title: before!.title,
    content: before!.content,
    visibility: 'friends',
  });
});

test('request, accept, read shared notes, unfriend', async () => {
  await write('anna', 1, 4);
  await write('anna', 5, 8, { visibility: 'private' });

  const requestId = await sendFriendRequest('anna', 'ben');
  expect((await getPendingRequests('anna')).outgoing.map((r) => r.friendUid)).toEqual(['ben']);

  await signInAs('ben');
  expect((await getPendingRequests('ben')).incoming.map((r) => r.friendUid)).toEqual(['anna']);
  expect(await getFriends('ben')).toEqual([]);

  await acceptFriendRequest(requestId);
  expect((await getFriends('ben')).map((f) => f.friendUid)).toEqual(['anna']);
  expect((await getFriendNotes('anna')).map((n) => n.title)).toEqual(['anna on Romans 8:1']);

  await unfriend(requestId);
  expect(await getFriends('anna')).toEqual([]);
});

test('two people asking each other become friends without a second request', async () => {
  await sendFriendRequest('anna', 'ben');
  await sendFriendRequest('ben', 'anna');
  expect((await getFriends('anna')).map((f) => f.friendUid)).toEqual(['ben']);
});

test('writing on a passage a friend has studied notifies that friend only', async () => {
  await befriend('anna', 'ben');
  await write('ben', 1, 4);
  await write('cara', 1, 4);

  const apart = await write('anna', 5, 8);
  expect(await notifyFriendsOfNoteOverlap('anna', 'Anna', apart)).toBe(0);

  const overlapping = await write('anna', 4, 9);
  expect((await findFriendNoteOverlaps('anna', overlapping.passage)).map((o) => o.friendProfile.uid)).toEqual(['ben']);
  expect(await notifyFriendsOfNoteOverlap('anna', 'Anna', overlapping)).toBe(1);

  await signInAs('ben');
  expect(await getNotifications('ben')).toEqual([
    expect.objectContaining({ related_note_id: overlapping.id, related_user_name: 'Anna', read: false }),
  ]);
  expect(await getNotifications('cara')).toEqual([]);

  await markAllNotificationsAsRead('ben');
  expect((await getNotifications('ben'))[0].read).toBe(true);
});

test('a private note notifies nobody', async () => {
  await befriend('anna', 'ben');
  await write('ben', 1, 4);
  const secret = await write('anna', 1, 4, { visibility: 'private' });
  expect(await notifyFriendsOfNoteOverlap('anna', 'Anna', secret)).toBe(0);
  expect(await getNotifications('ben')).toEqual([]);
});
