import { NoteTemplate } from '../types/template';
import { UserProfile } from '../types/user';
import { DEFAULT_TEMPLATE } from '../constants/templates';
import { updateUserProfile } from './authService';
import safeStorage from '../utils/safeStorage';
import { reinsertTemplate, removeTemplate, upsertTemplate } from '../utils/templateLibrary';
import { DeletedTemplateNotice } from '../state/templateTrash';

type ProfileLike = Pick<UserProfile, 'custom_templates' | 'settings' | 'default_template_id'> | null | undefined;

const DEFAULT_TEMPLATE_KEY = 'default_template_id';

function currentDefaultId(profile: ProfileLike): string | undefined {
  return profile?.settings?.default_template_id || profile?.default_template_id;
}

function defaultTemplateUpdates(profile: ProfileLike, templateId: string): Partial<UserProfile> {
  return {
    default_template_id: templateId,
    settings: { ...profile?.settings, default_template_id: templateId },
  };
}

export async function saveCustomTemplate(
  uid: string,
  profile: ProfileLike,
  template: NoteTemplate
): Promise<void> {
  const updated = upsertTemplate(profile?.custom_templates || [], template);
  await updateUserProfile(uid, { custom_templates: updated });
}

/**
 * Removes a custom template. If it was the default for new notes, the default goes
 * back to the built-in one so Settings never points at a template that is gone.
 * Returns what Undo needs to put everything back, or null if there was nothing to delete.
 *
 * The notice is returned before the write settles: Firestore only resolves writes once
 * the server acknowledges them, which never happens offline, and the local snapshot
 * already reflects the change.
 */
export function deleteCustomTemplate(
  uid: string,
  profile: ProfileLike,
  templateId: string
): { notice: DeletedTemplateNotice | null; write: Promise<void> } {
  const { templates, removed, index } = removeTemplate(profile?.custom_templates || [], templateId);
  if (!removed) return { notice: null, write: Promise.resolve() };

  const wasDefault = currentDefaultId(profile) === templateId;
  const updates: Partial<UserProfile> = { custom_templates: templates };
  if (wasDefault) Object.assign(updates, defaultTemplateUpdates(profile, DEFAULT_TEMPLATE.id));

  const write = (async () => {
    if (wasDefault) await safeStorage.setItem(DEFAULT_TEMPLATE_KEY, DEFAULT_TEMPLATE.id);
    await updateUserProfile(uid, updates);
  })();

  return { notice: { template: removed, index, wasDefault }, write };
}

export async function restoreCustomTemplate(
  uid: string,
  profile: ProfileLike,
  notice: DeletedTemplateNotice
): Promise<void> {
  const templates = reinsertTemplate(profile?.custom_templates || [], notice.template, notice.index);
  const updates: Partial<UserProfile> = { custom_templates: templates };
  // Only take the default back if nobody picked a different one in the meantime.
  if (notice.wasDefault && currentDefaultId(profile) === DEFAULT_TEMPLATE.id) {
    Object.assign(updates, defaultTemplateUpdates(profile, notice.template.id));
    await safeStorage.setItem(DEFAULT_TEMPLATE_KEY, notice.template.id);
  }
  await updateUserProfile(uid, updates);
}
