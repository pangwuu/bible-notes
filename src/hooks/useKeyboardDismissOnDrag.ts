import { useMemo, useRef } from 'react';
import { GestureResponderEvent, Platform, ScrollViewProps } from 'react-native';

export const DRAG_DISMISS_THRESHOLD_PX = 10;

type DragDismissProps = Pick<ScrollViewProps, 'keyboardDismissMode' | 'onTouchStart' | 'onTouchMove'>;

/**
 * Whether a finger drag on a scroll view should close the on-screen keyboard (web only).
 *
 * react-native-web implements keyboardDismissMode="on-drag" by blurring on every scroll
 * event, including scrolls the browser makes itself (auto-scroll while selecting, keeping
 * the caret in view). That blur fights the selection and closes the keyboard while typing.
 * Native only dismisses on a real finger drag, which is what this reproduces.
 */
export function shouldDismissOnTouchMove({
  startTarget,
  activeElement,
  dx,
  dy,
}: {
  startTarget: unknown;
  activeElement: unknown;
  dx: number;
  dy: number;
}): boolean {
  if (!isTextField(activeElement)) return false;
  if (Math.hypot(dx, dy) < DRAG_DISMISS_THRESHOLD_PX) return false;
  if (isNode(startTarget) && activeElement.contains(startTarget)) return false;
  return true;
}

function isTextField(el: unknown): el is HTMLElement {
  if (!el || typeof el !== 'object') return false;
  const node = el as HTMLElement;
  const tag = node.tagName;
  return tag === 'TEXTAREA' || tag === 'INPUT' || node.isContentEditable === true;
}

function isNode(value: unknown): value is Node {
  return !!value && typeof value === 'object' && 'nodeType' in value;
}

function firstTouch(e: GestureResponderEvent) {
  const touches = e.nativeEvent.touches;
  return touches && touches.length > 0 ? touches[0] : null;
}

export function useKeyboardDismissOnDrag(): DragDismissProps {
  const start = useRef<{ x: number; y: number; target: unknown; done: boolean } | null>(null);

  return useMemo<DragDismissProps>(() => {
    if (Platform.OS !== 'web') return { keyboardDismissMode: 'on-drag' };

    return {
      keyboardDismissMode: 'none',
      onTouchStart: (e) => {
        const touch = firstTouch(e);
        start.current = touch
          ? { x: touch.pageX, y: touch.pageY, target: e.nativeEvent.target, done: false }
          : null;
      },
      onTouchMove: (e) => {
        const s = start.current;
        const touch = firstTouch(e);
        if (!s || s.done || !touch || typeof document === 'undefined') return;
        const activeElement = document.activeElement;
        if (
          shouldDismissOnTouchMove({
            startTarget: s.target,
            activeElement,
            dx: touch.pageX - s.x,
            dy: touch.pageY - s.y,
          })
        ) {
          s.done = true;
          (activeElement as HTMLElement).blur();
        }
      },
    };
  }, []);
}
