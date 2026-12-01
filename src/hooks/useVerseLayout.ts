import { useEffect, useState } from 'react';
import safeStorage from '../utils/safeStorage';

/**
 * 'paragraphs' follows the printed Bible's paragraphs and stanzas, with poetry run
 * together as prose;
 * 'verse-per-line' starts every verse on its own line.
 */
export type VerseLayout = 'paragraphs' | 'verse-per-line';

export const VERSE_LAYOUT_STORAGE_KEY = 'bible_verse_layout';
export const DEFAULT_VERSE_LAYOUT: VerseLayout = 'paragraphs';

export function isVerseLayout(value: unknown): value is VerseLayout {
  return value === 'paragraphs' || value === 'verse-per-line';
}

let current: VerseLayout = DEFAULT_VERSE_LAYOUT;
let loaded: Promise<void> | null = null;
const listeners = new Set<(layout: VerseLayout) => void>();

function emit(layout: VerseLayout) {
  current = layout;
  listeners.forEach((l) => l(layout));
}

function loadOnce(): Promise<void> {
  if (!loaded) {
    loaded = safeStorage
      .getItem(VERSE_LAYOUT_STORAGE_KEY)
      .then((stored) => {
        if (isVerseLayout(stored) && stored !== current) emit(stored);
      })
      .catch(() => {});
  }
  return loaded;
}

export function setVerseLayout(layout: VerseLayout): void {
  emit(layout);
  safeStorage.setItem(VERSE_LAYOUT_STORAGE_KEY, layout).catch(() => {});
}

/** Shared across every reader and Settings, so a change shows up everywhere at once. */
export function useVerseLayout(): [VerseLayout, (layout: VerseLayout) => void] {
  const [layout, setLayout] = useState<VerseLayout>(current);

  useEffect(() => {
    listeners.add(setLayout);
    loadOnce().then(() => setLayout(current));
    return () => {
      listeners.delete(setLayout);
    };
  }, []);

  return [layout, setVerseLayout];
}

/** Test hook: forget the cached value so the next mount reads storage again. */
export function __resetVerseLayoutForTests() {
  current = DEFAULT_VERSE_LAYOUT;
  loaded = null;
  listeners.clear();
}
