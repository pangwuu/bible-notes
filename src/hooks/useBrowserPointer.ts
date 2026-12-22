import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

export type BrowserPointer = 'mouse' | 'touch';

const MOUSE_QUERY = '(hover: hover) and (pointer: fine)';

function getQuery(): MediaQueryList | null {
  if (Platform.OS !== 'web') return null;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(MOUSE_QUERY);
}

function subscribe(onChange: () => void): () => void {
  const query = getQuery();
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

function getSnapshot(): BrowserPointer | null {
  const query = getQuery();
  if (!query) return null;
  return query.matches ? 'mouse' : 'touch';
}

const getServerSnapshot = () => null;

/** The browser's main input, where trackpads count as a mouse. Null in the native app. */
export function useBrowserPointer(): BrowserPointer | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
