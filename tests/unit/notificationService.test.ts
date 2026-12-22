/**
 * Unit Tests for NotificationService (Stage 7)
 */

import {
  createNotification,
  createOverlapNotification,
  overlapNotificationId,
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  subscribeToNotifications,
  subscribeToUnreadCount,
} from '../../src/services/notificationService';

const mockGetDocs = jest.fn();
const mockSetDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockDoc = jest.fn((...args: any[]) => ({ id: args[2] || 'mock_notif_id', path: `${args[1]}/${args[2]}` }));
const mockCollection = jest.fn((...args: any[]) => ({ path: args[1] }));
const mockQuery = jest.fn((...args: any[]) => ({ args }));
const mockWhere = jest.fn((...args: any[]) => ({ field: args[0], op: args[1], val: args[2] }));
const mockOrderBy = jest.fn((...args: any[]) => ({ orderBy: args[0] }));
const mockLimit = jest.fn((...args: any[]) => ({ limit: args[0] }));
const mockWriteBatchCommit = jest.fn();
const mockBatchUpdate = jest.fn();
const mockOnSnapshot = jest.fn();
const mockWriteBatch = jest.fn(() => ({
  update: mockBatchUpdate,
  commit: mockWriteBatchCommit,
}));

jest.mock('firebase/firestore', () => ({
  collection: (...args: any[]) => mockCollection(...args),
  doc: (...args: any[]) => mockDoc(...args),
  getDocs: (...args: any[]) => mockGetDocs(...args),
  setDoc: (...args: any[]) => mockSetDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: any[]) => mockDeleteDoc(...args),
  query: (...args: any[]) => mockQuery(...args),
  where: (...args: any[]) => mockWhere(...args),
  orderBy: (...args: any[]) => mockOrderBy(...args),
  limit: (...args: any[]) => mockLimit(...args),
  writeBatch: () => mockWriteBatch(),
  onSnapshot: (...args: any[]) => mockOnSnapshot(...args),
  serverTimestamp: () => 123456789,
}));

jest.mock('../../src/services/firebase', () => ({
  db: {},
}));

const snapshotOf = (docs: Array<{ id: string; [key: string]: unknown }>) => ({
  size: docs.length,
  empty: docs.length === 0,
  forEach: (cb: (d: any) => void) =>
    docs.forEach(({ id, ...data }) => cb({ id, ref: { id }, data: () => data })),
});

describe('NotificationService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('createNotification', () => {
    test('creates notification document with read: false', async () => {
      const id = await createNotification({
        user_id: 'recipient_uid',
        type: 'friend_note_exists',
        related_user_id: 'sender_uid',
        related_user_name: 'Sender Name',
        passage_summary: 'Romans 8:28',
        read: false,
      });

      expect(mockSetDoc).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({
          user_id: 'recipient_uid',
          type: 'friend_note_exists',
          read: false,
        })
      );
      expect(typeof id).toBe('string');
    });
  });

  describe('createOverlapNotification', () => {
    test('writes to deterministic doc id ${noteId}_${recipientUid} with read: false and returns true', async () => {
      mockSetDoc.mockResolvedValueOnce(undefined);

      const created = await createOverlapNotification({
        recipientUid: 'friend_uid',
        noteId: 'note_abc',
        authorUid: 'author_uid',
        authorName: 'Author Name',
        passageSummary: 'Romans 8:28',
      });

      expect(created).toBe(true);
      expect(overlapNotificationId('note_abc', 'friend_uid')).toBe('note_abc_friend_uid');
      expect(mockDoc).toHaveBeenCalledWith(expect.anything(), 'notifications', 'note_abc_friend_uid');
      expect(mockSetDoc).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'note_abc_friend_uid' }),
        expect.objectContaining({
          id: 'note_abc_friend_uid',
          user_id: 'friend_uid',
          type: 'friend_note_exists',
          related_note_id: 'note_abc',
          related_user_id: 'author_uid',
          related_user_name: 'Author Name',
          passage_summary: 'Romans 8:28',
          read: false,
        })
      );
    });

    test('returns false on permission-denied without throwing', async () => {
      mockSetDoc.mockRejectedValueOnce({ code: 'permission-denied', message: 'Missing permissions' });

      const created = await createOverlapNotification({
        recipientUid: 'friend_uid',
        noteId: 'note_abc',
        authorUid: 'author_uid',
        authorName: 'Author Name',
        passageSummary: 'Romans 8:28',
      });

      expect(created).toBe(false);
    });

    test('rethrows non-permission-denied errors', async () => {
      mockSetDoc.mockRejectedValueOnce({ code: 'unavailable', message: 'Network error' });

      await expect(
        createOverlapNotification({
          recipientUid: 'friend_uid',
          noteId: 'note_abc',
          authorUid: 'author_uid',
          authorName: 'Author Name',
          passageSummary: 'Romans 8:28',
        })
      ).rejects.toMatchObject({ code: 'unavailable' });
    });
  });

  describe('getNotifications', () => {
    test('returns notifications list', async () => {
      mockGetDocs.mockResolvedValueOnce({
        forEach: (cb: any) => {
          cb({
            id: 'notif_1',
            data: () => ({
              user_id: 'u1',
              type: 'friend_note_exists',
              related_user_name: 'Sarah',
              read: false,
              created_at: 100,
            }),
          });
        },
      });

      const list = await getNotifications('u1');
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe('notif_1');
      expect(list[0].related_user_name).toBe('Sarah');
    });
  });

  describe('markNotificationAsRead and deleteNotification', () => {
    test('markNotificationAsRead updates read to true', async () => {
      await markNotificationAsRead('notif_123');
      expect(mockUpdateDoc).toHaveBeenCalledWith(
        expect.anything(),
        expect.objectContaining({ read: true })
      );
    });

    test('deleteNotification deletes doc from notifications collection', async () => {
      await deleteNotification('notif_123');
      expect(mockDeleteDoc).toHaveBeenCalled();
    });
  });

  describe('getNotifications while the index is building', () => {
    test('falls back to an unordered query and sorts newest first', async () => {
      mockGetDocs.mockRejectedValueOnce({ code: 'failed-precondition' }).mockResolvedValueOnce(
        snapshotOf([
          { id: 'old', created_at: 100 },
          { id: 'new', created_at: { toMillis: () => 300 } },
          { id: 'middle', created_at: 200 },
        ])
      );

      const list = await getNotifications('u1');
      expect(list.map((n) => n.id)).toEqual(['new', 'middle', 'old']);
    });

    test('reads nothing without a user', async () => {
      expect(await getNotifications('')).toEqual([]);
      expect(mockGetDocs).not.toHaveBeenCalled();
    });
  });

  describe('subscribeToNotifications', () => {
    test("delivers the user's own notifications and returns the unsubscribe", () => {
      const unsubscribe = jest.fn();
      mockOnSnapshot.mockReturnValueOnce(unsubscribe);
      const onUpdate = jest.fn();

      expect(subscribeToNotifications('u1', onUpdate)).toBe(unsubscribe);
      expect(mockWhere).toHaveBeenCalledWith('user_id', '==', 'u1');

      mockOnSnapshot.mock.calls[0][1](snapshotOf([{ id: 'a', read: false }]));
      expect(onUpdate).toHaveBeenCalledWith([{ id: 'a', read: false }]);
    });

    test('reports listener errors instead of an empty list', () => {
      const onUpdate = jest.fn();
      const onError = jest.fn();
      subscribeToNotifications('u1', onUpdate, onError);

      const error = new Error('permission-denied');
      mockOnSnapshot.mock.calls[0][2](error);
      expect(onError).toHaveBeenCalledWith(error);
      expect(onUpdate).not.toHaveBeenCalled();
    });

    test('gives a signed-out user an empty list without listening', () => {
      const onUpdate = jest.fn();
      const unsubscribe = subscribeToNotifications('', onUpdate);
      expect(onUpdate).toHaveBeenCalledWith([]);
      expect(mockOnSnapshot).not.toHaveBeenCalled();
      expect(() => unsubscribe()).not.toThrow();
    });
  });

  describe('subscribeToUnreadCount', () => {
    test('counts only unread notifications and shows none on error', () => {
      const onCount = jest.fn();
      subscribeToUnreadCount('u1', onCount);
      expect(mockWhere).toHaveBeenCalledWith('user_id', '==', 'u1');
      expect(mockWhere).toHaveBeenCalledWith('read', '==', false);

      const [, onNext, onError] = mockOnSnapshot.mock.calls[0];
      onNext(snapshotOf([{ id: 'a' }, { id: 'b' }]));
      expect(onCount).toHaveBeenLastCalledWith(2);
      onError(new Error('unavailable'));
      expect(onCount).toHaveBeenLastCalledWith(0);
    });

    test('is zero for a signed-out user', () => {
      const onCount = jest.fn();
      subscribeToUnreadCount('', onCount)();
      expect(onCount).toHaveBeenCalledWith(0);
      expect(mockOnSnapshot).not.toHaveBeenCalled();
    });
  });

  describe('markAllNotificationsAsRead', () => {
    test('marks every unread notification in one batch', async () => {
      mockGetDocs.mockResolvedValueOnce(snapshotOf([{ id: 'a' }, { id: 'b' }]));
      await markAllNotificationsAsRead('u1');

      expect(mockBatchUpdate.mock.calls).toEqual([
        [{ id: 'a' }, { read: true }],
        [{ id: 'b' }, { read: true }],
      ]);
      expect(mockWriteBatchCommit).toHaveBeenCalledTimes(1);
    });

    test('writes nothing when everything is read or nobody is signed in', async () => {
      mockGetDocs.mockResolvedValueOnce(snapshotOf([]));
      await markAllNotificationsAsRead('u1');
      await markAllNotificationsAsRead('');
      expect(mockGetDocs).toHaveBeenCalledTimes(1);
      expect(mockWriteBatchCommit).not.toHaveBeenCalled();
    });
  });
});
