import { runTransaction } from 'firebase/firestore';
import safeStorage from '../../src/utils/safeStorage';
import { resetPreferences } from '../../src/state/preferences';
import { uploadDevicePreferences } from '../../src/services/preferenceMigration';

jest.mock('../../src/services/firebase', () => ({ db: {}, auth: {} }));
jest.mock('../../src/services/authService', () => ({ updateUserProfile: jest.fn() }));
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(() => 'user-ref'),
  runTransaction: jest.fn(),
  serverTimestamp: () => 'now',
}));

const update = jest.fn();
const onServer = (profile: object | null) =>
  (runTransaction as jest.Mock).mockImplementation((_db, run) =>
    run({ get: async () => ({ exists: () => !!profile, data: () => profile }), update })
  );

beforeEach(async () => {
  jest.clearAllMocks();
  await safeStorage.clear();
  resetPreferences();
  await safeStorage.setItem('bible_verse_layout', 'verse-per-line');
  await safeStorage.setItem('bible_font_size', '20');
});

describe('uploadDevicePreferences', () => {
  it('uploads only what the profile is missing, once', async () => {
    onServer({ settings: { default_font_size: 14 } });
    await uploadDevicePreferences('u1');
    await uploadDevicePreferences('u1');
    expect(runTransaction).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith('user-ref', {
      'settings.verse_layout': 'verse-per-line',
      updated_at: 'now',
    });
  });

  it('tries again next time after failing offline', async () => {
    (runTransaction as jest.Mock).mockRejectedValueOnce(new Error('offline'));
    await expect(uploadDevicePreferences('u1')).rejects.toThrow('offline');
    onServer({});
    await uploadDevicePreferences('u1');
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('waits for the profile to exist', async () => {
    onServer(null);
    await expect(uploadDevicePreferences('u1')).rejects.toThrow('Profile not created yet');
    expect(update).not.toHaveBeenCalled();
  });

  it('never uploads the last chapter', async () => {
    await safeStorage.setItem('bible_last_chapter', '{"book":"Job","chapter":3}');
    onServer({});
    await uploadDevicePreferences('u1');
    expect(JSON.stringify(update.mock.calls)).not.toContain('Job');
  });
});
