/**
 * ResizableSplit — Bookshelf rail beside the notes pane, with a draggable divider
 * on desktop. The in-progress width lives here rather than in the screen, so a drag
 * re-renders only this wrapper and not every spine and note card.
 */

import React, { useRef, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { colors } from '../../constants/theme';
import {
  RAIL_MIN_WIDTH,
  clampRailWidth,
  defaultRailWidth,
  maxRailWidth,
} from '../../utils/railWidth';

const KEYBOARD_STEP = 24;
const HANDLE_WIDTH = 13;

export interface ResizableSplitProps {
  windowWidth: number;
  /** The user's chosen rail width, or null to follow the default. */
  savedWidth: number | null;
  resizable: boolean;
  onChangeWidth: (width: number | null) => void;
  rail: React.ReactNode;
  children: React.ReactNode;
}

export const ResizableSplit: React.FC<ResizableSplitProps> = ({
  windowWidth,
  savedWidth,
  resizable,
  onChangeWidth,
  rail,
  children,
}) => {
  const drag = useRef<{ startX: number; startWidth: number } | null>(null);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  const settledWidth =
    resizable && savedWidth !== null
      ? clampRailWidth(savedWidth, windowWidth)
      : defaultRailWidth(windowWidth);
  const railWidth = dragWidth ?? settledWidth;
  const highlighted = hovered || focused || dragWidth !== null;

  const endDrag = () => {
    drag.current = null;
    if (dragWidth !== null) onChangeWidth(dragWidth);
    setDragWidth(null);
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
      if (e.button !== 0) return;
      // Capture keeps the drag alive when the cursor outruns the narrow handle.
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { startX: e.clientX, startWidth: railWidth };
    },
    onPointerMove: (e: any) => {
      if (!drag.current) return;
      const { startX, startWidth } = drag.current;
      if (dragWidth === null && e.clientX === startX) return;
      setDragWidth(clampRailWidth(startWidth + e.clientX - startX, windowWidth));
    },
    onLostPointerCapture: endDrag,
    onClick: (e: any) => {
      if (e.detail === 2) onChangeWidth(null);
    },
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
        <View testID="notes-rail-resizer" {...handleProps} style={[styles.handle, webHandleStyle]}>
          <View style={[styles.line, highlighted && styles.highlighted]} />
          <View style={[styles.grip, highlighted && styles.highlighted]} />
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
    width: HANDLE_WIDTH,
    // Overlaps both panes so the grab area is wide while the layout only gives up 1px.
    marginHorizontal: -(HANDLE_WIDTH - 1) / 2,
    zIndex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: (HANDLE_WIDTH - 1) / 2,
    width: 1,
    backgroundColor: colors.border.hairline,
  },
  grip: {
    width: 5,
    height: 36,
    borderRadius: 3,
    backgroundColor: colors.text.disabled,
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
