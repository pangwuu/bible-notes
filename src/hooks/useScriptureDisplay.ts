import { PREFERENCES, VerseLayout } from '../state/preferences';
import { usePreference } from './usePreference';
import { ScriptureTypeface, useScriptureTypeface } from './useTextSettings';

export interface ScriptureDisplay extends ScriptureTypeface {
  fontSize: number;
  showVerseNumbers: boolean;
  verseLayout: VerseLayout;
}

/** The Bible text settings, for sheets that show Scripture outside the reader. */
export function useScriptureDisplay(): ScriptureDisplay {
  const [fontSize] = usePreference(PREFERENCES.bibleTextSize);
  const [showVerseNumbers] = usePreference(PREFERENCES.showVerseNumbers);
  const [verseLayout] = usePreference(PREFERENCES.verseLayout);
  const typeface = useScriptureTypeface();
  return { ...typeface, fontSize, showVerseNumbers, verseLayout };
}
