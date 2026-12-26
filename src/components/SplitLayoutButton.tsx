/**
 * Header button that switches a screen between side by side and stacked panes. It draws
 * the layout a press leads to.
 */

import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Tooltip } from 'react-native-paper';
import { colors } from '../constants/theme';

interface SplitLayoutButtonProps {
  isSplit: boolean;
  /** Says what a press does. */
  label: string;
  onPress: () => void;
}

export default function SplitLayoutButton({ isSplit, label, onPress }: SplitLayoutButtonProps) {
  return (
    <Tooltip title={label}>
      <Pressable
        onPress={onPress}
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
