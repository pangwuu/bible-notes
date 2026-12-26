import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Dialog, Portal, ProgressBar, Text } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { colors, radius, spacing } from '../../src/constants/theme';
import { OFFLINE_FIRESTORE_TRANSLATIONS, SUPPORTED_BIBLE_VERSIONS } from '../../src/constants/bibleVersions';
import { clearPassageCache } from '../../src/services/bibleService';
import { ChipGrid } from '../../src/components/settings/ChipGrid';
import { LinkRow, SettingLabel, SettingsCard, SettingsPage } from '../../src/components/settings/SettingsUI';
import { useDownloadTranslation } from '../../src/hooks/useDownloadTranslation';
import { useProfileSettings } from '../../src/hooks/useProfileSettings';

const VERSION_OPTIONS = SUPPORTED_BIBLE_VERSIONS.map((v) => ({ value: v.id, label: v.shortName }));

export default function BibleSettingsScreen() {
  const router = useRouter();
  const { versionId, setVersionId } = useProfileSettings();
  const { downloadTranslation, progress, activeDownload, isDownloading } = useDownloadTranslation();
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [clearedMessage, setClearedMessage] = useState<string | null>(null);

  const handleClearCache = async () => {
    try {
      await clearPassageCache();
      setConfirmingClear(false);
      setClearedMessage('Passage cache cleared');
      setTimeout(() => setClearedMessage(null), 3000);
    } catch (err) {
      console.warn('Failed to clear passage cache:', err);
    }
  };

  return (
    <SettingsPage>
      <SettingsCard title="Translation">
        <View>
          <SettingLabel title="Preferred translation" description="Used for reading and in new notes." />
          <ChipGrid
            label="Preferred Bible translation"
            options={VERSION_OPTIONS}
            value={versionId}
            onChange={setVersionId}
            quarters
          />
        </View>
        <LinkRow
          icon="information-circle-outline"
          title="About these versions"
          onPress={() => router.push('/bible-versions')}
        />
      </SettingsCard>

      <SettingsCard title="Offline reading">
        <View>
          <SettingLabel
            title="Offline Bible download"
            description="Download a whole public-domain translation. Licensed ones, such as NIV, are only kept for passages you have opened."
          />
          {OFFLINE_FIRESTORE_TRANSLATIONS.map((t) => {
            const state = progress[t.code];
            const isActive = activeDownload === t.code;
            const isDone = state?.status === 'completed';
            return (
              <View key={t.code} style={styles.downloadRow}>
                <View style={styles.downloadText}>
                  <Text style={styles.downloadTitle}>
                    {t.shortName} — {t.fullName}
                  </Text>
                  {isActive && state ? (
                    <>
                      <Text style={styles.status}>
                        {state.currentBook} {state.currentChapter} ({state.percent}%)
                      </Text>
                      <ProgressBar
                        progress={Math.max(0, Math.min(1, state.percent / 100))}
                        color={colors.accentKeyIdea}
                        style={styles.progress}
                      />
                    </>
                  ) : null}
                  {isDone && !isActive ? (
                    <Text style={styles.success}>Downloaded for offline use</Text>
                  ) : null}
                  {state?.status === 'error' ? (
                    <Text style={styles.error}>{state.error || 'Download failed'}</Text>
                  ) : null}
                </View>
                <Button
                  mode="outlined"
                  compact
                  disabled={isDownloading}
                  textColor={colors.accentKeyIdea}
                  style={styles.outlined}
                  onPress={() => downloadTranslation(t.code)}
                  accessibilityLabel={`Download ${t.shortName} offline`}
                >
                  {isDone ? 'Re-download' : 'Download'}
                </Button>
              </View>
            );
          })}
        </View>
        <View>
          <SettingLabel
            title="Saved passages"
            description="Removes downloaded and recently read passages from this device to free up space."
          />
          <View style={styles.clearRow}>
            <Text style={styles.success} accessibilityLiveRegion="polite">
              {clearedMessage}
            </Text>
            <Button
              mode="outlined"
              textColor={colors.textSecondary}
              style={styles.outlined}
              onPress={() => setConfirmingClear(true)}
            >
              Clear passage cache
            </Button>
          </View>
        </View>
      </SettingsCard>

      <Portal>
        <Dialog visible={confirmingClear} onDismiss={() => setConfirmingClear(false)} style={styles.dialog}>
          <Dialog.Title style={styles.dialogTitle}>Clear passage cache</Dialog.Title>
          <Dialog.Content>
            <Text style={styles.dialogText}>
              Are you sure you want to remove all offline cached Bible passages from this device?
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button textColor={colors.textSecondary} onPress={() => setConfirmingClear(false)}>
              Cancel
            </Button>
            <Button textColor={colors.accentDanger} onPress={handleClearCache}>
              Clear cache
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  downloadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  downloadText: {
    flex: 1,
  },
  downloadTitle: {
    fontSize: 14,
    color: colors.textPrimary,
  },
  status: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  progress: {
    marginTop: spacing.xs,
    backgroundColor: colors.bgSurfaceRaised,
  },
  success: {
    fontSize: 13,
    color: colors.accentApplication,
    flexShrink: 1,
  },
  error: {
    fontSize: 12,
    color: colors.accentDanger,
    marginTop: 2,
  },
  outlined: {
    borderColor: colors.borderHairline,
    borderRadius: radius.control,
  },
  clearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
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
  dialogText: {
    color: colors.textSecondary,
    fontSize: 14,
  },
});
