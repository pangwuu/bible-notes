import { useEffect, useState } from 'react';
import safeStorage from '../utils/safeStorage';
import { useVerseLayout, VerseLayout } from './useVerseLayout';

export interface ScriptureDisplay {
  fontSize: number;
  showVerseNumbers: boolean;
  verseLayout: VerseLayout;
}

/**
 * The "Bible display" settings, for sheets that show Scripture outside the reader. They are
 * read again each time the sheet opens, so a change made in Settings or with the reader's
 * text-size button applies the next time.
 */
export function useScriptureDisplay(visible: boolean): ScriptureDisplay {
  const [fontSize, setFontSize] = useState(16);
  const [showVerseNumbers, setShowVerseNumbers] = useState(true);
  const [verseLayout] = useVerseLayout();

  useEffect(() => {
    if (!visible) return;
    let mounted = true;
    Promise.all([
      safeStorage.getItem('bible_font_size'),
      safeStorage.getItem('bible_show_verse_numbers'),
    ])
      .then(([size, numbers]) => {
        if (!mounted) return;
        const parsed = parseInt(size ?? '', 10);
        if (parsed >= 12 && parsed <= 26) setFontSize(parsed);
        if (numbers !== null) setShowVerseNumbers(numbers !== 'false');
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [visible]);

  return { fontSize, showVerseNumbers, verseLayout };
}
