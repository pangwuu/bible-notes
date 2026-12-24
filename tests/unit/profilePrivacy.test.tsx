import React from 'react';
import { renderHook, waitFor } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';
import { registerUser, updateUserProfile } from '../../src/services/authService';

const mockUser = { uid: 'u1', email: 'secretbox@example.com', displayName: 'Dana' };
let mockStored: any;
let mockEmit: (() => void) | null = null;
const mockSetDoc = jest.fn();
const mockUpdateDoc = jest.fn();
const mockTxUpdate = jest.fn();
const mockRunTransaction = jest.fn();

jest.mock('../../src/services/firebase', () => ({ auth: { currentUser: null }, db: {} }));

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn((_auth, callback) => {
    callback(mockUser);
    return jest.fn();
  }),
  createUserWithEmailAndPassword: jest.fn(async () => ({ user: mockUser })),
  updateProfile: jest.fn(),
  deleteUser: jest.fn(),
}));

jest.mock('firebase/firestore', () => ({
  doc: jest.fn(() => 'userRef'),
  collection: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  limit: jest.fn(),
  serverTimestamp: jest.fn(() => 'now'),
  deleteField: jest.fn(() => 'DELETED'),
  getDocs: jest.fn(async () => ({ empty: true, docs: [] })),
  getDoc: jest.fn(async () => ({ exists: () => true, data: () => mockStored })),
  setDoc: (...args: any[]) => mockSetDoc(...args),
  updateDoc: (...args: any[]) => mockUpdateDoc(...args),
  runTransaction: (...args: any[]) => mockRunTransaction(...args),
  onSnapshot: jest.fn((_ref, onNext) => {
    mockEmit = () => onNext({ exists: () => true, data: () => mockStored });
    mockEmit();
    return jest.fn();
  }),
}));

const wrapper = ({ children }: any) => <AuthProvider>{children}</AuthProvider>;

beforeEach(() => {
  jest.clearAllMocks();
  mockRunTransaction.mockImplementation((_db: any, run: any) =>
    run({ get: async () => ({ data: () => mockStored }), update: mockTxUpdate })
  );
});

test('registering does not write the email anywhere in the public profile', async () => {
  await registerUser('secretbox@example.com', 'Passw0rd!', 'dana_k', 'Dana');

  const written = mockSetDoc.mock.calls[0][1];
  expect(written.search_tokens).toContain('dana_k');
  expect(JSON.stringify(written)).not.toMatch(/secret|example\.com|esv/);
});

test('renaming rebuilds search tokens without the email', async () => {
  mockStored = { username: 'dana_k', email: 'secretbox@example.com' };
  await updateUserProfile('u1', { display_name: 'Dana Kim' });

  const tokens = mockUpdateDoc.mock.calls[0][1].search_tokens;
  expect(tokens).toContain('danakim');
  expect(tokens.join()).not.toMatch(/secret/);
});

test('signing in removes private fields from an older profile, once', async () => {
  mockStored = {
    username: 'dana_k',
    display_name: 'Dana',
    email: 'secretbox@example.com',
    settings: { custom_esv_api_key: '' },
    search_tokens: ['dana', 'secretbox'],
  };
  const { result } = await renderHook(() => useAuth(), { wrapper });
  mockEmit?.();

  await waitFor(() => expect(mockTxUpdate).toHaveBeenCalledTimes(1));
  const updates = mockTxUpdate.mock.calls[0][1];
  expect(updates).toMatchObject({
    email: 'DELETED',
    custom_esv_api_key: 'DELETED',
    'settings.custom_esv_api_key': 'DELETED',
  });
  expect(updates.search_tokens).toContain('dana');
  expect(updates.search_tokens).not.toContain('secretbox');
  expect(mockRunTransaction).toHaveBeenCalledTimes(1);
  expect(result.current.profile?.email).toBe('secretbox@example.com');
});

test('a clean profile is left alone', async () => {
  mockStored = { username: 'dana_k', display_name: 'Dana', settings: {} };
  await renderHook(() => useAuth(), { wrapper });
  expect(mockRunTransaction).not.toHaveBeenCalled();
});

test('a failed cleanup does not affect signing in', async () => {
  const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  mockRunTransaction.mockRejectedValue(new Error('offline'));
  mockStored = { username: 'dana_k', email: 'secretbox@example.com' };

  const { result } = await renderHook(() => useAuth(), { wrapper });

  await waitFor(() => expect(warn).toHaveBeenCalled());
  expect(result.current.loading).toBe(false);
  expect(result.current.profile?.username).toBe('dana_k');
  warn.mockRestore();
});
