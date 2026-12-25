import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

type Storage = typeof import('../../src/utils/bibleStorage').bibleStorage;
type Safe = typeof import('../../src/utils/safeStorage').safeStorage;

let bibleStorage: Storage;
let safeStorage: Safe;

// A fresh module registry stands in for reloading the page.
function load() {
  jest.resetModules();
  safeStorage = require('../../src/utils/safeStorage').default;
  bibleStorage = require('../../src/utils/bibleStorage').default;
}

describe('bibleStorage', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    global.indexedDB = new IDBFactory();
    load();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    delete (global as any).indexedDB;
  });

  test('keeps Bible text in IndexedDB and out of localStorage', async () => {
    expect(await bibleStorage.setItem('bible_cache_1_jhn_3', 'text')).toBe(true);
    expect(await bibleStorage.getItem('bible_cache_1_jhn_3')).toBe('text');
    expect(await bibleStorage.getItem('bible_cache_1_jhn_4')).toBeNull();
    expect(await safeStorage.getAllKeys()).toEqual([]);
  });

  test('moves earlier cached passages over and leaves other values alone', async () => {
    await safeStorage.setItem('bible_cache_3034_jhn_3', 'downloaded');
    await safeStorage.setItem('bible_font_size', '18');

    expect(await bibleStorage.getItem('bible_cache_3034_jhn_3')).toBe('downloaded');
    expect(await safeStorage.getAllKeys()).toEqual(['bible_font_size']);
  });

  test('clear removes Bible text only', async () => {
    await safeStorage.setItem('bible_font_size', '18');
    await bibleStorage.setItem('bible_cache_1_jhn_3', 'text');
    await bibleStorage.clear();
    expect(await bibleStorage.getItem('bible_cache_1_jhn_3')).toBeNull();
    expect(await safeStorage.getItem('bible_font_size')).toBe('18');
  });

  test('reports a failed write', async () => {
    await bibleStorage.getItem('open');
    jest.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    expect(await bibleStorage.setItem('bible_cache_1_jhn_3', 'text')).toBe(false);
  });

  test('falls back to safeStorage without IndexedDB', async () => {
    delete (global as any).indexedDB;
    load();
    expect(await bibleStorage.setItem('bible_cache_1_jhn_3', 'text')).toBe(true);
    expect(await safeStorage.getItem('bible_cache_1_jhn_3')).toBe('text');
    expect(await bibleStorage.getItem('bible_cache_1_jhn_3')).toBe('text');
  });
});
