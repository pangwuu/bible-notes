import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { TemplateIcon } from './TemplateIcon';
import { colors, spacing, radius } from '../constants/theme';
import { Note, formatPassageDisplay } from '../types/note';
import { getSectionColor } from '../constants/templates';
import {
  cleanNoteSnippet,
  computeNoteComposition,
  DEFAULT_MAX_SPINE_SEGMENTS,
  formatCompositionAccessibilitySummary,
} from '../utils/noteComposition';
import { NoteCompositionSpine } from './NoteCompositionSpine';
import { formatShortNoteDate, getNoteCreatedMs, getNoteTimestampMs } from '../utils/notesLibrary';

export interface NoteCardProps {
  note: Note;
  onPress: () => void;
  /** Show when the note was created instead of when it was last edited. */
  showCreatedDate?: boolean;
  style?: any;
}

export const NoteCard: React.FC<NoteCardProps> = ({ note, onPress, showCreatedDate = false, style }) => {
  // Determine preview snippet from actual user content
  let rawSnippet = '';

  if (note.sections && note.sections.length > 0) {
    const firstNonEmpty = note.sections.find((s) => s.content && cleanNoteSnippet(s.content));
    if (firstNonEmpty) {
      rawSnippet = firstNonEmpty.content;
    }
  } else if (note.lightContent && cleanNoteSnippet(note.lightContent)) {
    rawSnippet = note.lightContent;
  } else if (note.questionContent && cleanNoteSnippet(note.questionContent)) {
    rawSnippet = note.questionContent;
  } else if (note.arrowContent && cleanNoteSnippet(note.arrowContent)) {
    rawSnippet = note.arrowContent;
  } else if (
    !note.sections &&
    note.lightContent === undefined &&
    note.questionContent === undefined &&
    note.arrowContent === undefined &&
    note.content &&
    cleanNoteSnippet(note.content)
  ) {
    rawSnippet = note.content;
  }

  const previewSnippet = cleanNoteSnippet(rawSnippet);
  const composition = computeNoteComposition(note);
  const hasSpine = composition.length > 0;
  const compositionSummary = formatCompositionAccessibilitySummary(composition);

  const filledSections =
    note.sections && note.sections.length > 0
      ? note.sections.filter(
          (sec) => Boolean(sec.content?.trim()) || Boolean(sec.verseReferences && sec.verseReferences.length > 0)
        )
      : [];
  const visibleSections = filledSections.slice(0, DEFAULT_MAX_SPINE_SEGMENTS);
  const hiddenSectionCount = Math.max(0, filledSections.length - DEFAULT_MAX_SPINE_SEGMENTS);

  const passageDisplay = note.passage
    ? note.passage.display || note.passage.displayString || formatPassageDisplay(note.passage)
    : 'Scripture Note';

  const dateLabel = formatShortNoteDate(
    showCreatedDate ? getNoteCreatedMs(note) : getNoteTimestampMs(note)
  );

  const accessibilityLabel = compositionSummary
    ? `Note on ${passageDisplay}. ${compositionSummary}`
    : `Note on ${passageDisplay}`;

  return (
    <Pressable
      style={[
        styles.card,
        hasSpine && styles.cardWithSpine,
        style,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <NoteCompositionSpine segments={composition} />
      <View style={styles.cardBody}>
        <View style={styles.headerRow}>
          <View style={styles.titleColumn}>
            {note.title ? (
              <>
                <Text style={styles.noteTitle} numberOfLines={2} ellipsizeMode="tail">
                  {note.title}
                </Text>
                <Text style={styles.passageSubref} numberOfLines={1} ellipsizeMode="tail">
                  {passageDisplay}
                </Text>
              </>
            ) : (
              <Text style={styles.passageRef} numberOfLines={2} ellipsizeMode="tail">
                {passageDisplay}
              </Text>
            )}
          </View>
          <View style={styles.metaColumn}>
            {dateLabel ? (
              <Text style={styles.dateLabel} numberOfLines={1}>
                {dateLabel}
              </Text>
            ) : null}
            <View style={styles.indicators}>
              {/* Quiet social indicator only when shared with friends */}
              {note.visibility === 'friends' ? (
                <Ionicons
                  name="people"
                  size={13}
                  color={colors.accentSocial}
                />
              ) : null}

              {note.sections && note.sections.length > 0 ? (
                <>
                  {visibleSections.map((sec) => (
                    <TemplateIcon
                      key={sec.id}
                      name={sec.icon || 'document-text-outline'}
                      size={13}
                      color={getSectionColor(sec.id, sec.color)}
                    />
                  ))}
                  {hiddenSectionCount > 0 ? (
                    <Text style={styles.moreIconsText}>+{hiddenSectionCount}</Text>
                  ) : null}
                </>
              ) : (
                <>
                  {note.lightContent ? (
                    <Ionicons name="bulb-outline" size={13} color={colors.accentKeyIdea} />
                  ) : null}
                  {note.questionContent ? (
                    <Ionicons name="help-circle-outline" size={13} color={colors.accentQuestion} />
                  ) : null}
                  {note.arrowContent ? (
                    <Ionicons name="footsteps-outline" size={13} color={colors.accentApplication} />
                  ) : null}
                </>
              )}
            </View>
          </View>
        </View>

        {previewSnippet ? (
          <Text numberOfLines={2} style={styles.snippet}>
            {previewSnippet}
          </Text>
        ) : (
          <Text numberOfLines={1} style={styles.emptySnippet}>
            No reflection written yet
          </Text>
        )}

        {note.tags && note.tags.length > 0 ? (
          <View style={styles.tagRow}>
            {note.tags.slice(0, 2).map((tag) => (
              <View key={tag} style={styles.tagChip}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
            {note.tags.length > 2 ? (
              <Text style={styles.extraTagsText}>+{note.tags.length - 2}</Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: colors.bgSurface,
    borderRadius: radius.content,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    marginBottom: spacing.sm,
  },
  cardWithSpine: {
    borderLeftWidth: 0,
  },
  cardBody: {
    flex: 1,
    padding: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  titleColumn: {
    flex: 1,
    minWidth: 0,
    marginRight: spacing.sm,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  passageSubref: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.accentKeyIdea,
  },
  passageRef: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
    marginRight: spacing.sm,
  },
  metaColumn: {
    alignItems: 'flex-end',
    gap: 4,
    flexShrink: 0,
  },
  dateLabel: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  indicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexShrink: 0,
  },
  moreIconsText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  indicatorSymbol: {
    fontSize: 14,
  },
  snippet: {
    fontSize: 14,
    color: colors.textSecondary,
    fontFamily: 'SourceSerifPro',
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  emptySnippet: {
    fontSize: 13,
    color: colors.textDisabled,
    fontFamily: 'SourceSerifPro',
    fontStyle: 'italic',
    lineHeight: 18,
    marginBottom: spacing.xs,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  tagChip: {
    backgroundColor: colors.bgSurfaceRaised,
    borderRadius: radius.control,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  tagText: {
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '400',
  },
  extraTagsText: {
    fontSize: 12,
    color: colors.textDisabled,
    fontWeight: '500',
  },
});

export default NoteCard;
