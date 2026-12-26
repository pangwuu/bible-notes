import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  Pressable,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useKeyboardDismissOnDrag } from '../hooks/useKeyboardDismissOnDrag';
import { TemplateIcon } from './TemplateIcon';
import { SelectedScrollRow } from './SelectedScrollRow';
import { colors, spacing, radii, typography } from '../constants/theme';
import {
  NoteTemplateSection,
  CURATED_TEMPLATE_ICONS,
  CURATED_TEMPLATE_COLORS,
  TEMPLATE_MAX_SECTIONS,
} from '../types/template';
import {
  TemplateDraft,
  TemplateDraftErrors,
  canAddSection,
  canRemoveSection,
  newSection,
} from '../utils/templateLibrary';

interface TemplateEditorFormProps {
  draft: TemplateDraft;
  errors: TemplateDraftErrors | null;
  /** Receives an updater, so several edits in one tick don't overwrite each other. */
  onChange: (update: (draft: TemplateDraft) => TemplateDraft) => void;
  /** Rendered after the last section, e.g. the Delete button. */
  footer?: React.ReactNode;
}

const COLOR_LABELS: Record<string, string> = {
  '#E3A53D': 'Amber',
  '#5B93C4': 'Blue',
  '#7BA05B': 'Sage green',
  '#B4789E': 'Dusty plum',
  '#C4664F': 'Terracotta red',
  '#D4A359': 'Ochre',
  '#4B9B94': 'Teal',
  '#9584B8': 'Lavender',
};

function formatColorName(hex: string): string {
  return COLOR_LABELS[hex.toUpperCase()] || hex;
}

function formatIconName(icon: string): string {
  return icon.replace(/-outline$/, '').replace(/-/g, ' ');
}

type PickerTarget = number | 'template' | null;

export const TemplateEditorForm: React.FC<TemplateEditorFormProps> = ({
  draft,
  errors,
  onChange,
  footer,
}) => {
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef<ScrollView>(null);
  const sectionLayoutMap = useRef<Record<string, number>>({});
  const keyboardDismissOnDrag = useKeyboardDismissOnDrag();
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);

  const update = (patch: Partial<TemplateDraft>) => onChange((d) => ({ ...d, ...patch }));

  const updateSection = (index: number, field: keyof NoteTemplateSection, value: string) => {
    onChange((d) => {
      const sections = [...d.sections];
      sections[index] = { ...sections[index], [field]: value };
      return { ...d, sections };
    });
  };

  const addSection = () => {
    onChange((d) =>
      canAddSection(d) ? { ...d, sections: [...d.sections, newSection(1, d.sections.length)] } : d
    );
  };

  const removeSection = (index: number) => {
    onChange((d) =>
      canRemoveSection(d) ? { ...d, sections: d.sections.filter((_, i) => i !== index) } : d
    );
  };

  const openPicker = (target: Exclude<PickerTarget, null>) => {
    Keyboard.dismiss();
    setPickerTarget(target);
  };

  const pickerColor =
    pickerTarget === 'template'
      ? draft.color
      : typeof pickerTarget === 'number'
      ? draft.sections[pickerTarget]?.color || colors.accent.keyIdea
      : colors.accent.keyIdea;

  const pickerIcon =
    pickerTarget === 'template'
      ? draft.icon
      : typeof pickerTarget === 'number'
      ? draft.sections[pickerTarget]?.icon || 'document-text-outline'
      : 'bulb-outline';

  const pickColor = (c: string) => {
    if (pickerTarget === 'template') update({ color: c });
    else if (typeof pickerTarget === 'number') updateSection(pickerTarget, 'color', c);
  };

  const pickIcon = (ic: string) => {
    if (pickerTarget === 'template') update({ icon: ic });
    else if (typeof pickerTarget === 'number') updateSection(pickerTarget, 'icon', ic);
    setPickerTarget(null);
  };

  const atMax = !canAddSection(draft);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 44 : 0}
      style={styles.keyboardAvoider}
    >
      <ScrollView
        ref={scrollViewRef}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        {...keyboardDismissOnDrag}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Text style={styles.label}>Template name</Text>
          <TextInput
            value={draft.name}
            onChangeText={(name) => update({ name })}
            placeholder="e.g., Weekly Sermon Notes"
            placeholderTextColor={colors.text.secondary}
            style={[styles.textInput, errors?.name ? styles.inputError : null]}
            accessibilityLabel="Template name"
          />
          {errors?.name ? <Text style={styles.errorText}>{errors.name}</Text> : null}

          <Text style={[styles.label, styles.labelSpaced]}>Description (optional)</Text>
          <TextInput
            value={draft.description}
            onChangeText={(description) => update({ description })}
            placeholder="Brief summary of how to use this template..."
            placeholderTextColor={colors.text.secondary}
            style={styles.textInput}
            accessibilityLabel="Template description"
          />

          <Text style={[styles.label, styles.labelSpaced]}>Icon and color</Text>
          <Pressable
            onPress={() => openPicker('template')}
            style={styles.iconSelectorRow}
            accessibilityRole="button"
            accessibilityLabel="Choose template icon and color"
          >
            <View style={[styles.iconCircle, { borderColor: draft.color }]}>
              <TemplateIcon name={draft.icon} size={20} color={draft.color} />
            </View>
            <View>
              <Text style={styles.iconSelectorText}>Change icon and color</Text>
              <View style={styles.colorPreviewRow}>
                <View style={[styles.colorDot, { backgroundColor: draft.color }]} />
                <Text style={styles.colorNameText}>{formatColorName(draft.color)}</Text>
              </View>
            </View>
          </Pressable>
        </View>

        <View style={styles.sectionsHeader}>
          <Text style={styles.sectionHeading}>
            Sections ({draft.sections.length}/{TEMPLATE_MAX_SECTIONS})
          </Text>
          <Pressable
            onPress={addSection}
            disabled={atMax}
            style={[styles.addSecBtn, atMax && styles.disabled]}
            accessibilityRole="button"
            accessibilityState={{ disabled: atMax }}
            accessibilityLabel="Add section"
          >
            <Ionicons name="add" size={16} color={colors.accent.keyIdea} />
            <Text style={styles.addSecText}>Add section</Text>
          </Pressable>
        </View>
        {atMax ? (
          <Text style={styles.hintText}>
            {TEMPLATE_MAX_SECTIONS} sections is the most a template can have.
          </Text>
        ) : null}

        {draft.sections.map((sec, idx) => {
          const secColor = sec.color || colors.accent.keyIdea;
          const sectionError = errors?.sections?.[sec.id];
          const scrollToCard = () => {
            const targetY = sectionLayoutMap.current[sec.id];
            if (typeof targetY === 'number') {
              scrollViewRef.current?.scrollTo({ y: Math.max(0, targetY - 12), animated: true });
            }
          };

          return (
            <View
              key={sec.id}
              style={styles.sectionCard}
              onLayout={(e) => {
                sectionLayoutMap.current[sec.id] = e.nativeEvent.layout.y;
              }}
            >
              <View style={styles.secCardHeader}>
                <Pressable
                  onPress={() => openPicker(idx)}
                  style={[styles.secIconBadge, { borderColor: secColor }]}
                  accessibilityRole="button"
                  accessibilityLabel={`Choose icon and color for section ${idx + 1}`}
                >
                  <TemplateIcon name={sec.icon || 'document-text-outline'} size={16} color={secColor} />
                </Pressable>

                <TextInput
                  value={sec.title}
                  onChangeText={(val) => updateSection(idx, 'title', val)}
                  onFocus={scrollToCard}
                  placeholder={`Section ${idx + 1} Title (e.g. Observation)`}
                  placeholderTextColor={colors.text.secondary}
                  style={[styles.secTitleInput, sectionError ? styles.inputError : null]}
                  accessibilityLabel={`Section ${idx + 1} title`}
                />

                {canRemoveSection(draft) && (
                  <Pressable
                    onPress={() => removeSection(idx)}
                    style={styles.removeSecBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove section ${idx + 1}`}
                  >
                    <Ionicons name="close" size={20} color={colors.text.secondary} />
                  </Pressable>
                )}
              </View>
              {sectionError ? <Text style={styles.errorText}>{sectionError}</Text> : null}

              <TextInput
                value={sec.placeholder || ''}
                onChangeText={(val) => updateSection(idx, 'placeholder', val)}
                onFocus={scrollToCard}
                placeholder="Helper prompt / placeholder (optional)..."
                placeholderTextColor={colors.text.secondary}
                style={styles.secPromptInput}
                accessibilityLabel={`Section ${idx + 1} helper prompt`}
              />
            </View>
          );
        })}

        {footer}
      </ScrollView>

      {pickerTarget !== null && (
        <View style={styles.pickerOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPickerTarget(null)}
            accessibilityRole="button"
            accessibilityLabel="Close icon and color picker"
          />
          <View style={styles.pickerContent}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerTitle}>Icon and color</Text>
              <Pressable
                onPress={() => setPickerTarget(null)}
                style={styles.pickerClose}
                accessibilityRole="button"
                accessibilityLabel="Done choosing icon and color"
              >
                <Ionicons name="close" size={20} color={colors.text.secondary} />
              </Pressable>
            </View>

            <Text style={styles.pickerSectionLabel}>Color</Text>
            <SelectedScrollRow
              selectedKey={pickerColor}
              contentContainerStyle={styles.colorPaletteRow}
            >
              {CURATED_TEMPLATE_COLORS.map((c) => {
                const isSelected = pickerColor === c;
                return (
                  <Pressable
                    key={c}
                    onPress={() => pickColor(c)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${formatColorName(c)} color`}
                    style={[styles.colorSwatch, { backgroundColor: c }, isSelected && styles.colorSwatchSelected]}
                  >
                    {isSelected && <Ionicons name="checkmark" size={16} color={colors.text.primary} />}
                  </Pressable>
                );
              })}
            </SelectedScrollRow>

            <Text style={[styles.pickerSectionLabel, styles.labelSpaced]}>Icon</Text>
            <ScrollView style={styles.iconScrollArea} showsVerticalScrollIndicator={false}>
              <View style={styles.iconGrid}>
                {CURATED_TEMPLATE_ICONS.map((ic) => {
                  const isSelected = pickerIcon === ic;
                  return (
                    <Pressable
                      key={ic}
                      onPress={() => pickIcon(ic)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      accessibilityLabel={`${formatIconName(ic)} icon`}
                      style={[
                        styles.iconGridCell,
                        isSelected && { borderColor: pickerColor, backgroundColor: colors.bg.surface },
                      ]}
                    >
                      <TemplateIcon
                        name={ic}
                        size={22}
                        color={isSelected ? pickerColor : colors.text.primary}
                      />
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  keyboardAvoider: {
    flex: 1,
    backgroundColor: colors.bg.base,
  },
  body: {
    padding: spacing.md,
    paddingBottom: 140,
  },
  card: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.controls,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    marginBottom: spacing.lg,
  },
  label: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.text.secondary,
    marginBottom: 4,
  },
  labelSpaced: {
    marginTop: spacing.sm,
  },
  textInput: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '400',
    color: colors.text.primary,
    backgroundColor: colors.bg.base,
    borderRadius: radii.controls,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  inputError: {
    borderColor: colors.accent.danger,
  },
  errorText: {
    ...typography.caption,
    color: colors.accent.danger,
    marginTop: 4,
  },
  hintText: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  iconSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 4,
    minHeight: 44,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.base,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  iconSelectorText: {
    ...typography.caption,
    color: colors.text.primary,
    fontWeight: '500',
  },
  colorPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  colorNameText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.text.secondary,
  },
  sectionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  sectionHeading: {
    ...typography.title,
    fontSize: 16,
    color: colors.text.primary,
  },
  addSecBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    minHeight: 36,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderColor: colors.accent.keyIdea,
  },
  disabled: {
    opacity: 0.4,
  },
  addSecText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.accent.keyIdea,
    marginLeft: 4,
  },
  sectionCard: {
    backgroundColor: colors.bg.surface,
    borderRadius: radii.controls,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    marginTop: spacing.lg,
  },
  secCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  secIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.bg.base,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  secTitleInput: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    color: colors.text.primary,
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: colors.bg.base,
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  removeSecBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secPromptInput: {
    ...typography.caption,
    color: colors.text.primary,
    marginTop: spacing.sm,
    paddingTop: 8,
    paddingBottom: 40,
    paddingHorizontal: 10,
    backgroundColor: colors.bg.base,
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  pickerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  pickerContent: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '75%',
    backgroundColor: colors.bg.surfaceRaised,
    borderRadius: radii.sheet,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  pickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  pickerTitle: {
    ...typography.title,
    fontSize: 16,
    color: colors.text.primary,
  },
  pickerClose: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerSectionLabel: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.text.secondary,
    marginBottom: spacing.xs,
  },
  colorPaletteRow: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
    marginBottom: spacing.xs,
    justifyContent: 'center',
    alignItems: 'center',
    flexGrow: 1,
  },
  colorSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorSwatchSelected: {
    borderWidth: 2,
    borderColor: colors.text.primary,
  },
  iconScrollArea: {
    maxHeight: 220,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconGridCell: {
    width: 44,
    height: 44,
    borderRadius: radii.controls,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
});

export default TemplateEditorForm;
