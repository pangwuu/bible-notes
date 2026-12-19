import React from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Text, Button } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, spacing, radii, typography } from '../../src/constants/theme';
import { useAuth } from '../../src/context/AuthContext';
import { BUILT_IN_TEMPLATES } from '../../src/constants/templates';
import { NoteTemplate } from '../../src/types/template';
import { TemplateIcon } from '../../src/components/TemplateIcon';

function sectionCount(t: NoteTemplate): string {
  return `${t.sections.length} ${t.sections.length === 1 ? 'section' : 'sections'}`;
}

function TemplateRow({
  template,
  onPress,
  actionIcon,
  accessibilityLabel,
}: {
  template: NoteTemplate;
  onPress: () => void;
  actionIcon: React.ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel: string;
}) {
  const tint = template.color || colors.accent.keyIdea;
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[styles.iconCircle, { borderColor: tint }]}>
        <TemplateIcon name={template.icon || 'document-text-outline'} size={18} color={tint} />
      </View>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{template.name}</Text>
        <Text style={styles.rowMeta}>{sectionCount(template)}</Text>
      </View>
      <Ionicons name={actionIcon} size={18} color={colors.text.secondary} />
    </Pressable>
  );
}

export default function TemplatesScreen() {
  const router = useRouter();
  const { profile } = useAuth();
  const custom = profile?.custom_templates || [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Button
        mode="contained"
        icon="plus"
        buttonColor={colors.accent.keyIdea}
        textColor={colors.bg.base}
        style={styles.newButton}
        onPress={() => router.push('/templates/new')}
      >
        New template
      </Button>

      <Text style={styles.sectionHeader}>Your templates</Text>
      {custom.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No templates of your own yet</Text>
          <Text style={styles.emptyText}>
            Make one from scratch, or start from a copy of a built-in template below.
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {custom.map((t) => (
            <TemplateRow
              key={t.id}
              template={t}
              actionIcon="chevron-forward"
              accessibilityLabel={`Edit ${t.name}`}
              onPress={() => router.push({ pathname: '/templates/[id]', params: { id: t.id } })}
            />
          ))}
        </View>
      )}

      <Text style={styles.sectionHeader}>Built-in</Text>
      <Text style={styles.sectionHelp}>
        These can't be changed. Tap one to start a template of your own from a copy.
      </Text>
      <View style={styles.list}>
        {BUILT_IN_TEMPLATES.map((t) => (
          <TemplateRow
            key={t.id}
            template={t}
            actionIcon="copy-outline"
            accessibilityLabel={`Make a copy of ${t.name}`}
            onPress={() =>
              router.push({ pathname: '/templates/[id]', params: { id: 'new', from: t.id } })
            }
          />
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg.base,
  },
  container: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  newButton: {
    borderRadius: radii.controls,
  },
  sectionHeader: {
    ...typography.title,
    fontSize: 16,
    color: colors.text.primary,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  sectionHelp: {
    ...typography.caption,
    color: colors.text.secondary,
    marginBottom: spacing.sm,
  },
  list: {
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 56,
    backgroundColor: colors.bg.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border.hairline,
  },
  rowPressed: {
    backgroundColor: colors.bg.surfaceRaised,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg.base,
  },
  rowText: {
    flex: 1,
  },
  rowTitle: {
    ...typography.label,
    fontSize: 16,
    color: colors.text.primary,
  },
  rowMeta: {
    ...typography.caption,
    color: colors.text.secondary,
  },
  emptyCard: {
    padding: spacing.md,
    borderRadius: radii.content,
    borderWidth: 1,
    borderColor: colors.border.hairline,
    backgroundColor: colors.bg.surface,
  },
  emptyTitle: {
    ...typography.label,
    color: colors.text.primary,
  },
  emptyText: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: 4,
  },
});
