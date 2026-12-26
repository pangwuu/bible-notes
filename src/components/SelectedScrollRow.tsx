import React, { useCallback, useEffect, useRef } from 'react';
import { ScrollView, ScrollViewProps, View } from 'react-native';

interface SelectedScrollRowProps extends Omit<ScrollViewProps, 'horizontal' | 'children'> {
  /** Key of the child to keep in view; null or an unknown key leaves the row where it is. */
  selectedKey: string | null;
  /** Each option needs a React key, which selectedKey is matched against. */
  children: React.ReactNode;
}

type Span = { x: number; width: number };

/** Space kept beside the selected option, so its neighbour peeks in and the row reads as scrollable. */
const EDGE_GAP = 32;

/**
 * Offset that brings `item` into view, centred, or null when it is already fully visible.
 */
export function selectedScrollOffset(
  item: Span,
  offset: number,
  viewport: number,
  content: number
): number | null {
  if (viewport <= 0 || content <= viewport) return null;
  if (item.x >= offset && item.x + item.width <= offset + viewport) return null;
  const maxOffset = content - viewport;
  const centred = item.x - (viewport - item.width) / 2;
  // A wide option can't be centred with room to spare, so show its start.
  const target = item.width > viewport - EDGE_GAP * 2 ? item.x - EDGE_GAP : centred;
  return Math.min(maxOffset, Math.max(0, target));
}

/**
 * A side-scrolling row of options that scrolls to show the selected one: at once when the
 * row appears, and with an animation when the selection changes later.
 */
export const SelectedScrollRow: React.FC<SelectedScrollRowProps> = ({
  selectedKey,
  children,
  onScroll,
  onLayout,
  onContentSizeChange,
  ...scrollProps
}) => {
  const scrollRef = useRef<ScrollView>(null);
  const spans = useRef<Record<string, Span>>({});
  const viewport = useRef(0);
  const content = useRef(0);
  const offset = useRef(0);
  const selectedRef = useRef(selectedKey);
  selectedRef.current = selectedKey;

  const reveal = useCallback((animated: boolean) => {
    const span = selectedRef.current === null ? undefined : spans.current[selectedRef.current];
    if (!span) return;
    const next = selectedScrollOffset(span, offset.current, viewport.current, content.current);
    if (next === null) return;
    offset.current = next;
    scrollRef.current?.scrollTo({ x: next, animated });
  }, []);

  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) reveal(true);
    mounted.current = true;
  }, [selectedKey, reveal]);

  return (
    <ScrollView
      {...scrollProps}
      ref={scrollRef}
      horizontal
      showsHorizontalScrollIndicator={false}
      scrollEventThrottle={16}
      onScroll={(e) => {
        offset.current = e.nativeEvent.contentOffset.x;
        onScroll?.(e);
      }}
      onLayout={(e) => {
        viewport.current = e.nativeEvent.layout.width;
        reveal(false);
        onLayout?.(e);
      }}
      onContentSizeChange={(width, height) => {
        content.current = width;
        reveal(false);
        onContentSizeChange?.(width, height);
      }}
    >
      {React.Children.map(children, (child) => {
        if (!React.isValidElement(child) || child.key === null) return child;
        // React.Children.toArray and map prefix keys, but `child.key` here is still the original.
        const key = child.key;
        return (
          <View
            key={key}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              spans.current[key] = { x, width };
              if (key === selectedRef.current) reveal(false);
            }}
          >
            {child}
          </View>
        );
      })}
    </ScrollView>
  );
};
