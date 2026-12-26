import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import DashboardScreen from '../../app/(tabs)/index';
import * as notesService from '../../src/services/notesService';
import safeStorage from '../../src/utils/safeStorage';
import { getPreference, PREFERENCES, resetPreferences, setPreference } from '../../src/state/preferences';

const mockPush = jest.fn();
let mockProfile: any;
let mockActivity: any;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (run: () => void) => require('react').useEffect(run, [run]),
}));
jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u1' }, profile: mockProfile }),
}));
jest.mock('../../src/services/authService', () => ({
  updateUserProfile: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../../src/services/notesService', () => ({ getUserNotes: jest.fn() }));
jest.mock('../../src/services/dashboardService', () => ({
  getDashboardFriendActivity: jest.fn(async () => mockActivity),
  selectRandomReflectionNote: jest.fn((notes: any[], recent: Set<string>) => notes.find((n) => !recent.has(n.id))),
}));
jest.mock('../../src/components/NoteCard', () => {
  const { Text } = require('react-native');
  return { __esModule: true, default: ({ note }: any) => <Text testID="recent-note">{note.title}</Text> };
});
jest.mock('../../src/components/FriendNoteCard', () => {
  const { Text } = require('react-native');
  return { FriendNoteCard: ({ item }: any) => <Text testID={item.isIntersecting ? 'overlap' : 'other'}>x</Text> };
});
jest.mock('../../src/components/RandomReflectionCard', () => {
  const { Text } = require('react-native');
  return { RandomReflectionCard: ({ note }: any) => <Text>{`Random ${note.title}`}</Text> };
});
jest.mock('../../src/components/DashboardGreeting', () => ({ __esModule: true, default: () => null }));
jest.mock('../../src/components/InstallAppCard', () => ({ __esModule: true, default: () => null }));
jest.mock('../../src/components/AddNoteFAB', () => ({ __esModule: true, default: () => null }));
jest.mock('../../src/components/UnfinishedDrafts', () => ({ __esModule: true, default: () => null }));

const show = async () => {
  const screen = await render(
    <PaperProvider>
      <DashboardScreen />
    </PaperProvider>
  );
  await act(async () => {});
  return screen;
};
const HEADINGS = /^(Recent Notes|Friends' Activity|Rediscover a Reflection)$/;
const headings = (screen: Awaited<ReturnType<typeof show>>) =>
  screen.getAllByText(HEADINGS).map((heading) => heading.props.children);

beforeEach(async () => {
  jest.clearAllMocks();
  mockProfile = { settings: { enable_friends: true } };
  mockActivity = { intersectingNotes: [], otherFriendNotes: [], hasFriends: true };
  await safeStorage.clear();
  resetPreferences();
  (notesService.getUserNotes as jest.Mock).mockResolvedValue(
    Array.from({ length: 12 }, (_, i) => ({ id: `n${i}`, title: `Note ${i}` }))
  );
});

describe('DashboardScreen', () => {
  test('shows the sections in the chosen order', async () => {
    const screen = await show();
    expect(headings(screen)).toEqual(['Recent Notes', "Friends' Activity", 'Rediscover a Reflection']);
    await act(async () => setPreference(PREFERENCES.dashboardOrder, ['rediscover', 'recentNotes', 'friendsActivity']));
    expect(headings(screen)).toEqual(['Rediscover a Reflection', 'Recent Notes', "Friends' Activity"]);
  });

  test('shows the chosen number of recent notes', async () => {
    const screen = await show();
    expect(screen.getAllByTestId('recent-note')).toHaveLength(5);
    await act(async () => setPreference(PREFERENCES.recentNotesCount, 10));
    expect(screen.getAllByTestId('recent-note')).toHaveLength(10);
  });

  test('shows the chosen numbers of overlapping and other friend notes, with the rest behind Show all', async () => {
    const items = (prefix: string, isIntersecting: boolean) =>
      Array.from({ length: 10 }, (_, i) => ({ note: { id: `${prefix}${i}` }, isIntersecting }));
    mockActivity = { intersectingNotes: items('a', true), otherFriendNotes: items('b', false), hasFriends: true };
    const screen = await show();
    const counts = () => [screen.getAllByTestId('overlap').length, screen.getAllByTestId('other').length];
    expect(counts()).toEqual([3, 3]);
    await act(async () => setPreference(PREFERENCES.overlappingNotesCount, 5));
    expect(counts()).toEqual([5, 3]);
    await fireEvent.press(screen.getByLabelText('Show all 10 shared passages'));
    expect(counts()).toEqual([10, 3]);
    await act(async () => setPreference(PREFERENCES.friendNotesCount, 10));
    expect(counts()).toEqual([10, 10]);
    expect(screen.queryByLabelText(/recent updates/)).toBeNull();
  });

  test('leaves out friends when they are turned off', async () => {
    mockProfile = { settings: { enable_friends: false } };
    expect(headings(await show())).toEqual(['Recent Notes', 'Rediscover a Reflection']);
  });

  test('hiding a section here also hides it in Settings', async () => {
    const screen = await show();
    await fireEvent.press(screen.getByLabelText('Hide Recent Notes'));
    expect(screen.queryAllByTestId('recent-note')).toHaveLength(0);
    expect(getPreference(PREFERENCES.dashboardHidden).recentNotes).toBe(true);
  });

  test('links to where the sections are arranged', async () => {
    const screen = await show();
    await fireEvent.press(screen.getByText('Arrange dashboard'));
    expect(mockPush).toHaveBeenCalledWith('/settings/dashboard');
  });
});
