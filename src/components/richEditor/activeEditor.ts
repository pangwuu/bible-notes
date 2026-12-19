import type { Editor } from '@tiptap/core';

/**
 * Each section has its own editor, but there is one formatting toolbar for the
 * whole note. This tiny store tells the toolbar which editor currently has focus.
 */
type Listener = (editor: Editor | null) => void;

let active: Editor | null = null;
const listeners = new Set<Listener>();

export function setActiveEditor(editor: Editor | null) {
  if (active === editor) return;
  active = editor;
  listeners.forEach((l) => l(active));
}

export function clearActiveEditor(editor: Editor) {
  if (active === editor) setActiveEditor(null);
}

export function getActiveEditor() {
  return active;
}

export function subscribeActiveEditor(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
