/** Building blocks shared by the Settings pages, so every page has the same rhythm. */

import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Divider, SegmentedButtons, Switch, Text } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { colors, layout, radius, spacing } from '../../constants/theme';

export function SettingsPage({ children }: { children: React.ReactNode }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <View style={styles.column}>{children}</View>
    </ScrollView>
  );
}

/** A bordered group of related settings, with hairlines between them. */
export function SettingsCard({ title, children }: { title?: string; children: React.ReactNode }) {
  const items = React.Children.toArray(children);
  return (
    <>
      {title ? (
        <Text style={styles.sectionHeader} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      <View style={styles.card}>
        {items.map((item, index) => (
          <React.Fragment key={index}>
            {index > 0 ? <Divider style={styles.innerDivider} /> : null}
            {item}
          </React.Fragment>
        ))}
      </View>
    </>
  );
}

export function SettingLabel({ title, description }: { title: string; description?: string }) {
  return (
    <>
      <Text style={styles.title}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
    </>
  );
}

interface SettingProps {
  title: string;
  description?: string;
}

/** A label on the left with a small control on the right. */
export function SettingRow({ title, description, children }: SettingProps & { children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <SettingLabel title={title} description={description} />
      </View>
      {children}
    </View>
  );
}

export function ToggleSetting({
  value,
  onChange,
  accessibilityLabel,
  ...label
}: SettingProps & { value: boolean; onChange: (value: boolean) => void; accessibilityLabel?: string }) {
  return (
    <SettingRow {...label}>
      <Switch
        value={value}
        onValueChange={onChange}
        color={colors.accentKeyIdea}
        accessibilityLabel={accessibilityLabel ?? label.title}
      />
    </SettingRow>
  );
}

export function SegmentedSetting<T extends string>({
  value,
  options,
  onChange,
  children,
  ...label
}: SettingProps & {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  children?: React.ReactNode;
}) {
  return (
    <View>
      <SettingLabel {...label} />
      <SegmentedButtons
        value={value}
        onValueChange={(next) => onChange(next as T)}
        buttons={options}
        style={styles.segmented}
      />
      {children}
    </View>
  );
}

/** One choice from a list, for options that need a line of explanation each. */
export function ChoiceSetting<T extends string>({
  title,
  description,
  value,
  options,
  onChange,
}: SettingProps & {
  value: T;
  options: { value: T; label: string; description?: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <View>
      <SettingLabel title={title} description={description} />
      <View accessibilityRole="radiogroup" accessibilityLabel={title}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [styles.choice, pressed && styles.pressed]}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={option.label}
            >
              <Ionicons
                name={selected ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={selected ? colors.accentKeyIdea : colors.textSecondary}
              />
              <View style={styles.choiceText}>
                <Text style={styles.choiceLabel}>{option.label}</Text>
                {option.description ? (
                  <Text style={styles.choiceDescription}>{option.description}</Text>
                ) : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function LinkRow({
  icon,
  title,
  description,
  onPress,
}: SettingProps & { icon: React.ComponentProps<typeof Ionicons>['name']; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.link, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={description}
    >
      <Ionicons name={icon} size={20} color={colors.accentKeyIdea} />
      <View style={styles.choiceText}>
        <Text style={styles.choiceLabel}>{title}</Text>
        {description ? <Text style={styles.choiceDescription}>{description}</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bgBase,
  },
  container: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
    flexGrow: 1,
  },
  column: {
    width: '100%',
    maxWidth: layout.readingMaxWidth,
    alignSelf: 'center',
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: spacing.sm,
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
  innerDivider: {
    backgroundColor: colors.borderHairline,
    marginVertical: spacing.md,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  description: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  rowText: {
    flex: 1,
  },
  segmented: {
    marginTop: spacing.sm,
  },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 44,
    paddingVertical: spacing.sm,
  },
  choiceText: {
    flex: 1,
  },
  choiceLabel: {
    fontSize: 15,
    color: colors.textPrimary,
  },
  choiceDescription: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 44,
  },
  pressed: {
    opacity: 0.7,
  },
});
