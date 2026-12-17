/**
 * ActiveFilterChips — Dismissible horizontal filter chips displayed uniformly
 * across Books, All, and Tags tabs whenever any filter is active.
 */

import React from 'react';
import { Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, typography } from '../../constants/theme';
import { SwedishSectionFilter, VisibilityFilter } from '../../utils/notesLibrary';

export interface ActiveFilterChipsProps {
  selectedTag: string | null;
  section: SwedishSectionFilter;
  visibility: VisibilityFilter;
  onClearTag: () => void;
  onClearSection: () => void;
  onClearVisibility: () => void;
  onClearAll: () => void;
}

const SECTION_LABELS: Record<'light' | 'question' | 'arrow', { label: string; color: string }> = {
  light: { label: 'Key idea', color: colors.accent.keyIdea },
  question: { label: 'Question', color: colors.accent.question },
  arrow: { label: 'Application', color: colors.accent.application },
};

export const ActiveFilterChips: React.FC<ActiveFilterChipsProps> = ({
  selectedTag,
  section,
  visibility,
  onClearTag,
  onClearSection,
  onClearVisibility,
  onClearAll,
}) => {
  const hasAny = Boolean(selectedTag || section || visibility !== 'all');
  if (!hasAny) return null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      accessibilityLabel="Active filters"
    >
      {selectedTag ? (
        <Pressable
          testID="active-chip-tag"
          onPress={onClearTag}
          accessibilityRole="button"
          accessibilityLabel={`Remove tag filter ${selectedTag}`}
          style={[styles.chip, { borderColor: colors.accent.keyIdea }]}
        >
          <Text style={styles.chipText}>#{selectedTag}</Text>
          <Ionicons name="close" size={14} color={colors.text.secondary} />
        </Pressable>
      ) : null}

      {section ? (
        <Pressable
          testID="active-chip-section"
          onPress={onClearSection}
          accessibilityRole="button"
          accessibilityLabel={`Remove section filter ${SECTION_LABELS[section].label}`}
          style={[styles.chip, { borderColor: SECTION_LABELS[section].color }]}
        >
          <Text style={styles.chipText}>{SECTION_LABELS[section].label}</Text>
          <Ionicons name="close" size={14} color={colors.text.secondary} />
        </Pressable>
      ) : null}

      {visibility !== 'all' ? (
        <Pressable
          testID="active-chip-visibility"
          onPress={onClearVisibility}
          accessibilityRole="button"
          accessibilityLabel={`Remove visibility filter ${visibility}`}
          style={[
            styles.chip,
            {
              borderColor:
                visibility === 'friends' ? colors.accent.social : colors.text.secondary,
            },
          ]}
        >
          <Text style={styles.chipText}>
            {visibility === 'friends' ? 'Friends only' : 'Private only'}
          </Text>
          <Ionicons name="close" size={14} color={colors.text.secondary} />
        </Pressable>
      ) : null}

      <Pressable
        testID="active-chip-clear-all"
        onPress={onClearAll}
        accessibilityRole="button"
        accessibilityLabel="Clear all filters"
        style={styles.clearAllBtn}
      >
        <Text style={styles.clearAllText}>Clear all</Text>
      </Pressable>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    gap: spacing.xs + 2,
  },
  chip: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.controls,
    borderWidth: 1,
    backgroundColor: colors.bg.surfaceRaised,
  },
  chipText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '500',
    color: colors.text.primary,
  },
  clearAllBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  clearAllText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '600',
    color: colors.text.secondary,
  },
});

export default ActiveFilterChips;
