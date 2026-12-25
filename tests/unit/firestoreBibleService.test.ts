import {
  FIRESTORE_BOOK_ABBREVIATIONS,
  buildFirestoreChapterDocId,
  fetchChapterFromFirestore,
  getFirestoreBookAbbr,
} from '../../src/services/firestoreBibleService';
import { CANONICAL_BOOKS } from '../../src/constants/bibleData';

const mockChapters: Record<string, unknown> = {};

jest.mock('../../src/services/firebase', () => ({ db: {} }));
jest.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  getDoc: async (path: string) => ({
    exists: () => path in mockChapters,
    data: () => mockChapters[path],
  }),
}));

describe('firestoreBibleService', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockChapters)) delete mockChapters[key];
  });

  test('gives every book its own document key', () => {
    const keys = CANONICAL_BOOKS.map((b) => getFirestoreBookAbbr(b.name));
    expect(keys).toEqual([...FIRESTORE_BOOK_ABBREVIATIONS]);
    expect(new Set(keys).size).toBe(66);
  });

  test.each([
    ['John', 3, 'JHN_3'],
    ['1 John', 1, '1JN_1'],
    ['Philippians', 4, 'PHP_4'],
    ['Philemon', 1, 'PHM_1'],
    ['Rom', 8, 'ROM_8'],
  ])('%s %i is stored as %s', (book, chapter, id) => {
    expect(buildFirestoreChapterDocId(book, chapter)).toBe(id);
  });

  test('tidies verse text and headings, and numbers verses that lack a number', async () => {
    mockChapters['bibles/KJV/chapters/JHN_3'] = {
      verses: [{ text: ' First ', heading: ' Title ' }, { verseNumber: 2 }],
    };
    expect(await fetchChapterFromFirestore('KJV', 'John', 3)).toEqual([
      { verseNumber: 1, text: 'First', heading: 'Title' },
      { verseNumber: 2, text: '', heading: undefined },
    ]);
  });

  test('a missing chapter is an error, not an empty chapter', async () => {
    await expect(fetchChapterFromFirestore('BSB', 'John', 3)).rejects.toThrow('JHN_3');
  });
});
