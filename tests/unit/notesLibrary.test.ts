import { Note } from '../../src/types/note';
import {
  buildBookShelves,
  computeSpineWidth,
  filterAndSortNotes,
  formatChapterSpan,
  formatShortNoteDate,
  getSpineTitleMaxHeight,
  getTagCounts,
  parseTimestampMs,
  SPINE_CHROME_RESERVE,
} from '../../src/utils/notesLibrary';

function makeNote(overrides: Partial<Note> & { id: string }): Note {
  return {
    userId: 'user_1',
    user_id: 'user_1',
    title: undefined,
    passage: {
      display: 'Romans 8:1-11',
      books: ['Romans'],
      segments: [
        { book: 'Romans', startChapter: 8, startVerse: 1, endChapter: 8, endVerse: 11 },
      ],
    },
    lightContent: '',
    questionContent: '',
    arrowContent: '',
    content: '',
    tags: [],
    visibility: 'private',
    createdAt: 1_700_000_000_000,
    updatedAt: 1_700_000_000_000,
    created_at: 1_700_000_000_000,
    updated_at: 1_700_000_000_000,
    ...overrides,
  };
}

describe('notesLibrary', () => {
  const sampleNotes: Note[] = [
    makeNote({
      id: 'n_rom_8',
      title: 'No condemnation',
      passage: {
        display: 'Romans 8:1-4',
        books: ['Romans'],
        segments: [{ book: 'Romans', startChapter: 8, startVerse: 1, endChapter: 8, endVerse: 4 }],
      },
      sections: [{ id: 'light', title: 'Key Idea', content: 'Grace sets us free' }],
      tags: ['grace', 'identity'],
      visibility: 'friends',
      updatedAt: 5000,
    }),
    makeNote({
      id: 'n_rom_3',
      title: 'Righteousness by faith',
      passage: {
        display: 'Romans 3:21-26',
        books: ['Romans'],
        segments: [{ book: 'Romans', startChapter: 3, startVerse: 21, endChapter: 3, endVerse: 26 }],
      },
      questionContent: 'Why did the law witness to this?',
      tags: ['grace'],
      visibility: 'private',
      updatedAt: 2000,
    }),
    makeNote({
      id: 'n_gen_1',
      title: 'Creation',
      passage: {
        display: 'Genesis 1:1-5',
        books: ['Genesis'],
        segments: [{ book: 'Genesis', startChapter: 1, startVerse: 1, endChapter: 1, endVerse: 5 }],
      },
      arrowContent: 'Worship the Creator',
      tags: ['origins'],
      visibility: 'friends',
      updatedAt: 9000,
    }),
    makeNote({
      id: 'n_psa_23',
      title: 'Shepherd',
      passage: {
        display: 'Psalms 23:1-6',
        books: ['Psalms'],
        segments: [{ book: 'Psalms', startChapter: 23, startVerse: 1, endChapter: 23, endVerse: 6 }],
      },
      lightContent: 'The Lord leads beside still waters',
      tags: ['comfort', 'prayer'],
      visibility: 'private',
      updatedAt: 7000,
    }),
    makeNote({
      id: 'n_jhn_1',
      title: 'Word made flesh',
      passage: {
        display: 'John 1:1-14',
        books: ['John'],
        segments: [{ book: 'John', startChapter: 1, startVerse: 1, endChapter: 1, endVerse: 14 }],
      },
      tags: ['gospel'],
      visibility: 'friends',
      updatedAt: 4000,
    }),
  ];

  describe('buildBookShelves arrangements', () => {
    it('groups into Old Testament and New Testament shelves in canonical order', () => {
      const shelves = buildBookShelves(sampleNotes, 'testament');
      expect(shelves.map((s) => s.title)).toEqual(['Old Testament', 'New Testament']);
      expect(shelves[0].books.map((b) => b.book)).toEqual(['Genesis', 'Psalms']);
      expect(shelves[1].books.map((b) => b.book)).toEqual(['John', 'Romans']);
      expect(shelves[1].totalNotes).toBe(3);
    });

    it('groups by biblical section (genre)', () => {
      const shelves = buildBookShelves(sampleNotes, 'genre');
      expect(shelves.map((s) => s.title)).toEqual([
        'Law & History',
        'Wisdom & Prophets',
        'Gospels & Acts',
        'Epistles & Revelation',
      ]);
      expect(shelves[0].books[0].book).toBe('Genesis');
      expect(shelves[1].books[0].book).toBe('Psalms');
      expect(shelves[2].books[0].book).toBe('John');
      expect(shelves[3].books[0].book).toBe('Romans');
    });

    it('orders by most recently studied book in recent arrangement', () => {
      const shelves = buildBookShelves(sampleNotes, 'recent');
      expect(shelves).toHaveLength(1);
      expect(shelves[0].books.map((b) => b.book)).toEqual([
        'Genesis',
        'Psalms',
        'Romans',
        'John',
      ]);
    });

    it('orders by note count descending in volume arrangement', () => {
      const shelves = buildBookShelves(sampleNotes, 'volume');
      expect(shelves).toHaveLength(1);
      expect(shelves[0].books[0].book).toBe('Romans');
      expect(shelves[0].books[0].noteCount).toBe(2);
    });

    it('orders alphabetically in alphabetical arrangement', () => {
      const shelves = buildBookShelves(sampleNotes, 'alphabetical');
      expect(shelves).toHaveLength(1);
      expect(shelves[0].books.map((b) => b.book)).toEqual([
        'Genesis',
        'John',
        'Psalms',
        'Romans',
      ]);
    });

    it('handles multi-book notes and non-canonical Other fallback', () => {
      const multi = makeNote({
        id: 'n_multi',
        passage: {
          display: 'Genesis 1:1, CustomTopic 1:1',
          books: ['Genesis', 'CustomTopic'],
          segments: [{ book: 'Genesis', startChapter: 1, startVerse: 1, endChapter: 1, endVerse: 1 }],
        },
      });
      const shelves = buildBookShelves([multi], 'testament');
      expect(shelves.map((s) => s.title)).toEqual(['Old Testament', 'Other']);
    });
  });

  describe('filterAndSortNotes', () => {
    it('filters by tag and visibility', () => {
      const graceFriends = filterAndSortNotes(sampleNotes, {
        searchQuery: '',
        tag: 'grace',
        visibility: 'friends',
        sortBy: 'recent',
      });
      expect(graceFriends.length).toBeGreaterThan(0);
      expect(graceFriends.length).toBeLessThan(sampleNotes.length);
      expect(
        graceFriends.every((n) => n.tags.includes('grace') && n.visibility === 'friends')
      ).toBe(true);
    });

    it('sorts canonically across books and chapters when scoped or unscoped', () => {
      const canonicalAll = filterAndSortNotes(sampleNotes, {
        searchQuery: '',
        tag: null,
        visibility: 'all',
        sortBy: 'canonical',
      });
      expect(canonicalAll.map((n) => n.id)).toEqual([
        'n_gen_1',
        'n_psa_23',
        'n_jhn_1',
        'n_rom_3',
        'n_rom_8',
      ]);

      const romansCh3 = filterAndSortNotes(
        sampleNotes,
        { searchQuery: '', tag: null, visibility: 'all', sortBy: 'canonical' },
        { book: 'Romans', chapter: 3 }
      );
      expect(romansCh3.map((n) => n.id)).toEqual(['n_rom_3']);
    });

    it('sorts by last edited and by created date independently', () => {
      const [first, second] = sampleNotes;
      const editedLater = { ...first, createdAt: 1000, updatedAt: 9000 };
      const createdLater = { ...second, createdAt: 5000, updatedAt: 6000 };
      const order = (sortBy: 'recent' | 'created') =>
        filterAndSortNotes([createdLater, editedLater], {
          searchQuery: '',
          tag: null,
          visibility: 'all',
          sortBy,
        }).map((n) => n.id);
      expect(order('recent')).toEqual([first.id, second.id]);
      expect(order('created')).toEqual([second.id, first.id]);
    });

    it('reverses each order but keeps notes outside the canon last', () => {
      const other = { ...sampleNotes[0], id: 'n_other', passage: { display: 'Topic', books: ['Topic'], segments: [] } };
      const order = (sortBy: 'recent' | 'created' | 'canonical', sortReversed: boolean) =>
        filterAndSortNotes([...sampleNotes, other], {
          searchQuery: '',
          tag: null,
          visibility: 'all',
          sortBy,
          sortReversed,
        }).map((n) => n.id);
      expect(order('canonical', true)).toEqual([
        'n_rom_8',
        'n_rom_3',
        'n_jhn_1',
        'n_psa_23',
        'n_gen_1',
        'n_other',
      ]);
      const [a, b] = sampleNotes;
      const older = { ...a, createdAt: 1000, updatedAt: 9000 };
      const newer = { ...b, createdAt: 5000, updatedAt: 6000 };
      const pair = (sortBy: 'recent' | 'created') =>
        filterAndSortNotes([newer, older], {
          searchQuery: '',
          tag: null,
          visibility: 'all',
          sortBy,
          sortReversed: true,
        }).map((n) => n.id);
      expect(pair('recent')).toEqual([b.id, a.id]);
      expect(pair('created')).toEqual([a.id, b.id]);
    });

    it('matches search queries in dynamic section content and tags', () => {
      const res = filterAndSortNotes(sampleNotes, {
        searchQuery: 'sets us free',
        tag: null,
        visibility: 'all',
        sortBy: 'recent',
      });
      expect(res.map((n) => n.id)).toEqual(['n_rom_8']);
    });
  });

  describe('dates, spans, tags, and spine geometry', () => {
    it('parses Firestore Timestamp, seconds object, ISO string, and numbers', () => {
      expect(parseTimestampMs({ toMillis: () => 12345 })).toBe(12345);
      expect(parseTimestampMs({ seconds: 42 })).toBe(42000);
      expect(parseTimestampMs('2026-01-15T12:00:00Z')).toBe(Date.parse('2026-01-15T12:00:00Z'));
      expect(parseTimestampMs(999)).toBe(999);
      expect(parseTimestampMs(undefined)).toBe(0);
    });

    it('formats relative and short calendar dates accurately', () => {
      const now = new Date(2026, 11, 17, 15, 0, 0).getTime();
      expect(formatShortNoteDate(new Date(2026, 11, 17, 9, 0, 0).getTime(), now)).toBe('Today');
      expect(formatShortNoteDate(new Date(2026, 11, 16, 22, 0, 0).getTime(), now)).toBe('Yesterday');
      expect(formatShortNoteDate(new Date(2026, 11, 14, 10, 0, 0).getTime(), now)).toBe('3d ago');
      expect(formatShortNoteDate(new Date(2026, 11, 3, 10, 0, 0).getTime(), now)).toBe('Dec 3');
      expect(formatShortNoteDate(new Date(2025, 10, 22, 10, 0, 0).getTime(), now)).toBe('Nov 2025');
      expect(formatShortNoteDate(null, now)).toBe('');
    });

    it('grows spine widths quickly at first, then slowly up to the cap', () => {
      expect([1, 2, 5, 20, 100, 200].map(computeSpineWidth)).toEqual([44, 49, 55, 64, 75, 80]);
    });

    it('clamps spine widths and title interior height reserves', () => {
      expect(computeSpineWidth(0)).toBe(44);
      expect(computeSpineWidth(1000)).toBe(80);
      expect(getSpineTitleMaxHeight(136)).toBe(136 - SPINE_CHROME_RESERVE);
    });

    it('formats chapter spans and aggregates tag counts', () => {
      expect(formatChapterSpan([8])).toBe('Ch. 8');
      expect(formatChapterSpan([3, 5, 8])).toBe('Ch. 3, 5, 8');
      expect(formatChapterSpan([1, 3, 5, 12])).toBe('Ch. 1–12');
      expect(getTagCounts(sampleNotes)[0]).toEqual(['grace', 2]);
    });
  });
});
