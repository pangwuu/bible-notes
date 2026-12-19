import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Text, Button, ActivityIndicator } from 'react-native-paper';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { colors, spacing, radii, typography, layout } from '../../src/constants/theme';
import { useAuth } from '../../src/context/AuthContext';
import { BUILT_IN_TEMPLATES } from '../../src/constants/templates';
import { NoteTemplate } from '../../src/types/template';
import TemplateEditorForm from '../../src/components/TemplateEditorForm';
import {
  TemplateDraft,
  buildTemplateFromDraft,
  draftFromTemplate,
  isDraftEqual,
  validateTemplateDraft,
} from '../../src/utils/templateLibrary';
import {
  deleteCustomTemplate,
  saveCustomTemplate,
} from '../../src/services/customTemplateService';
import { announceTemplateDeleted } from '../../src/state/templateTrash';
import { Alert } from '../../src/utils/alert';

/**
 * Create or edit one custom template.
 *
 *   /templates/new             blank template
 *   /templates/new?from=soap   start from a copy of another template
 *   /templates/<id>            edit an existing custom template
 */
export default function TemplateEditorScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const { profile, loading } = useAuth();
  const custom = profile?.custom_templates || [];
  const isNew = id === 'new';

  if (!isNew && !profile && loading) {
    return (
      <View style={[styles.screen, styles.center]}>
        <ActivityIndicator color={colors.accent.keyIdea} />
      </View>
    );
  }

  if (isNew) {
    const source = from
      ? custom.find((t) => t.id === from) || BUILT_IN_TEMPLATES.find((t) => t.id === from)
      : null;
    return <TemplateEditor key={`new:${from ?? ''}`} existing={null} copyFrom={source || null} />;
  }

  const existing = custom.find((t) => t.id === id);
  if (!existing) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.missingTitle}>This template no longer exists</Text>
        <Text style={styles.missingText}>It may have been deleted on another device.</Text>
      </View>
    );
  }
  return <TemplateEditor key={existing.id} existing={existing} copyFrom={null} />;
}

function TemplateEditor({
  existing,
  copyFrom,
}: {
  existing: NoteTemplate | null;
  copyFrom: NoteTemplate | null;
}) {
  const navigation = useNavigation();
  const router = useRouter();
  const { user, profile } = useAuth();
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [baseline] = useState<TemplateDraft>(() =>
    existing ? draftFromTemplate(existing) : draftFromTemplate(copyFrom, { asCopy: true })
  );
  const [draft, setDraft] = useState<TemplateDraft>(baseline);
  const [triedSave, setTriedSave] = useState(false);
  // Errors only show after a save attempt, then track the draft so each one clears as it's fixed.
  const errors = triedSave ? validateTemplateDraft(draft) : null;

  const isDirty = !isDraftEqual(draft, baseline);
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  const allowLeaveRef = useRef(false);

  const leave = useCallback(() => {
    allowLeaveRef.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/templates');
  }, [router]);

  const handleSave = useCallback(() => {
    setTriedSave(true);
    if (validateTemplateDraft(draft)) return;
    if (!user?.uid) return;

    const template = buildTemplateFromDraft(draft, existing);
    // Don't wait for the server: Firestore applies the write locally straight away,
    // but only resolves the promise once the server acknowledges it (never, offline).
    saveCustomTemplate(user.uid, profileRef.current, template).catch(() => {
      Alert.alert('Template not saved', `Couldn't save "${template.name}". Check your connection and try again.`);
    });
    leave();
  }, [draft, existing, user?.uid, leave]);

  const handleDelete = useCallback(() => {
    if (!existing || !user?.uid) return;
    const { notice, write } = deleteCustomTemplate(user.uid, profileRef.current, existing.id);
    if (notice) announceTemplateDeleted(notice);
    write.catch(() => {
      Alert.alert('Template not deleted', `Couldn't delete "${existing.name}". Check your connection and try again.`);
    });
    leave();
  }, [existing, user?.uid, leave]);

  useLayoutEffect(() => {
    navigation.setOptions({
      title: existing ? 'Edit template' : 'New template',
      headerRight: () => (
        <Pressable
          onPress={handleSave}
          style={styles.headerSave}
          accessibilityRole="button"
          accessibilityLabel="Save template"
        >
          <Text style={styles.headerSaveText}>Save</Text>
        </Pressable>
      ),
    });
  }, [navigation, existing, handleSave]);

  // Leaving with unsaved changes asks first. This is a plain screen, not a <Modal>,
  // so the confirmation is never drawn underneath anything.
  useEffect(() => {
    const unsubscribe = navigation.addListener?.('beforeRemove', (e: any) => {
      if (allowLeaveRef.current || !isDirtyRef.current) return;
      e.preventDefault();
      Alert.alert('Discard changes?', "Your changes to this template haven't been saved.", [
        { text: 'Keep editing', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: () => {
            allowLeaveRef.current = true;
            navigation.dispatch(e.data.action);
          },
        },
      ]);
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [navigation]);

  return (
    <View style={styles.screen}>
      <TemplateEditorForm
        draft={draft}
        errors={errors}
        onChange={setDraft}
        footer={
          existing ? (
            <View style={styles.deleteZone}>
              <Button
                mode="outlined"
                icon="trash-can-outline"
                textColor={colors.accent.danger}
                style={styles.deleteButton}
                onPress={handleDelete}
                accessibilityLabel={`Delete ${existing.name} template`}
              >
                Delete template
              </Button>
              <Text style={styles.deleteHelp}>
                Notes written with it keep their writing. You can undo right after deleting.
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg.base,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  missingTitle: {
    ...typography.title,
    color: colors.text.primary,
    textAlign: 'center',
  },
  missingText: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  headerSave: {
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    marginRight: layout.headerEdgeInset - spacing.sm,
    justifyContent: 'center',
  },
  headerSaveText: {
    ...typography.label,
    fontSize: 16,
    fontWeight: '600',
    color: colors.accent.keyIdea,
  },
  deleteZone: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border.hairline,
  },
  deleteButton: {
    borderColor: colors.accent.danger,
    borderRadius: radii.controls,
  },
  deleteHelp: {
    ...typography.caption,
    color: colors.text.secondary,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
});
