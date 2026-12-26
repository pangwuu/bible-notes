import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Switch, Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../../src/constants/theme';
import {
  ChoiceSetting,
  SegmentedSetting,
  SettingLabel,
  SettingsCard,
  SettingsPage,
} from '../../src/components/settings/SettingsUI';
import { usePreference } from '../../src/hooks/usePreference';
import { useProfileSettings } from '../../src/hooks/useProfileSettings';
import { DashboardSection, OpeningScreen, PREFERENCES, DASHBOARD_NOTE_COUNTS } from '../../src/state/preferences';

const OPENING_OPTIONS: { value: OpeningScreen; label: string; description?: string }[] = [
  { value: 'dashboard', label: 'Dashboard' },
  { value: 'notes', label: 'Notes' },
  { value: 'bible', label: 'Bible' },
  {
    value: 'last-chapter',
    label: 'Last chapter read',
    description: 'The chapter you last opened in the Bible tab on this device.',
  },
];

const COUNT_OPTIONS = DASHBOARD_NOTE_COUNTS.map((count) => ({ value: String(count), label: String(count) }));

const SECTION_TITLES: Record<DashboardSection, string> = {
  recentNotes: 'Recent Notes',
  friendsActivity: "Friends' Activity",
  rediscover: 'Rediscover a Reflection',
};

export default function DashboardSettingsScreen() {
  const [openingScreen, setOpeningScreen] = usePreference(PREFERENCES.openingScreen);
  const [order, setOrder] = usePreference(PREFERENCES.dashboardOrder);
  const [hidden, setHidden] = usePreference(PREFERENCES.dashboardHidden);
  const [recentCount, setRecentCount] = usePreference(PREFERENCES.recentNotesCount);
  const [overlapCount, setOverlapCount] = usePreference(PREFERENCES.overlappingNotesCount);
  const [friendCount, setFriendCount] = usePreference(PREFERENCES.friendNotesCount);
  const { friendsEnabled } = useProfileSettings();

  // With friends turned off that section never shows, so moving it would seem to do nothing.
  const listed = order.filter((id) => id !== 'friendsActivity' || friendsEnabled);

  const swap = (a: DashboardSection, b: DashboardSection) =>
    setOrder(order.map((id) => (id === a ? b : id === b ? a : id)));

  const moveButton = (id: DashboardSection, neighbour: DashboardSection | undefined, direction: 'up' | 'down') => (
    <Pressable
      onPress={() => neighbour && swap(id, neighbour)}
      disabled={!neighbour}
      style={({ pressed }) => [styles.moveButton, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityState={{ disabled: !neighbour }}
      accessibilityLabel={`Move ${SECTION_TITLES[id]} ${direction}`}
    >
      <Ionicons
        name={direction === 'up' ? 'chevron-up' : 'chevron-down'}
        size={20}
        color={neighbour ? colors.textPrimary : colors.textDisabled}
      />
    </Pressable>
  );

  return (
    <SettingsPage>
      <SettingsCard title="Opening screen">
        <ChoiceSetting
          title="Open the app on"
          description="Links to a particular note or page still open that page."
          value={openingScreen}
          options={OPENING_OPTIONS}
          onChange={setOpeningScreen}
        />
      </SettingsCard>

      <SettingsCard title="Dashboard">
        <View>
          <SettingLabel title="Sections" description="Use the arrows to reorder them and the switch to show or hide." />
          {listed.map((id, index) => (
            <View key={id} style={styles.sectionRow}>
              {moveButton(id, listed[index - 1], 'up')}
              {moveButton(id, listed[index + 1], 'down')}
              <Text style={styles.sectionTitle}>{SECTION_TITLES[id]}</Text>
              <Switch
                value={!hidden[id]}
                onValueChange={(shown) => setHidden({ ...hidden, [id]: !shown })}
                color={colors.accentKeyIdea}
                accessibilityLabel={`Show ${SECTION_TITLES[id]}`}
              />
            </View>
          ))}
        </View>
        <SegmentedSetting
          title="Number of recent notes"
          value={String(recentCount)}
          options={COUNT_OPTIONS}
          onChange={(count) => setRecentCount(Number(count))}
        />
        {friendsEnabled ? (
          <SegmentedSetting
            title="Number of overlapping notes"
            description="Friends' notes on passages you have also noted. The rest are behind Show all."
            value={String(overlapCount)}
            options={COUNT_OPTIONS}
            onChange={(count) => setOverlapCount(Number(count))}
          />
        ) : null}
        {friendsEnabled ? (
          <SegmentedSetting
            title="Number of other friend notes"
            value={String(friendCount)}
            options={COUNT_OPTIONS}
            onChange={(count) => setFriendCount(Number(count))}
          />
        ) : null}
      </SettingsCard>
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    marginTop: spacing.xs,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 15,
    color: colors.textPrimary,
    marginHorizontal: spacing.sm,
  },
  moveButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.bgSurfaceRaised,
  },
});
