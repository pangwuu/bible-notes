import type { Editor } from '@tiptap/core';

/**
 * Each section has its own editor, but there is one formatting toolbar for the
 * whole note. This tiny store tells the toolbar which editor currently has focus.
 *
 * Clearing is delayed briefly: moving from one section to the next blurs the
 * first editor before the second one focuses, and without the delay the toolbar
 * (and the keyboard-sized layout) would drop out for a frame in between.
 */
type Listener = (editor: Editor | null) => void;

const CLEAR_DELAY_MS = 150;

let active: Editor | null = null;
let pendingClear: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();

function cancelPendingClear() {
  if (pendingClear) {
    clearTimeout(pendingClear);
    pendingClear = null;
  }
}

export function setActiveEditor(editor: Editor | null) {
  cancelPendingClear();
  if (active === editor) return;
  active = editor;
  listeners.forEach((l) => l(active));
}

export function clearActiveEditor(editor: Editor) {
  if (active !== editor) return;
  cancelPendingClear();
  pendingClear = setTimeout(() => {
    pendingClear = null;
    if (active === editor) setActiveEditor(null);
  }, CLEAR_DELAY_MS);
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
