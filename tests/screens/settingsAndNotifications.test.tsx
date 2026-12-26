/**
 * Integration Test for SettingsScreen & NotificationsModal
 * Validates ESV API key customization, passage cache clearance,
 * notification stream subscription, mark-all-read dispatch, and tap navigation.
 */

import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent, waitFor, act } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import SettingsScreen from '../../app/(tabs)/settings';
import BibleSettingsScreen from '../../app/settings/bible';
import FriendsSettingsScreen from '../../app/settings/friends';
import NoteSettingsScreen from '../../app/settings/notes';
import ReadingSettingsScreen from '../../app/settings/reading';
import DashboardSettingsScreen from '../../app/settings/dashboard';
import NotificationsModal from '../../app/notifications';
import * as authService from '../../src/services/authService';
import * as bibleService from '../../src/services/bibleService';
import * as notificationService from '../../src/services/notificationService';
import { getPreference, PREFERENCES, resetPreferences, syncPreferences } from '../../src/state/preferences';
import { NotificationDocument } from '../../src/types/notification';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockCanGoBack = jest.fn(() => true);

let mockNavOptions: any = {};
const mockNavigation = {
  setOptions: jest.fn((opts) => {
    mockNavOptions = { ...mockNavOptions, ...opts };
  }),
};

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: jest.fn(),
    canGoBack: mockCanGoBack,
  }),
  useNavigation: () => mockNavigation,
}));

const mockCurrentUser = {
  uid: 'settings_user_1',
  email: 'settings@bible.org',
  displayName: 'Settings User',
};

const mockUserProfile = {
  uid: 'settings_user_1',
  username: 'settingsuser',
  display_name: 'Settings User',
  email: 'settings@bible.org',
  default_visibility: 'friends' as const,
  settings: {
    preferred_translation: 'ESV' as const,
    default_template_id: 'swedish',
    enable_friends: true,
  },
};

const mockSignOut = jest.fn();

jest.mock('../../src/context/AuthContext', () => ({
  useAuth: () => ({
    user: mockCurrentUser,
    profile: mockUserProfile,
    signOut: mockSignOut,
  }),
}));

jest.mock('../../src/services/authService', () => ({
  updateUserProfile: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../../src/services/bibleService', () => ({
  clearPassageCache: jest.fn(),
  SUPPORTED_TRANSLATIONS: ['ESV', 'KJV', 'NIV', 'NASB', 'NLT'],
}));

jest.mock('../../src/services/notificationService', () => ({
  subscribeToNotifications: jest.fn(),
  getNotifications: jest.fn(),
  markNotificationAsRead: jest.fn(),
  markAllNotificationsAsRead: jest.fn(),
}));

jest.mock('../../src/utils/safeStorage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));

const mockDownloadTranslation = jest.fn();
let mockDownloadState: Record<string, unknown> = {};

jest.mock('../../src/hooks/useDownloadTranslation', () => ({
  useDownloadTranslation: () => ({
    downloadTranslation: mockDownloadTranslation,
    progress: {},
    activeDownload: null,
    isDownloading: false,
    ...mockDownloadState,
  }),
}));

const renderWithPaper = (ui: React.ReactElement) => {
  return render(<PaperProvider>{ui}</PaperProvider>);
};

const mockNotificationsList: NotificationDocument[] = [
  {
    id: 'notif_1',
    user_id: 'settings_user_1',
    type: 'friend_note_exists',
    related_user_id: 'friend_uid_1',
    related_user_name: 'Barnabas',
    related_note_id: 'note_barnabas_1',
    passage_summary: 'Acts 4:32-37',
    read: false,
    created_at: Date.now() - 60000,
  },
  {
    id: 'notif_2',
    user_id: 'settings_user_1',
    type: 'friend_accept',
    related_user_id: 'friend_uid_2',
    related_user_name: 'Timothy',
    read: true,
    created_at: Date.now() - 3600000,
  },
];

describe('Settings Screen & Notifications Screen (app/(tabs)/settings.tsx & app/notifications.tsx)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNavOptions = {};
    mockDownloadState = {};
    resetPreferences();
    syncPreferences('settings_user_1', mockUserProfile.settings);
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  describe('SettingsScreen', () => {
    test('updates preferred Bible translation and calls updateUserProfile', async () => {
      (authService.updateUserProfile as jest.Mock).mockResolvedValue(undefined);

      const { getByText } = await renderWithPaper(<BibleSettingsScreen />);

      const bsbBtn = getByText('BSB');
      await act(async () => {
        fireEvent.press(bsbBtn);
      });

      expect(authService.updateUserProfile).toHaveBeenCalledWith(
        'settings_user_1',
        expect.objectContaining({
          preferred_version_id: 3034,
          preferred_translation: 'BSB',
          settings: expect.objectContaining({
            preferred_version_id: 3034,
            preferred_translation: 'BSB',
          }),
        })
      );
    });

    test('navigates to the Bible versions guide from the translation card', async () => {
      const { getByText } = await renderWithPaper(<BibleSettingsScreen />);

      await act(async () => {
        fireEvent.press(getByText('About these versions'));
      });

      expect(mockPush).toHaveBeenCalledWith('/bible-versions');
    });

    test('opens Clear Passage Cache dialog and invokes clearPassageCache', async () => {
      (bibleService.clearPassageCache as jest.Mock).mockResolvedValue(undefined);

      const { getByText } = await renderWithPaper(<BibleSettingsScreen />);

      const openDialogBtn = getByText('Clear passage cache');
      await act(async () => {
        fireEvent.press(openDialogBtn);
      });

      await waitFor(() => {
        expect(
          getByText('Are you sure you want to remove all offline cached Bible passages from this device?')
        ).toBeTruthy();
      });

      const confirmClearBtn = getByText('Clear cache');
      await act(async () => {
        fireEvent.press(confirmClearBtn);
      });

      expect(bibleService.clearPassageCache).toHaveBeenCalled();

      await waitFor(() => {
        expect(getByText('Passage cache cleared')).toBeTruthy();
      });
    });

    test('offers public-domain offline Bible download and triggers downloadTranslation', async () => {
      const { getByLabelText, getByText } = await renderWithPaper(<BibleSettingsScreen />);

      expect(getByText('Offline Bible download')).toBeTruthy();
      expect(getByText(/BSB — Berean Standard Bible/)).toBeTruthy();
      expect(getByText(/KJV — King James Version/)).toBeTruthy();

      await act(async () => {
        fireEvent.press(getByLabelText('Download BSB offline'));
      });

      expect(mockDownloadTranslation).toHaveBeenCalledWith('BSB');
    });

    test('purges legacy safeStorage enable_friends key on mount and toggles social features via updateUserProfile only', async () => {
      (authService.updateUserProfile as jest.Mock).mockResolvedValue(undefined);
      const safeStorage = require('../../src/utils/safeStorage').default;

      const { getByLabelText } = await renderWithPaper(<FriendsSettingsScreen />);

      await waitFor(() => {
        expect(safeStorage.removeItem).toHaveBeenCalledWith('enable_friends');
      });

      const switchToggle = getByLabelText('Social & Friends features');
      await act(async () => {
        fireEvent(switchToggle, 'valueChange', false);
      });

      expect(authService.updateUserProfile).toHaveBeenCalledWith(
        'settings_user_1',
        expect.objectContaining({
          enable_friends: false,
          settings: expect.objectContaining({
            enable_friends: false,
          }),
        })
      );
      expect(safeStorage.setItem).not.toHaveBeenCalledWith('enable_friends', expect.anything());
    });

    test('turning social features off explains that already-shared notes stay visible to friends', async () => {
      (authService.updateUserProfile as jest.Mock).mockResolvedValue(undefined);
      const { getByLabelText, getByText, queryByText } = await renderWithPaper(<FriendsSettingsScreen />);

      expect(queryByText('Turning off Social & Friends')).toBeNull();

      await act(async () => {
        fireEvent(getByLabelText('Social & Friends features'), 'valueChange', false);
      });

      expect(getByText('Turning off Social & Friends')).toBeTruthy();
      expect(getByText(/already shared stay visible to your friends/)).toBeTruthy();
    });

    test('the "To Bible" button can be hidden, and the choice is saved to the profile', async () => {
      const label = 'Show the To Bible button';
      (authService.updateUserProfile as jest.Mock).mockResolvedValue(undefined);
      const { getByLabelText } = await renderWithPaper(<NoteSettingsScreen />);
      expect(getByLabelText(label).props.value).toBe(true);
      await act(async () => {
        fireEvent(getByLabelText(label), 'valueChange', false);
      });
      expect(authService.updateUserProfile).toHaveBeenCalledWith('settings_user_1', {
        settings: { show_to_bible_button: false },
      });
    });

    test('the info button opens the social features explainer without changing the setting', async () => {
      const { getByText } = await renderWithPaper(<FriendsSettingsScreen />);

      await act(async () => {
        fireEvent.press(getByText('What turning this off does'));
      });

      expect(getByText('Turning off Social & Friends')).toBeTruthy();
      expect(authService.updateUserProfile).not.toHaveBeenCalled();
    });
  });

  describe('SettingsScreen states', () => {
    test('shows download progress, failure and completion', async () => {
      const row = (over: object) => ({ percent: 0, currentBook: '', currentChapter: 0, ...over });
      mockDownloadState = {
        isDownloading: true,
        activeDownload: 'BSB',
        progress: {
          BSB: row({ status: 'downloading', percent: 40, currentBook: 'Psalms', currentChapter: 23 }),
          KJV: row({ status: 'error', error: '3 of 1189 chapters could not be saved.' }),
        },
      };
      const screen = await renderWithPaper(<BibleSettingsScreen />);
      expect(screen.getByText('Psalms 23 (40%)')).toBeTruthy();
      expect(screen.getByText('3 of 1189 chapters could not be saved.')).toBeTruthy();
      expect(screen.queryByText('Downloaded for offline use')).toBeNull();
      await fireEvent.press(screen.getByLabelText('Download KJV offline'));
      expect(mockDownloadTranslation).not.toHaveBeenCalled();
      await screen.unmount();

      mockDownloadState = { progress: { BSB: row({ status: 'completed', percent: 100 }) } };
      const done = await renderWithPaper(<BibleSettingsScreen />);
      expect(done.getByText('Downloaded for offline use')).toBeTruthy();
      expect(done.getByText('Re-download')).toBeTruthy();
    });

    test('signs out only after confirmation, and the dialog survives a failure', async () => {
      const logged = jest.spyOn(console, 'error').mockImplementation(() => {});
      mockSignOut.mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
      const screen = await renderWithPaper(<SettingsScreen />);
      await fireEvent.press(screen.getByText('Sign out'));
      expect(mockSignOut).not.toHaveBeenCalled();
      const question = 'Are you sure you want to sign out of your Bible Notes account?';
      const confirm = () => fireEvent.press(screen.getAllByText('Sign out').at(-1)!);

      await confirm();
      expect(mockSignOut).toHaveBeenCalledTimes(1);
      expect(screen.getByText(question)).toBeTruthy();
      logged.mockRestore();

      await confirm();
      expect(mockSignOut).toHaveBeenCalledTimes(2);
      await waitFor(() => expect(screen.queryByText(question)).toBeNull());
    });

    test('saves only the setting that changed, so a stale copy cannot undo the others', async () => {
      const saved = () => (authService.updateUserProfile as jest.Mock).mock.calls.at(-1)[1];

      const friends = await renderWithPaper(<FriendsSettingsScreen />);
      await fireEvent.press(friends.getByText('Private'));
      expect(saved()).toEqual({ default_visibility: 'private', settings: { default_visibility: 'private' } });
      await friends.unmount();

      const reading = await renderWithPaper(<ReadingSettingsScreen />);
      await fireEvent.press(reading.getByLabelText('Increase Bible font size'));
      expect(saved()).toEqual({ settings: { default_font_size: 18 } });
      await fireEvent.press(reading.getByLabelText('Increase note font size'));
      expect(saved()).toEqual({ settings: { note_font_size: 18 } });
      await fireEvent.press(reading.getByText('Sans serif'));
      expect(saved()).toEqual({ settings: { reading_font: 'sans' } });
      await fireEvent.press(reading.getByText('Relaxed'));
      expect(saved()).toEqual({ settings: { line_spacing: 'relaxed' } });
      await reading.unmount();

      const notes = await renderWithPaper(<NoteSettingsScreen />);
      await fireEvent.press(notes.getByText('SOAP Study'));
      expect(saved()).toEqual({ default_template_id: 'soap', settings: { default_template_id: 'soap' } });
    });

    test('text previews follow the choices on the same page', async () => {
      const screen = await renderWithPaper(<ReadingSettingsScreen />);
      const verse = () => StyleSheet.flatten(screen.getByText(/For God so loved the world/).parent!.props.style);
      expect(verse().fontSize).toBe(16);
      const before = verse().lineHeight;
      await fireEvent.press(screen.getByLabelText('Increase Bible font size'));
      await fireEvent.press(screen.getByText('Sans serif'));
      expect(verse()).toMatchObject({ fontSize: 18, fontFamily: 'System' });
      expect(verse().lineHeight).toBeGreaterThan(before);
    });

    test('the dashboard page reorders, hides and counts sections', async () => {
      const screen = await renderWithPaper(<DashboardSettingsScreen />);
      await fireEvent.press(screen.getByLabelText('Move Recent Notes down'));
      expect(getPreference(PREFERENCES.dashboardOrder)).toEqual(['friendsActivity', 'recentNotes', 'rediscover']);
      expect(screen.getByLabelText('Move Rediscover a Reflection down').props.accessibilityState.disabled).toBe(true);
      await fireEvent(screen.getByLabelText('Show Rediscover a Reflection'), 'valueChange', false);
      expect(getPreference(PREFERENCES.dashboardHidden)).toMatchObject({ rediscover: true, recentNotes: false });
      const tens = () => screen.getAllByText('10');
      await fireEvent.press(tens()[0]);
      expect(getPreference(PREFERENCES.recentNotesCount)).toBe(10);
      expect(getPreference(PREFERENCES.overlappingNotesCount)).toBe(3);
      await fireEvent.press(tens()[1]);
      expect(getPreference(PREFERENCES.overlappingNotesCount)).toBe(10);
      await fireEvent.press(tens()[2]);
      expect(getPreference(PREFERENCES.friendNotesCount)).toBe(10);
      await fireEvent.press(screen.getByText('Last chapter read'));
      expect(getPreference(PREFERENCES.openingScreen)).toBe('last-chapter');
    });

    test('the menu summarises current choices and opens each page', async () => {
      const screen = await renderWithPaper(<SettingsScreen />);
      expect(screen.getByText('Bible text size 16, note text size 16')).toBeTruthy();
      expect(screen.getByText('New notes are shared with friends')).toBeTruthy();
      for (const [title, page] of [
        ['Reading and text', 'reading'],
        ['Bible and offline', 'bible'],
        ['Notes and editor', 'notes'],
        ['Dashboard and opening screen', 'dashboard'],
        ['Friends and sharing', 'friends'],
      ]) {
        await fireEvent.press(screen.getByText(title));
        expect(mockPush).toHaveBeenLastCalledWith(`/settings/${page}`);
      }
    });
  });

  describe('NotificationsModal', () => {
    test('shows the empty state, not a spinner, when the subscription fails', async () => {
      const warned = jest.spyOn(console, 'warn').mockImplementation(() => {});
      (notificationService.subscribeToNotifications as jest.Mock).mockImplementation((_uid, _next, onError) => {
        onError(new Error('permission-denied'));
        return () => {};
      });
      const screen = await renderWithPaper(<NotificationsModal />);
      expect(await screen.findByText('No notifications yet')).toBeTruthy();
      expect(screen.queryByLabelText('Loading notifications')).toBeNull();
      warned.mockRestore();
    });

    test('a friend acceptance opens that friend, and a read one is not marked again', async () => {
      (notificationService.subscribeToNotifications as jest.Mock).mockImplementation((_uid, onNext) => {
        onNext(mockNotificationsList);
        return () => {};
      });
      const screen = await renderWithPaper(<NotificationsModal />);
      await fireEvent.press(screen.getByLabelText('Timothy accepted your friend request, 1h ago'));
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/friend/[id]', params: { id: 'friend_uid_2' } });
      expect(notificationService.markNotificationAsRead).not.toHaveBeenCalled();
    });

    test('subscribes to notifications and renders notification list items', async () => {
      let subCallback: any;
      (notificationService.subscribeToNotifications as jest.Mock).mockImplementation(
        (_uid, onNext) => {
          subCallback = onNext;
          onNext(mockNotificationsList);
          return () => {};
        }
      );

      const { getByText } = await renderWithPaper(<NotificationsModal />);

      await waitFor(() => {
        expect(getByText(/Barnabas/)).toBeTruthy();
        expect(getByText(/also noted Acts 4:32-37/)).toBeTruthy();
        expect(getByText(/Timothy/)).toBeTruthy();
        expect(getByText(/accepted your friend request/)).toBeTruthy();
      });
    });

    test('marks all notifications as read when header button is pressed', async () => {
      (notificationService.subscribeToNotifications as jest.Mock).mockImplementation(
        (_uid, onNext) => {
          onNext(mockNotificationsList);
          return () => {};
        }
      );
      (notificationService.markAllNotificationsAsRead as jest.Mock).mockResolvedValue(undefined);

      await renderWithPaper(<NotificationsModal />);

      // The headerRight contains "Mark all read" button since unread notifications exist
      expect(mockNavOptions.headerRight).toBeDefined();

      const { getByText } = await renderWithPaper(mockNavOptions.headerRight());
      const markAllBtn = getByText('Mark all read');

      await act(async () => {
        fireEvent.press(markAllBtn);
      });

      expect(notificationService.markAllNotificationsAsRead).toHaveBeenCalledWith('settings_user_1');
    });

    test('navigates to note on tapping friend_note_exists notification and marks it as read', async () => {
      (notificationService.subscribeToNotifications as jest.Mock).mockImplementation(
        (_uid, onNext) => {
          onNext(mockNotificationsList);
          return () => {};
        }
      );
      (notificationService.markNotificationAsRead as jest.Mock).mockResolvedValue(undefined);

      const { getByText } = await renderWithPaper(<NotificationsModal />);

      await waitFor(() => {
        expect(getByText(/also noted Acts 4:32-37/)).toBeTruthy();
      });

      await act(async () => {
        fireEvent.press(getByText(/also noted Acts 4:32-37/));
      });

      expect(notificationService.markNotificationAsRead).toHaveBeenCalledWith('notif_1');
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/note/[id]',
        params: { id: 'note_barnabas_1' },
      });
    });
  });
});
