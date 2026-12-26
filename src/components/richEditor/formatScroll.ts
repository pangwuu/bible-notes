import type { Editor } from '@tiptap/core';

/** Editors whose current formatting command must not move the page. */
const heldEditors = new WeakSet<Editor>();

/** Starts a formatting command, focusing the editor without scrolling to its cursor. */
export function formatChain(editor: Editor) {
  return editor.chain().focus(null, { scrollIntoView: false });
}

export function isScrollHeld(editor: Editor): boolean {
  return heldEditors.has(editor);
}

/**
 * ProseMirror's own commands disagree about scrolling: indent, quote and headings ask for
 * the cursor to be scrolled into view, while bold and bullets don't. This gives every
 * button the same behaviour. The editor's handleScrollToSelection prop checks isScrollHeld.
 */
export function applyFormat(editor: Editor, run: (editor: Editor) => void, scrollToCursor: boolean) {
  heldEditors.add(editor);
  try {
    run(editor);
  } finally {
    heldEditors.delete(editor);
  }
  if (!scrollToCursor) return;
  // A frame later, because Tiptap focuses an unfocused editor in the next frame.
  requestAnimationFrame(() => {
    if (!editor.isDestroyed) editor.commands.scrollIntoView();
  });
}
