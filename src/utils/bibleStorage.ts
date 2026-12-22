/**
 * Storage for Bible text (`bible_cache_*` entries).
 *
 * On web this is IndexedDB: a full translation is ~5M characters, which is the
 * whole localStorage quota for a site, so Bibles there would crowd out settings
 * and drafts. Native platforms, and browsers where IndexedDB cannot be opened,
 * use safeStorage (AsyncStorage).
 */

import safeStorage from './safeStorage';

export const BIBLE_CACHE_PREFIX = 'bible_cache_';

const DB_NAME = 'bible-notes-bibles';
const STORE = 'passages';

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const db = request.result;
      // Browsers can close the connection themselves; reopen on the next call.
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  });
}

/** Runs one operation and resolves once its transaction has committed. */
function run<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T> | void
): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = operation(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request ? request.result : undefined);
    tx.onabort = () => reject(tx.error);
    tx.onerror = () => reject(tx.error);
  });
}

async function legacyKeys(): Promise<string[]> {
  return (await safeStorage.getAllKeys()).filter((k) => k.startsWith(BIBLE_CACHE_PREFIX));
}

/**
 * Moves passages cached by earlier versions out of localStorage. They are only
 * removed there after the IndexedDB transaction has committed.
 */
async function migrateLegacyEntries(db: IDBDatabase): Promise<void> {
  const keys = await legacyKeys();
  if (keys.length === 0) return;
  const entries = await Promise.all(keys.map(async (k) => [k, await safeStorage.getItem(k)] as const));
  await run(db, 'readwrite', (store) => {
    for (const [key, value] of entries) {
      if (value !== null) store.put(value, key);
    }
  });
  await Promise.all(keys.map((k) => safeStorage.removeItem(k)));
}

function getDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  dbPromise ??= openDatabase().then(
    async (db) => {
      await migrateLegacyEntries(db).catch((err) =>
        console.warn('[BibleStorage] Could not move cached passages to IndexedDB:', err)
      );
      return db;
    },
    (err) => {
      console.warn('[BibleStorage] IndexedDB is unavailable, using AsyncStorage:', err);
      return null;
    }
  );
  return dbPromise;
}

export const bibleStorage = {
  async getItem(key: string): Promise<string | null> {
    const db = await getDatabase();
    if (!db) return safeStorage.getItem(key);
    try {
      return (await run<string | undefined>(db, 'readonly', (store) => store.get(key))) ?? null;
    } catch (err) {
      console.warn(`[BibleStorage] Could not read "${key}":`, err);
      return null;
    }
  },

  /** Resolves to false when the value was not persisted, e.g. the quota is full. */
  async setItem(key: string, value: string): Promise<boolean> {
    const db = await getDatabase();
    if (!db) return safeStorage.setItem(key, value);
    try {
      await run(db, 'readwrite', (store) => store.put(value, key));
      return true;
    } catch (err) {
      console.warn(`[BibleStorage] Could not save "${key}":`, err);
      return false;
    }
  },

  /** Removes all Bible text and leaves every other stored value alone. */
  async clear(): Promise<void> {
    const db = await getDatabase();
    if (db) await run(db, 'readwrite', (store) => store.clear());
    await Promise.all((await legacyKeys()).map((k) => safeStorage.removeItem(k)));
  },
};

export default bibleStorage;
