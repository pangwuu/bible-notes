import { loadCrossRefBook } from '../../src/assets/crossrefs';
import { CANONICAL_BOOKS, findCanonicalBook } from '../../src/constants/bibleData';

describe('canon metadata', () => {
  // 31,102 in the KJV, plus one because 3 John's last verse is counted as two, as in the ESV.
  test('has the standard totals', () => {
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(CANONICAL_BOOKS).toHaveLength(66);
    expect(sum(CANONICAL_BOOKS.map((b) => b.chapters))).toBe(1189);
    expect(sum(CANONICAL_BOOKS.flatMap((b) => [...b.versesPerChapter]))).toBe(31103);
  });

  test("no cross reference points past the end of the app's own chapters", () => {
    const outside: string[] = [];
    for (let book = 0; book < 66; book++) {
      for (const chapter of Object.values(loadCrossRefBook(book) ?? {})) {
        for (const [target, startChapter, startVerse, endChapter, endVerse] of Object.values(chapter).flat()) {
          const { name, versesPerChapter } = CANONICAL_BOOKS[target];
          if (startVerse > versesPerChapter[startChapter - 1] || endVerse > versesPerChapter[endChapter - 1]) {
            outside.push(`${name} ${startChapter}:${startVerse}-${endChapter}:${endVerse}`);
          }
        }
      }
    }
    expect(outside).toEqual([]);
  });

  test.each([
    ['Psalms', 119, 176],
    ['Psalms', 117, 2],
    ['Obadiah', 1, 21],
    ['3 John', 1, 15],
    ['1 Chronicles', 29, 30],
    ['Revelation', 22, 21],
  ])('%s %i has %i verses', (book, chapter, count) => {
    expect(findCanonicalBook(book)?.versesPerChapter[chapter - 1]).toBe(count);
  });
});
