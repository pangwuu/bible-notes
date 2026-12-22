/**
 * NotesSortRow — Note count with one-tap sort order and direction buttons.
 * Wraps onto a second line when the pane is too narrow or text is enlarged.
 */

import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, typography } from '../../constants/theme';
import {
  NotesSortMode,
  getNextSortMode,
  getSortDirectionLabel,
  getSortLabel,
} from '../../utils/notesLibrary';

export interface NotesSortRowProps {
  countLabel: string;
  sortBy: NotesSortMode;
  sortReversed: boolean;
  onChangeSort: (sort: NotesSortMode) => void;
  onChangeSortReversed: (reversed: boolean) => void;
}

export const NotesSortRow: React.FC<NotesSortRowProps> = ({
  countLabel,
  sortBy,
  sortReversed,
  onChangeSort,
  onChangeSortReversed,
}) => {
  const directionLabel = getSortDirectionLabel(sortBy, sortReversed);
  return (
    <View style={styles.row}>
      <Text style={styles.count}>{countLabel}</Text>
      <View style={styles.buttons}>
        <Pressable
          testID="notes-sort-toggle"
          onPress={() => onChangeSort(getNextSortMode(sortBy))}
          accessibilityRole="button"
          accessibilityLabel={`Sort notes, currently ${getSortLabel(sortBy)}`}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>{getSortLabel(sortBy)}</Text>
        </Pressable>
        <Pressable
          testID="notes-sort-direction"
          onPress={() => onChangeSortReversed(!sortReversed)}
          accessibilityRole="button"
          accessibilityLabel={`Reverse order, currently ${directionLabel}`}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Ionicons
            name={sortReversed ? 'arrow-up' : 'arrow-down'}
            size={14}
            color={colors.text.primary}
          />
          <Text style={styles.buttonText}>{directionLabel}</Text>
        </Pressable>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: spacing.sm,
    rowGap: spacing.xs,
  },
  count: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  buttons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  button: {
    minHeight: 44,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 4,
  },
  buttonText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '500',
    color: colors.text.primary,
  },
  pressed: {
    opacity: 0.85,
  },
});

export default NotesSortRow;
