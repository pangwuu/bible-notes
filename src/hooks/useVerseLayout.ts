import { getPreference, PREFERENCES, setPreference, VerseLayout } from '../state/preferences';
import { usePreference } from './usePreference';

/**
 * 'paragraphs' follows the printed Bible's paragraphs and stanzas, with poetry run
 * together as prose;
 * 'verse-per-line' starts every verse on its own line.
 */
export type { VerseLayout };

export const DEFAULT_VERSE_LAYOUT: VerseLayout = PREFERENCES.verseLayout.fallback;

export const getVerseLayout = () => getPreference(PREFERENCES.verseLayout);
export const setVerseLayout = (layout: VerseLayout) => setPreference(PREFERENCES.verseLayout, layout);
export const useVerseLayout = () => usePreference(PREFERENCES.verseLayout);
