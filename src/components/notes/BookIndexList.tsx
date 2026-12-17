/**
 * BookIndexList — Scannable horizontal book rows grouped by the active ShelfArrangement.
 * Enforces flex: 1, minWidth: 0 and single-line truncation on book titles so count badges
 * and chevrons never clip or overflow on 320px devices.
 */

import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, typography } from '../../constants/theme';
import { BookShelfGroup, formatChapterSpan } from '../../utils/notesLibrary';

export interface BookIndexListProps {
  shelves: BookShelfGroup[];
  selectedBook: string | null;
  compactRail?: boolean;
  onSelectBook: (book: string) => void;
}

const SECTION_DOT_COLORS: Record<'light' | 'question' | 'arrow', string> = {
  light: colors.accent.keyIdea,
  question: colors.accent.question,
  arrow: colors.accent.application,
};

export const BookIndexList: React.FC<BookIndexListProps> = ({
  shelves,
  selectedBook,
  compactRail = false,
  onSelectBook,
}) => {
  return (
    <View style={styles.container}>
      {shelves.map((group) => (
        <View key={group.id} style={styles.group}>
          <Text style={styles.groupLabel}>{group.title}</Text>
          <View style={styles.card}>
            {group.books.map((entry, idx) => {
              const isSelected = selectedBook === entry.book;
              const isLast = idx === group.books.length - 1;
              const chapterSpan = formatChapterSpan(entry.chapters);

              return (
                <Pressable
                  key={entry.book}
                  testID={`book-index-row-${entry.book}`}
                  onPress={() => onSelectBook(entry.book)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${entry.book}, ${entry.noteCount} ${entry.noteCount === 1 ? 'note' : 'notes'}`}
                  style={({ pressed }) => [
                    styles.row,
                    !isLast && styles.rowDivider,
                    isSelected && styles.rowSelected,
                    pressed && styles.rowPressed,
                  ]}
                >
                  <View style={styles.titleCol}>
                    <Text
                      testID={`book-index-title-${entry.book}`}
                      numberOfLines={1}
                      ellipsizeMode="tail"
                      style={[
                        styles.bookTitle,
                        isSelected && styles.bookTitleSelected,
                      ]}
                    >
                      {entry.book}
                    </Text>

                    <View style={styles.metaRow}>
                      {chapterSpan ? (
                        <Text style={styles.chapterSpan} numberOfLines={1}>
                          {chapterSpan}
                        </Text>
                      ) : null}
                      <View style={styles.dotsRow}>
                        {entry.sectionsPresent.map((sec) => (
                          <View
                            key={sec}
                            style={[styles.dot, { backgroundColor: SECTION_DOT_COLORS[sec] }]}
                          />
                        ))}
                      </View>
                    </View>
                  </View>

                  <View style={styles.trailing}>
                    <View style={styles.countBadge}>
                      <Text style={styles.countText}>{entry.noteCount}</Text>
                    </View>
                    {!compactRail ? (
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={colors.text.disabled}
                      />
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  group: {
    marginBottom: spacing.md,
  },
  groupLabel: {
    ...typography.label,
    fontSize: 13,
    color: colors.text.secondary,
    marginBottom: spacing.xs + 2,
  },
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    paddingHorizontal: spacing.md - 2,
    paddingVertical: spacing.sm + 2,
    gap: spacing.sm,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border.hairline,
  },
  rowSelected: {
    backgroundColor: colors.bg.surfaceRaised,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent.keyIdea,
  },
  rowPressed: {
    backgroundColor: colors.bg.surfaceRaised,
  },
  titleCol: {
    flex: 1,
    minWidth: 0,
  },
  bookTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text.primary,
  },
  bookTitleSelected: {
    color: colors.accent.keyIdea,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  chapterSpan: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  trailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexShrink: 0,
  },
  countBadge: {
    backgroundColor: colors.bg.surfaceRaised,
    borderRadius: radii.controls,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  countText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.text.secondary,
  },
});

export default BookIndexList;
