import React, { useState, useEffect, useMemo } from 'react';
import { View, StyleSheet, ScrollView, Platform } from 'react-native';
import {
  Text,
  Button,
  SegmentedButtons,
  Divider,
  Portal,
  Dialog,
  Switch,
  ProgressBar,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { colors, spacing, radius, typography } from '../../src/constants/theme';
import { useAuth } from '../../src/context/AuthContext';
import { updateUserProfile } from '../../src/services/authService';
import { clearPassageCache } from '../../src/services/bibleService';
import {
  SUPPORTED_BIBLE_VERSIONS,
  DEFAULT_BIBLE_VERSION_ID,
  resolveVersionId,
  getVersionMetadata,
  OFFLINE_FIRESTORE_TRANSLATIONS,
} from '../../src/constants/bibleVersions';
import { BUILT_IN_TEMPLATES } from '../../src/constants/templates';
import FontSizeControls from '../../src/components/FontSizeControls';
import { useDownloadTranslation } from '../../src/hooks/useDownloadTranslation';
import safeStorage from '../../src/utils/safeStorage';
import { useEditorPreferences } from '../../src/hooks/useEditorPreferences';
import InstallAppCard from '../../src/components/InstallAppCard';
import type { VerseTagPlacement } from '../../src/utils/verseLinkUtils';
import { useVerseLayout, VerseLayout } from '../../src/hooks/useVerseLayout';

const VERSE_LAYOUT_HELP: Record<VerseLayout, string> = {
  paragraphs: 'Verses flow together in paragraphs, poetry included.',
  'verse-per-line': 'Every verse starts on its own line, which makes single verses easy to find.',
};

const PLACEMENT_PREVIEW: Record<VerseTagPlacement, { before: string; tag: string; after: string }> = {
  newline: { before: 'God gives freely, not grudgingly.\n', tag: '[John 3:16]', after: '' },
  inline: { before: 'God gives freely, not grudgingly. ', tag: '[John 3:16]', after: '' },
  cursor: { before: 'God gives freely ', tag: '[John 3:16]', after: ' not grudgingly.' },
};

const PLACEMENT_HELP: Record<VerseTagPlacement, string> = {
  newline: 'Each linked verse starts on its own line at the end of the section.',
  inline: 'Linked verses continue the last line, after a space.',
  cursor: 'Linked verses go where you were last typing in that section.',
};
import type { NoteVisibility, BibleTranslation } from '../../src/types/user';

export default function SettingsScreen() {
  const { user, profile, signOut } = useAuth();
  const router = useRouter();
  const {
    verseTagPlacement,
    setVerseTagPlacement,
    autoScrollOnLink,
    setAutoScrollOnLink,
    labelMovedSections,
    setLabelMovedSections,
    scrollOnFormat,
    setScrollOnFormat,
    showToBibleButton,
    setShowToBibleButton,
  } = useEditorPreferences();
  const { downloadTranslation, progress, activeDownload, isDownloading } =
    useDownloadTranslation();

  // Preferences state
  const [defaultVisibility, setDefaultVisibility] = useState<NoteVisibility>('friends');
  const [preferredVersionId, setPreferredVersionId] = useState<number>(DEFAULT_BIBLE_VERSION_ID);
  const [defaultTemplateId, setDefaultTemplateId] = useState<string>('swedish');
  const [enableFriends, setEnableFriends] = useState<boolean>(
    profile?.settings?.enable_friends ?? profile?.enable_friends ?? true
  );
  const [showVerseNumbers, setShowVerseNumbers] = useState<boolean>(true);
  const [verseLayout, setVerseLayout] = useVerseLayout();
  const [defaultFontSize, setDefaultFontSize] = useState<number>(16);

  // Clear cache state
  const [clearCacheDialogOpen, setClearCacheDialogOpen] = useState(false);
  const [cacheClearedMessage, setCacheClearedMessage] = useState<string | null>(null);

  // Logout confirmation dialog state
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [socialInfoOpen, setSocialInfoOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  // Available templates (built-in + custom)
  const availableTemplates = useMemo(() => {
    return [...BUILT_IN_TEMPLATES, ...(profile?.custom_templates || [])];
  }, [profile?.custom_templates]);

  // Populate initial values when profile loads
  useEffect(() => {
    if (profile) {
      if (profile.default_visibility) {
        setDefaultVisibility(profile.default_visibility);
      }
      const rawTrans =
        profile.preferred_version_id ||
        profile.settings?.preferred_version_id ||
        profile.preferred_translation ||
        profile.settings?.preferred_translation;
      if (rawTrans) {
        setPreferredVersionId(resolveVersionId(rawTrans));
      }
      if (profile.settings?.default_template_id) {
        setDefaultTemplateId(profile.settings.default_template_id);
      }
      const friendSetting =
        typeof profile.settings?.enable_friends === 'boolean'
          ? profile.settings.enable_friends
          : typeof profile.enable_friends === 'boolean'
          ? profile.enable_friends
          : true;
      setEnableFriends(friendSetting);
      if (profile.settings?.default_font_size) {
        setDefaultFontSize(profile.settings.default_font_size);
        safeStorage.setItem('bible_font_size', String(profile.settings.default_font_size)).catch(() => {});
      }
    }
  }, [profile]);

  // Read verse numbers and font size preferences from safeStorage
  useEffect(() => {
    safeStorage.getItem('bible_show_verse_numbers').then((val) => {
      if (val !== null) {
        try {
          setShowVerseNumbers(JSON.parse(val));
        } catch {
          setShowVerseNumbers(val !== 'false');
        }
      }
    });

    safeStorage.getItem('bible_font_size').then((stored) => {
      if (stored !== null) {
        const parsed = parseInt(stored, 10);
        if (!isNaN(parsed) && parsed >= 12 && parsed <= 26) {
          setDefaultFontSize(parsed);
        }
      }
    });

    safeStorage.getItem('default_template_id').then((stored) => {
      if (stored) setDefaultTemplateId(stored);
    });

    // Purge legacy local storage key so AuthContext/Firestore remains single source of truth
    safeStorage.removeItem('enable_friends').catch(() => {});
  }, []);

  const handleToggleVerseNumbers = async (value: boolean) => {
    setShowVerseNumbers(value);
    await safeStorage.setItem('bible_show_verse_numbers', JSON.stringify(value));
  };

  const handleFontSizeChange = async (newSize: number) => {
    const clamped = Math.max(12, Math.min(26, newSize));
    setDefaultFontSize(clamped);
    await safeStorage.setItem('bible_font_size', String(clamped));
    if (user?.uid) {
      try {
        await updateUserProfile(user.uid, {
          settings: {
            ...profile?.settings,
            default_font_size: clamped,
          },
        });
      } catch (err) {
        console.warn('Failed to update default font size in profile:', err);
      }
    }
  };

  const handleTranslationChange = async (transOrId: BibleTranslation | number) => {
    const vId = resolveVersionId(transOrId);
    setPreferredVersionId(vId);
    const shortName = getVersionMetadata(vId).shortName as BibleTranslation;
    if (user?.uid) {
      try {
        await updateUserProfile(user.uid, {
          preferred_version_id: vId,
          preferred_translation: shortName,
          settings: {
            ...profile?.settings,
            preferred_version_id: vId,
            preferred_translation: shortName,
          },
        });
      } catch (err) {
        console.warn('Failed to update preferred translation:', err);
      }
    }
  };

  const handleClearCache = async () => {
    try {
      await clearPassageCache();
      setClearCacheDialogOpen(false);
      setCacheClearedMessage('Passage cache cleared');
      setTimeout(() => setCacheClearedMessage(null), 3000);
    } catch (err) {
      console.warn('Failed to clear passage cache:', err);
    }
  };

  const handleVisibilityChange = async (val: string) => {
    const newVis = val as NoteVisibility;
    setDefaultVisibility(newVis);

    if (user?.uid) {
      try {
        await updateUserProfile(user.uid, {
          default_visibility: newVis,
          settings: {
            ...profile?.settings,
            default_visibility: newVis,
          },
        });
      } catch (err) {
        console.warn('Failed to update default visibility preference:', err);
      }
    }
  };

  const handleTemplateChange = async (templateId: string) => {
    setDefaultTemplateId(templateId);
    await safeStorage.setItem('default_template_id', templateId);
    if (user?.uid) {
      try {
        await updateUserProfile(user.uid, {
          default_template_id: templateId,
          settings: {
            ...profile?.settings,
            default_template_id: templateId,
          },
        });
      } catch (err) {
        console.warn('Failed to update default template in profile:', err);
      }
    }
  };

  const handleToggleEnableFriends = async (enabled: boolean) => {
    setEnableFriends(enabled);
    if (!enabled) setSocialInfoOpen(true);
    if (user?.uid) {
      try {
        await updateUserProfile(user.uid, {
          enable_friends: enabled,
          settings: {
            ...profile?.settings,
            enable_friends: enabled,
          },
        });
      } catch (err) {
        console.warn('Failed to update enable_friends in profile:', err);
      }
    }
  };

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
  const username = profile?.username ? `@${profile.username}` : '';
  const initialLetter = displayName.charAt(0).toUpperCase() || 'B';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      {/* Account Info Card */}
      <View style={styles.profileCard}>
        <View style={styles.avatarCircle}>
          <Text style={styles.avatarText}>{initialLetter}</Text>
        </View>
        <View style={styles.profileDetails}>
          <Text style={styles.profileName}>{displayName}</Text>
          {username ? <Text style={styles.profileUsername}>{username}</Text> : null}
          <Text style={styles.profileEmail}>{user?.email || profile?.email || ''}</Text>
        </View>
      </View>

      <Text style={styles.sectionHeader}>Preferences</Text>

      {/* Friends & Social Features Toggle */}
      <View style={styles.card}>
        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.cardTitle}>Social & Friends features</Text>
            <Text style={styles.cardDescription}>
              Show the Friends tab, notifications and friend reflections. Turning this off makes new
              notes private, but notes you've already shared stay visible to friends.
            </Text>
          </View>
          <Switch
            value={enableFriends}
            onValueChange={handleToggleEnableFriends}
            color={colors.accentKeyIdea}
            accessibilityLabel="Social & Friends features"
          />
        </View>
        <Button
          mode="text"
          icon="information-outline"
          textColor={colors.accentKeyIdea}
          style={styles.aboutVersionsButton}
          onPress={() => setSocialInfoOpen(true)}
        >
          What turning this off does
        </Button>
      </View>

      {/* Default note template */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Default note template</Text>
        <Text style={styles.cardDescription}>
          The template used when creating new study notes.
        </Text>
        <View style={styles.translationChipGrid} accessibilityRole="radiogroup" accessibilityLabel="Default note template">
          {availableTemplates.map((t) => {
            const isSelected = t.id === defaultTemplateId;
            return (
              <Button
                key={t.id}
                mode={isSelected ? 'contained' : 'outlined'}
                buttonColor={isSelected ? colors.accentKeyIdea : undefined}
                textColor={isSelected ? colors.bgBase : colors.textPrimary}
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.translationChip,
                  !isSelected && styles.translationChipOutlined,
                ]}
                labelStyle={styles.translationChipLabel}
                onPress={() => handleTemplateChange(t.id)}
              >
                {t.name}
              </Button>
            );
          })}
        </View>
        <Button
          mode="text"
          icon="pencil-outline"
          textColor={colors.accentKeyIdea}
          style={styles.aboutVersionsButton}
          onPress={() => router.push('/templates')}
        >
          Create or edit your templates
        </Button>
      </View>

      {/* Default note visibility */}
      {enableFriends && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Default note visibility</Text>
          <Text style={styles.cardDescription}>
            Choose the default visibility when drafting new study notes.
          </Text>
          <SegmentedButtons
            value={defaultVisibility}
            onValueChange={handleVisibilityChange}
            buttons={[
              { value: 'friends', label: 'Friends' },
              { value: 'private', label: 'Private' },
            ]}
            style={styles.segmentedButtons}
          />
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Preferred Bible translation</Text>
        <Text style={styles.cardDescription}>
          Primary translation used for reading and study reflections.
        </Text>
        <View style={styles.translationChipGrid} accessibilityRole="radiogroup" accessibilityLabel="Preferred Bible translation">
          {SUPPORTED_BIBLE_VERSIONS.map((t) => {
            const isSelected = t.id === preferredVersionId;
            return (
              <Button
                key={t.id}
                mode={isSelected ? 'contained' : 'outlined'}
                buttonColor={isSelected ? colors.accentKeyIdea : undefined}
                textColor={isSelected ? colors.bgBase : colors.textPrimary}
                accessibilityState={{ selected: isSelected }}
                style={[
                  styles.translationChip,
                  styles.translationChipQuarter,
                  !isSelected && styles.translationChipOutlined,
                ]}
                labelStyle={styles.translationChipLabel}
                onPress={() => handleTranslationChange(t.id)}
              >
                {t.shortName}
              </Button>
            );
          })}
        </View>
        <Button
          mode="text"
          icon="information-outline"
          textColor={colors.accentKeyIdea}
          style={styles.aboutVersionsButton}
          onPress={() => router.push('/bible-versions')}
        >
          About these versions
        </Button>
      </View>

      <Text style={styles.sectionHeader}>Note editor</Text>
      <View style={styles.card}>
        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.cardTitle}>Move to note after linking</Text>
            <Text style={styles.cardDescription}>
              After you link a verse to a section, scroll down to that section. Turn off to stay on
              the passage and link several verses in a row.
            </Text>
          </View>
          <Switch
            value={autoScrollOnLink}
            onValueChange={setAutoScrollOnLink}
            color={colors.accentKeyIdea}
            accessibilityLabel="Move to note after linking"
          />
        </View>

        <Divider style={styles.innerDivider} />

        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.cardTitle}>Label moved text when switching template</Text>
            <Text style={styles.cardDescription}>
              {labelMovedSections
                ? 'Text that lands in a differently named section starts with its old name, like "Prayer:".'
                : 'Text moves into the new sections as it is, without its old section name.'}
            </Text>
          </View>
          <Switch
            value={labelMovedSections}
            onValueChange={setLabelMovedSections}
            color={colors.accentKeyIdea}
            accessibilityLabel="Label moved text when switching template"
          />
        </View>

        <Divider style={styles.innerDivider} />

        {Platform.OS === 'web' && (
          <>
            <View style={styles.toggleRow}>
              <View style={styles.toggleTextContainer}>
                <Text style={styles.cardTitle}>Scroll to the cursor after formatting</Text>
                <Text style={styles.cardDescription}>
                  After you use a formatting button, such as indent or bullets, move the note to where
                  your cursor is. Turn off to keep the page still.
                </Text>
              </View>
              <Switch
                value={scrollOnFormat}
                onValueChange={setScrollOnFormat}
                color={colors.accentKeyIdea}
                accessibilityLabel="Scroll to the cursor after formatting"
              />
            </View>

            <Divider style={styles.innerDivider} />
          </>
        )}

        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.cardTitle}>Show the &quot;To Bible&quot; button</Text>
            <Text style={styles.cardDescription}>
              The floating button in the note editor that takes you back up to the passage.
            </Text>
          </View>
          <Switch
            value={showToBibleButton}
            onValueChange={setShowToBibleButton}
            color={colors.accentKeyIdea}
            accessibilityLabel="Show the To Bible button"
          />
        </View>

        <Divider style={styles.innerDivider} />

        <Text style={styles.cardTitle}>Linked verse placement</Text>
        <Text style={styles.cardDescription}>{PLACEMENT_HELP[verseTagPlacement]}</Text>
        <SegmentedButtons
          value={verseTagPlacement}
          onValueChange={(val) => setVerseTagPlacement(val as VerseTagPlacement)}
          buttons={[
            { value: 'newline', label: 'New line' },
            { value: 'inline', label: 'Same line' },
            { value: 'cursor', label: 'At cursor' },
          ]}
          style={styles.segmentedButtons}
        />
        <View style={styles.previewContainer}>
          <Text style={styles.previewHeaderLabel}>Preview</Text>
          <Text style={styles.previewScriptureText}>
            {PLACEMENT_PREVIEW[verseTagPlacement].before}
            <Text style={styles.previewVerseNum}>{PLACEMENT_PREVIEW[verseTagPlacement].tag}</Text>
            {PLACEMENT_PREVIEW[verseTagPlacement].after}
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Recently Deleted</Text>
        <Text style={styles.cardDescription}>
          Deleted notes stay here for 30 days. Restore one or delete it for good.
        </Text>
        <Button
          mode="outlined"
          icon="delete-restore"
          textColor={colors.accentKeyIdea}
          style={styles.aboutVersionsButton}
          onPress={() => router.push('/recently-deleted')}
        >
          Open Recently Deleted
        </Button>
      </View>

      <Text style={styles.sectionHeader}>Bible display</Text>
      <View style={styles.card}>
        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.cardTitle}>Show verse numbers</Text>
            <Text style={styles.cardDescription}>
              Display superscript verse numbers inline when reading Scripture passages.
            </Text>
          </View>
          <Switch
            value={showVerseNumbers}
            onValueChange={handleToggleVerseNumbers}
            color={colors.accentKeyIdea}
            accessibilityLabel="Show verse numbers"
          />
        </View>

        <Divider style={styles.innerDivider} />

        <Text style={styles.cardTitle}>Verse layout</Text>
        <Text style={styles.cardDescription}>{VERSE_LAYOUT_HELP[verseLayout]}</Text>
        <SegmentedButtons
          value={verseLayout}
          onValueChange={(val) => setVerseLayout(val as VerseLayout)}
          buttons={[
            { value: 'paragraphs', label: 'Paragraphs' },
            { value: 'verse-per-line', label: 'Verse per line' },
          ]}
          style={styles.segmentedButtons}
        />

        <Divider style={styles.innerDivider} />

        {/* Default BibleReader Font Size */}
        <View style={styles.toggleRow}>
          <View style={styles.toggleTextContainer}>
            <Text style={styles.cardTitle}>Default text size</Text>
            <Text style={styles.cardDescription}>
              Base font size for Bible passages.
            </Text>
          </View>
          <FontSizeControls
            value={defaultFontSize}
            onSizeChange={handleFontSizeChange}
          />
        </View>

        {/* Live John 3:16 Preview */}
        <View style={styles.previewContainer}>
          <Text style={styles.previewHeaderLabel}>Preview (John 3:16–17)</Text>
          <Text
            style={[
              styles.previewScriptureText,
              {
                fontSize: defaultFontSize,
                lineHeight: Math.round(defaultFontSize * 1.5),
              },
            ]}
          >
            {showVerseNumbers && <Text style={styles.previewVerseNum}>16 </Text>}
            For God so loved the world, that he gave his only Son, that whoever believes in him should not perish but have eternal life.
            {verseLayout === 'verse-per-line' ? '\n' : ' '}
            {showVerseNumbers && <Text style={styles.previewVerseNum}>17 </Text>}
            For God did not send his Son into the world to condemn the world, but in order that the world might be saved through him.
          </Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Offline Bible download</Text>
        <Text style={styles.cardDescription}>
          Download a full public-domain translation seeded for offline study. Licensed editions
          (NIV, NASB, etc.) stay on-demand with passage cache only.
        </Text>
        {OFFLINE_FIRESTORE_TRANSLATIONS.map((t) => {
          const p = progress[t.code];
          const isActive = activeDownload === t.code;
          const isDone = p?.status === 'completed';
          const hasError = p?.status === 'error';
          return (
            <View key={t.code} style={styles.offlineRow}>
              <View style={styles.offlineTextCol}>
                <Text style={styles.offlineTitle}>
                  {t.shortName} — {t.fullName}
                </Text>
                {isActive && p ? (
                  <>
                    <Text style={styles.offlineStatus}>
                      {p.currentBook} {p.currentChapter} ({p.percent}%)
                    </Text>
                    <ProgressBar
                      progress={Math.max(0, Math.min(1, p.percent / 100))}
                      color={colors.accentKeyIdea}
                      style={styles.offlineProgress}
                    />
                  </>
                ) : null}
                {isDone && !isActive ? (
                  <Text style={styles.keySavedText}>Downloaded for offline use</Text>
                ) : null}
                {hasError ? (
                  <Text style={styles.offlineError}>{p?.error || 'Download failed'}</Text>
                ) : null}
              </View>
              <Button
                mode="outlined"
                compact
                disabled={isDownloading}
                textColor={colors.accentKeyIdea}
                style={styles.offlineDownloadBtn}
                onPress={() => downloadTranslation(t.code)}
                accessibilityLabel={`Download ${t.shortName} offline`}
              >
                {isDone ? 'Re-download' : 'Download'}
              </Button>
            </View>
          );
        })}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Passage offline cache</Text>
        <Text style={styles.cardDescription}>
          Remove downloaded Scripture passages from local device storage to free up space.
        </Text>
        <View style={styles.saveKeyRow}>
          {cacheClearedMessage ? (
            <Text style={styles.keySavedText} accessibilityLiveRegion="polite">
              {cacheClearedMessage}
            </Text>
          ) : (
            <View />
          )}
          <Button
            mode="outlined"
            textColor={colors.textSecondary}
            style={styles.clearCacheBtn}
            onPress={() => setClearCacheDialogOpen(true)}
          >
            Clear passage cache
          </Button>
        </View>
      </View>

      {Platform.OS === 'web' && <InstallAppCard />}

      <Divider style={styles.divider} />

      <Button
        mode="outlined"
        textColor={colors.accentDanger}
        style={styles.logoutButton}
        onPress={() => setLogoutDialogOpen(true)}
      >
        Sign out
      </Button>

      {/* Sign Out Confirmation Dialog */}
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

        <Dialog
          visible={socialInfoOpen}
          onDismiss={() => setSocialInfoOpen(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>Turning off Social & Friends</Dialog.Title>
          <Dialog.ScrollArea style={styles.dialogScrollArea}>
            <ScrollView>
              <Text style={styles.dialogSubheading}>What changes</Text>
              <Text style={styles.dialogParagraph}>
                The Friends tab, notifications and friend reflections are hidden from you.
              </Text>
              <Text style={styles.dialogParagraph}>New notes are private.</Text>

              <Text style={styles.dialogSubheading}>Good to know</Text>
              <Text style={styles.dialogParagraph}>
                Notes you've already shared stay visible to your friends. To hide one, turn this
                back on and set it to Private, or delete it.
              </Text>
              <Text style={styles.dialogParagraph}>
                A draft you started as shared is still shared when you finish it. The same goes
                for editing a shared note or restoring one from Recently Deleted.
              </Text>
              <Text style={styles.dialogParagraph}>
                People can still find you and send friend requests. You'll see them when you turn
                this back on.
              </Text>
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button textColor={colors.accentKeyIdea} onPress={() => setSocialInfoOpen(false)}>
              Got it
            </Button>
          </Dialog.Actions>
        </Dialog>

        {/* Clear Cache Confirmation Dialog */}
        <Dialog
          visible={clearCacheDialogOpen}
          onDismiss={() => setClearCacheDialogOpen(false)}
          style={styles.dialog}
        >
          <Dialog.Title style={styles.dialogTitle}>Clear passage cache</Dialog.Title>
          <Dialog.Content>
            <Text style={styles.dialogDescription}>
              Are you sure you want to remove all offline cached Bible passages from this device?
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              textColor={colors.textSecondary}
              onPress={() => setClearCacheDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              textColor={colors.accentDanger}
              onPress={handleClearCache}
            >
              Clear cache
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  container: {
    padding: spacing.md,
    backgroundColor: colors.bgBase,
    flexGrow: 1,
    paddingBottom: spacing.xxl,
  },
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
  sectionHeader: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
    marginTop: spacing.xs,
  },
  card: {
    backgroundColor: colors.bgSurface,
    borderRadius: radius.control,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderHairline,
    marginBottom: spacing.md,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  cardDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  segmentedButtons: {
    marginTop: spacing.xs,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  toggleTextContainer: {
    flex: 1,
    marginRight: spacing.sm,
  },
  innerDivider: {
    backgroundColor: colors.borderHairline,
    marginVertical: spacing.md,
  },
  previewContainer: {
    backgroundColor: colors.bgBase,
    borderRadius: radius.control,
    padding: spacing.md,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.borderHairline,
  },
  previewHeaderLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  previewScriptureText: {
    fontFamily: typography.body.fontFamily,
    color: colors.textPrimary,
  },
  previewVerseNum: {
    fontFamily: typography.body.fontFamily,
    color: colors.accentKeyIdea,
    fontWeight: '700',
  },
  saveKeyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
  },
  keySavedText: {
    color: colors.accentApplication,
    fontSize: 13,
  },
  divider: {
    backgroundColor: colors.borderHairline,
    marginVertical: spacing.lg,
  },
  logoutButton: {
    borderColor: colors.accentDanger,
    borderRadius: radius.control,
    borderWidth: 1,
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
  dialogScrollArea: {
    borderColor: colors.borderHairline,
    paddingHorizontal: spacing.lg,
    maxHeight: 360,
  },
  dialogSubheading: {
    color: colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  dialogParagraph: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: spacing.sm,
  },
  translationChipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  translationChip: {
    borderRadius: radius.control,
    minWidth: 70,
    flexGrow: 1,
  },
  translationChipQuarter: {
    flexBasis: '22%',
  },
  translationChipOutlined: {
    borderColor: colors.borderHairline,
    backgroundColor: colors.bgSurfaceRaised,
  },
  translationChipLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginVertical: 4,
    marginHorizontal: 8,
  },
  aboutVersionsButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
  clearCacheBtn: {
    borderColor: colors.borderHairline,
    borderRadius: radius.control,
  },
  offlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderHairline,
  },
  offlineTextCol: {
    flex: 1,
  },
  offlineTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  offlineStatus: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 4,
  },
  offlineProgress: {
    marginTop: spacing.xs,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.bgSurfaceRaised,
  },
  offlineError: {
    fontSize: 12,
    color: colors.accentDanger,
    marginTop: 4,
  },
  offlineDownloadBtn: {
    borderColor: colors.accentKeyIdea,
    borderRadius: radius.control,
  },
});
