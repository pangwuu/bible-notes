import type { LastChapter, OpeningScreen } from '../state/preferences';
import { isInAuthGroup } from './authRouting';

/**
 * True when the app was opened at its front door rather than on a link to a particular
 * page. Only then may the opening screen setting move someone elsewhere.
 */
export function isFrontDoor(segments: readonly string[]): boolean {
  return !isInAuthGroup(segments) && (segments[1] ?? 'index') === 'index' && segments[0] === '(tabs)';
}

/** Where to go from the dashboard at launch, or null to stay there. */
export function getOpeningRoute(screen: OpeningScreen, lastChapter: LastChapter | null) {
  switch (screen) {
    case 'notes':
      return { pathname: '/(tabs)/notes' as const };
    case 'bible':
      return { pathname: '/(tabs)/bible' as const };
    case 'last-chapter':
      return lastChapter
        ? {
            pathname: '/(tabs)/bible' as const,
            params: { book: lastChapter.book, chapter: String(lastChapter.chapter) },
          }
        : { pathname: '/(tabs)/bible' as const };
    default:
      return null;
  }
}
