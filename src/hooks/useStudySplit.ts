import { Dimensions, useWindowDimensions } from 'react-native';
import { fitsStudySplit } from '../utils/studySplit';

/** Whether there is room to show the Bible and a note side by side. */
export function useStudySplit(): boolean {
  const { width } = useWindowDimensions();
  // The screen's size, not the window's height: an on-screen keyboard can shrink the
  // window, and the layout must not change while someone is typing.
  return fitsStudySplit(width, Dimensions.get('screen'));
}
