/**
 * Persists lightweight Notes Browser layout & sorting preferences locally via safeStorage.
 */

import { useCallback, useEffect, useState } from 'react';
import safeStorage from '../utils/safeStorage';
import {
  BooksDisplayMode,
  NotesSortMode,
  ShelfArrangement,
  SpineTextDirection,
} from '../utils/notesLibrary';

export const NOTES_PREF_KEYS = {
  booksDisplayMode: 'notes_books_display_mode',
  shelfArrangement: 'notes_shelf_arrangement',
  sortBy: 'notes_sort_by',
  spineTextDirection: 'notes_spine_text_direction',
  railWidth: 'notes_rail_width',
} as const;

const VALID_ARRANGEMENTS: ReadonlySet<string> = new Set([
  'testament',
  'genre',
  'recent',
  'volume',
  'alphabetical',
]);

export function useNotesBrowserPreferences() {
  const [booksDisplayMode, setBooksDisplayModeState] = useState<BooksDisplayMode>('shelf');
  const [shelfArrangement, setShelfArrangementState] = useState<ShelfArrangement>('testament');
  const [sortBy, setSortByState] = useState<NotesSortMode>('recent');
  const [spineTextDirection, setSpineTextDirectionState] = useState<SpineTextDirection>('down');
  const [railWidth, setRailWidthState] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      safeStorage.getItem(NOTES_PREF_KEYS.booksDisplayMode),
      safeStorage.getItem(NOTES_PREF_KEYS.shelfArrangement),
      safeStorage.getItem(NOTES_PREF_KEYS.sortBy),
      safeStorage.getItem(NOTES_PREF_KEYS.spineTextDirection),
      safeStorage.getItem(NOTES_PREF_KEYS.railWidth),
    ])
      .then(([display, arrangement, sort, direction, rail]) => {
        if (!mounted) return;
        if (display === 'shelf' || display === 'list') {
          setBooksDisplayModeState(display);
        }
        if (arrangement && VALID_ARRANGEMENTS.has(arrangement)) {
          setShelfArrangementState(arrangement as ShelfArrangement);
        }
        if (sort === 'recent' || sort === 'canonical') {
          setSortByState(sort);
        }
        if (direction === 'down' || direction === 'up') {
          setSpineTextDirectionState(direction);
        }
        const savedRail = Number(rail);
        if (Number.isFinite(savedRail) && savedRail > 0) {
          setRailWidthState(savedRail);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const setBooksDisplayMode = useCallback((mode: BooksDisplayMode) => {
    setBooksDisplayModeState(mode);
    safeStorage.setItem(NOTES_PREF_KEYS.booksDisplayMode, mode).catch(() => {});
  }, []);

  const setShelfArrangement = useCallback((arrangement: ShelfArrangement) => {
    setShelfArrangementState(arrangement);
    safeStorage.setItem(NOTES_PREF_KEYS.shelfArrangement, arrangement).catch(() => {});
  }, []);

  const setSortBy = useCallback((sort: NotesSortMode) => {
    setSortByState(sort);
    safeStorage.setItem(NOTES_PREF_KEYS.sortBy, sort).catch(() => {});
  }, []);

  const setSpineTextDirection = useCallback((direction: SpineTextDirection) => {
    setSpineTextDirectionState(direction);
    safeStorage.setItem(NOTES_PREF_KEYS.spineTextDirection, direction).catch(() => {});
  }, []);

  const setRailWidth = useCallback((width: number | null) => {
    setRailWidthState(width);
    const saved =
      width === null
        ? safeStorage.removeItem(NOTES_PREF_KEYS.railWidth)
        : safeStorage.setItem(NOTES_PREF_KEYS.railWidth, String(width));
    saved.catch(() => {});
  }, []);

  return {
    booksDisplayMode,
    setBooksDisplayMode,
    shelfArrangement,
    setShelfArrangement,
    sortBy,
    setSortBy,
    spineTextDirection,
    setSpineTextDirection,
    railWidth,
    setRailWidth,
  };
}
