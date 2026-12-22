import {
  OFFLINE_FIRESTORE_TRANSLATIONS,
  SUPPORTED_BIBLE_VERSIONS,
} from '../../src/constants/bibleVersions';

describe('offline Firestore Bible download allowlist', () => {
  test('only includes known public-domain seeded codes', () => {
    expect(OFFLINE_FIRESTORE_TRANSLATIONS.map((t) => t.code)).toEqual(['BSB', 'KJV']);
  });

  test('does not mark licensed YouVersion editions as offline downloadable', () => {
    const offlineCodes: string[] = OFFLINE_FIRESTORE_TRANSLATIONS.map((t) => t.code);
    const licensed = SUPPORTED_BIBLE_VERSIONS.filter((v) => !v.isPublicDomain);
    for (const v of licensed) {
      expect(offlineCodes).not.toContain(v.code);
    }
  });
});
