import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

const DESKTOP_POINTER_QUERY = '(hover: hover) and (pointer: fine)';

function getQuery(): MediaQueryList | null {
  if (Platform.OS !== 'web') return null;
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return null;
  return window.matchMedia(DESKTOP_POINTER_QUERY);
}

function subscribe(onChange: () => void): () => void {
  const query = getQuery();
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

const getSnapshot = () => getQuery()?.matches ?? false;
const getServerSnapshot = () => false;

/**
 * True in a browser whose main input is a mouse or trackpad. Screen width can't
 * tell a landscape tablet from a laptop, so this asks about the pointer instead.
 */
export function useDesktopPointer(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
