import React from 'react';
import { render } from '@testing-library/react-native';
import RootLayout from '../../app/_layout';

const mockReplace = jest.fn();
let mockSegments: string[] = [];
let mockNavigationKey: string | undefined = 'root';
let mockFonts: [boolean, Error | null] = [true, null];
let mockAuthState: { user: unknown; profile: unknown; loading: boolean };

jest.mock('expo-router', () => {
  const { Text } = require('react-native');
  const Stack = () => <Text>screens</Text>;
  Stack.Screen = () => null;
  return {
    Stack,
    useRouter: () => ({ replace: mockReplace }),
    useSegments: () => mockSegments,
    useRootNavigationState: () => ({ key: mockNavigationKey }),
  };
});

jest.mock('react-native-safe-area-context', () =>
  require('react-native-safe-area-context/jest/mock').default
);

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(() => Promise.resolve()),
  hideAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@expo-google-fonts/source-serif-pro', () => ({ useFonts: () => mockFonts }));

jest.mock('@react-navigation/native', () => ({
  ThemeProvider: ({ children }: { children: React.ReactNode }) => children,
  DefaultTheme: { colors: {}, fonts: {} },
  DarkTheme: { colors: {}, fonts: {} },
}));

jest.mock('../../src/context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
  useAuth: () => mockAuthState,
}));

jest.mock('../../src/components/AppLoadingScreen', () => {
  const { Text } = require('react-native');
  return { AppLoadingScreen: ({ stage }: { stage: string }) => <Text>{`loading:${stage}`}</Text> };
});

jest.mock('../../src/components/DeletedNoteSnackbar', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: () => <Text>undo delete</Text> };
});
jest.mock('../../src/components/DeletedTemplateSnackbar', () => ({ __esModule: true, default: () => null }));

const user = { uid: 'u1' };

describe('RootLayout', () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSegments = ['(tabs)'];
    mockNavigationKey = 'root';
    mockFonts = [true, null];
    mockAuthState = { user: null, profile: null, loading: false };
  });

  test('sends a signed-out visitor to login', async () => {
    const { queryByText } = await render(<RootLayout />);
    expect(mockReplace).toHaveBeenCalledWith('/(auth)/login');
    expect(queryByText('undo delete')).toBeNull();
  });

  test('sends a signed-in user from the login page into the app', async () => {
    mockSegments = ['(auth)', 'login'];
    mockAuthState = { user, profile: { username: 'reader' }, loading: false };
    const { getByText } = await render(<RootLayout />);
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
    expect(getByText('undo delete')).toBeTruthy();
  });

  test('leaves a signed-in user where they are', async () => {
    mockAuthState = { user, profile: { username: 'reader' }, loading: false };
    await render(<RootLayout />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('does not pull someone out of registration before their username is saved', async () => {
    mockSegments = ['(auth)', 'register'];
    mockAuthState = { user, profile: { username: '' }, loading: false };
    await render(<RootLayout />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('waits for the session before redirecting, and says what it is waiting for', async () => {
    mockAuthState = { user: null, profile: null, loading: true };
    const { getByText, rerender } = await render(<RootLayout />);
    expect(getByText('loading:signingIn')).toBeTruthy();

    mockAuthState = { user, profile: null, loading: true };
    await rerender(<RootLayout />);
    expect(getByText('loading:loadingProfile')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('waits for the navigator to mount before redirecting', async () => {
    mockNavigationKey = undefined;
    await render(<RootLayout />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  test('waits for fonts, but opens anyway if they fail to load', async () => {
    mockFonts = [false, null];
    const { getByText, rerender } = await render(<RootLayout />);
    expect(getByText('loading:starting')).toBeTruthy();

    mockFonts = [false, new Error('font missing')];
    await rerender(<RootLayout />);
    expect(getByText('screens')).toBeTruthy();
  });
});
