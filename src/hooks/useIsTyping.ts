import { useCallback, useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

function isTextField(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  return tag === 'TEXTAREA' || tag === 'INPUT' || (el as HTMLElement).isContentEditable === true;
}

/**
 * Whether the user is currently typing, plus a way to stop. Native apps learn this
 * from keyboard events; browsers never report the on-screen keyboard, so on web we
 * follow which element has focus instead.
 */
export function useIsTyping(): { isTyping: boolean; stopTyping: () => void } {
  const [isTyping, setIsTyping] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'web') {
      if (typeof document === 'undefined') return;
      const sync = () => setIsTyping(isTextField(document.activeElement));
      // focusout fires before the next field gains focus; wait a tick so moving
      // between fields doesn't flicker the Done button.
      const onFocusOut = () => setTimeout(sync, 0);
      document.addEventListener('focusin', sync);
      document.addEventListener('focusout', onFocusOut);
      sync();
      return () => {
        document.removeEventListener('focusin', sync);
        document.removeEventListener('focusout', onFocusOut);
      };
    }

    // iOS sends the "will" events early enough to animate the header with the keyboard.
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsTyping(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsTyping(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const stopTyping = useCallback(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
    Keyboard.dismiss();
    setIsTyping(false);
  }, []);

  return { isTyping, stopTyping };
}
