import React from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius } from '../constants/theme';
import { Note, formatPassageDisplay } from '../types/note';
import { TemplateIcon } from './TemplateIcon';
import { getSectionColor } from '../constants/templates';
import {
  computeNoteComposition,
  DEFAULT_MAX_SPINE_SEGMENTS,
  formatCompositionAccessibilitySummary,
} from '../utils/noteComposition';
import { NoteCompositionSpine } from './NoteCompositionSpine';

export interface RandomReflectionCardProps {
  note: Note;
  onPress: () => void;
  onShuffle: () => void;
  style?: any;
}

export const RandomReflectionCard: React.FC<RandomReflectionCardProps> = ({
  note,
  onPress,
  onShuffle,
  style,
}) => {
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
    : 'Past Reflection';

  const accessibilityTitle = note.title
    ? `${note.title} (${passageDisplay})`
    : passageDisplay;

  const accessibilityLabel = compositionSummary
    ? `Rediscover reflection on ${accessibilityTitle}. ${compositionSummary}`
    : `Rediscover reflection on ${accessibilityTitle}`;

  return (
    <View style={[styles.card, hasSpine && styles.cardWithSpine, style]}>
      <NoteCompositionSpine segments={composition} />
      <View style={styles.cardBody}>
        <View style={styles.topRow}>
          <View style={styles.titleGroup}>
            <Ionicons name="sparkles-outline" size={15} color={colors.accentKeyIdea} />
            <Text style={styles.cardHeaderTitle}>Past reflection</Text>
          </View>

          <Pressable
            onPress={onShuffle}
            hitSlop={12}
            style={styles.shuffleButton}
            accessibilityRole="button"
            accessibilityLabel="Shuffle reflection"
          >
            <Ionicons name="shuffle-outline" size={16} color={colors.textSecondary} />
            <Text style={styles.shuffleText}>Shuffle</Text>
          </Pressable>
        </View>

        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          style={styles.bodyTrigger}
        >
          <View style={styles.passageRow}>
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
                <Text style={styles.passageRef} numberOfLines={1}>
                  {passageDisplay}
                </Text>
              )}
            </View>

            <View style={styles.sectionIndicators}>
              {note.sections && note.sections.length > 0 ? (
                <>
                  {visibleSections.map((sec) => (
                    <TemplateIcon
                      key={sec.id}
                      name={sec.icon || 'document-text-outline'}
                      size={14}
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
                    <Ionicons name="bulb-outline" size={14} color={colors.accentKeyIdea} />
                  ) : null}
                  {note.questionContent ? (
                    <Ionicons name="help-circle-outline" size={14} color={colors.accentQuestion} />
                  ) : null}
                  {note.arrowContent ? (
                    <Ionicons name="footsteps-outline" size={14} color={colors.accentApplication} />
                  ) : null}
                </>
              )}
            </View>
          </View>

          {note.tags && note.tags.length > 0 ? (
            <View style={styles.tagRow}>
              {note.tags.slice(0, 3).map((tag) => (
                <View key={tag} style={styles.tagChip}>
                  <Text style={styles.tagText}>#{tag}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </Pressable>
      </View>
    </View>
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
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs + 4,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  cardHeaderTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.accentKeyIdea,
    letterSpacing: 0.3,
  },
  shuffleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.bgSurfaceRaised,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.control,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  shuffleText: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.textSecondary,
  },
  bodyTrigger: {
    paddingTop: 2,
  },
  passageRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleColumn: {
    flex: 1,
    marginRight: spacing.sm,
  },
  noteTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    lineHeight: 20,
    marginBottom: 2,
  },
  passageSubref: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.textSecondary,
    lineHeight: 16,
  },
  passageRef: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    flex: 1,
    marginRight: spacing.sm,
  },
  sectionIndicators: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  moreIconsText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  tagChip: {
    backgroundColor: colors.bgSurfaceRaised,
    borderRadius: radius.control,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 2,
  },
  tagText: {
    fontSize: 11,
    color: colors.textSecondary,
  },
});

export default RandomReflectionCard;
