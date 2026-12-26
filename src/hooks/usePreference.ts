import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  getPreference,
  loadPreferences,
  Preference,
  setPreference,
  subscribePreferences,
} from '../state/preferences';

/** One preference and its setter. A change shows up in every component that uses it. */
export function usePreference<T>(pref: Preference<T>): [T, (value: T) => void] {
  const read = useCallback(() => getPreference(pref), [pref]);
  const value = useSyncExternalStore(subscribePreferences, read, read);

  useEffect(() => {
    loadPreferences();
  }, []);

  const set = useCallback((next: T) => setPreference(pref, next), [pref]);
  return [value, set];
}
