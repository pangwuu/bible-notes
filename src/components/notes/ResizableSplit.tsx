/**
 * ResizableSplit — Bookshelf rail beside the notes pane, with a draggable divider
 * in the browser. A mouse can grab the whole line; on touch only the area around the
 * grip is live, so it doesn't block note taps or shelf swipes. The in-progress width lives here rather than in the screen, so a drag
 * re-renders only this wrapper and not every spine and note card.
 */

import React, { useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../../constants/theme';
import type { BrowserPointer } from '../../hooks/useBrowserPointer';
import {
  RAIL_MIN_WIDTH,
  TOUCH_RESIZE_MIN_WINDOW,
  clampRailWidth,
  defaultRailWidth,
  maxRailWidth,
} from '../../utils/railWidth';

const KEYBOARD_STEP = 24;
/** Movement below this is a click or tap, not a drag. */
const DRAG_THRESHOLD = 4;
const DOUBLE_TAP_MS = 350;

export interface ResizableSplitProps {
  windowWidth: number;
  /** The user's chosen rail width, or null to follow the default. */
  savedWidth: number | null;
  /** The browser's main input, or null where the split can't be resized. */
  pointer: BrowserPointer | null;
  onChangeWidth: (width: number | null) => void;
  rail: React.ReactNode;
  children: React.ReactNode;
}

export const ResizableSplit: React.FC<ResizableSplitProps> = ({
  windowWidth,
  savedWidth,
  pointer,
  onChangeWidth,
  rail,
  children,
}) => {
  const drag = useRef<{ pointerId: number; startX: number; startWidth: number } | null>(null);
  const lastTapAt = useRef(0);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const resizable =
    pointer === 'mouse' || (pointer === 'touch' && windowWidth >= TOUCH_RESIZE_MIN_WINDOW);
  const settledWidth =
    resizable && savedWidth !== null
      ? clampRailWidth(savedWidth, windowWidth)
      : defaultRailWidth(windowWidth);
  const railWidth = dragWidth ?? settledWidth;
  const highlighted = hovered || focused || dragWidth !== null;

  const endDrag = () => {
    drag.current = null;
    if (dragWidth !== null) {
      lastTapAt.current = 0;
      onChangeWidth(dragWidth);
      setDragWidth(null);
      return;
    }
    // Timed by hand because browsers disagree on reporting double-taps.
    const now = Date.now();
    const isDoubleTap = now - lastTapAt.current < DOUBLE_TAP_MS;
    lastTapAt.current = isDoubleTap ? 0 : now;
    if (isDoubleTap) onChangeWidth(null);
  };

  const handleKeyDown = (e: any) => {
    const next: number | undefined = {
      ArrowLeft: railWidth - KEYBOARD_STEP,
      ArrowRight: railWidth + KEYBOARD_STEP,
      Home: RAIL_MIN_WIDTH,
      End: maxRailWidth(windowWidth),
    }[e.key as string];
    if (next === undefined) return;
    e.preventDefault();
    onChangeWidth(clampRailWidth(next, windowWidth));
  };

  // Browser-only props that React Native's View types don't include.
  const handleProps: any = {
    role: 'separator',
    tabIndex: 0,
    'aria-label': 'Resize bookshelf',
    'aria-orientation': 'vertical',
    'aria-valuenow': railWidth,
    'aria-valuemin': RAIL_MIN_WIDTH,
    'aria-valuemax': maxRailWidth(windowWidth),
    onPointerEnter: () => setHovered(true),
    onPointerLeave: () => setHovered(false),
    onPointerDown: (e: any) => {
      if (e.button !== 0 || drag.current) return;
      // Capture keeps the drag alive when the cursor outruns the narrow handle.
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { pointerId: e.pointerId, startX: e.clientX, startWidth: railWidth };
    },
    onPointerMove: (e: any) => {
      if (!drag.current || drag.current.pointerId !== e.pointerId) return;
      const { startX, startWidth } = drag.current;
      if (dragWidth === null && Math.abs(e.clientX - startX) < DRAG_THRESHOLD) return;
      setDragWidth(clampRailWidth(startWidth + e.clientX - startX, windowWidth));
    },
    onLostPointerCapture: endDrag,
    onKeyDown: handleKeyDown,
    onFocus: (e: any) => setFocused(e.currentTarget.matches(':focus-visible')),
    onBlur: () => setFocused(false),
  };

  return (
    <View testID="notes-wide-split" style={styles.split}>
      <View
        testID="notes-wide-rail"
        style={[styles.rail, !resizable && styles.railBorder, { width: railWidth }]}
      >
        {rail}
      </View>
      {resizable ? (
        <View style={[styles.line, highlighted && styles.highlighted]}>
          <View
            testID="notes-rail-resizer"
            {...handleProps}
            style={[
              styles.handle,
              pointer === 'touch' ? styles.handleTouch : styles.handleMouse,
              webHandleStyle,
            ]}
          >
            <View
              style={[
                styles.grip,
                pointer === 'touch' && styles.gripTouch,
                highlighted && styles.highlighted,
              ]}
            />
          </View>
        </View>
      ) : null}
      <View style={styles.main}>{children}</View>
    </View>
  );
};

const webHandleStyle: any = {
  cursor: 'col-resize',
  userSelect: 'none',
  touchAction: 'none',
  outlineStyle: 'none',
};

const styles = StyleSheet.create({
  split: {
    flex: 1,
    flexDirection: 'row',
    minHeight: 0,
  },
  rail: {
    flexShrink: 0,
    backgroundColor: colors.bg.base,
  },
  railBorder: {
    borderRightWidth: 1,
    borderRightColor: colors.border.hairline,
  },
  handle: {
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleMouse: {
    width: 13,
    height: '100%',
  },
  handleTouch: {
    width: 44,
    height: 96,
  },
  // The handle overflows this line on both sides, so the layout only gives up 1px.
  line: {
    width: 1,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.border.hairline,
  },
  grip: {
    width: 5,
    height: 36,
    borderRadius: 3,
    backgroundColor: colors.text.disabled,
  },
  gripTouch: {
    width: 7,
    height: 52,
    borderRadius: 4,
    backgroundColor: colors.text.secondary,
  },
  highlighted: {
    backgroundColor: colors.accent.keyIdea,
  },
  main: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.bg.base,
  },
});

export default ResizableSplit;
