import safeStorage from '../../src/utils/safeStorage';
import { updateUserProfile } from '../../src/services/authService';
import {
  getPreference,
  loadPreferences,
  preferencesClaimed,
  PREFERENCES,
  resetPreferences,
  setPreference,
  subscribePreferences,
  SYNCED_PREFERENCES,
  syncPreferences,
} from '../../src/state/preferences';

jest.mock('../../src/services/authService', () => ({
  updateUserProfile: jest.fn().mockResolvedValue(undefined),
}));

const save = updateUserProfile as jest.Mock;
const { bibleTextSize, noteTextSize, readingFont, lastChapter, notesRailWidth, dashboardOrder } = PREFERENCES;

beforeEach(async () => {
  jest.clearAllMocks();
  await safeStorage.clear();
  resetPreferences();
});

describe('preferences', () => {
  it('falls back to the default until something is saved', () => {
    expect(getPreference(bibleTextSize)).toBe(16);
    expect(getPreference(readingFont)).toBe('serif');
  });

  it('writes one profile field per choice, plus a copy on the device', async () => {
    syncPreferences('u1', {});
    setPreference(noteTextSize, 20);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('u1', { settings: { note_font_size: 20 } });
    expect(await safeStorage.getItem('note_font_size')).toBe('20');
  });

  it('takes choices made on another device, and tells listeners only when something changed', () => {
    const listener = jest.fn();
    syncPreferences('u1', { default_font_size: 18 });
    const stop = subscribePreferences(listener);
    syncPreferences('u1', { default_font_size: 18 });
    expect(listener).not.toHaveBeenCalled();
    syncPreferences('u1', { default_font_size: 22 });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getPreference(bibleTextSize)).toBe(22);
    stop();
    syncPreferences('u1', { default_font_size: 24 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('prefers the profile over an older copy on the device', async () => {
    await safeStorage.setItem('bible_font_size', '12');
    syncPreferences('u1', { default_font_size: 20 });
    await loadPreferences();
    expect(getPreference(bibleTextSize)).toBe(20);
  });

  it('keeps a choice made before the saved ones finished loading', async () => {
    await safeStorage.setItem('bible_font_size', '12');
    const loading = loadPreferences();
    setPreference(bibleTextSize, 24);
    await loading;
    expect(getPreference(bibleTextSize)).toBe(24);
  });

  it('reads saved choices when the profile has none, and ignores damaged ones', async () => {
    await safeStorage.setItem('bible_font_size', '20');
    await safeStorage.setItem('reading_font', 'comic');
    await safeStorage.setItem('note_font_size', '4');
    await safeStorage.setItem('bible_last_chapter', '{broken');
    await loadPreferences();
    expect(getPreference(bibleTextSize)).toBe(20);
    expect(getPreference(readingFont)).toBe('serif');
    expect(getPreference(noteTextSize)).toBe(16);
    expect(getPreference(lastChapter)).toBeNull();
  });

  it('never sends the last chapter or a pane width to the profile, which friends can read', () => {
    syncPreferences('u1', {});
    setPreference(lastChapter, { book: 'Job', chapter: 3 });
    setPreference(notesRailWidth, 420);
    expect(save).not.toHaveBeenCalled();
    const keys = SYNCED_PREFERENCES.map((pref) => pref.storageKey);
    expect(keys).not.toContain('bible_last_chapter');
    expect(keys).not.toContain('notes_rail_width');
  });

  it("clears another account's choices, but keeps what came from this account's profile", async () => {
    syncPreferences('u1', {});
    await preferencesClaimed();
    setPreference(readingFont, 'sans');
    setPreference(bibleTextSize, 26);
    setPreference(lastChapter, { book: 'Job', chapter: 3 });
    setPreference(notesRailWidth, 420);
    syncPreferences(null);

    syncPreferences('u2', { default_font_size: 18 });
    await preferencesClaimed();
    expect(getPreference(readingFont)).toBe('serif');
    expect(getPreference(lastChapter)).toBeNull();
    expect(await safeStorage.getItem('bible_last_chapter')).toBeNull();
    expect(getPreference(bibleTextSize)).toBe(18);
    expect(getPreference(notesRailWidth)).toBe(420);
  });

  it('keeps everything when the same account signs back in', async () => {
    syncPreferences('u1', {});
    await preferencesClaimed();
    setPreference(readingFont, 'sans');
    syncPreferences(null);
    syncPreferences('u1', {});
    await preferencesClaimed();
    expect(getPreference(readingFont)).toBe('sans');
  });

  it('ignores late echoes of earlier choices during quick taps', async () => {
    const finish: (() => void)[] = [];
    save.mockImplementation(() => new Promise<void>((resolve) => finish.push(resolve)));
    syncPreferences('u1', { note_font_size: 16 });
    setPreference(noteTextSize, 18);
    setPreference(noteTextSize, 20);
    syncPreferences('u1', { note_font_size: 18 });
    expect(getPreference(noteTextSize)).toBe(20);
    finish[0]();
    await Promise.resolve();
    syncPreferences('u1', { note_font_size: 18 });
    expect(getPreference(noteTextSize)).toBe(20);
    // Another device's choice lands before this one is confirmed: the profile still wins.
    syncPreferences('u1', { note_font_size: 24 });
    finish[1]();
    await new Promise((resolve) => setImmediate(resolve));
    expect(getPreference(noteTextSize)).toBe(24);
    save.mockResolvedValue(undefined);
  });

  it('repairs a dashboard order saved by a version with different sections', () => {
    syncPreferences('u1', { dashboard_section_order: ['rediscover', 'gone'] as any });
    expect(getPreference(dashboardOrder)).toEqual(['rediscover', 'recentNotes', 'friendsActivity']);
  });
});
