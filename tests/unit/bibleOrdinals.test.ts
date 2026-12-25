import { loadCrossRefBook } from '../../src/assets/crossrefs';
import { CANONICAL_BOOKS, TOTAL_CANONICAL_VERSES } from '../../src/constants/bibleData';
import {
  checkRangeOverlap,
  formatPassageSummary,
  getBookMetadata,
  getChapterVerseCount,
  isValidOrdinal,
  ordinalToReference,
  referenceToOrdinals,
} from '../../src/utils/bibleOrdinals';

describe('canon metadata', () => {
  // 31,102 in the KJV, plus one because 3 John's last verse is counted as two, as in the ESV.
  test('has the standard totals', () => {
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    expect(CANONICAL_BOOKS).toHaveLength(66);
    expect(sum(CANONICAL_BOOKS.map((b) => b.chapters))).toBe(1189);
    expect(sum(CANONICAL_BOOKS.flatMap((b) => [...b.versesPerChapter]))).toBe(31103);
    expect(TOTAL_CANONICAL_VERSES).toBe(31103);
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
    expect(getChapterVerseCount(book, chapter)).toBe(count);
  });

  test('rejects unknown books and chapters', () => {
    expect(() => getChapterVerseCount('Tobit', 1)).toThrow('Unknown book');
    expect(() => getChapterVerseCount('Jude', 2)).toThrow('Invalid chapter');
    expect(getBookMetadata('Tobit')).toBeUndefined();
    expect(getBookMetadata('Rom')?.name).toBe('Romans');
  });
});

describe('ordinals', () => {
  test.each([
    ['Genesis', 1, 1, 1],
    ['Genesis', 50, 26, 1533],
    ['Exodus', 1, 1, 1534],
    ['Malachi', 4, 6, 23145],
    ['Matthew', 1, 1, 23146],
    ['Revelation', 22, 21, 31103],
  ])('%s %i:%i is %i', (book, chapter, verse, ordinal) => {
    expect(referenceToOrdinals(book, chapter, verse, chapter, verse)).toEqual([ordinal, ordinal]);
    expect(ordinalToReference(ordinal)).toEqual({ book, chapter, verse });
  });

  test('every verse in the canon converts to its own ordinal and back', () => {
    const broken: number[] = [];
    for (let ordinal = 1; ordinal <= TOTAL_CANONICAL_VERSES; ordinal++) {
      const { book, chapter, verse } = ordinalToReference(ordinal);
      if (referenceToOrdinals(book, chapter, verse, chapter, verse)[0] !== ordinal) broken.push(ordinal);
    }
    expect(broken).toEqual([]);
  });

  test('a range across chapters counts the verses between', () => {
    const [start, end] = referenceToOrdinals('Romans', 7, 25, 8, 2);
    expect(end - start).toBe(2);
  });

  test.each<[string, [string, number, number, number, number]]>([
    ['unknown book', ['Enoch', 1, 1, 1, 1]],
    ['chapter 0', ['Romans', 0, 1, 1, 1]],
    ['chapter past the end', ['Romans', 17, 1, 17, 1]],
    ['end chapter before start', ['Romans', 8, 1, 7, 1]],
    ['end chapter past the end', ['Romans', 16, 1, 17, 1]],
    ['verse 0', ['Romans', 8, 0, 8, 1]],
    ['end verse before start', ['Romans', 8, 5, 8, 4]],
    ['verse past the end', ['Romans', 8, 1, 8, 40]],
  ])('rejects %s', (_label, args) => {
    expect(() => referenceToOrdinals(...args)).toThrow();
  });

  test.each([0, -1, 1.5, NaN, 31104])('%p is not an ordinal', (value) => {
    expect(isValidOrdinal(value)).toBe(false);
    expect(() => ordinalToReference(value)).toThrow('out of bounds');
  });

  test('both ends of the canon are ordinals', () => {
    expect([1, 31103].every(isValidOrdinal)).toBe(true);
  });
});

describe('checkRangeOverlap', () => {
  test.each<[string, [number, number], [number, number], [number, number] | undefined]>([
    ['sharing one verse', [10, 20], [20, 30], [20, 20]],
    ['adjacent', [10, 20], [21, 30], undefined],
    ['nested', [1, 31103], [500, 600], [500, 600]],
    ['identical', [5, 9], [5, 9], [5, 9]],
  ])('%s', (_label, a, b, overlapRange) => {
    const expected = overlapRange ? { overlaps: true, overlapRange } : { overlaps: false };
    expect(checkRangeOverlap(a, b)).toEqual(expected);
    expect(checkRangeOverlap(b, a)).toEqual(expected);
  });

  test('rejects malformed ranges', () => {
    expect(() => checkRangeOverlap([9, 5], [1, 2])).toThrow('Invalid range');
    expect(() => checkRangeOverlap([1] as any, [1, 2])).toThrow('tuples');
    expect(() => checkRangeOverlap(['1', 2] as any, [1, 2])).toThrow('numbers');
  });
});

test.each<[string, [string, number, number, number, number]]>([
  ['John 3:16', ['John', 3, 16, 3, 16]],
  ['Romans 8:1–11', ['Rom', 8, 1, 8, 11]],
  ['Romans 7:25–8:2', ['Romans', 7, 25, 8, 2]],
])('formats %s', (label, args) => {
  expect(formatPassageSummary(...args)).toBe(label);
});
