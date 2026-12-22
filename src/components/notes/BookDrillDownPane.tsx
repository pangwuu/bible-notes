/**
 * BookDrillDownPane — Shared book notes view for Mobile drill-down and Desktop/Tablet right pane.
 * Provides single-line truncated header, mobile Back button, chapter jump pills,
 * sort toggle, New note button, and a virtualized FlatList constrained to readingMaxWidth.
 */

import React from 'react';
import { View, Text, Pressable, FlatList, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, typography, layout } from '../../constants/theme';
import { Note } from '../../types/note';
import { NotesSortMode, getSortLabel } from '../../utils/notesLibrary';
import NoteCard from '../NoteCard';
import EmptyState from '../EmptyState';

export interface BookDrillDownPaneProps {
  book: string;
  notes: Note[];
  chapters: number[];
  selectedChapter: number | null;
  sortBy: NotesSortMode;
  showBackButton?: boolean;
  showNewNoteButton?: boolean;
  headerBanner?: React.ReactNode;
  onBack?: () => void;
  onSelectChapter: (chapter: number | null) => void;
  onToggleSort: () => void;
  onNewNote: (book: string) => void;
  onOpenNote: (noteId: string) => void;
  onClearFilters?: () => void;
}

export const BookDrillDownPane: React.FC<BookDrillDownPaneProps> = ({
  book,
  notes,
  chapters,
  selectedChapter,
  sortBy,
  showBackButton = false,
  showNewNoteButton = false,
  headerBanner,
  onBack,
  onSelectChapter,
  onToggleSort,
  onNewNote,
  onOpenNote,
  onClearFilters,
}) => {
  return (
    <View style={styles.root}>
      {/* Book Header */}
      <View style={styles.headerContainer}>
        <View style={styles.headerInner}>
          <View style={styles.headerRow}>
            {showBackButton && onBack ? (
              <Pressable
                testID="drilldown-back-button"
                onPress={onBack}
                accessibilityRole="button"
                accessibilityLabel="Back to books"
                style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
              >
                <Ionicons name="chevron-back" size={20} color={colors.accent.keyIdea} />
              </Pressable>
            ) : null}

            <View style={styles.titleBlock}>
              <Text
                testID="drilldown-book-title"
                numberOfLines={1}
                ellipsizeMode="tail"
                style={styles.bookTitle}
              >
                {book}
              </Text>
              <Text style={styles.countLabel}>
                {notes.length} {notes.length === 1 ? 'note' : 'notes'}
              </Text>
            </View>

            <View style={styles.actionsRow}>
              <Pressable
                testID="drilldown-sort-toggle"
                onPress={onToggleSort}
                accessibilityRole="button"
                accessibilityLabel={`Sort notes, currently ${getSortLabel(sortBy)}`}
                style={({ pressed }) => [styles.sortButton, pressed && styles.pressed]}
              >
                <Text style={styles.sortButtonText}>
                  {getSortLabel(sortBy)}
                </Text>
              </Pressable>

              {showNewNoteButton ? (
                <Pressable
                  testID="drilldown-new-note-button"
                  onPress={() => onNewNote(book)}
                  accessibilityRole="button"
                  accessibilityLabel={`New note in ${book}`}
                  style={({ pressed }) => [styles.newButton, pressed && styles.pressed]}
                >
                  <Ionicons name="add" size={16} color={colors.bg.base} />
                  <Text style={styles.newButtonText}>New note</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Horizontal Chapter Jump Strip */}
          {chapters.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chapterStrip}
              accessibilityLabel={`Chapters in ${book}`}
            >
              <Pressable
                testID="chapter-chip-all"
                onPress={() => onSelectChapter(null)}
                accessibilityRole="button"
                accessibilityState={{ selected: selectedChapter === null }}
                style={[
                  styles.chapterChip,
                  selectedChapter === null && styles.chapterChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chapterChipText,
                    selectedChapter === null && styles.chapterChipTextActive,
                  ]}
                >
                  All chapters
                </Text>
              </Pressable>
              {chapters.map((ch) => {
                const active = selectedChapter === ch;
                return (
                  <Pressable
                    key={ch}
                    testID={`chapter-chip-${ch}`}
                    onPress={() => onSelectChapter(active ? null : ch)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.chapterChip,
                      active && styles.chapterChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chapterChipText,
                        active && styles.chapterChipTextActive,
                      ]}
                    >
                      Ch. {ch}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : null}
        </View>
      </View>

      {/* Virtualized Notes List */}
      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={headerBanner ? <View style={styles.bannerSlot}>{headerBanner}</View> : null}
        ListEmptyComponent={
          <EmptyState
            icon="search-outline"
            title="No matching notes"
            subtitle={`No notes in ${book} match your current filters.`}
            actionLabel={onClearFilters ? 'Clear filters' : undefined}
            onAction={onClearFilters}
          />
        }
        renderItem={({ item }) => (
          <View style={styles.cardWrapper}>
            <NoteCard
              note={item}
              showCreatedDate={sortBy === 'created'}
              onPress={() => onOpenNote(item.id)}
            />
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.bg.base,
  },
  headerContainer: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.hairline,
    backgroundColor: colors.bg.base,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.sm + 2,
  },
  headerInner: {
    width: '100%',
    maxWidth: layout.readingMaxWidth,
    alignSelf: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  backButton: {
    minWidth: 44,
    minHeight: 44,
    marginLeft: -spacing.sm,
    borderRadius: radii.controls,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  bookTitle: {
    ...typography.title,
    color: colors.text.primary,
  },
  countLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 1,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    flexShrink: 0,
  },
  sortButton: {
    minHeight: 40,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sortButtonText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '500',
    color: colors.text.primary,
  },
  newButton: {
    minHeight: 40,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radii.controls,
    backgroundColor: colors.accent.keyIdea,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  newButtonText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '600',
    color: colors.bg.base,
  },
  chapterStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingTop: spacing.sm + 2,
  },
  chapterChip: {
    minHeight: 40,
    paddingHorizontal: spacing.sm + 4,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chapterChipActive: {
    backgroundColor: colors.accent.keyIdea,
    borderColor: colors.accent.keyIdea,
  },
  chapterChipText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '500',
    color: colors.text.secondary,
  },
  chapterChipTextActive: {
    color: colors.bg.base,
    fontWeight: '600',
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: 96,
  },
  bannerSlot: {
    width: '100%',
    maxWidth: layout.readingMaxWidth,
    alignSelf: 'center',
    marginBottom: spacing.sm,
  },
  cardWrapper: {
    width: '100%',
    maxWidth: layout.readingMaxWidth,
    alignSelf: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
});

export default BookDrillDownPane;
