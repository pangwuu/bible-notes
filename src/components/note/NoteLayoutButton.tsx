/**
 * Header button that switches every note on this device between side by side and stacked.
 * It draws the layout a press leads to, and is absent where only stacked fits.
 */

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Tooltip } from 'react-native-paper';
import { colors } from '../../constants/theme';
import { useStudySplit } from '../../hooks/useStudySplit';

export default function NoteLayoutButton() {
  const { canSplit, isSplit, toggleLayout } = useStudySplit();
  if (!canSplit) return null;

  const label = isSplit ? 'Stack Bible above note' : 'Show Bible beside note';
  return (
    <Tooltip title={label}>
      <Pressable
        onPress={toggleLayout}
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <View style={[styles.frame, !isSplit && styles.frameSplit]}>
          <View style={styles.pane} />
          <View style={isSplit ? styles.lineAcross : styles.lineDown} />
          <View style={styles.pane} />
        </View>
      </Pressable>
    </Tooltip>
  );
}

const LINE = 2;

const styles = StyleSheet.create({
  button: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frame: {
    width: 22,
    height: 20,
    borderWidth: LINE,
    borderRadius: 4,
    borderColor: colors.accent.keyIdea,
  },
  frameSplit: {
    flexDirection: 'row',
  },
  pane: {
    flex: 1,
  },
  lineAcross: {
    height: LINE,
    backgroundColor: colors.accent.keyIdea,
  },
  lineDown: {
    width: LINE,
    backgroundColor: colors.accent.keyIdea,
  },
});
