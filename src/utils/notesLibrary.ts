/**
 * Notes Library Domain Utilities
 * Pure filtering, canonical/recency sorting, shelf arrangement grouping,
 * and clothbound spine geometry helpers for the Notes Browser screen.
 */

import { CANONICAL_BOOKS, findCanonicalBook } from '../constants/bibleData';
import { Note } from '../types/note';

export type ShelfArrangement =
  | 'testament'
  | 'genre'
  | 'recent'
  | 'volume'
  | 'alphabetical';

export type BooksDisplayMode = 'shelf' | 'list';
export type SpineTextDirection = 'down' | 'up';
/** `recent` means last edited; the id predates `created` and is kept because it is persisted on devices. */
export type NotesSortMode = 'recent' | 'created' | 'canonical';
export type VisibilityFilter = 'all' | 'friends' | 'private';

/** What the Notes Browser is currently showing. Split views show books and notes side by side. */
export type NotesView =
  | 'shelf'
  | 'bookList'
  | 'noteList'
  | 'tagDirectory'
  | 'splitShelf'
  | 'splitBookList';

export type NotesViewSetting =
  | 'sort'
  | 'arrangement'
  | 'spineDirection'
  | 'visibility'
  | 'tag';

/** Settings that visibly change each view. The filter sheet offers only these. */
export const SETTINGS_BY_VIEW: Record<NotesView, readonly NotesViewSetting[]> = {
  shelf: ['arrangement', 'spineDirection', 'visibility', 'tag'],
  bookList: ['arrangement', 'visibility', 'tag'],
  noteList: ['sort', 'visibility', 'tag'],
  tagDirectory: [],
  splitShelf: ['sort', 'arrangement', 'spineDirection', 'visibility', 'tag'],
  splitBookList: ['sort', 'arrangement', 'visibility', 'tag'],
};

export type BookGenre =
  | 'Law & History'
  | 'Wisdom & Prophets'
  | 'Gospels & Acts'
  | 'Epistles & Revelation'
  | 'Other';

export interface NotesFilterState {
  searchQuery: string;
  tag: string | null;
  visibility: VisibilityFilter;
  sortBy: NotesSortMode;
  /** Flips the default direction (newest first, or first to last in the Bible). */
  sortReversed?: boolean;
}

export interface BookLibraryEntry {
  book: string;
  testament: 'OT' | 'NT' | 'Other';
  canonicalOrder: number;
  genre: BookGenre;
  notes: Note[];
  noteCount: number;
  chapters: number[];
  sectionsPresent: Array<'light' | 'question' | 'arrow'>;
  primarySection: 'light' | 'question' | 'arrow';
  latestUpdatedMs: number;
  spineColor: string;
  spineHeight: number;
  spineWidth: number;
}

export interface BookShelfGroup {
  id: string;
  title: string;
  books: BookLibraryEntry[];
  totalNotes: number;
}

export const SHELF_ARRANGEMENT_OPTIONS: ReadonlyArray<{
  id: ShelfArrangement;
  label: string;
}> = [
  { id: 'testament', label: 'Testament' },
  { id: 'genre', label: 'Biblical section' },
  { id: 'recent', label: 'Recently studied' },
  { id: 'volume', label: 'Most studied' },
  { id: 'alphabetical', label: 'A–Z' },
];

export const NOTES_SORT_OPTIONS: ReadonlyArray<{ id: NotesSortMode; label: string }> = [
  { id: 'recent', label: 'Last edited' },
  { id: 'created', label: 'Created' },
  { id: 'canonical', label: 'Bible order' },
];

export function isNotesSortMode(value: unknown): value is NotesSortMode {
  return NOTES_SORT_OPTIONS.some((opt) => opt.id === value);
}

export function getSortLabel(sort: NotesSortMode): string {
  return NOTES_SORT_OPTIONS.find((opt) => opt.id === sort)!.label;
}

export function getSortDirectionLabel(sort: NotesSortMode, reversed: boolean): string {
  if (sort === 'canonical') return reversed ? 'Last to first' : 'First to last';
  return reversed ? 'Oldest first' : 'Newest first';
}

/** Next mode for the one-tap sort buttons, wrapping at the end. */
export function getNextSortMode(sort: NotesSortMode): NotesSortMode {
  const index = NOTES_SORT_OPTIONS.findIndex((opt) => opt.id === sort);
  return NOTES_SORT_OPTIONS[(index + 1) % NOTES_SORT_OPTIONS.length].id;
}

/** Vertical interior pixels reserved for top rule/pips and bottom count badge on a spine. */
export const SPINE_CHROME_RESERVE = 48;

const GENRE_SPINE_PALETTES: Record<BookGenre, readonly string[]> = {
  'Law & History': ['#362B22', '#3D3127', '#322820'],
  'Wisdom & Prophets': ['#25313B', '#2D3842', '#352932'],
  'Gospels & Acts': ['#2D3628', '#333D2E', '#2A3327'],
  'Epistles & Revelation': ['#382722', '#2E2823', '#3B2D26'],
  Other: ['#2A2723'],
};

const CANONICAL_INDEX_BY_NAME = new Map<string, number>(
  CANONICAL_BOOKS.map((book, index) => [book.name, index])
);

const GENRE_ORDER: readonly BookGenre[] = [
  'Law & History',
  'Wisdom & Prophets',
  'Gospels & Acts',
  'Epistles & Revelation',
  'Other',
];

/**
 * Returns the maximum vertical height available for the book title inside a spine
 * so long book names never bleed into top pips or bottom note counts.
 */
export function getSpineTitleMaxHeight(spineHeight: number): number {
  return Math.max(64, spineHeight - SPINE_CHROME_RESERVE);
}

/**
 * Computes spine width scaled by note count with a 44px minimum touch floor.
 */
export function computeSpineWidth(noteCount: number): number {
  const safeCount = Math.max(1, noteCount);
  return Math.min(72, Math.max(44, 44 + (safeCount - 1) * 7));
}

/**
 * Maps canonical book index (0..65) to its biblical genre shelf.
 */
export function getBookGenreByIndex(canonicalOrder: number): BookGenre {
  if (canonicalOrder < 0 || canonicalOrder >= CANONICAL_BOOKS.length) return 'Other';
  if (canonicalOrder <= 16) return 'Law & History'; // Genesis..Esther
  if (canonicalOrder <= 38) return 'Wisdom & Prophets'; // Job..Malachi
  if (canonicalOrder <= 43) return 'Gospels & Acts'; // Matthew..Acts
  return 'Epistles & Revelation'; // Romans..Revelation
}

/**
 * Normalizes Firestore Timestamp, `{ seconds }`, ISO string, or numeric ms into epoch ms.
 */
export function getNoteTimestampMs(note: Partial<Note> | any): number {
  const raw = note?.updatedAt ?? note?.updated_at ?? note?.createdAt ?? note?.created_at;
  return parseTimestampMs(raw);
}

export function getNoteCreatedMs(note: Partial<Note>): number {
  return parseTimestampMs(note.createdAt ?? note.created_at);
}

export function parseTimestampMs(raw: any): number {
  if (raw === null || raw === undefined) return 0;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  if (typeof raw === 'object') {
    if (typeof raw.toMillis === 'function') {
      const ms = raw.toMillis();
      return typeof ms === 'number' && Number.isFinite(ms) ? ms : 0;
    }
    if (typeof raw.seconds === 'number' && Number.isFinite(raw.seconds)) {
      return raw.seconds * 1000;
    }
  }
  return 0;
}

/**
 * Formats a note timestamp concisely for cards (Today, Yesterday, Nd ago, Dec 8, Dec 2025).
 */
export function formatShortNoteDate(rawTimestamp: any, nowMs: number = Date.now()): string {
  const ms = parseTimestampMs(rawTimestamp);
  if (!ms || ms <= 0) return '';

  const date = new Date(ms);
  const now = new Date(nowMs);

  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.floor((startOfDay(now) - startOfDay(date)) / 86_400_000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays > 1 && diffDays < 7) return `${diffDays}d ago`;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabel = months[date.getMonth()];
  if (date.getFullYear() === now.getFullYear()) {
    return `${monthLabel} ${date.getDate()}`;
  }
  return `${monthLabel} ${date.getFullYear()}`;
}

/**
 * Detects which Swedish Method sections have non-empty content on a note.
 */
export function getNoteSectionsPresent(note: Note): Array<'light' | 'question' | 'arrow'> {
  const present: Array<'light' | 'question' | 'arrow'> = [];
  const hasDynamic = Array.isArray(note.sections) && note.sections.length > 0;

  if (hasDynamic) {
    for (const sec of note.sections!) {
      if (!sec.content || !sec.content.trim()) continue;
      if (sec.id === 'light' || sec.id === 'question' || sec.id === 'arrow') {
        if (!present.includes(sec.id)) present.push(sec.id);
      }
    }
  }

  if (note.lightContent?.trim() && !present.includes('light')) present.push('light');
  if (note.questionContent?.trim() && !present.includes('question')) present.push('question');
  if (note.arrowContent?.trim() && !present.includes('arrow')) present.push('arrow');

  return present;
}

/**
 * Extracts canonical book names associated with a note.
 */
export function getNoteBooks(note: Note): string[] {
  if (note.passage?.books && note.passage.books.length > 0) {
    return Array.from(new Set(note.passage.books));
  }
  if (note.passage?.segments && note.passage.segments.length > 0) {
    return Array.from(new Set(note.passage.segments.map((s) => s.book).filter(Boolean)));
  }
  return ['Other'];
}

/**
 * Extracts sorted unique chapter numbers for a note (optionally scoped to a book).
 */
export function getNoteChapters(note: Note, bookFilter?: string | null): number[] {
  const segments = note.passage?.segments || [];
  const chapters = new Set<number>();
  const targetCanon = bookFilter ? findCanonicalBook(bookFilter)?.name || bookFilter : null;

  for (const seg of segments) {
    const segCanon = findCanonicalBook(seg.book)?.name || seg.book;
    if (targetCanon && segCanon !== targetCanon) continue;
    const start = Math.max(1, seg.startChapter || 1);
    const end = Math.max(start, seg.endChapter || start);
    for (let ch = start; ch <= end; ch++) {
      chapters.add(ch);
    }
  }

  return Array.from(chapters).sort((a, b) => a - b);
}

/**
 * Formats a chapter array into a compact span label (e.g., "Ch. 8", "Ch. 3, 5", "Ch. 3–12").
 */
export function formatChapterSpan(chapters: number[]): string {
  if (!chapters || chapters.length === 0) return '';
  const sorted = Array.from(new Set(chapters)).sort((a, b) => a - b);
  if (sorted.length === 1) return `Ch. ${sorted[0]}`;
  if (sorted.length <= 3) return `Ch. ${sorted.join(', ')}`;
  return `Ch. ${sorted[0]}–${sorted[sorted.length - 1]}`;
}

function getCanonicalLocation(note: Note, bookScope?: string | null) {
  const segments = note.passage?.segments || [];
  const targetCanon = bookScope ? findCanonicalBook(bookScope)?.name || bookScope : null;
  const matchingSeg = targetCanon
    ? segments.find((s) => (findCanonicalBook(s.book)?.name || s.book) === targetCanon)
    : segments[0];

  const bookName = matchingSeg?.book || getNoteBooks(note)[0] || 'Other';
  const canonical = findCanonicalBook(bookName);
  const bookOrder = canonical ? (CANONICAL_INDEX_BY_NAME.get(canonical.name) ?? 999) : 999;

  return {
    bookOrder,
    bookName: canonical?.name || bookName,
    chapter: matchingSeg?.startChapter ?? 999,
    verse: matchingSeg?.startVerse ?? 999,
  };
}

/**
 * Filters and sorts notes by search, tag, visibility, optional book/chapter, and sort order.
 */
export function filterAndSortNotes(
  notes: Note[],
  filters: NotesFilterState,
  scope?: { book?: string | null; chapter?: number | null }
): Note[] {
  const q = filters.searchQuery.trim().toLowerCase();
  const targetBookCanon = scope?.book ? findCanonicalBook(scope.book)?.name || scope.book : null;

  const filtered = notes.filter((n) => {
    if (targetBookCanon) {
      const noteBooks = getNoteBooks(n).map((b) => findCanonicalBook(b)?.name || b);
      if (!noteBooks.includes(targetBookCanon)) return false;
    }

    if (typeof scope?.chapter === 'number') {
      const chapters = getNoteChapters(n, targetBookCanon);
      if (!chapters.includes(scope.chapter)) return false;
    }

    if (filters.tag && !n.tags.includes(filters.tag)) return false;

    if (filters.visibility !== 'all' && n.visibility !== filters.visibility) {
      return false;
    }

    if (q) {
      const titleMatch = Boolean(n.title && n.title.toLowerCase().includes(q));
      const passageText = (n.passage?.display || n.passage?.displayString || '').toLowerCase();
      const booksMatch = n.passage?.books?.some((b) => b.toLowerCase().includes(q));
      const sectionsMatch = n.sections?.some((s) => s.content?.toLowerCase().includes(q));
      const tagsMatch = n.tags.some((t) => t.toLowerCase().includes(q));
      const contentMatch = (n.content || '').toLowerCase().includes(q);

      if (!titleMatch && !passageText.includes(q) && !booksMatch && !sectionsMatch && !tagsMatch && !contentMatch) {
        return false;
      }
    }

    return true;
  });

  const direction = filters.sortReversed ? -1 : 1;

  return [...filtered].sort((a, b) => {
    if (filters.sortBy === 'canonical') {
      const locA = getCanonicalLocation(a, targetBookCanon);
      const locB = getCanonicalLocation(b, targetBookCanon);
      const unknownA = locA.bookOrder === 999;
      const unknownB = locB.bookOrder === 999;
      // Notes outside the canon stay last in both directions.
      if (unknownA !== unknownB) return unknownA ? 1 : -1;
      const byPlace =
        locA.bookOrder - locB.bookOrder ||
        locA.chapter - locB.chapter ||
        locA.verse - locB.verse;
      if (byPlace !== 0) return byPlace * direction;
      return getNoteTimestampMs(b) - getNoteTimestampMs(a);
    }
    const byEdited = getNoteTimestampMs(b) - getNoteTimestampMs(a);
    if (filters.sortBy === 'created') {
      return (getNoteCreatedMs(b) - getNoteCreatedMs(a) || byEdited) * direction;
    }
    return byEdited * direction;
  });
}

/**
 * Builds book entries and groups them into shelves according to the chosen arrangement.
 */
export function buildBookShelves(
  notes: Note[],
  arrangement: ShelfArrangement
): BookShelfGroup[] {
  const byBook = new Map<string, { notes: Note[]; chapters: Set<number>; sections: Set<'light' | 'question' | 'arrow'>; latestMs: number; primarySection: 'light' | 'question' | 'arrow' }>();

  for (const note of notes) {
    const noteBooks = getNoteBooks(note);
    const noteMs = getNoteTimestampMs(note);
    const noteSections = getNoteSectionsPresent(note);

    for (const rawBook of noteBooks) {
      const canonical = findCanonicalBook(rawBook);
      const bookKey = canonical ? canonical.name : rawBook || 'Other';

      let bucket = byBook.get(bookKey);
      if (!bucket) {
        bucket = {
          notes: [],
          chapters: new Set<number>(),
          sections: new Set<'light' | 'question' | 'arrow'>(),
          latestMs: 0,
          primarySection: noteSections[0] || 'light',
        };
        byBook.set(bookKey, bucket);
      }

      bucket.notes.push(note);
      for (const ch of getNoteChapters(note, bookKey)) {
        bucket.chapters.add(ch);
      }
      for (const sec of noteSections) {
        bucket.sections.add(sec);
      }
      if (noteMs >= bucket.latestMs) {
        bucket.latestMs = noteMs;
        if (noteSections[0]) {
          bucket.primarySection = noteSections[0];
        }
      }
    }
  }

  const entries: BookLibraryEntry[] = Array.from(byBook.entries()).map(([bookName, data]) => {
    const canonical = findCanonicalBook(bookName);
    const canonicalOrder = canonical ? (CANONICAL_INDEX_BY_NAME.get(canonical.name) ?? 999) : 999;
    const testament: 'OT' | 'NT' | 'Other' = canonical ? canonical.testament : 'Other';
    const genre = getBookGenreByIndex(canonicalOrder);
    const palette = GENRE_SPINE_PALETTES[genre];
    const spineColor = palette[(canonicalOrder === 999 ? bookName.length : canonicalOrder) % palette.length];
    const chaptersRatio = canonical ? Math.min(1, canonical.chapters / 50) : 0.45;
    const spineHeight = 136 + Math.round(chaptersRatio * 28);
    const noteCount = data.notes.length;

    return {
      book: bookName,
      testament,
      canonicalOrder,
      genre,
      notes: data.notes,
      noteCount,
      chapters: Array.from(data.chapters).sort((a, b) => a - b),
      sectionsPresent: (['light', 'question', 'arrow'] as const).filter((s) => data.sections.has(s)),
      primarySection: data.primarySection,
      latestUpdatedMs: data.latestMs,
      spineColor,
      spineHeight,
      spineWidth: computeSpineWidth(noteCount),
    };
  });

  if (entries.length === 0) return [];

  const canonicalSort = (a: BookLibraryEntry, b: BookLibraryEntry) =>
    a.canonicalOrder - b.canonicalOrder || a.book.localeCompare(b.book);

  const makeGroup = (id: string, title: string, books: BookLibraryEntry[]): BookShelfGroup => ({
    id,
    title,
    books,
    totalNotes: books.reduce((sum, b) => sum + b.noteCount, 0),
  });

  if (arrangement === 'testament') {
    const ot = entries.filter((b) => b.testament === 'OT').sort(canonicalSort);
    const nt = entries.filter((b) => b.testament === 'NT').sort(canonicalSort);
    const other = entries.filter((b) => b.testament === 'Other').sort(canonicalSort);
    const groups: BookShelfGroup[] = [];
    if (ot.length > 0) groups.push(makeGroup('ot', 'Old Testament', ot));
    if (nt.length > 0) groups.push(makeGroup('nt', 'New Testament', nt));
    if (other.length > 0) groups.push(makeGroup('other', 'Other', other));
    return groups;
  }

  if (arrangement === 'genre') {
    return GENRE_ORDER.map((genre) => {
      const books = entries.filter((b) => b.genre === genre).sort(canonicalSort);
      return books.length > 0 ? makeGroup(genre, genre, books) : null;
    }).filter((g): g is BookShelfGroup => g !== null);
  }

  if (arrangement === 'recent') {
    const sorted = [...entries].sort(
      (a, b) => b.latestUpdatedMs - a.latestUpdatedMs || canonicalSort(a, b)
    );
    return [makeGroup('recent', 'Recently studied', sorted)];
  }

  if (arrangement === 'volume') {
    const sorted = [...entries].sort(
      (a, b) => b.noteCount - a.noteCount || canonicalSort(a, b)
    );
    return [makeGroup('volume', 'Most studied', sorted)];
  }

  // alphabetical
  const sorted = [...entries].sort((a, b) => a.book.localeCompare(b.book));
  return [makeGroup('alphabetical', 'All books A–Z', sorted)];
}

/**
 * Computes tag frequency counts sorted by frequency descending, then alphabetically.
 */
export function getTagCounts(notes: Note[]): Array<[string, number]> {
  const counts = new Map<string, number>();
  for (const n of notes) {
    for (const t of n.tags) {
      counts.set(t, (counts.get(t) || 0) + 1);
    }
  }
  return Array.from(counts.entries()).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
