import { useCallback } from 'react';
import { Dimensions, useWindowDimensions } from 'react-native';
import { PREFERENCES } from '../state/preferences';
import { fitsStudySplit } from '../utils/studySplit';
import { usePreference } from './usePreference';

/** Whether a note shows beside the Bible, and the choice to stack them where both fit. */
export function useStudySplit() {
  const { width } = useWindowDimensions();
  const [noteLayout, setNoteLayout] = usePreference(PREFERENCES.noteLayout);
  // The screen's size, not the window's height: an on-screen keyboard can shrink the
  // window, and the layout must not change while someone is typing.
  const canSplit = fitsStudySplit(width, Dimensions.get('screen'));
  const isSplit = canSplit && noteLayout === 'split';

  const toggleLayout = useCallback(
    () => setNoteLayout(noteLayout === 'split' ? 'stacked' : 'split'),
    [noteLayout, setNoteLayout]
  );

  return { canSplit, isSplit, toggleLayout };
}
