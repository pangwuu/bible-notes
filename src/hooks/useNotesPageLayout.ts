import { useCallback } from 'react';
import { Dimensions, useWindowDimensions } from 'react-native';
import { PREFERENCES } from '../state/preferences';
import { isPhoneScreen } from '../utils/studySplit';
import { usePreference } from './usePreference';

const SPLIT_MIN_WINDOW = 768;

/** Whether the Notes tab shows the shelf beside the notes, and the choice to stack them. */
export function useNotesPageLayout() {
  const { width } = useWindowDimensions();
  const [saved, setSaved] = usePreference(PREFERENCES.notesPageLayout);
  const fits = width >= SPLIT_MIN_WINDOW;
  // A phone on its side is wide enough to split here, but phones don't get the choice.
  const canSwitch = fits && !isPhoneScreen(Dimensions.get('screen'));
  const isSplit = fits && (!canSwitch || saved === 'split');

  const toggleLayout = useCallback(
    () => setSaved(saved === 'split' ? 'stacked' : 'split'),
    [saved, setSaved]
  );

  return { canSwitch, isSplit, toggleLayout };
}
