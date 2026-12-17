/**
 * BookSpine — Refined SHELVD clothbound spine component.
 * Renders edge-to-edge standing book spines with serif titles, cloth crease,
 * Swedish Method dots, integrated note counts, and strict overflow bounds
 * so long book names never bleed into top pips or bottom counts on narrow phones.
 */

import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { colors, typography } from '../../constants/theme';
import {
  BookLibraryEntry,
  SpineTextDirection,
  getSpineTitleMaxHeight,
} from '../../utils/notesLibrary';

export interface BookSpineProps {
  entry: BookLibraryEntry;
  selected?: boolean;
  direction?: SpineTextDirection;
  nowMs?: number;
  onPress: (book: string) => void;
}

const RECENT_RIBBON_WINDOW_MS = 48 * 3600 * 1000;

const SECTION_DOT_COLORS: Record<'light' | 'question' | 'arrow', string> = {
  light: colors.accent.keyIdea,
  question: colors.accent.question,
  arrow: colors.accent.application,
};

export const BookSpine: React.FC<BookSpineProps> = ({
  entry,
  selected = false,
  direction = 'down',
  nowMs = Date.now(),
  onPress,
}) => {
  const titleMaxHeight = getSpineTitleMaxHeight(entry.spineHeight);
  const showRecentRibbon =
    entry.latestUpdatedMs > 0 && nowMs - entry.latestUpdatedMs <= RECENT_RIBBON_WINDOW_MS;

  const isWeb = Platform.OS === 'web';
  const webTitleStyle = isWeb
    ? ({
        writingMode: 'vertical-rl',
        textOrientation: 'mixed',
        maxHeight: titleMaxHeight,
        transform: direction === 'up' ? [{ rotate: '180deg' }] : undefined,
      } as any)
    : ({
        width: titleMaxHeight,
        textAlign: 'center',
        transform: [{ rotate: direction === 'up' ? '-90deg' : '90deg' }],
      } as any);

  return (
    <Pressable
      testID={`book-spine-${entry.book}`}
      onPress={() => onPress(entry.book)}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${entry.book}, ${entry.noteCount} ${entry.noteCount === 1 ? 'note' : 'notes'}`}
      style={({ pressed }) => [
        styles.spine,
        {
          width: entry.spineWidth,
          height: entry.spineHeight,
          backgroundColor: entry.spineColor,
        },
        selected && styles.spineSelected,
        pressed && styles.spinePressed,
      ]}
    >
      {/* Left cloth hinge crease */}
      <View pointerEvents="none" style={styles.clothCrease} />

      {/* Gold bookmark ribbon peeking from top on recently studied volumes */}
      {showRecentRibbon ? <View pointerEvents="none" style={styles.ribbon} /> : null}

      {/* Top embossed rule & Swedish Method accent dots */}
      <View style={styles.topBand}>
        <View style={styles.embossedRule} />
        <View style={styles.dotsRow}>
          {entry.sectionsPresent.map((sec) => (
            <View
              key={sec}
              style={[styles.dot, { backgroundColor: SECTION_DOT_COLORS[sec] }]}
            />
          ))}
        </View>
      </View>

      {/* Bounded title box preventing overflow into top/bottom chrome */}
      <View
        testID={`book-spine-title-box-${entry.book}`}
        style={[styles.titleBox, { maxHeight: titleMaxHeight, height: titleMaxHeight }]}
      >
        <Text
          testID={`book-spine-title-${entry.book}`}
          numberOfLines={1}
          ellipsizeMode="tail"
          style={[
            styles.spineTitle,
            webTitleStyle,
            selected && styles.spineTitleSelected,
          ]}
        >
          {entry.book}
        </Text>
      </View>

      {/* Bottom integrated serif count & embossed rule */}
      <View style={styles.bottomBand}>
        <Text
          style={[
            styles.countText,
            selected && styles.countTextSelected,
          ]}
        >
          {entry.noteCount}
        </Text>
        <View style={styles.embossedRule} />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  spine: {
    minWidth: 44,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: 'rgba(237, 231, 221, 0.14)',
    paddingTop: 9,
    paddingBottom: 7,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'visible',
  },
  spineSelected: {
    borderColor: colors.accent.keyIdea,
    transform: [{ translateY: -8 }],
  },
  spinePressed: {
    opacity: 0.9,
  },
  clothCrease: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 3,
    width: 2,
    backgroundColor: 'rgba(237, 231, 221, 0.08)',
    borderRightWidth: 1,
    borderRightColor: 'rgba(0, 0, 0, 0.25)',
  },
  ribbon: {
    position: 'absolute',
    top: -5,
    right: 6,
    width: 7,
    height: 11,
    backgroundColor: colors.accent.keyIdea,
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
  },
  topBand: {
    width: '100%',
    alignItems: 'center',
    gap: 5,
  },
  embossedRule: {
    width: '66%',
    height: 1,
    backgroundColor: 'rgba(227, 165, 61, 0.34)',
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minHeight: 5,
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  titleBox: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  spineTitle: {
    fontFamily: typography.body.fontFamily,
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
    letterSpacing: 0.2,
  },
  spineTitleSelected: {
    color: colors.accent.keyIdea,
  },
  bottomBand: {
    width: '100%',
    alignItems: 'center',
    gap: 4,
  },
  countText: {
    fontFamily: typography.body.fontFamily,
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(237, 231, 221, 0.72)',
  },
  countTextSelected: {
    color: colors.accent.keyIdea,
    fontWeight: '700',
  },
});

export default BookSpine;
