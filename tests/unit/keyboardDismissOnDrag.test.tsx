import { Platform } from 'react-native';
import { renderHook } from '@testing-library/react-native';
import {
  DRAG_DISMISS_THRESHOLD_PX,
  shouldDismissOnTouchMove,
  useKeyboardDismissOnDrag,
} from '../../src/hooks/useKeyboardDismissOnDrag';

function fakeField(tagName: string) {
  const el = { tagName, nodeType: 1, contains: (n: unknown) => n === el };
  return el;
}

describe('shouldDismissOnTouchMove', () => {
  const outside = { nodeType: 1 };
  const far = DRAG_DISMISS_THRESHOLD_PX + 5;

  it('dismisses when a finger drags from outside the focused text box', () => {
    const textarea = fakeField('TEXTAREA');
    expect(
      shouldDismissOnTouchMove({ startTarget: outside, activeElement: textarea, dx: 0, dy: far })
    ).toBe(true);
  });

  it('keeps focus when the drag started inside the focused text box (selection handles)', () => {
    const textarea = fakeField('TEXTAREA');
    expect(
      shouldDismissOnTouchMove({ startTarget: textarea, activeElement: textarea, dx: 0, dy: far })
    ).toBe(false);
  });

  it('ignores small finger wobble below the threshold', () => {
    const textarea = fakeField('TEXTAREA');
    expect(
      shouldDismissOnTouchMove({ startTarget: outside, activeElement: textarea, dx: 3, dy: 3 })
    ).toBe(false);
  });

  it('does nothing when no text field is focused', () => {
    const button = fakeField('BUTTON');
    expect(
      shouldDismissOnTouchMove({ startTarget: outside, activeElement: button, dx: 0, dy: far })
    ).toBe(false);
    expect(
      shouldDismissOnTouchMove({ startTarget: outside, activeElement: null, dx: 0, dy: far })
    ).toBe(false);
  });
});

describe('useKeyboardDismissOnDrag', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
  });

  it('uses native on-drag dismissal on iOS/Android', async () => {
    const { result } = await renderHook(() => useKeyboardDismissOnDrag());
    expect(result.current.keyboardDismissMode).toBe('on-drag');
    expect(result.current.onTouchMove).toBeUndefined();
  });

  it('turns off scroll-based dismissal on web and uses touch handlers instead', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const { result } = await renderHook(() => useKeyboardDismissOnDrag());
    expect(result.current.keyboardDismissMode).toBe('none');
    expect(typeof result.current.onTouchStart).toBe('function');
    expect(typeof result.current.onTouchMove).toBe('function');
  });
});
