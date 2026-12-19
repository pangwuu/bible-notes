import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { TemplateIcon } from './TemplateIcon';
import { colors, spacing, radii, typography } from '../constants/theme';
import { NoteTemplate } from '../types/template';

interface TemplateManagerModalProps {
  visible: boolean;
  templates: NoteTemplate[];
  selectedTemplateId: string;
  onClose: () => void;
  onSelectTemplate: (template: NoteTemplate) => void;
  /** Opens the template library (create, edit, delete), which lives in its own screens. */
  onManageTemplates: () => void;
}

export const TemplateManagerModal: React.FC<TemplateManagerModalProps> = ({
  visible,
  templates,
  selectedTemplateId,
  onClose,
  onSelectTemplate,
  onManageTemplates,
}) => {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Dismiss templates"
        />
        <View style={styles.sheet}>
          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={styles.title}>Note Templates</Text>
              <Text style={styles.subtitle}>Choose how this note is laid out</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close templates"
            >
              <Ionicons name="close" size={22} color={colors.text.secondary} />
            </Pressable>
          </View>

          {/* Template Cards List */}
          <ScrollView
            contentContainerStyle={styles.listContainer}
            showsVerticalScrollIndicator={false}
          >
            {templates.map((template) => {
              const isSelected = template.id === selectedTemplateId;
              const templateColor = template.color || colors.accent.keyIdea;
              return (
                <Pressable
                  key={template.id}
                  onPress={() => {
                    onSelectTemplate(template);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    styles.card,
                    isSelected && styles.cardActive,
                    pressed && styles.cardPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={
                    isSelected ? `${template.name}, in use` : `Use ${template.name}`
                  }
                >
                  <View style={styles.cardHeader}>
                    <View style={styles.cardTitleRow}>
                      <View style={[styles.iconCircle, { borderColor: templateColor }]}>
                        <TemplateIcon
                          name={template.icon || 'document-text-outline'}
                          size={18}
                          color={templateColor}
                        />
                      </View>
                      <View style={styles.nameBlock}>
                        <Text style={styles.templateName}>{template.name}</Text>
                        <Text style={styles.sectionCountText}>
                          {template.sections.length} {template.sections.length === 1 ? 'section' : 'sections'}
                        </Text>
                      </View>
                    </View>

                    <View
                      style={[styles.selectBadge, isSelected && styles.selectBadgeActive]}
                    >
                      {isSelected ? (
                        <Ionicons name="checkmark" size={14} color={colors.bg.base} />
                      ) : null}
                      <Text style={[styles.selectBadgeText, isSelected && styles.selectBadgeTextActive]}>
                        {isSelected ? 'In use' : 'Use'}
                      </Text>
                    </View>
                  </View>

                  {template.description ? (
                    <Text style={styles.description}>{template.description}</Text>
                  ) : null}

                  {/* Section badges preview */}
                  <View style={styles.sectionChipsRow}>
                    {template.sections.map((sec, idx) => (
                      <View key={sec.id || idx} style={styles.sectionChip}>
                        {sec.icon ? (
                          <TemplateIcon
                            name={sec.icon || 'document-text-outline'}
                            size={12}
                            color={sec.color || templateColor}
                            style={styles.secChipIcon}
                          />
                        ) : null}
                        <Text style={styles.sectionChipText}>{sec.title}</Text>
                      </View>
                    ))}
                  </View>
                </Pressable>
              );
            })}

            <Pressable
              onPress={() => {
                onClose();
                onManageTemplates();
              }}
              style={({ pressed }) => [styles.manageRow, pressed && styles.cardPressed]}
              accessibilityRole="button"
              accessibilityLabel="Create or edit your templates"
            >
              <Ionicons name="create-outline" size={18} color={colors.accent.keyIdea} />
              <Text style={styles.manageText}>Create or edit your templates</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.text.secondary} />
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    backgroundColor: colors.bg.surface,
    borderTopLeftRadius: radii.sheet,
    borderTopRightRadius: radii.sheet,
    maxHeight: '85%',
    paddingBottom: spacing.xl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.hairline,
  },
  title: {
    ...typography.title,
    color: colors.text.primary,
  },
  subtitle: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 2,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  listContainer: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  card: {
    backgroundColor: colors.bg.surfaceRaised,
    borderRadius: radii.controls,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  cardActive: {
    borderColor: colors.accent.keyIdea,
    backgroundColor: colors.bg.surface,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.bg.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  nameBlock: {
    flex: 1,
  },
  templateName: {
    ...typography.title,
    fontSize: 16,
    lineHeight: 22,
    color: colors.text.primary,
  },
  sectionCountText: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  cardPressed: {
    backgroundColor: colors.bg.surfaceRaised,
  },
  selectBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    minHeight: 32,
    borderRadius: radii.controls,
    backgroundColor: colors.bg.surface,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  selectBadgeActive: {
    backgroundColor: colors.accent.keyIdea,
    borderColor: colors.accent.keyIdea,
  },
  selectBadgeText: {
    ...typography.caption,
    fontWeight: '600',
    color: colors.text.primary,
  },
  selectBadgeTextActive: {
    color: colors.bg.base,
  },
  manageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radii.controls,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border.hairline,
  },
  manageText: {
    ...typography.label,
    flex: 1,
    color: colors.accent.keyIdea,
    fontWeight: '600',
  },
  description: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.xs,
  },
  sectionChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing.sm,
  },
  sectionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.surface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: colors.border.hairline,
  },
  secChipIcon: {
    marginRight: 4,
  },
  sectionChipText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.text.secondary,
  },
});

export default TemplateManagerModal;
