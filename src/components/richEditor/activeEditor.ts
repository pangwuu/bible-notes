import type { Editor } from '@tiptap/core';

/**
 * Each section has its own editor. This tiny store tells the formatting controls
 * and the keyboard-sized layout which editor currently has focus.
 *
 * Clearing is delayed briefly: moving from one section to the next blurs the
 * first editor before the second one focuses, and without the delay the layout
 * would drop out for a frame in between.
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

/** Scrolls the focused editor's cursor into view once the current layout has settled. */
export function revealActiveCaret() {
  if (typeof requestAnimationFrame === 'undefined') return;
  requestAnimationFrame(() => getActiveEditor()?.commands.scrollIntoView());
}

/**
 * Every section's editor, by section id, so a section's formatting bar can drive its
 * own editor even before that section has been tapped.
 */
const sectionEditors = new Map<string, Editor>();
const sectionListeners = new Set<() => void>();

export function registerSectionEditor(key: string, editor: Editor) {
  sectionEditors.set(key, editor);
  sectionListeners.forEach((l) => l());
  return () => {
    if (sectionEditors.get(key) !== editor) return;
    sectionEditors.delete(key);
    sectionListeners.forEach((l) => l());
  };
}

export function getSectionEditor(key: string) {
  return sectionEditors.get(key) ?? null;
}

export function subscribeSectionEditors(listener: () => void) {
  sectionListeners.add(listener);
  return () => {
    sectionListeners.delete(listener);
  };
}
