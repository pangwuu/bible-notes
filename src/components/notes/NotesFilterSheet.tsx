/**
 * NotesFilterSheet — Unified Filter, Sort & Shelf Display modal sheet.
 * Renders as a bottom sheet (16px top corners, bg.surfaceRaised) on phones
 * and a centered modal dialog on tablet/desktop screens.
 */

import React from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, typography } from '../../constants/theme';
import {
  NotesSortMode,
  SHELF_ARRANGEMENT_OPTIONS,
  ShelfArrangement,
  SpineTextDirection,
  SwedishSectionFilter,
  VisibilityFilter,
} from '../../utils/notesLibrary';

export interface NotesFilterSheetProps {
  visible: boolean;
  sortBy: NotesSortMode;
  shelfArrangement: ShelfArrangement;
  spineDirection: SpineTextDirection;
  section: SwedishSectionFilter;
  visibility: VisibilityFilter;
  selectedTag: string | null;
  tagCounts: Array<[string, number]>;
  onClose: () => void;
  onChangeSort: (sort: NotesSortMode) => void;
  onChangeArrangement: (arrangement: ShelfArrangement) => void;
  onChangeSpineDirection: (dir: SpineTextDirection) => void;
  onChangeSection: (section: SwedishSectionFilter) => void;
  onChangeVisibility: (vis: VisibilityFilter) => void;
  onChangeTag: (tag: string | null) => void;
  onResetFilters: () => void;
}

export const NotesFilterSheet: React.FC<NotesFilterSheetProps> = ({
  visible,
  sortBy,
  shelfArrangement,
  spineDirection,
  section,
  visibility,
  selectedTag,
  tagCounts,
  onClose,
  onChangeSort,
  onChangeArrangement,
  onChangeSpineDirection,
  onChangeSection,
  onChangeVisibility,
  onChangeTag,
  onResetFilters,
}) => {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.backdrop, isWide && styles.backdropCentered]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close filter sheet"
        />

        <View style={[styles.sheet, isWide && styles.sheetDialog]}>
          {!isWide ? <View style={styles.handle} /> : null}

          <View style={styles.headerRow}>
            <Text style={styles.headerTitle}>Filter and display</Text>
            <Pressable
              testID="filter-sheet-close"
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={styles.closeButton}
            >
              <Ionicons name="close" size={20} color={colors.text.secondary} />
            </Pressable>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Sort order */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Sort notes</Text>
              <View style={styles.twoColRow}>
                {[
                  { id: 'recent' as const, label: 'Most recent' },
                  { id: 'canonical' as const, label: 'Bible order' },
                ].map((opt) => {
                  const active = sortBy === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`filter-sort-${opt.id}`}
                      onPress={() => onChangeSort(opt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.optionBtn, active && styles.optionBtnActive]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          active && styles.optionTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Bookshelf Arrangement */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Bookshelf arrangement</Text>
              <View style={styles.wrapRow}>
                {SHELF_ARRANGEMENT_OPTIONS.map((opt) => {
                  const active = shelfArrangement === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`filter-arrangement-${opt.id}`}
                      onPress={() => onChangeArrangement(opt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.chipBtn, active && styles.optionBtnActive]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          active && styles.optionTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Spine Text Direction */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Spine text direction</Text>
              <View style={styles.twoColRow}>
                {[
                  { id: 'down' as const, label: 'Top to bottom' },
                  { id: 'up' as const, label: 'Bottom to top' },
                ].map((opt) => {
                  const active = spineDirection === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`filter-spine-dir-${opt.id}`}
                      onPress={() => onChangeSpineDirection(opt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[styles.optionBtn, active && styles.optionBtnActive]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          active && styles.optionTextActive,
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Swedish Method Section */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Swedish Method section</Text>
              <View style={styles.wrapRow}>
                {[
                  { id: null as SwedishSectionFilter, label: 'Any section', accent: colors.accent.keyIdea, icon: 'layers-outline' as const },
                  { id: 'light' as SwedishSectionFilter, label: 'Key idea', accent: colors.accent.keyIdea, icon: 'bulb-outline' as const },
                  { id: 'question' as SwedishSectionFilter, label: 'Question', accent: colors.accent.question, icon: 'help-circle-outline' as const },
                  { id: 'arrow' as SwedishSectionFilter, label: 'Application', accent: colors.accent.application, icon: 'footsteps-outline' as const },
                ].map((opt) => {
                  const active = section === opt.id;
                  return (
                    <Pressable
                      key={opt.label}
                      testID={`filter-section-${opt.id ?? 'all'}`}
                      onPress={() => onChangeSection(opt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.chipBtn,
                        styles.iconChipBtn,
                        active && {
                          backgroundColor: colors.bg.base,
                          borderColor: opt.accent,
                        },
                      ]}
                    >
                      <Ionicons
                        name={opt.icon}
                        size={15}
                        color={active || opt.id !== null ? opt.accent : colors.text.secondary}
                      />
                      <Text
                        style={[
                          styles.optionText,
                          active && { color: opt.accent, fontWeight: '600' },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Visibility */}
            <View style={styles.sectionBlock}>
              <Text style={styles.sectionLabel}>Visibility</Text>
              <View style={styles.threeColRow}>
                {[
                  { id: 'all' as VisibilityFilter, label: 'All' },
                  { id: 'friends' as VisibilityFilter, label: 'Friends' },
                  { id: 'private' as VisibilityFilter, label: 'Private' },
                ].map((opt) => {
                  const active = visibility === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`filter-visibility-${opt.id}`}
                      onPress={() => onChangeVisibility(opt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.optionBtn,
                        active && {
                          backgroundColor: colors.bg.base,
                          borderColor: colors.accent.social,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          active && { color: colors.accent.social, fontWeight: '600' },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Tags */}
            {tagCounts.length > 0 ? (
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionLabel}>Tag</Text>
                <View style={styles.wrapRow}>
                  <Pressable
                    testID="filter-tag-all"
                    onPress={() => onChangeTag(null)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: selectedTag === null }}
                    style={[styles.chipBtn, selectedTag === null && styles.optionBtnActive]}
                  >
                    <Text
                      style={[
                        styles.optionText,
                        selectedTag === null && styles.optionTextActive,
                      ]}
                    >
                      All tags
                    </Text>
                  </Pressable>
                  {tagCounts.map(([tag, count]) => {
                    const active = selectedTag === tag;
                    return (
                      <Pressable
                        key={tag}
                        testID={`filter-tag-${tag}`}
                        onPress={() => onChangeTag(active ? null : tag)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        style={[styles.chipBtn, active && styles.optionBtnActive]}
                      >
                        <Text
                          style={[
                            styles.optionText,
                            active && styles.optionTextActive,
                          ]}
                        >
                          #{tag} ({count})
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* Footer */}
          <View style={styles.footerRow}>
            <Pressable
              testID="filter-sheet-reset"
              onPress={onResetFilters}
              accessibilityRole="button"
              accessibilityLabel="Reset filters"
              style={styles.resetButton}
            >
              <Text style={styles.resetButtonText}>Reset</Text>
            </Pressable>
            <Pressable
              testID="filter-sheet-done"
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Done"
              style={styles.doneButton}
            >
              <Text style={styles.doneButtonText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(26, 24, 22, 0.78)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  backdropCentered: {
    justifyContent: 'center',
    padding: spacing.lg,
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '84%',
    backgroundColor: colors.bg.surfaceRaised,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: 1,
    borderColor: colors.border.hairline,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 4,
    paddingBottom: spacing.lg,
  },
  sheetDialog: {
    borderRadius: 12,
    borderWidth: 1,
    maxWidth: 460,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.text.disabled,
    opacity: 0.5,
    alignSelf: 'center',
    marginBottom: spacing.sm + 2,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  headerTitle: {
    ...typography.title,
    fontSize: 18,
    color: colors.text.primary,
  },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: radii.controls,
  },
  scrollBody: {
    gap: spacing.md,
    paddingBottom: spacing.sm,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  sectionLabel: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '600',
    color: colors.text.secondary,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  threeColRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  optionBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
  },
  chipBtn: {
    minHeight: 40,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.sm + 4,
  },
  iconChipBtn: {
    flexDirection: 'row',
    gap: 6,
  },
  optionBtnActive: {
    backgroundColor: colors.accent.keyIdea,
    borderColor: colors.accent.keyIdea,
  },
  optionText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '500',
    color: colors.text.primary,
  },
  optionTextActive: {
    color: colors.bg.base,
    fontWeight: '600',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm + 4,
    borderTopWidth: 1,
    borderTopColor: colors.border.hairline,
  },
  resetButton: {
    minHeight: 44,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radii.controls,
    justifyContent: 'center',
  },
  resetButtonText: {
    ...typography.label,
    color: colors.text.secondary,
  },
  doneButton: {
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.controls,
    backgroundColor: colors.accent.keyIdea,
    justifyContent: 'center',
    alignItems: 'center',
  },
  doneButtonText: {
    ...typography.label,
    fontWeight: '600',
    color: colors.bg.base,
  },
});

export default NotesFilterSheet;
