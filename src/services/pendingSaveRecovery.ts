/**
 * Recovers writing stranded by earlier app versions.
 *
 * When Firestore rejected a save, those versions stored the payload under
 * `pending_offline_save_{noteId}`, never sent it, and deleted the editor's draft.
 * That key can be the only copy, so it becomes a normal draft the user can review.
 * Nothing is sent automatically: the entries carry no usable date, so one may be
 * older than what is on the server now.
 */

import { doc, getDoc } from 'firebase/firestore';
import safeStorage from '../utils/safeStorage';
import { db } from './firebase';
import { noteDocumentToNote } from '../types/note';
import {
  NoteDraftPayload,
  draftKeyForNote,
  loadDraft,
  recoveredDraftKey,
  saveDraft,
} from './noteDraftStore';

const PENDING_PREFIX = 'pending_offline_save_';

function parseObject(raw: string | null): Record<string, any> | null {
  try {
    const parsed = JSON.parse(raw || 'null');
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function toDraftPayload(data: Record<string, any>, noteId: string): NoteDraftPayload {
  // A cleared title was stored as a serialized deleteField() object, not a string.
  const title = typeof data.title === 'string' ? data.title : '';
  const note = noteDocumentToNote({ ...data, title }, noteId);
  return {
    title,
    passage: note.passage,
    templateId: data.template_id || data.templateId || '',
    sections: note.sections || [],
    tags: note.tags,
    visibility: note.visibility,
  };
}

/** The server's copy, or null when there is no such note this user can read. */
async function readServerNote(noteId: string): Promise<Record<string, any> | null> {
  try {
    const snap = await getDoc(doc(db, 'notes', noteId));
    return snap.exists() ? snap.data() : null;
  } catch (err: any) {
    // firestore.rules reads resource.data, so a note that doesn't exist is denied.
    if (err?.code === 'permission-denied') return null;
    throw err;
  }
}

/** Returns true if a draft was created. Throws if the server can't be reached. */
async function recoverOne(uid: string, pendingKey: string): Promise<boolean> {
  const noteId = pendingKey.slice(PENDING_PREFIX.length);
  const pending = parseObject(await safeStorage.getItem(pendingKey));
  if (!pending) return false;

  const server = await readServerNote(noteId);
  const base = server ?? parseObject(await safeStorage.getItem(`note_${noteId}`)) ?? {};
  // Another account on this device may own it. Leave it for them.
  const owner = pending.user_id || base.user_id || base.userId;
  if (owner !== uid) return false;

  const payload = toDraftPayload({ ...base, ...pending }, noteId);
  if (server && JSON.stringify(payload) === JSON.stringify(toDraftPayload(server, noteId))) {
    await safeStorage.removeItem(pendingKey);
    return false;
  }

  const key = server ? draftKeyForNote(uid, noteId) : recoveredDraftKey(uid, noteId);
  const alreadyDrafted = Boolean(await loadDraft(key));
  if (!alreadyDrafted) {
    await saveDraft({
      key,
      noteId: server ? noteId : undefined,
      payload,
      savedAt: Date.now(),
      // Older than any server copy, so the editor asks which version to keep.
      lastKnownServerAt: server ? 0 : undefined,
    });
    // safeStorage hides failed writes, so check before removing the only copy.
    if (!(await loadDraft(key))) return false;
  }
  await safeStorage.removeItem(pendingKey);
  return !alreadyDrafted;
}

async function recoverAll(uid: string): Promise<boolean> {
  const keys = (await safeStorage.getAllKeys()).filter((key) => key.startsWith(PENDING_PREFIX));
  const results = await Promise.all(
    keys.map((key) => recoverOne(uid, key).catch(() => false))
  );
  return results.some(Boolean);
}

const inFlight = new Map<string, Promise<boolean>>();

/**
 * Turns this user's stranded saves into drafts, and resolves to whether any were
 * created. Entries that can't be checked yet (offline) stay for the next launch.
 */
export function recoverPendingSaves(uid: string): Promise<boolean> {
  let run = inFlight.get(uid);
  if (!run) {
    run = recoverAll(uid)
      .catch(() => false)
      .finally(() => inFlight.delete(uid));
    inFlight.set(uid, run);
  }
  return run;
}
