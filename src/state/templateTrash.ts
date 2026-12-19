import { NoteTemplate } from '../types/template';

/**
 * Shared channel between the template editor (which closes as soon as you delete)
 * and the app-wide "Template deleted · Undo" bar in the root layout.
 */

export interface DeletedTemplateNotice {
  template: NoteTemplate;
  /** Where it sat in the library, so Undo puts it back in the same place. */
  index: number;
  /** True when it was the default for new notes and the default was reset. */
  wasDefault: boolean;
}

type Listener = (notice: DeletedTemplateNotice) => void;

const listeners = new Set<Listener>();

export function announceTemplateDeleted(notice: DeletedTemplateNotice) {
  listeners.forEach((l) => l(notice));
}

export function onTemplateDeleted(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
