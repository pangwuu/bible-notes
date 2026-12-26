import { act, renderHook } from '@testing-library/react-native';
import safeStorage from '../../src/utils/safeStorage';
import { PREFERENCES, resetPreferences, setPreference } from '../../src/state/preferences';
import { useOpeningScreen } from '../../src/hooks/useOpeningScreen';
import { getOpeningRoute, isFrontDoor } from '../../src/utils/openingScreen';

const mockReplace = jest.fn();
const mockRouter = { replace: mockReplace };
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }));
jest.mock('../../src/services/authService', () => ({
  updateUserProfile: jest.fn().mockResolvedValue(undefined),
}));

interface Props {
  ready: boolean;
  signedIn: boolean;
  segments: string[];
}
const home: Props = { ready: true, signedIn: true, segments: ['(tabs)'] };
const open = async (initialProps: Props) => {
  const view = await renderHook((p: Props) => useOpeningScreen(p.ready, p.signedIn, p.segments), {
    initialProps,
  });
  await act(async () => {});
  return {
    go: async (props: Props) => {
      await view.rerender(props);
      await act(async () => {});
    },
  };
};

beforeEach(async () => {
  jest.clearAllMocks();
  await safeStorage.clear();
  resetPreferences();
});

describe('opening screen', () => {
  it('only counts the dashboard as the front door', () => {
    expect(isFrontDoor(['(tabs)'])).toBe(true);
    expect(isFrontDoor(['(tabs)', 'index'])).toBe(true);
    expect(isFrontDoor(['(tabs)', 'notes'])).toBe(false);
    expect(isFrontDoor(['note', '[id]'])).toBe(false);
    expect(isFrontDoor(['(auth)', 'login'])).toBe(false);
  });

  it('opens the Bible picker when no chapter has been read yet', () => {
    expect(getOpeningRoute('last-chapter', null)).toEqual({ pathname: '/(tabs)/bible' });
    expect(getOpeningRoute('bible', { book: 'Job', chapter: 3 })).toEqual({ pathname: '/(tabs)/bible' });
  });

  it('stays on the dashboard by default', async () => {
    await open(home);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('opens the last chapter saved on this device', async () => {
    await safeStorage.setItem('opening_screen', 'last-chapter');
    await safeStorage.setItem('bible_last_chapter', '{"book":"Romans","chapter":8}');
    await open(home);
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/(tabs)/bible',
      params: { book: 'Romans', chapter: '8' },
    });
  });

  it('moves once, so the Dashboard tab still works afterwards', async () => {
    setPreference(PREFERENCES.openingScreen, 'notes');
    const app = await open({ ...home, ready: false });
    expect(mockReplace).not.toHaveBeenCalled();
    await app.go(home);
    expect(mockReplace).toHaveBeenCalledTimes(1);
    await app.go({ ...home, segments: ['(tabs)', 'notes'] });
    await app.go(home);
    expect(mockReplace).toHaveBeenCalledTimes(1);
  });

  it('leaves links to a page alone, even after going to the dashboard', async () => {
    setPreference(PREFERENCES.openingScreen, 'notes');
    const app = await open({ ...home, segments: ['note', '[id]'] });
    await app.go(home);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it('applies again after signing out and in', async () => {
    setPreference(PREFERENCES.openingScreen, 'notes');
    const app = await open(home);
    await app.go({ ready: true, signedIn: false, segments: ['(auth)', 'login'] });
    await app.go({ ready: true, signedIn: true, segments: ['(auth)', 'login'] });
    expect(mockReplace).toHaveBeenCalledTimes(1);
    await app.go(home);
    expect(mockReplace).toHaveBeenCalledTimes(2);
  });
});
