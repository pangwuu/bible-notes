/** Saves stranded under pending_offline_save_* by earlier versions become drafts. */

import safeStorage from '../../src/utils/safeStorage';
import { recoverPendingSaves } from '../../src/services/pendingSaveRecovery';
import {
  draftKeyForNote,
  listNewNoteDrafts,
  loadDraft,
  saveDraft,
} from '../../src/services/noteDraftStore';

const mockGetDoc = jest.fn();
jest.mock('firebase/firestore', () => ({
  doc: (...args: any[]) => ({ id: args[2] }),
  getDoc: (...args: any[]) => mockGetDoc(...args),
}));
jest.mock('../../src/services/firebase', () => ({ db: {} }));

const UID = 'user_1';
const PENDING = 'pending_offline_save_n1';

const passage = {
  display: 'John 3:16',
  books: ['John'],
  segments: [{ book: 'John', start_chapter: 3, start_verse: 16, end_chapter: 3, end_verse: 16 }],
};
const fields = (title: string, content: string) => ({
  title,
  passage,
  template_id: 'swedish',
  sections: [{ id: 'light', title: 'Key Idea', content }],
  tags: ['grace'],
  visibility: 'private',
  updated_at: { _methodName: 'serverTimestamp' },
});
const onServer = (data: any) => mockGetDoc.mockResolvedValue({ exists: () => true, data: () => data });
const failRead = (code: string) => mockGetDoc.mockRejectedValue(Object.assign(new Error(code), { code }));
const setPending = (data: any) => safeStorage.setItem(PENDING, JSON.stringify(data));

describe('recoverPendingSaves', () => {
  beforeAll(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  beforeEach(async () => {
    mockGetDoc.mockReset();
    await safeStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('a create that never reached the server becomes an unfinished new note', async () => {
    failRead('permission-denied');
    await setPending({ ...fields('Lost', 'Lost words'), id: 'n1', user_id: UID });

    expect(await recoverPendingSaves(UID)).toBe(true);

    const [draft] = await listNewNoteDrafts(UID);
    expect(draft.payload).toMatchObject({ title: 'Lost', templateId: 'swedish', tags: ['grace'], visibility: 'private' });
    expect(draft.payload.sections[0].content).toBe('Lost words');
    expect(draft.payload.passage?.segments[0]).toMatchObject({ book: 'John', startChapter: 3, startVerse: 16 });
    expect(await safeStorage.getItem(PENDING)).toBeNull();
  });

  test('an edit of a note that never reached the server finds its owner in the note cache', async () => {
    failRead('permission-denied');
    await setPending(fields('Lost', 'Later words'));
    await safeStorage.setItem('note_n1', JSON.stringify({ id: 'n1', userId: UID }));

    expect(await recoverPendingSaves(UID)).toBe(true);
    expect((await listNewNoteDrafts(UID))[0].payload.sections[0].content).toBe('Later words');
  });

  test('an update becomes a draft of that note, marked so the editor asks which version to keep', async () => {
    onServer({ ...fields('Server', 'Server words'), user_id: UID, updated_at: 5000 });
    await setPending({ ...fields('', 'Unsent words'), title: { _methodName: 'deleteField' } });

    expect(await recoverPendingSaves(UID)).toBe(true);

    const draft = await loadDraft(draftKeyForNote(UID, 'n1'));
    expect(draft).toMatchObject({ noteId: 'n1', lastKnownServerAt: 0 });
    expect(draft?.payload.title).toBe('');
    expect(draft?.payload.sections[0].content).toBe('Unsent words');
    expect(await safeStorage.getItem(PENDING)).toBeNull();
  });

  test('an update the server already has is dropped without a draft', async () => {
    onServer({ ...fields('Same', 'Same words'), user_id: UID, updated_at: 5000 });
    await setPending(fields('Same', 'Same words'));

    expect(await recoverPendingSaves(UID)).toBe(false);
    expect(await loadDraft(draftKeyForNote(UID, 'n1'))).toBeNull();
    expect(await safeStorage.getItem(PENDING)).toBeNull();
  });

  test('a newer editor draft is not overwritten', async () => {
    onServer({ ...fields('Server', 'Server words'), user_id: UID });
    await setPending(fields('Old', 'Old words'));
    const key = draftKeyForNote(UID, 'n1');
    await saveDraft({
      key,
      noteId: 'n1',
      savedAt: Date.now(),
      payload: { title: 'Newer', passage: null, templateId: '', sections: [], tags: [], visibility: 'private' },
    });

    expect(await recoverPendingSaves(UID)).toBe(false);
    expect((await loadDraft(key))?.payload.title).toBe('Newer');
  });

  test('entries stay put when offline, or when another account owns them', async () => {
    failRead('unavailable');
    await setPending({ ...fields('Lost', 'Lost words'), user_id: UID });
    expect(await recoverPendingSaves(UID)).toBe(false);
    expect(await safeStorage.getItem(PENDING)).not.toBeNull();

    failRead('permission-denied');
    expect(await recoverPendingSaves('someone_else')).toBe(false);
    expect(await safeStorage.getItem(PENDING)).not.toBeNull();
    expect(await listNewNoteDrafts('someone_else')).toEqual([]);
  });

  test('the entry is kept when the draft could not be written', async () => {
    failRead('permission-denied');
    await setPending({ ...fields('Lost', 'Lost words'), user_id: UID });
    jest.spyOn(safeStorage, 'setItem').mockResolvedValue(undefined);

    expect(await recoverPendingSaves(UID)).toBe(false);
    expect(await safeStorage.getItem(PENDING)).not.toBeNull();
  });
});
