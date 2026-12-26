import { useMemo } from 'react';
import {
  getNoteProse,
  LINE_SPACING_MULTIPLIER,
  NoteProse,
  readingFontFamily,
} from '../constants/noteProse';
import { PREFERENCES } from '../state/preferences';
import { usePreference } from './usePreference';

/** Measurements for note text, following the user's size, spacing and font. */
export function useNoteProse(): NoteProse {
  const [fontSize] = usePreference(PREFERENCES.noteTextSize);
  const [lineSpacing] = usePreference(PREFERENCES.lineSpacing);
  const [font] = usePreference(PREFERENCES.readingFont);
  return getNoteProse({ fontSize, lineSpacing, font });
}

export interface ScriptureTypeface {
  fontFamily: string;
  /** Line height as a multiple of the text size. */
  lineSpacing: number;
}

export const DEFAULT_SCRIPTURE_TYPEFACE: ScriptureTypeface = {
  fontFamily: readingFontFamily('serif'),
  lineSpacing: LINE_SPACING_MULTIPLIER.normal,
};

/** Font and spacing for Bible text. Its size is separate, because the reader can change it. */
export function useScriptureTypeface(): ScriptureTypeface {
  const [lineSpacing] = usePreference(PREFERENCES.lineSpacing);
  const [font] = usePreference(PREFERENCES.readingFont);
  return useMemo(
    () => ({ fontFamily: readingFontFamily(font), lineSpacing: LINE_SPACING_MULTIPLIER[lineSpacing] }),
    [font, lineSpacing]
  );
}
