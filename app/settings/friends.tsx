import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { colors, radius, spacing } from '../../src/constants/theme';
import {
  LinkRow,
  SegmentedSetting,
  SettingsCard,
  SettingsPage,
  ToggleSetting,
} from '../../src/components/settings/SettingsUI';
import { useProfileSettings } from '../../src/hooks/useProfileSettings';
import safeStorage from '../../src/utils/safeStorage';

export default function FriendsSettingsScreen() {
  const { friendsEnabled, setFriendsEnabled, visibility, setVisibility } = useProfileSettings();
  const [infoOpen, setInfoOpen] = useState(false);

  useEffect(() => {
    // Left behind by earlier versions; the profile is the only source for this setting.
    safeStorage.removeItem('enable_friends').catch(() => {});
  }, []);

  const handleToggle = (enabled: boolean) => {
    if (!enabled) setInfoOpen(true);
    setFriendsEnabled(enabled);
  };

  return (
    <SettingsPage>
      <SettingsCard>
        <ToggleSetting
          title="Social & Friends features"
          description="Show the Friends tab, notifications and friend reflections. Turning this off makes new notes private, but notes you've already shared stay visible to friends."
          value={friendsEnabled}
          onChange={handleToggle}
        />
        <LinkRow
          icon="information-circle-outline"
          title="What turning this off does"
          onPress={() => setInfoOpen(true)}
        />
        {friendsEnabled ? (
          <SegmentedSetting
            title="Who can see new notes"
            description="You can change this for each note while writing it."
            value={visibility}
            onChange={setVisibility}
            options={[
              { value: 'friends', label: 'Friends' },
              { value: 'private', label: 'Private' },
            ]}
          />
        ) : null}
      </SettingsCard>

      <Portal>
        <Dialog visible={infoOpen} onDismiss={() => setInfoOpen(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>Turning off Social & Friends</Dialog.Title>
          <Dialog.ScrollArea style={styles.dialogScrollArea}>
            <ScrollView>
              <Text style={styles.subheading}>What changes</Text>
              <Text style={styles.paragraph}>
                The Friends tab, notifications and friend reflections are hidden from you.
              </Text>
              <Text style={styles.paragraph}>New notes are private.</Text>

              <Text style={styles.subheading}>Good to know</Text>
              <Text style={styles.paragraph}>
                Notes you've already shared stay visible to your friends. To hide one, turn this
                back on and set it to Private, or delete it.
              </Text>
              <Text style={styles.paragraph}>
                A draft you started as shared is still shared when you finish it. The same goes
                for editing a shared note or restoring one from Recently Deleted.
              </Text>
              <Text style={styles.paragraph}>
                People can still find you and send friend requests. You'll see them when you turn
                this back on.
              </Text>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button textColor={colors.accentKeyIdea} onPress={() => setInfoOpen(false)}>
              Got it
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  dialog: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.sheet,
    borderColor: colors.borderHairline,
    borderWidth: 1,
  },
  dialogTitle: {
    color: colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  dialogScrollArea: {
    borderColor: colors.borderHairline,
    paddingHorizontal: spacing.lg,
    maxHeight: 360,
  },
  subheading: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  paragraph: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
});
