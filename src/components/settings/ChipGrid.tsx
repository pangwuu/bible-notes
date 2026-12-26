import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from 'react-native-paper';
import { colors, radius, spacing } from '../../constants/theme';

interface ChipGridProps<T extends string | number> {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Four equal columns, for short labels such as translation names. */
  quarters?: boolean;
}

/** A single choice from many short options. */
export function ChipGrid<T extends string | number>({
  label,
  options,
  value,
  onChange,
  quarters,
}: ChipGridProps<T>) {
  return (
    <View style={styles.grid} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Button
            key={option.value}
            mode={selected ? 'contained' : 'outlined'}
            buttonColor={selected ? colors.accentKeyIdea : undefined}
            textColor={selected ? colors.bgBase : colors.textPrimary}
            accessibilityState={{ selected }}
            style={[styles.chip, quarters && styles.quarter, !selected && styles.outlined]}
            labelStyle={styles.label}
            onPress={() => onChange(option.value)}
          >
            {option.label}
          </Button>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  chip: {
    borderRadius: radius.control,
    minWidth: 70,
    flexGrow: 1,
  },
  quarter: {
    flexBasis: '22%',
    maxWidth: '24%',
  },
  outlined: {
    borderColor: colors.borderHairline,
    backgroundColor: colors.bgSurfaceRaised,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginVertical: 4,
    marginHorizontal: 8,
  },
});
