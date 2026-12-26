import { BIBLE_TEXT_SIZE, PREFERENCES } from '../state/preferences';
import { usePreference } from './usePreference';

/** Bible text size. The reader's A-/A+ buttons and Settings change the same value. */
export function useReaderFontSize() {
  const [readerFontSize, setSize] = usePreference(PREFERENCES.bibleTextSize);
  const { min, max } = BIBLE_TEXT_SIZE;
  return {
    readerFontSize,
    setReaderFontSize: (size: number) => setSize(Math.max(min, Math.min(max, size))),
  };
}
