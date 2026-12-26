/**
 * StudySplit — the Bible on the left and a note on the right, each scrolling on its own.
 * Without room for both, it renders only the note, in the same place in the tree, so
 * resizing the window or rotating a tablet never remounts an editor being typed in.
 */

import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { Portal } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { layout, spacing } from '../../constants/theme';
import { useBrowserPointer } from '../../hooks/useBrowserPointer';
import { STUDY_SPLIT_SIZING } from '../../utils/studySplit';
import safeStorage from '../../utils/safeStorage';
import ResizableSplit from '../notes/ResizableSplit';

export const BIBLE_PANE_WIDTH_KEY = 'note_bible_pane_width';

interface StudySplitProps {
  isSplit: boolean;
  bible: React.ReactNode;
  bibleScrollRef: React.RefObject<ScrollView | null>;
  /** Height of the docked verse bar, so the last verses can scroll clear of it. */
  dockedBarHeight: number;
  children: React.ReactNode;
}

export const StudySplit: React.FC<StudySplitProps> = ({
  isSplit,
  bible,
  bibleScrollRef,
  dockedBarHeight,
  children,
}) => {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pointer = useBrowserPointer();
  const [savedWidth, setSavedWidth] = useState<number | null>(null);

  useEffect(() => {
    let mounted = true;
    safeStorage.getItem(BIBLE_PANE_WIDTH_KEY).then((stored) => {
      const parsed = Number(stored);
      if (mounted && Number.isFinite(parsed) && parsed > 0) setSavedWidth(parsed);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const handleChangeWidth = useCallback((next: number | null) => {
    setSavedWidth(next);
    if (next === null) safeStorage.removeItem(BIBLE_PANE_WIDTH_KEY);
    else safeStorage.setItem(BIBLE_PANE_WIDTH_KEY, String(next));
  }, []);

  return (
    <ResizableSplit
      windowWidth={width}
      savedWidth={savedWidth}
      pointer={pointer}
      onChangeWidth={handleChangeWidth}
      sizing={STUDY_SPLIT_SIZING}
      resizeLabel="Resize Bible pane"
      rail={
        isSplit ? (
          // The reader's verse bar docks to the nearest portal host. Giving this pane its
          // own host keeps the bar under the passage instead of across the note.
          <Portal.Host>
            <ScrollView
              testID="bible-pane"
              ref={bibleScrollRef}
              style={styles.scroll}
              contentContainerStyle={[
                styles.content,
                { paddingBottom: spacing.lg + (dockedBarHeight || insets.bottom) },
              ]}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
            >
              {bible}
            </ScrollView>
          </Portal.Host>
        ) : null
      }
    >
      {children}
    </ResizableSplit>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: layout.readingMaxWidth + spacing.md * 2,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
  },
});

export default StudySplit;
