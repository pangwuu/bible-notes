/**
 * User preferences, shared by every screen.
 *
 * A preference with a `field` lives in two places: the Firestore profile, which follows
 * the user across devices, and a local copy, which is available before the profile
 * arrives and when offline. The profile wins once it has a value. A preference without
 * a `field` belongs to this device only.
 *
 * Profiles can be read by every signed-in user, so `field` is only for harmless display
 * choices. Anything that says what someone reads or writes must stay on the device.
 */

import safeStorage from '../utils/safeStorage';
import { updateUserProfile } from '../services/authService';
import type { LineSpacing, ReadingFont } from '../constants/noteProse';
import type { UserSettings } from '../types/user';
import {
  BooksDisplayMode,
  NotesSortMode,
  ShelfArrangement,
  SpineTextDirection,
  isNotesSortMode,
} from '../utils/notesLibrary';
import { DEFAULT_VERSE_TAG_PLACEMENT, isVerseTagPlacement, VerseTagPlacement } from '../utils/verseLinkUtils';

export interface Preference<T> {
  storageKey: string;
  field?: keyof UserSettings;
  fallback: T;
  /** Accepts the profile's value or the stored string; undefined means "not a valid value". */
  parse: (raw: unknown) => T | undefined;
}

const parseBoolean = (raw: unknown): boolean | undefined =>
  raw === true || raw === 'true' ? true : raw === false || raw === 'false' ? false : undefined;

const oneOf =
  <T extends string>(...options: T[]) =>
  (raw: unknown): T | undefined =>
    options.includes(raw as T) ? (raw as T) : undefined;

const numberBetween = (min: number, max: number) => (raw: unknown): number | undefined => {
  const value = typeof raw === 'string' && raw !== '' ? Number(raw) : raw;
  return typeof value === 'number' && value >= min && value <= max ? value : undefined;
};

function parseJson(raw: unknown): unknown {
  if (typeof raw !== 'string') return raw;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

function define<T>(
  storageKey: string,
  field: keyof UserSettings | undefined,
  fallback: T,
  parse: Preference<T>['parse']
): Preference<T> {
  return { storageKey, field, fallback, parse };
}

const toggle = (storageKey: string, field: keyof UserSettings | undefined, fallback: boolean) =>
  define(storageKey, field, fallback, parseBoolean);

export type VerseLayout = 'paragraphs' | 'verse-per-line';
export type PaneLayout = 'split' | 'stacked';
export type OpeningScreen = 'dashboard' | 'notes' | 'bible' | 'last-chapter';

export const DASHBOARD_SECTIONS = ['recentNotes', 'friendsActivity', 'rediscover'] as const;
export type DashboardSection = (typeof DASHBOARD_SECTIONS)[number];
export type HiddenDashboardSections = Record<DashboardSection, boolean>;

export const DASHBOARD_NOTE_COUNTS = [3, 5, 10] as const;

const parseNoteCount = (raw: unknown) => DASHBOARD_NOTE_COUNTS.find((count) => count === Number(raw));

export const BIBLE_TEXT_SIZE = { min: 12, max: 26, step: 2 };
export const NOTE_TEXT_SIZE = { min: 12, max: 26, step: 2 };

/** Drops unknown sections and appends missing ones, so a saved order survives app updates. */
function parseSectionOrder(raw: unknown): DashboardSection[] | undefined {
  const saved = parseJson(raw);
  if (!Array.isArray(saved)) return undefined;
  const known = DASHBOARD_SECTIONS.filter((id) => saved.includes(id)).sort(
    (a, b) => saved.indexOf(a) - saved.indexOf(b)
  );
  return [...known, ...DASHBOARD_SECTIONS.filter((id) => !known.includes(id))];
}

function parseHiddenSections(raw: unknown): HiddenDashboardSections | undefined {
  const saved = parseJson(raw) as Partial<HiddenDashboardSections> | null | undefined;
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return undefined;
  return {
    recentNotes: saved.recentNotes === true,
    friendsActivity: saved.friendsActivity === true,
    rediscover: saved.rediscover === true,
  };
}

export interface LastChapter {
  book: string;
  chapter: number;
}

function parseLastChapter(raw: unknown): LastChapter | undefined {
  const saved = parseJson(raw) as Partial<LastChapter> | null | undefined;
  return typeof saved?.book === 'string' && Number.isInteger(saved.chapter)
    ? { book: saved.book, chapter: saved.chapter! }
    : undefined;
}

export const PREFERENCES = {
  readingFont: define<ReadingFont>('reading_font', 'reading_font', 'serif', oneOf('serif', 'sans')),
  lineSpacing: define<LineSpacing>(
    'line_spacing',
    'line_spacing',
    'normal',
    oneOf('compact', 'normal', 'relaxed')
  ),
  bibleTextSize: define(
    'bible_font_size',
    'default_font_size',
    16,
    numberBetween(BIBLE_TEXT_SIZE.min, BIBLE_TEXT_SIZE.max)
  ),
  noteTextSize: define(
    'note_font_size',
    'note_font_size',
    16,
    numberBetween(NOTE_TEXT_SIZE.min, NOTE_TEXT_SIZE.max)
  ),
  showVerseNumbers: toggle('bible_show_verse_numbers', 'show_verse_numbers', true),
  verseLayout: define<VerseLayout>(
    'bible_verse_layout',
    'verse_layout',
    'paragraphs',
    oneOf('paragraphs', 'verse-per-line')
  ),

  verseTagPlacement: define<VerseTagPlacement>(
    'verse_tag_placement',
    'verse_tag_placement',
    DEFAULT_VERSE_TAG_PLACEMENT,
    (raw) => (isVerseTagPlacement(raw) ? raw : undefined)
  ),
  autoScrollOnLink: toggle('auto_scroll_on_link', 'auto_scroll_on_link', true),
  labelMovedSections: toggle('label_moved_sections', 'label_moved_sections', true),
  scrollOnFormat: toggle('scroll_on_format', 'scroll_on_format', false),
  showToBibleButton: toggle('show_to_bible_button', 'show_to_bible_button', true),

  openingScreen: define<OpeningScreen>(
    'opening_screen',
    'opening_screen',
    'dashboard',
    oneOf('dashboard', 'notes', 'bible', 'last-chapter')
  ),
  dashboardOrder: define<DashboardSection[]>(
    'dashboard_section_order',
    'dashboard_section_order',
    [...DASHBOARD_SECTIONS],
    parseSectionOrder
  ),
  dashboardHidden: define<HiddenDashboardSections>(
    'dashboard_hidden_sections',
    'dashboard_hidden_sections',
    { recentNotes: false, friendsActivity: false, rediscover: false },
    parseHiddenSections
  ),
  recentNotesCount: define<number>('dashboard_recent_count', 'dashboard_recent_count', 5, parseNoteCount),
  overlappingNotesCount: define<number>(
    'dashboard_overlap_count',
    'dashboard_overlap_count',
    3,
    parseNoteCount
  ),
  friendNotesCount: define<number>('dashboard_friend_count', 'dashboard_friend_count', 3, parseNoteCount),

  booksDisplayMode: define<BooksDisplayMode>(
    'notes_books_display_mode',
    'notes_books_display_mode',
    'shelf',
    oneOf('shelf', 'list')
  ),
  shelfArrangement: define<ShelfArrangement>(
    'notes_shelf_arrangement',
    'notes_shelf_arrangement',
    'testament',
    oneOf('testament', 'genre', 'recent', 'volume', 'alphabetical')
  ),
  notesSortBy: define<NotesSortMode>('notes_sort_by', 'notes_sort_by', 'recent', (raw) =>
    isNotesSortMode(raw as string) ? (raw as NotesSortMode) : undefined
  ),
  notesSortReversed: toggle('notes_sort_reversed', 'notes_sort_reversed', false),
  spineTextDirection: define<SpineTextDirection>(
    'notes_spine_text_direction',
    'notes_spine_text_direction',
    'down',
    oneOf('down', 'up')
  ),

  // This device only: a width or layout that suits a laptop is wrong on a tablet, and the last
  // chapter read is nobody else's business.
  notesRailWidth: define<number | null>('notes_rail_width', undefined, null, (raw) => {
    const width = Number(raw);
    return Number.isFinite(width) && width > 0 ? width : undefined;
  }),
  noteLayout: define<PaneLayout>('note_layout', undefined, 'split', oneOf('split', 'stacked')),
  notesPageLayout: define<PaneLayout>(
    'notes_page_layout',
    undefined,
    'split',
    oneOf('split', 'stacked')
  ),
  autoScrollPromptSeen: toggle('auto_scroll_prompt_seen', undefined, false),
  lastChapter: define<LastChapter | null>('bible_last_chapter', undefined, null, parseLastChapter),
};

const ALL: Preference<any>[] = Object.values(PREFERENCES);
export const SYNCED_PREFERENCES = ALL.filter((pref) => pref.field);

const OWNER_KEY = 'preferences_owner';

const values = new Map<string, unknown>();
const listeners = new Set<() => void>();
let activeUid: string | null = null;
/** The newest save of each preference still on its way, with what the profile said meanwhile. */
const saving = new Map<string, { incoming?: unknown }>();
let hydration: Promise<void> | null = null;
let claim: Promise<void> = Promise.resolve();

function emit() {
  listeners.forEach((listener) => listener());
}

const serialize = (value: unknown): string => (typeof value === 'string' ? value : JSON.stringify(value));

function mirror(pref: Preference<any>, value: unknown): Promise<unknown> {
  const write =
    value === null || value === undefined
      ? safeStorage.removeItem(pref.storageKey)
      : safeStorage.setItem(pref.storageKey, serialize(value));
  return Promise.resolve(write).catch(() => {});
}

export function getPreference<T>(pref: Preference<T>): T {
  return values.has(pref.storageKey) ? (values.get(pref.storageKey) as T) : pref.fallback;
}

export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Reads this device's saved choices once. Anything set in the meantime is kept. */
export function loadPreferences(): Promise<void> {
  hydration ??= Promise.all(
    ALL.map(async (pref) => {
      const raw = await safeStorage.getItem(pref.storageKey);
      const value = raw === null ? undefined : pref.parse(raw);
      if (value !== undefined && !values.has(pref.storageKey)) values.set(pref.storageKey, value);
    })
  )
    .catch(() => {})
    .then(emit);
  return hydration;
}

/**
 * Applies a choice everywhere at once and saves it. The profile write is not awaited:
 * offline, Firestore queues it and only resolves once the server has it.
 */
export function setPreference<T>(pref: Preference<T>, value: T): void {
  values.set(pref.storageKey, value);
  emit();
  mirror(pref, value);
  if (pref.field && activeUid) {
    const save = {};
    saving.set(pref.storageKey, save);
    updateUserProfile(activeUid, { settings: { [pref.field]: value } as UserSettings })
      .catch((err) => console.warn(`Failed to save preference ${pref.field}:`, err))
      .then(() => finishSave(pref, save));
  }
}

function finishSave(pref: Preference<any>, save: { incoming?: unknown }): void {
  if (saving.get(pref.storageKey) !== save) return;
  saving.delete(pref.storageKey);
  if (save.incoming !== undefined && acceptFromProfile(pref, save.incoming)) emit();
}

/** Returns whether the value was new. */
function acceptFromProfile(pref: Preference<any>, value: unknown): boolean {
  if (values.has(pref.storageKey) && serialize(getPreference(pref)) === serialize(value)) return false;
  values.set(pref.storageKey, value);
  mirror(pref, value);
  return true;
}

/** Resolves once this device's saved choices are known to belong to the signed-in account. */
export function preferencesClaimed(): Promise<void> {
  return claim;
}

/**
 * If another account used this device last, clears its choices rather than showing them
 * to this one. Choices that came from this account's profile are kept.
 */
async function claimDevice(uid: string, inProfile: Set<string>): Promise<void> {
  await loadPreferences();
  const owner = await safeStorage.getItem(OWNER_KEY);
  if (activeUid !== uid || owner === uid) return;
  if (owner) {
    const personal = [...SYNCED_PREFERENCES, PREFERENCES.lastChapter as Preference<any>];
    const leftovers = personal.filter((pref) => !inProfile.has(pref.storageKey));
    leftovers.forEach((pref) => values.delete(pref.storageKey));
    emit();
    await Promise.all(leftovers.map((pref) => mirror(pref, null)));
  }
  await safeStorage.setItem(OWNER_KEY, uid);
}

/** Takes in the profile's settings each time they arrive, or null on sign-out. */
export function syncPreferences(uid: string | null, settings?: UserSettings): void {
  const accountChanged = uid !== activeUid;
  activeUid = uid;
  if (accountChanged) saving.clear();
  if (!uid) return;

  const inProfile = new Set<string>();
  let changed = false;
  for (const pref of SYNCED_PREFERENCES) {
    const value = pref.parse(settings?.[pref.field!]);
    if (value === undefined) continue;
    inProfile.add(pref.storageKey);
    // Profile updates arrive a moment late, so during quick taps they can hold an earlier
    // choice. Hold them back until the newest one is saved.
    const save = saving.get(pref.storageKey);
    if (save) save.incoming = value;
    else if (acceptFromProfile(pref, value)) changed = true;
  }
  if (changed) emit();
  if (accountChanged) claim = claimDevice(uid, inProfile).catch(() => {});
}

/** Forgets everything held in memory (for tests). */
export function resetPreferences(): void {
  values.clear();
  saving.clear();
  activeUid = null;
  hydration = null;
  claim = Promise.resolve();
  emit();
}
