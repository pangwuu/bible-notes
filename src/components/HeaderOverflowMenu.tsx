import React, { useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/theme';

export interface HeaderMenuItem {
  label: string;
  /** Ionicons name, drawn on the trailing side of the row like iOS menus. */
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  destructive?: boolean;
  disabled?: boolean;
}

interface HeaderOverflowMenuProps {
  items: HeaderMenuItem[];
  accessibilityLabel?: string;
}

const MENU_WIDTH = 250;
const SCREEN_MARGIN = 8;

/**
 * The "…" button in a header and its pull-down menu, styled after iOS menus:
 * a rounded card that grows out of the button, label on the left, icon on the right.
 */
export default function HeaderOverflowMenu({
  items,
  accessibilityLabel = 'More actions',
}: HeaderOverflowMenuProps) {
  const triggerRef = useRef<View>(null);
  const [anchor, setAnchor] = useState<{ top: number; right: number } | null>(null);
  const progress = useRef(new Animated.Value(0)).current;
  const { width: windowWidth } = useWindowDimensions();

  const open = () => {
    triggerRef.current?.measureInWindow((x, y, w, h) => {
      setAnchor({ top: y + h + 4, right: Math.max(SCREEN_MARGIN, windowWidth - (x + w)) });
      progress.setValue(0);
      Animated.timing(progress, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    });
  };

  const close = (after?: () => void) => {
    Animated.timing(progress, {
      toValue: 0,
      duration: 120,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      setAnchor(null);
      after?.();
    });
  };

  // iOS menus scale up from the corner nearest the button that opened them.
  const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const shift = (1 - 0.6) * (MENU_WIDTH / 2);
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [shift, 0] });
  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] });

  return (
    <>
      <Pressable
        ref={triggerRef}
        onPress={open}
        style={styles.trigger}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        testID="header-overflow-menu"
      >
        <Ionicons name="ellipsis-horizontal-circle" size={26} color={colors.accent.keyIdea} />
      </Pressable>

      <Modal visible={anchor !== null} transparent animationType="none" onRequestClose={() => close()}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => close()} accessibilityLabel="Close menu" />
        </Animated.View>
        {anchor ? (
          <Animated.View
            accessibilityRole="menu"
            style={[
              styles.menu,
              {
                top: anchor.top,
                right: anchor.right,
                opacity: progress,
                transform: [{ translateX }, { translateY }, { scale }],
              },
            ]}
          >
            {items.map((item, idx) => {
              const tint = item.destructive ? colors.accent.danger : colors.text.primary;
              return (
                <Pressable
                  key={item.label}
                  disabled={item.disabled}
                  onPress={() => close(item.onPress)}
                  accessibilityRole="menuitem"
                  style={({ pressed }) => [
                    styles.row,
                    idx > 0 && styles.rowDivider,
                    pressed && styles.rowPressed,
                    item.disabled && styles.rowDisabled,
                  ]}
                >
                  <Text style={[styles.label, { color: tint }]} numberOfLines={1}>
                    {item.label}
                  </Text>
                  {item.icon ? <Ionicons name={item.icon} size={20} color={tint} /> : null}
                </Pressable>
              );
            })}
          </Animated.View>
        ) : null}
      </Modal>
    </>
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
    position: 'absolute',
    width: MENU_WIDTH,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: colors.bg.surfaceRaised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border.hairline,
  },
  backdrop: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
  },
  row: {
    minHeight: 44,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border.hairline,
  },
  rowPressed: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  rowDisabled: {
    opacity: 0.4,
  },
  label: {
    fontSize: 17,
    flexShrink: 1,
  },
});
