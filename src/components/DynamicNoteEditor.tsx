/**
 * Dynamic Minimalist Unbordered Note Editor
 * Supports up to 10 dynamic sections defined by any NoteTemplate (Swedish, SOAP, Inductive, Custom).
 * Governed strictly by DESIGN.md.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TemplateIcon } from './TemplateIcon';
import { colors, spacing, radii, typography } from '../constants/theme';
import { getSectionColor } from '../constants/templates';
import { NoteVisibility, NoteSectionValue } from '../types/note';
import { NoteTemplate } from '../types/template';
import TagInput from './TagInput';
import VersePill from './VersePill';
import {
  KeyboardFit,
  RichSectionInput,
  SectionFormatPanel,
  SectionFormatToggle,
} from './richEditor/RichSectionInput';
import { revealActiveCaret } from './richEditor/activeEditor';
import { extractVerseReferences } from '../utils/verseLinkUtils';

export interface DynamicNoteEditorProps {
  template: NoteTemplate;
  sections: NoteSectionValue[];
  tags: string[];
  visibility: NoteVisibility;
  onChangeSection: (index: number, val: string) => void;
  onAddTag: (tag: string) => void;
  onRemoveTag: (tag: string) => void;
  onChangeVisibility: (val: NoteVisibility) => void;
  onBlur?: () => void;
  editable?: boolean;
  suggestionTags?: string[];
  templateSelector?: React.ReactNode;
  onFocusTagInput?: () => void;
  onPreviewVerse?: (startVerse: number, endVerse: number, context?: { book?: string; chapter?: number; verses?: number[] }) => void;
  onRemoveVerseReference?: (sectionIndex: number, referenceIndex: number) => void;
  onSectionLayout?: (sectionId: string, y: number, height: number) => void;
  onSectionContentSizeChange?: (sectionId: string, width: number, height: number) => void;
  onFocusSection?: (sectionId: string) => void;
  onBlurSection?: (sectionId: string) => void;
  onSelectionChangeSection?: (sectionId: string, start: number, end: number) => void;
  hideVisibility?: boolean;
}

const MIN_SECTION_INPUT_HEIGHT = 64;
/** Moving between sections blurs one before focusing the next; wait this long before leaving writing mode. */
const WRITING_EXIT_DELAY_MS = 150;

const COMMON_TAG_SUGGESTIONS = [
  'faith',
  'grace',
  'assurance',
  'discipleship',
  'salvation',
  'prayer',
  'hope',
  'love',
  'wisdom',
  'repentance',
];

export const DynamicNoteEditor: React.FC<DynamicNoteEditorProps> = ({
  template,
  sections,
  tags,
  visibility,
  onChangeSection,
  onAddTag,
  onRemoveTag,
  onChangeVisibility,
  onBlur,
  editable = true,
  suggestionTags,
  templateSelector,
  onFocusTagInput,
  onPreviewVerse,
  onRemoveVerseReference,
  onSectionLayout,
  onSectionContentSizeChange,
  onFocusSection,
  onBlurSection,
  onSelectionChangeSection,
  hideVisibility = false,
}) => {
  // Writing mode: while a section has focus, the set-once rows (visibility,
  // template) fold away so the text gets the space above the keyboard.
  const [writingSectionId, setWritingSectionId] = useState<string | null>(null);
  const writingExitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isWriting = writingSectionId !== null;
  const [formatOpen, setFormatOpen] = useState(false);

  useEffect(() => {
    setFormatOpen(false);
  }, [writingSectionId]);

  const startWriting = (sectionId: string) => {
    if (writingExitTimer.current) clearTimeout(writingExitTimer.current);
    writingExitTimer.current = null;
    setWritingSectionId(sectionId);
  };
  const stopWriting = (sectionId: string) => {
    if (writingExitTimer.current) clearTimeout(writingExitTimer.current);
    writingExitTimer.current = setTimeout(() => {
      writingExitTimer.current = null;
      setWritingSectionId((current) => (current === sectionId ? null : current));
    }, WRITING_EXIT_DELAY_MS);
  };

  useEffect(() => () => {
    if (writingExitTimer.current) clearTimeout(writingExitTimer.current);
  }, []);

  // Folding the rows away moves the section up; keep the cursor on screen.
  useEffect(() => {
    if (isWriting) revealActiveCaret();
  }, [isWriting]);

  const combinedSuggestions = useMemo(() => {
    return Array.from(new Set([...(suggestionTags || []), ...COMMON_TAG_SUGGESTIONS]));
  }, [suggestionTags]);

  const resolveSectionColor = (sec: NoteSectionValue, templateSec?: any) => {
    return getSectionColor(sec.id, sec.color || templateSec?.color);
  };

  return (
    <View style={styles.container}>
      {/* Visibility Toggle Row */}
      {!hideVisibility && !isWriting && (
        <>
          <View style={styles.metaRow}>
            <View style={styles.headerLeft}>
              <Ionicons name="eye-outline" size={15} color={colors.text.secondary} />
              <Text style={styles.metaLabel}>Visibility</Text>
            </View>
            <View
              style={styles.visibilityToggle}
              accessibilityRole="radiogroup"
              accessibilityLabel="Note visibility"
            >
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: visibility === 'friends', selected: visibility === 'friends' }}
                accessibilityLabel="Note visibility: friends"
                onPress={() => onChangeVisibility('friends')}
                style={[
                  styles.visOption,
                  visibility === 'friends' && styles.visOptionActive,
                ]}
              >
                <Ionicons
                  name="people"
                  size={14}
                  color={visibility === 'friends' ? colors.bg.base : colors.text.secondary}
                />
                <Text
                  style={[
                    styles.visText,
                    visibility === 'friends' && styles.visTextActive,
                  ]}
                >
                  Friends
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: visibility === 'private', selected: visibility === 'private' }}
                accessibilityLabel="Note visibility: private"
                onPress={() => onChangeVisibility('private')}
                style={[
                  styles.visOption,
                  visibility === 'private' && styles.visOptionActive,
                ]}
              >
                <Ionicons
                  name="lock-closed"
                  size={14}
                  color={visibility === 'private' ? colors.bg.base : colors.text.secondary}
                />
                <Text
                  style={[
                    styles.visText,
                    visibility === 'private' && styles.visTextActive,
                  ]}
                >
                  Private
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.divider} accessibilityRole="none" importantForAccessibility="no" />
        </>
      )}

      {/* Template Quick Selector (Underneath Scripture Component, Below Visibility) */}
      {templateSelector && !isWriting && (
        <>
          <View style={styles.templateSelectorWrapper}>
            {templateSelector}
          </View>
          <View style={styles.divider} accessibilityRole="none" importantForAccessibility="no" />
        </>
      )}

      {/* Dynamic Sections */}
      {sections.map((section, idx) => {
        const templateSec = template.sections[idx] || template.sections.find((s) => s.id === section.id);
        const iconName = (section.icon || templateSec?.icon || 'document-text-outline') as any;
        const color = resolveSectionColor(section, templateSec);
        const placeholder =
          templateSec?.placeholder || `Write your reflection for ${section.title}...`;
        const sectionId = section.id;
        const isFocusedSection = Boolean(sectionId) && writingSectionId === sectionId;

        return (
          <React.Fragment key={section.id || idx}>
            <View
              style={styles.section}
              onLayout={(e) => {
                if (sectionId) {
                  onSectionLayout?.(
                    sectionId,
                    e.nativeEvent.layout.y,
                    e.nativeEvent.layout.height
                  );
                }
              }}
            >
              <View style={styles.sectionHeaderRow}>
                <View
                  style={[
                    styles.sectionLabel,
                    isWriting && writingSectionId !== sectionId ? styles.sectionLabelResting : null,
                  ]}
                >
                  <TemplateIcon name={iconName} size={15} color={color} />
                  <Text style={[styles.sectionCaption, { color }]}>
                    {section.title}
                  </Text>
                </View>
                <SectionFormatToggle
                  visible={isFocusedSection}
                  open={formatOpen}
                  onToggle={() => setFormatOpen((o) => !o)}
                  accentColor={color}
                />
              </View>

              <SectionFormatPanel visible={isFocusedSection && formatOpen} accentColor={color} />

              {/* Section Attached Verse Pills */}
              {section.verseReferences && section.verseReferences.length > 0 && (
                <View style={styles.pillBar}>
                  {section.verseReferences.map((ref, rIdx) => (
                    <VersePill
                      key={rIdx}
                      startVerse={ref.startVerse}
                      endVerse={ref.endVerse}
                      book={ref.book}
                      chapter={ref.chapter}
                      verses={ref.verses}
                      color={color}
                      onPress={() => onPreviewVerse?.(ref.startVerse, ref.endVerse, { book: ref.book, chapter: ref.chapter, verses: ref.verses })}
                      onRemove={() => onRemoveVerseReference?.(idx, rIdx)}
                    />
                  ))}
                </View>
              )}

              <RichSectionInput
                value={section.content}
                accessibilityLabel={section.title}
                accentColor={color}
                placeholder={placeholder}
                editable={editable}
                minHeight={MIN_SECTION_INPUT_HEIGHT}
                onChangeText={(val) => onChangeSection(idx, val)}
                onContentSizeChange={(width, height) => {
                  if (sectionId) onSectionContentSizeChange?.(sectionId, width, height);
                }}
                onFocus={() => {
                  if (!sectionId) return;
                  startWriting(sectionId);
                  onFocusSection?.(sectionId);
                }}
                onSelectionChange={(start, end) => {
                  if (sectionId) onSelectionChangeSection?.(sectionId, start, end);
                }}
                onBlur={() => {
                  if (sectionId) {
                    stopWriting(sectionId);
                    onBlurSection?.(sectionId);
                  }
                  onBlur?.();
                }}
                onPressVerseTag={(tag) => {
                  const ref = extractVerseReferences(tag)[0];
                  if (!ref) return;
                  onPreviewVerse?.(ref.startVerse, ref.endVerse, {
                    book: ref.book,
                    chapter: ref.chapter,
                    verses: ref.verses,
                  });
                }}
              />
            </View>
            <View style={styles.divider} accessibilityRole="none" importantForAccessibility="no" />
          </React.Fragment>
        );
      })}

      {/* Tag Chips Management via TagInput */}
      <TagInput
        tags={tags}
        onAddTag={onAddTag}
        onRemoveTag={onRemoveTag}
        suggestions={combinedSuggestions}
        maxTags={5}
        editable={editable}
        onFocus={onFocusTagInput}
      />
      <KeyboardFit />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingVertical: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaLabel: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '600',
  },
  templateSelectorWrapper: {
    paddingHorizontal: 0,
    paddingVertical: 0,
  },
  visibilityToggle: {
    flexDirection: 'row',
    backgroundColor: colors.bg.surface,
    borderRadius: radii.controls,
    padding: 2,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  visOption: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 32,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 4,
    borderRadius: radii.controls,
    gap: 4,
  },
  visOptionActive: {
    backgroundColor: colors.text.primary,
  },
  visText: {
    ...typography.caption,
    color: colors.text.secondary,
    fontWeight: '500',
  },
  visTextActive: {
    color: colors.bg.base,
    fontWeight: '600',
  },
  divider: {
    height: 1,
    backgroundColor: colors.border.hairline,
    marginVertical: spacing.sm,
  },
  section: {},
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: spacing.xs,
  },
  sectionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionLabelResting: {
    opacity: 0.55,
  },
  sectionCaption: {
    ...typography.caption,
    fontWeight: '600',
  },
  pillBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 2,
    marginBottom: spacing.xs,
  },
});

export default DynamicNoteEditor;
