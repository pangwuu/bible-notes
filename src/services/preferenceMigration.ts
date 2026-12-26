/**
 * Verse numbers, verse layout and the dashboard and Notes tab choices used to be saved on
 * the device only. This uploads them once, so choices made before they synced aren't lost.
 */

import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from './firebase';
import safeStorage from '../utils/safeStorage';
import { preferencesClaimed, SYNCED_PREFERENCES } from '../state/preferences';

const doneKey = (uid: string) => `preferences_uploaded:${uid}`;

/**
 * Only fills in settings the profile doesn't have, and checks that against the server in
 * a transaction: the cached profile can be older than a choice made on another device.
 * Rejects when offline, so it is tried again at the next launch.
 */
export async function uploadDevicePreferences(uid: string): Promise<void> {
  // Another account's leftover choices must be cleared before anything is uploaded.
  await preferencesClaimed();
  if (await safeStorage.getItem(doneKey(uid))) return;

  const saved: Record<string, unknown> = {};
  for (const pref of SYNCED_PREFERENCES) {
    const raw = await safeStorage.getItem(pref.storageKey);
    const value = raw === null ? undefined : pref.parse(raw);
    if (value !== undefined) saved[pref.field!] = value;
  }

  if (Object.keys(saved).length > 0) {
    const ref = doc(db, 'users', uid);
    await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new Error('Profile not created yet');
      const settings = snap.data().settings ?? {};
      const missing = Object.entries(saved).filter(([field]) => settings[field] === undefined);
      if (missing.length === 0) return;
      transaction.update(ref, {
        ...Object.fromEntries(missing.map(([field, value]) => [`settings.${field}`, value])),
        updated_at: serverTimestamp(),
      });
    });
  }
  await safeStorage.setItem(doneKey(uid), 'true');
}
