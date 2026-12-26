import { useCallback } from 'react';
import type { NotesSortMode } from '../utils/notesLibrary';
import { PREFERENCES } from '../state/preferences';
import { usePreference } from './usePreference';

/** How the Notes tab is laid out and sorted. The rail width stays on this device. */
export function useNotesBrowserPreferences() {
  const [booksDisplayMode, setBooksDisplayMode] = usePreference(PREFERENCES.booksDisplayMode);
  const [shelfArrangement, setShelfArrangement] = usePreference(PREFERENCES.shelfArrangement);
  const [sortBy, saveSortBy] = usePreference(PREFERENCES.notesSortBy);
  const [sortReversed, setSortReversed] = usePreference(PREFERENCES.notesSortReversed);
  const [spineTextDirection, setSpineTextDirection] = usePreference(PREFERENCES.spineTextDirection);
  const [railWidth, setRailWidth] = usePreference(PREFERENCES.notesRailWidth);

  /** Changing the order returns to its default direction. */
  const setSortBy = useCallback(
    (sort: NotesSortMode) => {
      if (sort === sortBy) return;
      saveSortBy(sort);
      setSortReversed(false);
    },
    [sortBy, saveSortBy, setSortReversed]
  );

  return {
    booksDisplayMode,
    setBooksDisplayMode,
    shelfArrangement,
    setShelfArrangement,
    sortBy,
    setSortBy,
    sortReversed,
    setSortReversed,
    spineTextDirection,
    setSpineTextDirection,
    railWidth,
    setRailWidth,
  };
}
