import React, { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { colors, spacing, radii, typography } from '../constants/theme';
import { formatPassageDisplay } from '../types/note';
import { NoteDraft, listNewNoteDrafts, clearDraft } from '../services/noteDraftStore';
import { onNotesChanged } from '../state/noteTrash';
import { Alert } from '../utils/alert';

interface UnfinishedDraftsProps {
  uid: string | undefined;
}

/**
 * Cards for new notes that were left before they reached the server: no passage
 * yet, offline, or the app was closed mid-note. Each can be resumed or discarded.
 */
export default function UnfinishedDrafts({ uid }: UnfinishedDraftsProps) {
  const router = useRouter();
  const [drafts, setDrafts] = useState<NoteDraft[]>([]);

  const load = useCallback(() => {
    if (!uid) return;
    listNewNoteDrafts(uid)
      .then((found) =>
        setDrafts((prev) =>
          prev.length === found.length &&
          prev.every((d, i) => d.key === found[i].key && d.savedAt === found[i].savedAt)
            ? prev
            : found
        )
      )
      .catch(() => {});
  }, [uid]);

  useFocusEffect(load);
  useEffect(() => onNotesChanged(load), [load]);

  const confirmDiscard = (draft: NoteDraft) => {
    Alert.alert(
      'Discard unfinished note?',
      'Everything you wrote in this unfinished note will be deleted.',
      [
        { text: 'Keep draft', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            clearDraft(draft.key);
            setDrafts((prev) => prev.filter((d) => d.key !== draft.key));
          },
        },
      ]
    );
  };

  if (drafts.length === 0) return null;

  return (
    <View>
      {drafts.map((draft) => {
        const draftLabel =
          draft.payload.title.trim() ||
          (draft.payload.passage ? formatPassageDisplay(draft.payload.passage) : 'No passage yet');
        return (
          <View key={draft.key} style={styles.draftCard}>
            <Ionicons name="create-outline" size={18} color={colors.accent.keyIdea} />
            <View style={styles.draftTextCol}>
              <Text style={styles.draftTitle}>Unfinished note</Text>
              <Text style={styles.draftMeta} numberOfLines={1}>
                {draftLabel}
              </Text>
            </View>
            <Pressable
              onPress={() => confirmDiscard(draft)}
              style={styles.draftButton}
              accessibilityRole="button"
              accessibilityLabel={`Discard unfinished note: ${draftLabel}`}
            >
              <Text style={[styles.draftButtonText, styles.draftButtonMuted]}>Discard</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push({ pathname: '/note/edit', params: { draft: draft.key } })}
              style={styles.draftButton}
              accessibilityRole="button"
              accessibilityLabel={`Resume unfinished note: ${draftLabel}`}
            >
              <Text style={styles.draftButtonText}>Resume</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  draftCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: colors.bg.surface,
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent.keyIdea,
  },
  draftTextCol: {
    flex: 1,
    minWidth: 0,
  },
  draftTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  draftMeta: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  draftButton: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  draftButtonText: {
    ...typography.label,
    color: colors.accent.keyIdea,
    fontWeight: '600',
  },
  draftButtonMuted: {
    color: colors.text.secondary,
  },
});
