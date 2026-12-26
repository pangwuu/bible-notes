import type { Editor } from '@tiptap/core';
import { formatChain } from './formatScroll';

/**
 * Indentation means list nesting: markdown has no indented paragraph, so nesting is
 * the only kind of indent that survives saving.
 */
const LIST_ITEM = 'listItem';

/** False for the first item of a list, which has no item above it to nest under. */
export function canIndent(editor: Editor): boolean {
  return editor.can().sinkListItem(LIST_ITEM);
}

export function indent(editor: Editor): boolean {
  return formatChain(editor).sinkListItem(LIST_ITEM).run();
}

export function canOutdent(editor: Editor): boolean {
  return editor.can().liftListItem(LIST_ITEM);
}

/** Moves the item up one level; a top-level item leaves the list and becomes a paragraph. */
export function outdent(editor: Editor): boolean {
  return formatChain(editor).liftListItem(LIST_ITEM).run();
}
