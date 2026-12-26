import { useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { updateUserProfile } from '../services/authService';
import { DEFAULT_BIBLE_VERSION_ID, getVersionMetadata, resolveVersionId } from '../constants/bibleVersions';
import { BUILT_IN_TEMPLATES, DEFAULT_TEMPLATE } from '../constants/templates';
import safeStorage from '../utils/safeStorage';
import type { BibleTranslation, NoteVisibility, UserProfile } from '../types/user';

/**
 * Settings that also live at the top level of the profile, where other parts of the app
 * read them: sharing, the default template and the translation.
 */
export function useProfileSettings() {
  const { user, profile } = useAuth();
  const settings = profile?.settings;

  const save = useCallback(
    async (updates: Partial<UserProfile>) => {
      if (!user?.uid) return;
      try {
        await updateUserProfile(user.uid, updates);
      } catch (err) {
        console.warn('Failed to save setting:', err);
      }
    },
    [user?.uid]
  );

  const savedVersion =
    profile?.preferred_version_id ||
    settings?.preferred_version_id ||
    profile?.preferred_translation ||
    settings?.preferred_translation;

  const templates = [...BUILT_IN_TEMPLATES, ...(profile?.custom_templates || [])];
  const savedTemplateId = settings?.default_template_id || profile?.default_template_id;

  return {
    friendsEnabled: settings?.enable_friends ?? profile?.enable_friends ?? true,
    setFriendsEnabled: (enabled: boolean) =>
      save({ enable_friends: enabled, settings: { enable_friends: enabled } }),

    visibility: (profile?.default_visibility || 'friends') as NoteVisibility,
    setVisibility: (visibility: NoteVisibility) =>
      save({ default_visibility: visibility, settings: { default_visibility: visibility } }),

    versionId: savedVersion ? resolveVersionId(savedVersion) : DEFAULT_BIBLE_VERSION_ID,
    setVersionId: (versionId: number) => {
      const choice = {
        preferred_version_id: versionId,
        preferred_translation: getVersionMetadata(versionId).shortName as BibleTranslation,
      };
      return save({ ...choice, settings: choice });
    },

    templates,
    template: templates.find((t) => t.id === savedTemplateId) ?? DEFAULT_TEMPLATE,
    setTemplateId: (templateId: string) => {
      safeStorage.setItem('default_template_id', templateId);
      return save({ default_template_id: templateId, settings: { default_template_id: templateId } });
    },
  };
}
