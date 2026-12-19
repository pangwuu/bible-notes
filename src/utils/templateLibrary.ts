import { NoteTemplate, NoteTemplateSection, TEMPLATE_MAX_SECTIONS } from '../types/template';
import { colors } from '../constants/theme';

/**
 * Pure helpers for the user's custom template library and for the template editor's
 * form state. Kept free of React and Firestore so they can be unit tested directly.
 */

export function upsertTemplate(list: NoteTemplate[], template: NoteTemplate): NoteTemplate[] {
  const index = list.findIndex((t) => t.id === template.id);
  if (index < 0) return [...list, template];
  const next = [...list];
  next[index] = template;
  return next;
}

export function removeTemplate(
  list: NoteTemplate[],
  id: string
): { templates: NoteTemplate[]; removed: NoteTemplate | null; index: number } {
  const index = list.findIndex((t) => t.id === id);
  if (index < 0) return { templates: list, removed: null, index: -1 };
  return {
    templates: list.filter((t) => t.id !== id),
    removed: list[index],
    index,
  };
}

/** Puts a deleted template back where it was. A no-op if it is already there. */
export function reinsertTemplate(
  list: NoteTemplate[],
  template: NoteTemplate,
  index: number
): NoteTemplate[] {
  if (list.some((t) => t.id === template.id)) return list;
  const at = Math.max(0, Math.min(index, list.length));
  return [...list.slice(0, at), template, ...list.slice(at)];
}

// ---------------------------------------------------------------------------
// Editor form state
// ---------------------------------------------------------------------------

export interface TemplateDraft {
  name: string;
  description: string;
  icon: string;
  color: string;
  sections: NoteTemplateSection[];
}

export interface TemplateDraftErrors {
  name?: string;
  sections?: Record<string, string>;
}

export function newSection(index: number, existingCount: number): NoteTemplateSection {
  return {
    id: `sec_${Date.now()}_${existingCount + 1}`,
    title: '',
    icon: index === 0 ? 'bulb-outline' : 'document-text-outline',
    color: index === 0 ? colors.accent.keyIdea : colors.accent.question,
    placeholder: '',
  };
}

export function draftFromTemplate(
  template: NoteTemplate | null | undefined,
  options: { asCopy?: boolean } = {}
): TemplateDraft {
  if (!template) {
    return {
      name: '',
      description: '',
      icon: 'bulb-outline',
      color: colors.accent.keyIdea,
      sections: [{ ...newSection(0, 0), id: 'sec_1' }],
    };
  }
  return {
    name: options.asCopy ? `${template.name} (copy)` : template.name,
    description: template.description || '',
    icon: template.icon || 'bulb-outline',
    color: template.color || colors.accent.keyIdea,
    sections:
      template.sections.length > 0
        ? template.sections.map((s) => ({
            ...s,
            color: s.color || template.color || colors.accent.keyIdea,
            placeholder: s.placeholder || '',
          }))
        : [{ ...newSection(0, 0), id: 'sec_1' }],
  };
}

export function isDraftEqual(a: TemplateDraft, b: TemplateDraft): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function validateTemplateDraft(draft: TemplateDraft): TemplateDraftErrors | null {
  const errors: TemplateDraftErrors = {};
  if (!draft.name.trim()) {
    errors.name = 'Give the template a name.';
  }
  const sectionErrors: Record<string, string> = {};
  draft.sections.forEach((s) => {
    if (!s.title.trim()) sectionErrors[s.id] = 'Give this section a title.';
  });
  if (Object.keys(sectionErrors).length > 0) errors.sections = sectionErrors;
  return errors.name || errors.sections ? errors : null;
}

export function canAddSection(draft: TemplateDraft): boolean {
  return draft.sections.length < TEMPLATE_MAX_SECTIONS;
}

export function canRemoveSection(draft: TemplateDraft): boolean {
  return draft.sections.length > 1;
}

export function buildTemplateFromDraft(
  draft: TemplateDraft,
  existing: NoteTemplate | null | undefined,
  now: number = Date.now()
): NoteTemplate {
  return {
    id: existing?.id || `tpl_${now}`,
    name: draft.name.trim(),
    description: draft.description.trim(),
    icon: draft.icon,
    color: draft.color,
    isBuiltIn: false,
    sections: draft.sections.map((s) => ({
      ...s,
      title: s.title.trim(),
      placeholder: s.placeholder?.trim() || '',
      color: s.color || draft.color,
    })),
    created_at: existing?.created_at || now,
    updated_at: now,
  };
}
