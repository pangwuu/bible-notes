/** Settings menu: one row per topic, each showing its main current choice. */

import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, Text } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { colors, radius, spacing } from '../../src/constants/theme';
import { getVersionMetadata } from '../../src/constants/bibleVersions';
import { TRASH_RETENTION_DAYS } from '../../src/services/notesService';
import InstallAppCard from '../../src/components/InstallAppCard';
import { LinkRow, SettingsCard, SettingsPage } from '../../src/components/settings/SettingsUI';
import { useAuth } from '../../src/context/AuthContext';
import { usePreference } from '../../src/hooks/usePreference';
import { useProfileSettings } from '../../src/hooks/useProfileSettings';
import { OpeningScreen, PREFERENCES } from '../../src/state/preferences';

const OPENS_ON: Record<OpeningScreen, string> = {
  dashboard: 'Opens on the Dashboard',
  notes: 'Opens on Notes',
  bible: 'Opens on the Bible',
  'last-chapter': 'Opens on the last chapter read',
};

export default function SettingsScreen() {
  const { user, profile, signOut } = useAuth();
  const router = useRouter();
  const { friendsEnabled, visibility, versionId, template } = useProfileSettings();
  const [bibleSize] = usePreference(PREFERENCES.bibleTextSize);
  const [noteSize] = usePreference(PREFERENCES.noteTextSize);
  const [openingScreen] = usePreference(PREFERENCES.openingScreen);

  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleConfirmLogout = async () => {
    setIsLoggingOut(true);
    try {
      await signOut();
      setLogoutDialogOpen(false);
      // RootNavigationLayout redirects to /(auth)/login upon auth state change.
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const displayName = profile?.display_name || profile?.full_name || user?.displayName || 'Bible Reader';
  const sharing = !friendsEnabled
    ? 'Friends features are off'
    : visibility === 'private'
    ? 'New notes are private'
    : 'New notes are shared with friends';

  return (
    <SettingsPage>
      <View style={styles.profileCard}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{displayName.charAt(0).toUpperCase()}</Text>
        </View>
        <View style={styles.profileDetails}>
          <Text style={styles.profileName}>{displayName}</Text>
          {profile?.username ? <Text style={styles.profileUsername}>@{profile.username}</Text> : null}
          <Text style={styles.profileEmail}>{user?.email || profile?.email || ''}</Text>
        </View>
      </View>

      <SettingsCard>
        <LinkRow
          icon="text-outline"
          title="Reading and text"
          description={`Bible text size ${bibleSize}, note text size ${noteSize}`}
          onPress={() => router.push('/settings/reading')}
        />
        <LinkRow
          icon="book-outline"
          title="Bible and offline"
          description={`Reading in ${getVersionMetadata(versionId).shortName}`}
          onPress={() => router.push('/settings/bible')}
        />
        <LinkRow
          icon="create-outline"
          title="Notes and editor"
          description={`New notes use ${template.name}`}
          onPress={() => router.push('/settings/notes')}
        />
        <LinkRow
          icon="home-outline"
          title="Dashboard and opening screen"
          description={OPENS_ON[openingScreen]}
          onPress={() => router.push('/settings/dashboard')}
        />
        <LinkRow
          icon="people-outline"
          title="Friends and sharing"
          description={sharing}
          onPress={() => router.push('/settings/friends')}
        />
      </SettingsCard>

      <SettingsCard>
        <LinkRow
          icon="trash-outline"
          title="Recently Deleted"
          description={`Restore notes for ${TRASH_RETENTION_DAYS} days after deleting them`}
          onPress={() => router.push('/recently-deleted')}
        />
      </SettingsCard>

      {Platform.OS === 'web' && <InstallAppCard />}

      <Button
        mode="outlined"
        textColor={colors.accentDanger}
        style={styles.logoutButton}
        onPress={() => setLogoutDialogOpen(true)}
      >
        Sign out
      </Button>

      <Portal>
        <Dialog
          visible={logoutDialogOpen}
          onDismiss={() => {
            if (!isLoggingOut) setLogoutDialogOpen(false);
          }}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>Sign out</Dialog.Title>
          <Dialog.Content>
            <Text style={styles.dialogDescription}>
              Are you sure you want to sign out of your Bible Notes account?
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              textColor={colors.textSecondary}
              onPress={() => setLogoutDialogOpen(false)}
              disabled={isLoggingOut}
            >
              Cancel
            </Button>
            <Button
              textColor={colors.accentDanger}
              onPress={handleConfirmLogout}
              loading={isLoggingOut}
              disabled={isLoggingOut}
            >
              Sign out
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bgSurface,
    borderRadius: radius.control,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    marginBottom: spacing.lg,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.bgSurfaceRaised,
    borderWidth: 1,
    borderColor: colors.accentKeyIdea,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  avatarText: {
    color: colors.accentKeyIdea,
    fontSize: 20,
    fontWeight: '600',
  },
  profileDetails: {
    flex: 1,
  },
  profileName: {
    fontSize: 17,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  profileUsername: {
    fontSize: 13,
    color: colors.accentKeyIdea,
    marginTop: 1,
  },
  profileEmail: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  logoutButton: {
    borderColor: colors.accentDanger,
    borderRadius: radius.control,
    borderWidth: 1,
    marginTop: spacing.sm,
  },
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
  dialogDescription: {
    color: colors.textSecondary,
    fontSize: 14,
  },
});
