import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { colors, radius, spacing } from '../../src/constants/theme';
import { ChipGrid } from '../../src/components/settings/ChipGrid';
import {
  LinkRow,
  SegmentedSetting,
  SettingLabel,
  SettingsCard,
  SettingsPage,
  ToggleSetting,
} from '../../src/components/settings/SettingsUI';
import { useNoteProse } from '../../src/hooks/useTextSettings';
import { useEditorPreferences } from '../../src/hooks/useEditorPreferences';
import { useProfileSettings } from '../../src/hooks/useProfileSettings';
import type { VerseTagPlacement } from '../../src/utils/verseLinkUtils';

const PLACEMENT: Record<VerseTagPlacement, { help: string; before: string; after: string }> = {
  newline: {
    help: 'Each linked verse starts on its own line at the end of the section.',
    before: 'God gives freely, not grudgingly.\n',
    after: '',
  },
  inline: {
    help: 'Linked verses continue the last line, after a space.',
    before: 'God gives freely, not grudgingly. ',
    after: '',
  },
  cursor: {
    help: 'Linked verses go where you were last typing in that section.',
    before: 'God gives freely ',
    after: ' not grudgingly.',
  },
};

export default function NoteSettingsScreen() {
  const router = useRouter();
  const { templates, template, setTemplateId } = useProfileSettings();
  const editor = useEditorPreferences();
  const { faces } = useNoteProse();
  const placement = PLACEMENT[editor.verseTagPlacement];

  return (
    <SettingsPage>
      <SettingsCard title="New notes">
        <View>
          <SettingLabel title="Default template" description="What a new note starts with." />
          <ChipGrid
            label="Default note template"
            options={templates.map((t) => ({ value: t.id, label: t.name }))}
            value={template.id}
            onChange={setTemplateId}
          />
        </View>
        <LinkRow
          icon="create-outline"
          title="Create or edit your templates"
          onPress={() => router.push('/templates')}
        />
      </SettingsCard>

      <SettingsCard title="Linking verses">
        <SegmentedSetting
          title="Where a linked verse goes"
          description={placement.help}
          value={editor.verseTagPlacement}
          onChange={editor.setVerseTagPlacement}
          options={[
            { value: 'newline', label: 'New line' },
            { value: 'inline', label: 'Same line' },
            { value: 'cursor', label: 'At cursor' },
          ]}
        >
          <View style={styles.preview}>
            <Text style={styles.previewLabel}>Preview</Text>
            <Text style={[styles.previewText, faces.regular]}>
              {placement.before}
              <Text style={[styles.previewTag, faces.bold]}>[John 3:16]</Text>
              {placement.after}
            </Text>
          </View>
        </SegmentedSetting>
        <ToggleSetting
          title="Move to note after linking"
          description="Scroll down to the section you linked to. Turn off to stay on the passage and link several verses in a row."
          value={editor.autoScrollOnLink}
          onChange={editor.setAutoScrollOnLink}
        />
      </SettingsCard>

      <SettingsCard title="While writing">
        {Platform.OS === 'web' ? (
          <ToggleSetting
            title="Scroll to the cursor after formatting"
            description="After you use a formatting button, such as indent or bullets, move the note to your cursor."
            value={editor.scrollOnFormat}
            onChange={editor.setScrollOnFormat}
          />
        ) : null}
        <ToggleSetting
          title={'Show the "To Bible" button'}
          accessibilityLabel="Show the To Bible button"
          description="The floating button that takes you back up to the passage."
          value={editor.showToBibleButton}
          onChange={editor.setShowToBibleButton}
        />
        <ToggleSetting
          title="Label moved text when switching template"
          description={
            editor.labelMovedSections
              ? 'Text that lands in a differently named section starts with its old name, like "Prayer:".'
              : 'Text moves into the new sections as it is, without its old section name.'
          }
          value={editor.labelMovedSections}
          onChange={editor.setLabelMovedSections}
        />
      </SettingsCard>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  preview: {
    backgroundColor: colors.bgBase,
    borderRadius: radius.control,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  previewLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  previewText: {
    color: colors.textPrimary,
  },
  previewTag: {
    color: colors.accentKeyIdea,
  },
});
