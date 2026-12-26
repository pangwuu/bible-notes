/** Text size stepper (A- [size] A+). The caller owns the value and saves it. */

import React from 'react';
import { View, Text, Pressable, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { colors, radii } from '../constants/theme';
import { BIBLE_TEXT_SIZE } from '../state/preferences';

interface FontSizeControlsProps {
  value: number;
  onSizeChange: (size: number) => void;
  range?: { min: number; max: number; step: number };
  /** Names the text being sized, for screen readers. */
  subject?: string;
  style?: StyleProp<ViewStyle>;
}

export const FontSizeControls: React.FC<FontSizeControlsProps> = ({
  value,
  onSizeChange,
  range = BIBLE_TEXT_SIZE,
  subject = 'Bible',
  style,
}) => {
  const smaller = Math.max(range.min, value - range.step);
  const larger = Math.min(range.max, value + range.step);

  return (
    <View style={[styles.fontSizeControls, style]}>
      <Pressable
        onPress={() => onSizeChange(smaller)}
        disabled={value === smaller}
        style={styles.fontBtn}
        accessibilityRole="button"
        accessibilityState={{ disabled: value === smaller }}
        accessibilityLabel={`Decrease ${subject} font size`}
        hitSlop={6}
      >
        <Text style={[styles.fontBtnText, value === smaller && styles.fontBtnTextDisabled]}>A-</Text>
      </Pressable>
      <Text style={styles.fontSizeLabel}>{value}</Text>
      <Pressable
        onPress={() => onSizeChange(larger)}
        disabled={value === larger}
        style={styles.fontBtn}
        accessibilityRole="button"
        accessibilityState={{ disabled: value === larger }}
        accessibilityLabel={`Increase ${subject} font size`}
        hitSlop={6}
      >
        <Text style={[styles.fontBtnText, value === larger && styles.fontBtnTextDisabled]}>A+</Text>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  fontSizeControls: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.surfaceRaised,
    borderRadius: radii.controls,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  fontBtn: {
    minWidth: 36,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text.secondary,
  },
  fontBtnTextDisabled: {
    color: colors.text.disabled,
  },
  fontSizeLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.primary,
    marginHorizontal: 3,
  },
});

export default FontSizeControls;
