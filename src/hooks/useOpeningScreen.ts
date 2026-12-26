import { useEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { getPreference, loadPreferences, preferencesClaimed, PREFERENCES } from '../state/preferences';
import { getOpeningRoute, isFrontDoor } from '../utils/openingScreen';

/**
 * Moves to the chosen opening screen once per launch or sign-in. Going to the Dashboard
 * later must stay on the Dashboard, so the choice is only consulted the first time.
 */
export function useOpeningScreen(ready: boolean, signedIn: boolean, segments: readonly string[]) {
  const router = useRouter();
  const decided = useRef(false);
  const inAuth = segments[0] === '(auth)';
  const segmentsRef = useRef(segments);
  segmentsRef.current = segments;

  useEffect(() => {
    if (!ready) return;
    if (!signedIn) {
      decided.current = false;
      return;
    }
    if (inAuth || decided.current) return;
    decided.current = true;
    if (!isFrontDoor(segmentsRef.current)) return;

    // The last chapter is only on this device, so wait until it has been read, and until
    // another account's has been cleared.
    loadPreferences()
      .then(preferencesClaimed)
      .then(() => {
        if (!isFrontDoor(segmentsRef.current)) return;
        const route = getOpeningRoute(
          getPreference(PREFERENCES.openingScreen),
          getPreference(PREFERENCES.lastChapter)
        );
        if (route) router.replace(route);
      });
  }, [ready, signedIn, inAuth, router]);
}
