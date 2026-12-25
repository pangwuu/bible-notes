/** Header buttons, unfinished drafts, the template list and the install card. */
import React from 'react';
import { Platform } from 'react-native';
import { act, cleanup, fireEvent, render, waitFor, within } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import HeaderNotificationBell from '../../src/components/HeaderNotificationBell';
import HeaderOverflowMenu from '../../src/components/HeaderOverflowMenu';
import UnfinishedDrafts from '../../src/components/UnfinishedDrafts';
import InstallAppCard from '../../src/components/InstallAppCard';
import TemplatesScreen from '../../app/templates/index';
import { listNewNoteDrafts, saveDraft } from '../../src/services/noteDraftStore';
import { subscribeToUnreadCount } from '../../src/services/notificationService';
import { announceNotesChanged } from '../../src/state/noteTrash';
import { BUILT_IN_TEMPLATES } from '../../src/constants/templates';
import safeStorage from '../../src/utils/safeStorage';
import { Alert } from '../../src/utils/alert';

const mockPush = jest.fn();
let mockProfile: any;

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, MaterialCommunityIcons: () => null }));
jest.mock('expo-router', () => {
  const { useEffect } = require('react');
  return {
    useRouter: () => ({ push: mockPush }),
    useFocusEffect: (cb: () => void) => useEffect(cb, [cb]),
  };
});
jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({ user: { uid: 'u1' }, profile: mockProfile }),
}));
jest.mock('../../src/services/notificationService', () => ({ subscribeToUnreadCount: jest.fn() }));

const show = (ui: React.ReactElement) => render(<PaperProvider>{ui}</PaperProvider>);
const subscribe = subscribeToUnreadCount as jest.Mock;

beforeEach(async () => {
  jest.clearAllMocks();
  mockProfile = { settings: {} };
  await Promise.all((await safeStorage.getAllKeys()).map((key: string) => safeStorage.removeItem(key)));
});

describe('HeaderNotificationBell', () => {
  test('follows the unread count, caps the badge, and opens notifications', async () => {
    const unsubscribe = jest.fn();
    let send!: (count: number) => void;
    subscribe.mockImplementation((_uid, onCount) => {
      send = onCount;
      return unsubscribe;
    });
    const screen = await show(<HeaderNotificationBell />);
    expect(subscribe).toHaveBeenCalledWith('u1', expect.any(Function));

    await act(async () => send(120));
    expect(screen.getByText('99+')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Notifications, 120 unread'));
    expect(mockPush).toHaveBeenCalledWith('/notifications');

    await act(async () => send(0));
    expect(screen.queryByText('0')).toBeNull();
    await screen.unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });

  test('is hidden and does not subscribe when social features are off', async () => {
    mockProfile = { settings: { enable_friends: false } };
    const screen = await show(<HeaderNotificationBell />);
    expect(screen.queryByLabelText(/Notifications/)).toBeNull();
    expect(subscribe).not.toHaveBeenCalled();
  });
});

describe('HeaderOverflowMenu', () => {
  const viewMethods = require('@react-native/jest-preset/jest/MockNativeMethods').default;
  beforeEach(() => {
    jest.useFakeTimers();
    viewMethods.measureInWindow.mockImplementation((done: Function) => done(300, 40, 26, 26));
  });
  afterEach(() => {
    jest.useRealTimers();
    viewMethods.measureInWindow.mockReset();
  });

  test('runs the chosen action after closing, and ignores disabled ones', async () => {
    const onDelete = jest.fn();
    const onMove = jest.fn();
    const screen = await show(
      <HeaderOverflowMenu
        items={[
          { label: 'Move', onPress: onMove, disabled: true },
          { label: 'Delete Note', onPress: onDelete, destructive: true },
        ]}
      />
    );
    const settle = () => act(async () => void jest.advanceTimersByTime(500));
    const trigger = screen.getByTestId('header-overflow-menu');
    expect(screen.queryByText('Delete Note')).toBeNull();

    await fireEvent.press(trigger);
    await settle();
    await fireEvent.press(screen.getByText('Move'));
    await settle();
    expect(onMove).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByText('Delete Note'));
    await settle();
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Delete Note')).toBeNull();

    await fireEvent.press(trigger);
    await settle();
    await fireEvent.press(screen.getByLabelText('Close menu'));
    await settle();
    expect(screen.queryByText('Delete Note')).toBeNull();
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});

describe('UnfinishedDrafts', () => {
  const draft = (key: string, title: string) => ({
    key: `note_draft:u1:new:${key}`,
    savedAt: Date.now(),
    payload: {
      title,
      passage: null,
      templateId: 'swedish',
      sections: [{ id: 'light', title: 'Key Idea', content: 'Grace' }],
      tags: [],
      visibility: 'private' as const,
    },
  });

  test('resumes a draft, and discards one only after confirmation', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await saveDraft(draft('a', 'Hope'));
    await saveDraft(draft('b', ''));
    const screen = await show(<UnfinishedDrafts uid="u1" />);

    await fireEvent.press(await screen.findByLabelText('Resume unfinished note: Hope'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/note/edit',
      params: { draft: 'note_draft:u1:new:a' },
    });

    await fireEvent.press(screen.getByLabelText('Discard unfinished note: No passage yet'));
    expect(await listNewNoteDrafts('u1')).toHaveLength(2);

    const discard = alert.mock.calls[0][2]!.find((b) => b.style === 'destructive')!;
    await act(async () => discard.onPress!());
    expect(screen.queryByLabelText('Discard unfinished note: No passage yet')).toBeNull();
    await waitFor(async () =>
      expect((await listNewNoteDrafts('u1')).map((d) => d.payload.title)).toEqual(['Hope'])
    );
  });

  test('picks up new drafts when notes change, and only for this user', async () => {
    const screen = await show(<UnfinishedDrafts uid="u1" />);
    expect(screen.queryByText('Unfinished note')).toBeNull();
    await saveDraft(draft('a', 'Hope'));
    await saveDraft({ ...draft('x', 'Not mine'), key: 'note_draft:u2:new:x' });
    await act(async () => announceNotesChanged());
    expect(await screen.findByText('Hope')).toBeTruthy();
    expect(screen.queryByText('Not mine')).toBeNull();
  });
});

describe('TemplatesScreen', () => {
  test('creates, copies a built-in, and edits your own', async () => {
    const [builtIn] = BUILT_IN_TEMPLATES;
    let screen = await show(<TemplatesScreen />);
    expect(screen.getByText('No templates of your own yet')).toBeTruthy();
    await fireEvent.press(screen.getByText('New template'));
    expect(mockPush).toHaveBeenLastCalledWith('/templates/new');
    await fireEvent.press(screen.getByLabelText(`Make a copy of ${builtIn.name}`));
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/templates/[id]',
      params: { id: 'new', from: builtIn.id },
    });
    await screen.unmount();

    mockProfile = {
      custom_templates: [{ id: 'mine', name: 'Prayer', sections: [{ id: 's', title: 'Pray' }] }],
    };
    screen = await show(<TemplatesScreen />);
    expect(within(screen.getByLabelText('Edit Prayer')).getByText('1 section')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Edit Prayer'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/templates/[id]', params: { id: 'mine' } });
  });
});

describe('InstallAppCard', () => {
  const originalOS = Platform.OS;
  const browser = globalThis as any;
  const saved: Record<string, PropertyDescriptor | undefined> = {};
  const define = (name: string, value: unknown) => {
    saved[name] ??= Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  };

  beforeEach(() => {
    Platform.OS = 'web';
    define('window', browser);
    define('navigator', { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/120', maxTouchPoints: 5 });
    define('matchMedia', () => ({ matches: false }));
    define('addEventListener', jest.fn());
    define('removeEventListener', jest.fn());
    browser.__bnInstallPrompt = null;
  });
  afterEach(async () => {
    await cleanup();
    Platform.OS = originalOS;
    delete browser.__bnInstallPrompt;
    for (const [name, descriptor] of Object.entries(saved)) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete browser[name];
      delete saved[name];
    }
  });

  test('explains the manual steps for this device when the browser has no install dialog', async () => {
    const screen = await show(<InstallAppCard />);
    await fireEvent.press(screen.getByLabelText('Install Bible Notes as an app'));
    expect(screen.getByText('Android')).toBeTruthy();
    expect(screen.queryByText('Safari on a Mac')).toBeNull();
    await fireEvent.press(screen.getByText('Other devices'));
    expect(screen.getByText('Safari on a Mac')).toBeTruthy();
  });

  test("opens the browser's dialog, stays if declined, and goes away once installed", async () => {
    const offer = (outcome: string) => {
      const event = { prompt: jest.fn().mockResolvedValue(undefined), userChoice: Promise.resolve({ outcome }) };
      browser.__bnInstallPrompt = event;
      return event;
    };
    const declined = offer('dismissed');
    let screen = await show(<InstallAppCard initiallyExpanded />);
    await fireEvent.press(screen.getByLabelText('Install Bible Notes'));
    expect(declined.prompt).toHaveBeenCalled();
    expect(await screen.findByText('Android')).toBeTruthy();
    await screen.unmount();

    offer('accepted');
    screen = await show(<InstallAppCard initiallyExpanded />);
    await fireEvent.press(screen.getByLabelText('Install Bible Notes'));
    await waitFor(() => expect(screen.queryByText('Install Bible Notes as an app')).toBeNull());
  });

  test('stays hidden once dismissed, and never shows inside the installed app', async () => {
    let screen = await show(<InstallAppCard dismissible />);
    await fireEvent.press(await screen.findByLabelText('Hide install guide'));
    expect(screen.queryByText('Install Bible Notes as an app')).toBeNull();
    await screen.unmount();
    screen = await show(<InstallAppCard dismissible />);
    await act(async () => {});
    expect(screen.queryByText('Install Bible Notes as an app')).toBeNull();
    await screen.unmount();

    define('matchMedia', (query: string) => ({ matches: query.includes('standalone') }));
    screen = await show(<InstallAppCard />);
    expect(screen.queryByText('Install Bible Notes as an app')).toBeNull();
  });
});
