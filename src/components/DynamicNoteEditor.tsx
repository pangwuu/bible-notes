/**
 * Dynamic Minimalist Unbordered Note Editor
 * Supports up to 10 dynamic sections defined by any NoteTemplate (Swedish, SOAP, Inductive, Custom).
 * Governed strictly by DESIGN.md.
 */

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Pressable,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TemplateIcon } from './TemplateIcon';
import { colors, spacing, radii, typography } from '../constants/theme';
import { getSectionColor } from '../constants/templates';
import { NoteVisibility, NoteSectionValue } from '../types/note';
import { NoteTemplate } from '../types/template';
import TagInput from './TagInput';
import VersePill from './VersePill';
import { measureTextareaHeight } from '../utils/measureTextareaHeight';

const IS_WEB = Platform.OS === 'web';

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
  const [inputHeights, setInputHeights] = useState<Record<string, number>>({});
  const inputRefs = useRef<Record<string, TextInput | null>>({});
  const { width: windowWidth } = useWindowDimensions();

  // Web: measure every section after each commit that could change wrapping (text edits,
  // programmatic inserts, window resizes). Running in a layout effect means the corrected
  // height is applied before the browser paints, so there's no visible jump.
  useLayoutEffect(() => {
    if (!IS_WEB) return;
    const measured: Record<string, number> = {};
    for (const [id, input] of Object.entries(inputRefs.current)) {
      if (!input) continue;
      const node = input as unknown as HTMLTextAreaElement;
      measured[id] = Math.max(MIN_SECTION_INPUT_HEIGHT, Math.ceil(measureTextareaHeight(node)));
    }
    setInputHeights((prev) => {
      const changed = Object.keys(measured).some((id) => prev[id] !== measured[id]);
      return changed ? { ...prev, ...measured } : prev;
    });
  }, [sections, windowWidth]);
  const combinedSuggestions = useMemo(() => {
    return Array.from(new Set([...(suggestionTags || []), ...COMMON_TAG_SUGGESTIONS]));
  }, [suggestionTags]);

  const resolveSectionColor = (sec: NoteSectionValue, templateSec?: any) => {
    return getSectionColor(sec.id, sec.color || templateSec?.color);
  };

  return (
    <View style={styles.container}>
      {/* Visibility Toggle Row */}
      {!hideVisibility && (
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
      {templateSelector && (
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
        const measuredHeight = sectionId ? inputHeights[sectionId] : undefined;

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
                <TemplateIcon name={iconName} size={15} color={color} />
                <Text style={[styles.sectionCaption, { color }]}>
                  {section.title}
                </Text>
              </View>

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

              <TextInput
                ref={(input) => {
                  if (sectionId) inputRefs.current[sectionId] = input;
                }}
                value={section.content}
                accessibilityLabel={section.title}
                onChangeText={(val) => onChangeSection(idx, val)}
                onContentSizeChange={(e) => {
                  const nextHeight = Math.max(
                    MIN_SECTION_INPUT_HEIGHT,
                    Math.ceil(e.nativeEvent.contentSize.height)
                  );
                  if (sectionId) {
                    // Web reports max(content, current height) here, so it can't shrink;
                    // the layout effect above measures web instead.
                    if (!IS_WEB) {
                      setInputHeights((prev) => {
                        if (prev[sectionId] === nextHeight) return prev;
                        return { ...prev, [sectionId]: nextHeight };
                      });
                    }
                    onSectionContentSizeChange?.(
                      sectionId,
                      e.nativeEvent.contentSize.width,
                      e.nativeEvent.contentSize.height
                    );
                  }
                }}
                onFocus={() => {
                  if (sectionId) onFocusSection?.(sectionId);
                }}
                onSelectionChange={(e) => {
                  if (!sectionId) return;
                  const { start, end } = e.nativeEvent.selection;
                  onSelectionChangeSection?.(sectionId, start, end);
                }}
                onBlur={() => {
                  if (sectionId) onBlurSection?.(sectionId);
                  onBlur?.();
                }}
                placeholder={placeholder}
                placeholderTextColor={colors.text.secondary}
                multiline
                scrollEnabled={false}
                textAlignVertical="top"
                autoCapitalize="sentences"
                autoCorrect={true}
                editable={editable}
                style={[
                  styles.unborderedInput,
                  measuredHeight ? { height: measuredHeight } : null,
                ]}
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
    gap: 6,
    marginBottom: spacing.xs,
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
  unborderedInput: {
    ...typography.body,
    color: colors.text.primary,
    minHeight: MIN_SECTION_INPUT_HEIGHT,
    paddingTop: 4,
    paddingBottom: 28,
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
});

export default DynamicNoteEditor;
