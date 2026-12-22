import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useDownloadTranslation } from '../../src/hooks/useDownloadTranslation';
import { fetchChapterFromFirestore } from '../../src/services/firestoreBibleService';
import { buildBibleCacheKey } from '../../src/services/bibleService';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('../../src/services/firebase', () => ({ db: {}, auth: {} }));
jest.mock('../../src/services/firestoreBibleService', () => ({
  ...jest.requireActual('../../src/services/firestoreBibleService'),
  fetchChapterFromFirestore: jest.fn(),
}));

const fetchChapter = fetchChapterFromFirestore as jest.Mock;
const oneVerse = [{ verseNumber: 1, text: 'In the beginning' }];

describe('useDownloadTranslation', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
    fetchChapter.mockReset().mockResolvedValue(oneVerse);
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  const download = async () => {
    const { result } = await renderHook(() => useDownloadTranslation());
    await act(async () => {
      await result.current.downloadTranslation('BSB');
    });
    return result;
  };

  test('stores every chapter where the reader looks for it', async () => {
    const result = await download();

    expect(fetchChapter).toHaveBeenCalledTimes(1189);
    expect(result.current.progress.BSB).toMatchObject({ status: 'completed', percent: 100 });
    expect(result.current.isDownloading).toBe(false);

    const stored = await AsyncStorage.getItem(buildBibleCacheKey('BSB', 'Genesis 1'));
    expect(JSON.parse(stored!)).toMatchObject({ verses: oneVerse, source: 'firestore', cached: true });
  });

  test('reports missing chapters instead of claiming the download is complete', async () => {
    fetchChapter.mockImplementation(async (_translation, book, chapter) => {
      if (book === 'Jude' || (book === 'John' && chapter === 3)) throw new Error('unavailable');
      return oneVerse;
    });
    const result = await download();

    expect(result.current.progress.BSB).toMatchObject({ status: 'error', completedChapters: 1187 });
    expect(result.current.progress.BSB.error).toContain('2 of 1189 chapters');
    expect(await AsyncStorage.getItem(buildBibleCacheKey('BSB', 'Revelation 22'))).not.toBeNull();
    expect(result.current.isDownloading).toBe(false);
  });

  test('a chapter the device has no room for counts as missing', async () => {
    const setItem = AsyncStorage.setItem as jest.Mock;
    const store = setItem.getMockImplementation()!;
    const fullKey = buildBibleCacheKey('BSB', 'Revelation 22');
    setItem.mockImplementation(async (key: string, value: string) => {
      if (key === fullKey) throw new Error('QuotaExceededError');
      return store(key, value);
    });
    try {
      const result = await download();
      expect(result.current.progress.BSB).toMatchObject({ status: 'error', completedChapters: 1188 });
    } finally {
      setItem.mockImplementation(store);
    }
  });

  test('ignores a second download while one is running', async () => {
    let release: (verses: typeof oneVerse) => void = () => {};
    fetchChapter.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const { result } = await renderHook(() => useDownloadTranslation());

    let running: Promise<void>;
    await act(async () => {
      running = result.current.downloadTranslation('BSB');
    });
    expect(result.current.activeDownload).toBe('BSB');

    await act(async () => result.current.downloadTranslation('KJV'));
    expect(fetchChapter).toHaveBeenCalledTimes(1);

    await act(async () => {
      release(oneVerse);
      await running;
    });
    expect(result.current.activeDownload).toBeNull();
  });
});
