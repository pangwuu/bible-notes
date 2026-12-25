import { renderHook, act } from '@testing-library/react-native';
import { useDownloadTranslation } from '../../src/hooks/useDownloadTranslation';
import { fetchChapterFromFirestore } from '../../src/services/firestoreBibleService';
import { fetchPassageText, type VerseSegment } from '../../src/services/bibleService';
import { OFFLINE_FIRESTORE_TRANSLATIONS } from '../../src/constants/bibleVersions';
import { CANONICAL_BOOKS } from '../../src/constants/bibleData';
import { createPassageReference } from '../../src/utils/passageParser';
import safeStorage from '../../src/utils/safeStorage';
import bibleStorage from '../../src/utils/bibleStorage';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('../../src/services/firestoreBibleService', () => ({
  ...jest.requireActual('../../src/services/firestoreBibleService'),
  fetchChapterFromFirestore: jest.fn(),
}));

const mockFetchChapter = fetchChapterFromFirestore as jest.Mock;
const originalFetch = global.fetch;

const seededChapter = async (_translation: string, bookName: string, chapter: number) => {
  const count = CANONICAL_BOOKS.find((b) => b.name === bookName)!.versesPerChapter[chapter - 1];
  return Array.from({ length: count }, (_, i) => ({
    verseNumber: i + 1,
    text: `${bookName} ${chapter}:${i + 1}`,
  }));
};

const segment = (book: string, startChapter: number, startVerse: number, endChapter: number, endVerse: number) => ({
  book,
  startChapter,
  startVerse,
  endChapter,
  endVerse,
});

async function download(code: 'BSB' | 'KJV') {
  const { result } = await renderHook(() => useDownloadTranslation());
  await act(async () => {
    await result.current.downloadTranslation(code);
  });
  return result.current.progress[code];
}

describe('useDownloadTranslation', () => {
  beforeEach(async () => {
    await safeStorage.clear();
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockFetchChapter.mockReset().mockImplementation(seededChapter);
    global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
  });

  afterEach(() => {
    jest.restoreAllMocks();
    global.fetch = originalFetch;
  });

  test('reads KJV from Firestore, not YouVersion, and caches the whole chapter', async () => {
    const first = await fetchPassageText('Jude 1:3-4', { translation: 'KJV' });
    expect(first).toMatchObject({ source: 'firestore', cached: false, attribution: 'King James Version' });
    expect(first.verses.map((v) => v.text)).toEqual(['Jude 1:3', 'Jude 1:4']);
    expect(global.fetch).not.toHaveBeenCalled();

    const second = await fetchPassageText('Jude 1:10', { translation: 'KJV' });
    expect(second).toMatchObject({ cached: true, text: 'Jude 1:10' });
    expect(mockFetchChapter).toHaveBeenCalledTimes(1);
  });

  test('reports an error when a KJV chapter is not in Firestore', async () => {
    mockFetchChapter.mockRejectedValue(new Error('Chapter not found'));
    const res = await fetchPassageText('John 3:16', { translation: 'KJV' });
    expect(res).toMatchObject({ verses: [], source: 'firestore', error: 'Chapter not found' });
  });

  describe.each(OFFLINE_FIRESTORE_TRANSLATIONS.map((t) => t.code))('downloaded %s read offline', (code) => {
    beforeEach(async () => {
      expect(await download(code)).toMatchObject({ status: 'completed' });
    });

    test('serves every whole chapter', async () => {
      for (const book of CANONICAL_BOOKS) {
        for (let ch = 1; ch <= book.chapters; ch++) {
          const count = book.versesPerChapter[ch - 1];
          const passage = createPassageReference([segment(book.name, ch, 1, ch, count)]);
          const res = await fetchPassageText(passage, { translation: code });
          expect([book.name, ch, res.error, res.verses.length]).toEqual([book.name, ch, undefined, count]);
        }
      }
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test.each([
      ['John 3:16', ['John 3:16']],
      ['John 3:16-18', ['John 3:16', 'John 3:17', 'John 3:18']],
      ['John 3:36-4:2', ['John 3:36', 'John 4:1', 'John 4:2']],
      ['Song of Solomon 2:1-2', ['Song of Solomon 2:1', 'Song of Solomon 2:2']],
      ['1 John 1:9', ['1 John 1:9']],
    ])('serves the query %s', async (query, expected) => {
      const res = await fetchPassageText(query, { translation: code });
      expect(res.verses.map((v) => v.text)).toEqual(expected);
      expect(res.text).toBe(expected.join(' '));
      expect(res.cached).toBe(true);
      expect(global.fetch).not.toHaveBeenCalled();
    });

    test('serves single, cross-chapter and compound passage references', async () => {
      const single = await fetchPassageText(createPassageReference([segment('John', 3, 16, 3, 18)]), {
        translation: code,
      });
      expect(single.verses.map((v) => v.verseNumber)).toEqual([16, 17, 18]);

      const compound = await fetchPassageText(
        createPassageReference([segment('John', 3, 35, 4, 2), segment('Romans', 8, 1, 8, 2)]),
        { translation: code }
      );
      expect(compound.sections!.map((s) => s.verses.map((v) => v.text))).toEqual([
        ['John 3:35', 'John 3:36'],
        ['John 4:1', 'John 4:2'],
        ['Romans 8:1', 'Romans 8:2'],
      ]);
    });

    test('still serves the download when a forced refresh fails', async () => {
      mockFetchChapter.mockRejectedValue(new Error('offline'));
      const res = await fetchPassageText('John 3:16', { translation: code, forceRefresh: true });
      expect(res.error).toBeUndefined();
      expect(res.text).toBe('John 3:16');
    });
  });

  test('a range is not served when one of its chapters is missing', async () => {
    mockFetchChapter.mockImplementation(async (t: string, book: string, ch: number) => {
      if (book === 'John' && ch === 4) throw new Error('not found');
      return seededChapter(t, book, ch);
    });
    await download('BSB');

    const res = await fetchPassageText('John 3:36-4:2', { translation: 'BSB' });
    expect(res.verses).toEqual([]);
    expect(res.error).toBeTruthy();
  });

  test('reports an incomplete download instead of claiming success', async () => {
    mockFetchChapter.mockImplementation(async (t: string, book: string, ch: number) => {
      if (book !== 'Luke') throw new Error('not found');
      return seededChapter(t, book, ch);
    });

    const progress = await download('BSB');
    expect(progress.status).toBe('error');
    expect(progress.error).toContain('24 of 1189');
  });

  test('stops with an error when device storage is full', async () => {
    let writes = 0;
    jest.spyOn(bibleStorage, 'setItem').mockImplementation(async () => ++writes <= 10);

    const progress = await download('BSB');
    expect(progress.status).toBe('error');
    expect(progress.error).toContain('10 of 1189');
    expect(mockFetchChapter).toHaveBeenCalledTimes(11);
  });

  test('ignores a second download while one is running', async () => {
    let release: (verses: VerseSegment[]) => void = () => {};
    mockFetchChapter.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    const { result } = await renderHook(() => useDownloadTranslation());

    let running: Promise<void>;
    await act(async () => {
      running = result.current.downloadTranslation('BSB');
    });
    expect(result.current.activeDownload).toBe('BSB');

    await act(async () => result.current.downloadTranslation('KJV'));
    expect(mockFetchChapter).toHaveBeenCalledTimes(1);

    await act(async () => {
      release([{ verseNumber: 1, text: 'In the beginning' }]);
      await running;
    });
    expect(result.current.activeDownload).toBeNull();
  });
});
