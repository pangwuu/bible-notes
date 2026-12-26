/**
 * BookshelfView — Edge-to-edge clothbound shelves with arrangement controls,
 * Shelf/List toggle, and a "Recently studied" horizontal strip placed below the shelves.
 */

import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, typography } from '../../constants/theme';
import { SelectedScrollRow } from '../SelectedScrollRow';
import { Note, formatPassageDisplay } from '../../types/note';
import {
  BookShelfGroup,
  BooksDisplayMode,
  SHELF_ARRANGEMENT_OPTIONS,
  ShelfArrangement,
  SpineTextDirection,
  formatShortNoteDate,
  getNoteSectionsPresent,
  getNoteTimestampMs,
} from '../../utils/notesLibrary';
import BookSpine from './BookSpine';

export interface BookshelfViewProps {
  shelves: BookShelfGroup[];
  selectedBook: string | null;
  arrangement: ShelfArrangement;
  displayMode: BooksDisplayMode;
  spineDirection: SpineTextDirection;
  recentNotes: Note[];
  showRecentStrip?: boolean;
  onSelectBook: (book: string) => void;
  onChangeArrangement: (arrangement: ShelfArrangement) => void;
  onToggleDisplayMode: (mode: BooksDisplayMode) => void;
  onSelectNote: (noteId: string) => void;
  onSeeAllNotes: () => void;
  renderListFallback?: () => React.ReactNode;
}

const SECTION_BORDER_COLOR: Record<'light' | 'question' | 'arrow', string> = {
  light: colors.accent.keyIdea,
  question: colors.accent.question,
  arrow: colors.accent.application,
};

export const BookshelfView: React.FC<BookshelfViewProps> = ({
  shelves,
  selectedBook,
  arrangement,
  displayMode,
  spineDirection,
  recentNotes,
  showRecentStrip = true,
  onSelectBook,
  onChangeArrangement,
  onToggleDisplayMode,
  onSelectNote,
  onSeeAllNotes,
  renderListFallback,
}) => {
  return (
    <View style={styles.root}>
      {/* Compact Arrangement Bar + 1-tap Shelf/List Toggle */}
      <View style={styles.toolbarRow}>
        <SelectedScrollRow
          selectedKey={arrangement}
          contentContainerStyle={styles.arrangementStrip}
          accessibilityLabel="Shelf arrangement options"
        >
          {SHELF_ARRANGEMENT_OPTIONS.map((opt) => {
            const active = opt.id === arrangement;
            return (
              <Pressable
                key={opt.id}
                testID={`arrangement-pill-${opt.id}`}
                onPress={() => onChangeArrangement(opt.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={({ pressed }) => [
                  styles.arrangementPill,
                  active && styles.arrangementPillActive,
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.arrangementText,
                    active && styles.arrangementTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </SelectedScrollRow>

        <Pressable
          testID="toggle-books-display-mode"
          onPress={() => onToggleDisplayMode(displayMode === 'shelf' ? 'list' : 'shelf')}
          accessibilityRole="button"
          accessibilityLabel={
            displayMode === 'shelf' ? 'Switch to book list view' : 'Switch to bookshelf view'
          }
          style={({ pressed }) => [styles.modeButton, pressed && styles.pressed]}
        >
          <Ionicons
            name={displayMode === 'shelf' ? 'list-outline' : 'library-outline'}
            size={16}
            color={colors.accent.keyIdea}
          />
          <Text style={styles.modeButtonText}>
            {displayMode === 'shelf' ? 'List' : 'Shelf'}
          </Text>
        </Pressable>
      </View>

      {/* Main Shelf or List Body */}
      {displayMode === 'list' && renderListFallback ? (
        renderListFallback()
      ) : (
        <View style={styles.shelvesContainer}>
          {shelves.map((shelf) => (
            <View
              key={shelf.id}
              testID={`bookshelf-group-${shelf.id}`}
              style={styles.shelfSection}
            >
              <View style={styles.shelfHeader}>
                <Text style={styles.shelfTitle}>{shelf.title}</Text>
                <Text style={styles.shelfCount}>
                  {shelf.totalNotes} {shelf.totalNotes === 1 ? 'note' : 'notes'}
                </Text>
              </View>

              <SelectedScrollRow
                selectedKey={selectedBook ?? null}
                snapToAlignment="start"
                decelerationRate="fast"
                contentContainerStyle={styles.shelfScrollContent}
                style={styles.shelfScroll}
                accessibilityLabel={`${shelf.title} bookshelf`}
              >
                {shelf.books.map((entry) => (
                  <BookSpine
                    key={entry.book}
                    entry={entry}
                    selected={selectedBook === entry.book}
                    direction={spineDirection}
                    onPress={onSelectBook}
                  />
                ))}
              </SelectedScrollRow>

              {/* Flat hairline shelf plank */}
              <View style={styles.shelfRail} />
            </View>
          ))}
        </View>
      )}

      {/* Recently Studied Carousel (explicitly positioned below the shelves) */}
      {showRecentStrip && recentNotes.length > 0 ? (
        <View style={styles.recentSection}>
          <View style={styles.recentHeader}>
            <Text style={styles.recentHeading}>Recently studied</Text>
            <Pressable
              onPress={onSeeAllNotes}
              accessibilityRole="button"
              accessibilityLabel="See all notes"
              style={styles.seeAllButton}
            >
              <Text style={styles.seeAllText}>See all</Text>
            </Pressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToAlignment="start"
            decelerationRate="fast"
            contentContainerStyle={styles.recentScrollContent}
          >
            {recentNotes.slice(0, 4).map((note) => {
              const primarySec = getNoteSectionsPresent(note)[0] || 'light';
              const passageDisplay =
                note.passage?.display ||
                note.passage?.displayString ||
                formatPassageDisplay(note.passage || {});
              const dateLabel = formatShortNoteDate(getNoteTimestampMs(note));

              return (
                <Pressable
                  key={note.id}
                  testID={`recent-note-card-${note.id}`}
                  onPress={() => onSelectNote(note.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`Recent note on ${passageDisplay}`}
                  style={({ pressed }) => [
                    styles.recentCard,
                    { borderLeftColor: SECTION_BORDER_COLOR[primarySec] },
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={styles.recentCardTop}>
                    <Text style={styles.recentPassage} numberOfLines={1}>
                      {passageDisplay}
                    </Text>
                    {dateLabel ? (
                      <Text style={styles.recentDate}>{dateLabel}</Text>
                    ) : null}
                  </View>
                  <Text style={styles.recentTitle} numberOfLines={1}>
                    {note.title || passageDisplay}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: {
    width: '100%',
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  arrangementStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingRight: spacing.xs,
  },
  arrangementPill: {
    minHeight: 40,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    justifyContent: 'center',
    alignItems: 'center',
  },
  arrangementPillActive: {
    backgroundColor: colors.bg.surfaceRaised,
    borderColor: colors.accent.keyIdea,
  },
  arrangementText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '500',
    color: colors.text.secondary,
  },
  arrangementTextActive: {
    color: colors.accent.keyIdea,
    fontWeight: '600',
  },
  modeButton: {
    minHeight: 44,
    minWidth: 68,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    flexShrink: 0,
  },
  modeButtonText: {
    ...typography.caption,
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent.keyIdea,
  },
  shelvesContainer: {
    paddingTop: spacing.xs,
  },
  shelfSection: {
    marginBottom: spacing.lg,
  },
  shelfHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.xs,
  },
  shelfTitle: {
    ...typography.label,
    fontSize: 13,
    color: colors.text.secondary,
  },
  shelfCount: {
    ...typography.caption,
    color: colors.text.disabled,
  },
  shelfScroll: {
    width: '100%',
  },
  shelfScrollContent: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 5,
    paddingHorizontal: spacing.md,
    paddingTop: 12,
    minHeight: 176,
  },
  shelfRail: {
    height: 7,
    backgroundColor: colors.bg.surface,
    borderTopWidth: 1,
    borderTopColor: '#3D362D',
    borderBottomWidth: 1,
    borderBottomColor: '#141210',
  },
  recentSection: {
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  recentHeading: {
    ...typography.label,
    color: colors.text.primary,
    fontWeight: '600',
  },
  seeAllButton: {
    minHeight: 36,
    paddingHorizontal: spacing.xs,
    justifyContent: 'center',
  },
  seeAllText: {
    ...typography.label,
    fontSize: 13,
    color: colors.accent.keyIdea,
  },
  recentScrollContent: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  recentCard: {
    width: 210,
    backgroundColor: colors.bg.surface,
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    borderLeftWidth: 3,
    padding: spacing.sm + 4,
  },
  recentCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  recentPassage: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    fontWeight: '600',
    color: colors.accent.keyIdea,
  },
  recentDate: {
    fontSize: 12,
    color: colors.text.secondary,
    flexShrink: 0,
  },
  recentTitle: {
    marginTop: 4,
    fontSize: 14,
    fontWeight: '500',
    color: colors.text.primary,
  },
  pressed: {
    opacity: 0.85,
  },
});

export default BookshelfView;
