import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Pressable,
  ScrollView,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radii, typography } from '../constants/theme';
import { formatVerseRangeLabel } from '../utils/verseLinkUtils';

export interface VersePreviewModalProps {
  visible: boolean;
  onClose: () => void;
  passageRef: string;
  startVerse: number;
  endVerse: number;
  book?: string;
  chapter?: number;
  verses?: number[];
  verseText: string;
  loading?: boolean;
  translation?: string;
  attribution?: string;
  onViewInContext?: () => void;
  canJumpToPassage?: boolean;
  customTitle?: string;
  /** Shows an Edit button in the header, for previews opened from an editable reference. */
  onEdit?: () => void;
  /** Called once the sheet has finished closing. */
  onDismiss?: () => void;
}

export default function VersePreviewModal({
  visible,
  onClose,
  passageRef,
  startVerse,
  endVerse,
  book,
  chapter,
  verses,
  verseText,
  loading = false,
  translation = 'NIV',
  attribution,
  onViewInContext,
  canJumpToPassage = true,
  customTitle,
  onEdit,
  onDismiss,
}: VersePreviewModalProps) {
  const title = customTitle || (book
    ? formatVerseRangeLabel(startVerse, endVerse, { book, chapter }, verses)
    : `${passageRef} (${formatVerseRangeLabel(startVerse, endVerse, undefined, verses)})`);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={onDismiss}
    >
      <View style={styles.modalRoot}>
        {/* Backdrop overlay */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss verse preview"
        />

        {/* Bottom Sheet Container */}
        <View style={styles.sheetContainer}>
          {/* Header Row */}
          <View style={styles.headerRow}>
            <View style={styles.headerLeft}>
              <Ionicons name="book-outline" size={18} color={colors.accent.keyIdea} />
              <Text style={styles.headerTitle} numberOfLines={1}>
                {title}
              </Text>
              <View style={styles.translationBadge}>
                <Text style={styles.translationText}>{translation}</Text>
              </View>
            </View>
            {onEdit && (
              <Pressable
                onPress={onEdit}
                style={styles.editButton}
                accessibilityRole="button"
                accessibilityLabel={`Edit reference ${title}`}
                hitSlop={8}
              >
                <Ionicons name="create-outline" size={16} color={colors.accent.keyIdea} />
                <Text style={styles.editButtonText}>Edit</Text>
              </Pressable>
            )}
            <Pressable
              onPress={onClose}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel="Close verse preview"
              hitSlop={8}
            >
              <Ionicons name="close" size={20} color={colors.text.secondary} />
            </Pressable>
          </View>

          {/* Divider */}
          <View style={styles.divider} />

          {/* Verse Content */}
          <ScrollView
            style={styles.scrollBody}
            contentContainerStyle={styles.scrollContent}
            bounces={true}
            showsVerticalScrollIndicator={true}
          >
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="small" color={colors.accent.keyIdea} />
                <Text style={styles.emptyText}>Loading Bible verses...</Text>
              </View>
            ) : verseText ? (
              <Text style={styles.verseText}>{verseText}</Text>
            ) : (
              <Text style={styles.emptyText}>No Bible text available.</Text>
            )}
          </ScrollView>

          {/* Copyright Attribution Line */}
          {attribution ? (
            <View style={styles.attributionRow}>
              <Text style={styles.attributionText}>{attribution}</Text>
            </View>
          ) : null}

          {/* Bottom Action Footer */}
          {onViewInContext && canJumpToPassage && (
            <View style={styles.footerRow}>
              <Pressable
                style={styles.viewInContextButton}
                onPress={() => {
                  // Match floating "To Bible": blur before scroll so Modal focus restore
                  // cannot scroll the notes TextInput back into view after jump.
                  Keyboard.dismiss();
                  onClose();
                  onViewInContext();
                }}
                accessibilityRole="button"
                accessibilityLabel="Jump to Scripture passage"
              >
                <Ionicons name="arrow-up-circle-outline" size={17} color={colors.accent.keyIdea} />
                <Text style={styles.viewInContextText}>Jump to Passage</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    backgroundColor: 'rgba(26, 24, 22, 0.75)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: colors.bg.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    borderTopWidth: 1,
    borderColor: colors.border.hairline,
    maxHeight: '80%',
    minHeight: 180,
    paddingBottom: spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.xs + 2,
    marginRight: spacing.sm,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.text.primary,
  },
  translationBadge: {
    backgroundColor: colors.bg.surfaceRaised,
    borderRadius: radii.content,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  translationText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.accent.keyIdea,
  },
  closeButton: {
    padding: 4,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    marginRight: spacing.xs,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  editButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accent.keyIdea,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border.hairline,
    marginHorizontal: spacing.md,
  },
  scrollBody: {
    flexGrow: 0,
    flexShrink: 1,
  },
  scrollContent: {
    padding: spacing.md,
    flexGrow: 1,
  },
  loadingContainer: {
    paddingVertical: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  verseText: {
    fontFamily: typography.body.fontFamily,
    fontSize: 16,
    lineHeight: 24,
    color: colors.text.primary,
  },
  emptyText: {
    fontSize: 14,
    color: colors.text.secondary,
    fontStyle: 'italic',
  },
  attributionRow: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border.hairline,
  },
  attributionText: {
    fontSize: 11,
    color: colors.text.secondary,
    lineHeight: 14,
  },
  footerRow: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border.hairline,
  },
  viewInContextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.bg.surfaceRaised,
    borderRadius: radii.controls,
    paddingVertical: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  viewInContextText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.accent.keyIdea,
  },
});
