import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { signOut as firebaseSignOut } from 'firebase/auth';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';

const mockUser = { uid: 'u1', email: 'reader@example.com', displayName: 'Reader' };
const mockAuth: { currentUser: typeof mockUser | null } = { currentUser: mockUser };

let emitAuth: (user: typeof mockUser | null) => void;
let emitProfile: (snap: unknown) => void;
let failProfile: (error: Error) => void;
const mockUnsubscribeAuth = jest.fn();
const mockUnsubscribeProfile = jest.fn();
const mockGetDoc = jest.fn();

jest.mock('../../src/services/firebase', () => ({
  get auth() {
    return mockAuth;
  },
  db: {},
}));

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, callback: typeof emitAuth) => {
    emitAuth = callback;
    return mockUnsubscribeAuth;
  },
  signOut: jest.fn(),
}));

jest.mock('firebase/firestore', () => ({
  doc: jest.fn((...path: unknown[]) => ({ path: path.slice(1).join('/') })),
  onSnapshot: (_ref: unknown, onNext: typeof emitProfile, onError: typeof failProfile) => {
    emitProfile = onNext;
    failProfile = onError;
    return mockUnsubscribeProfile;
  },
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
}));

const snapshot = (data: Record<string, unknown> | null) => ({
  exists: () => data !== null,
  data: () => data,
});

const storedProfile = {
  username: 'reader',
  display_name: 'Reader One',
  settings: { preferred_translation: 'BSB', default_template_id: 'soap' },
  custom_templates: [{ id: 'mine', name: 'Mine', sections: [] }],
};

const renderAuth = () => renderHook(() => useAuth(), { wrapper: AuthProvider });

describe('AuthProvider session', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.currentUser = mockUser;
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => jest.restoreAllMocks());

  test('stays loading until the profile arrives, not just the sign-in', async () => {
    const { result } = await renderAuth();
    expect(result.current.loading).toBe(true);

    await act(async () => emitAuth(mockUser));
    expect(result.current.user).toBe(mockUser);
    expect(result.current.loading).toBe(true);

    await act(async () => emitProfile(snapshot(storedProfile)));
    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toMatchObject({
      uid: 'u1',
      username: 'reader',
      email: 'reader@example.com',
      preferred_translation: 'BSB',
      settings: { default_template_id: 'soap' },
      custom_templates: [{ id: 'mine' }],
    });
  });

  test('a signed-in user with no profile document gets an empty username', async () => {
    const { result } = await renderAuth();
    await act(async () => emitAuth(mockUser));
    await act(async () => emitProfile(snapshot(null)));

    expect(result.current.loading).toBe(false);
    expect(result.current.profile).toMatchObject({ uid: 'u1', username: '', display_name: 'Reader' });
  });

  test('a failing profile listener ends loading without inventing a profile', async () => {
    const { result } = await renderAuth();
    await act(async () => emitAuth(mockUser));
    await act(async () => failProfile(new Error('permission-denied')));

    expect(result.current.loading).toBe(false);
    expect(result.current.user).toBe(mockUser);
    expect(result.current.profile).toBeNull();
  });

  test('signing out clears the session and stops listening to the old profile', async () => {
    const { result } = await renderAuth();
    await act(async () => emitAuth(mockUser));
    await act(async () => emitProfile(snapshot(storedProfile)));
    await act(async () => emitAuth(null));

    expect(mockUnsubscribeProfile).toHaveBeenCalledTimes(1);
    expect(result.current).toMatchObject({ user: null, profile: null, loading: false });
  });

  test('unmounting stops both listeners', async () => {
    const { unmount } = await renderAuth();
    await act(async () => emitAuth(mockUser));
    await unmount();

    expect(mockUnsubscribeProfile).toHaveBeenCalledTimes(1);
    expect(mockUnsubscribeAuth).toHaveBeenCalledTimes(1);
  });

  test('signOut passes a Firebase failure on to the caller', async () => {
    (firebaseSignOut as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    const { result } = await renderAuth();
    await expect(result.current.signOut()).rejects.toThrow('offline');
  });

  test('refreshProfile yields the same profile as the live listener', async () => {
    const { result } = await renderAuth();
    await act(async () => emitAuth(mockUser));
    await act(async () => emitProfile(snapshot(storedProfile)));
    const live = result.current.profile;

    mockGetDoc.mockResolvedValueOnce(snapshot(storedProfile));
    await act(async () => result.current.refreshProfile());

    expect(result.current.profile).not.toBe(live);
    expect(result.current.profile).toEqual(live);
  });

  test('refreshProfile keeps the current profile when the read fails', async () => {
    const { result } = await renderAuth();
    await act(async () => emitAuth(mockUser));
    await act(async () => emitProfile(snapshot(storedProfile)));
    const live = result.current.profile;

    mockGetDoc.mockRejectedValueOnce(new Error('unavailable'));
    await act(async () => result.current.refreshProfile());
    expect(result.current.profile).toBe(live);
  });

  test('refreshProfile reads nothing when signed out', async () => {
    mockAuth.currentUser = null;
    const { result } = await renderAuth();
    await act(async () => result.current.refreshProfile());
    expect(mockGetDoc).not.toHaveBeenCalled();
  });
});
