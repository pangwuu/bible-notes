import React, { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Menu } from 'react-native-paper';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/theme';

export interface HeaderMenuItem {
  label: string;
  icon?: string;
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
}

interface HeaderOverflowMenuProps {
  items: HeaderMenuItem[];
  accessibilityLabel?: string;
}

/** The "…" button at the trailing edge of a header that holds secondary and destructive actions. */
export default function HeaderOverflowMenu({
  items,
  accessibilityLabel = 'More actions',
}: HeaderOverflowMenuProps) {
  const [open, setOpen] = useState(false);

  return (
    <Menu
      visible={open}
      onDismiss={() => setOpen(false)}
      anchorPosition="bottom"
      contentStyle={styles.menu}
      anchor={
        <Pressable
          onPress={() => setOpen(true)}
          style={styles.trigger}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={accessibilityLabel}
          testID="header-overflow-menu"
        >
          <Ionicons name="ellipsis-horizontal-circle" size={26} color={colors.accent.keyIdea} />
        </Pressable>
      }
    >
      {items.map((item) => (
        <Menu.Item
          key={item.label}
          title={item.label}
          leadingIcon={item.icon}
          disabled={item.disabled}
          onPress={() => {
            setOpen(false);
            item.onPress();
          }}
          titleStyle={item.destructive ? styles.destructive : styles.itemText}
          theme={item.destructive ? { colors: { onSurfaceVariant: colors.accent.danger } } : undefined}
        />
      ))}
    </Menu>
  );
}

const styles = StyleSheet.create({
  trigger: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menu: {
    backgroundColor: colors.bg.surfaceRaised,
  },
  itemText: {
    color: colors.text.primary,
  },
  destructive: {
    color: colors.accent.danger,
  },
});
