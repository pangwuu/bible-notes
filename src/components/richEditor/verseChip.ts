import { InputRule, Node, PasteRule, mergeAttributes } from '@tiptap/core';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import type { EditorView } from '@tiptap/pm/view';
import {
  CANONICAL_VERSE_TAG_REGEX,
  VERSE_TAG_REGEX,
} from '../../utils/verseLinkUtils';
import { extractCrossReferences } from '../../utils/crossReferenceParser';

const CANDIDATE_TAG = /\[[^\][\n]{1,80}\](?!\()/g;
const LEGACY_TAG_EXACT = new RegExp(`^${VERSE_TAG_REGEX.source}$`, 'i');
const CANONICAL_TAG_EXACT = new RegExp(`^${CANONICAL_VERSE_TAG_REGEX.source}$`, 'i');

/**
 * True when `candidate` (including its brackets) is a verse tag the rest of the app
 * already understands: a legacy `[v. 3-5]` tag or a canonical `[Matt 1:1-3]` tag
 * whose book the cross-reference parser recognises.
 */
export function isVerseTag(candidate: string): boolean {
  if (LEGACY_TAG_EXACT.test(candidate)) return true;
  if (!CANONICAL_TAG_EXACT.test(candidate)) return false;
  const refs = extractCrossReferences(candidate);
  return refs.length === 1 && refs[0].raw === candidate;
}

/** Index of the first verse tag in `src`, or -1. Escaped brackets (`\[`) are skipped. */
export function findVerseTagStart(src: string): number {
  CANDIDATE_TAG.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CANDIDATE_TAG.exec(src)) !== null) {
    const escaped = match.index > 0 && src[match.index - 1] === '\\';
    if (!escaped && isVerseTag(match[0])) return match.index;
    CANDIDATE_TAG.lastIndex = match.index + 1;
  }
  return -1;
}

/** True when the tag at `index` in `text` is preceded by a backslash, i.e. meant literally. */
function isEscapedAt(text: string, index: number): boolean {
  return index > 0 && text[index - 1] === '\\';
}

/**
 * Remembers the chip that typing `]` just created, so an immediate Backspace can turn
 * it back into the text it came from. Any other edit or cursor move forgets it.
 */
const justTypedChip = new PluginKey<number | null>('verseChipJustTyped');

/**
 * Turns the chip at `pos` back into its tag text without the closing bracket, with the
 * cursor at the end, so the reference can be corrected and closed again with `]`.
 * Focusing is left to the caller, which may need to wait for a sheet to close first.
 */
export function reopenVerseChip(view: EditorView, pos: number, tag: string): boolean {
  let chipPos = pos;
  const isThisChip = (at: number) => {
    const node = view.state.doc.nodeAt(at);
    return node?.type.name === 'verseChip' && node.attrs.tag === tag;
  };
  if (!isThisChip(chipPos)) {
    chipPos = -1;
    view.state.doc.descendants((node, at) => {
      if (chipPos === -1 && node.type.name === 'verseChip' && node.attrs.tag === tag) chipPos = at;
      return chipPos === -1;
    });
    if (chipPos === -1) return false;
  }
  const text = tag.replace(/\]$/, '');
  const tr = view.state.tr.replaceWith(chipPos, chipPos + 1, view.state.schema.text(text));
  tr.setSelection(TextSelection.create(tr.doc, chipPos + text.length)).scrollIntoView();
  view.dispatch(tr);
  return true;
}

export function verseTagLabel(tag: string): string {
  return tag.replace(/^\[/, '').replace(/\]$/, '').replace(/(\d)-(\d)/g, '$1–$2');
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    verseChip: {
      insertVerseChip: (tag: string) => ReturnType;
    };
  }
}

/**
 * An inline, non-editable chip that stands in for a verse tag such as `[Matt 1:1-3]`.
 * It is stored in markdown exactly as the tag text, so the note view, previews and
 * verse-reference syncing keep working on the same string they always have.
 */
export const VerseChip = Node.create({
  name: 'verseChip',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      tag: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-verse-tag') || '',
        renderHTML: (attrs) => ({ 'data-verse-tag': attrs.tag }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-verse-tag]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, {
        class: 'bn-verse-chip',
        contenteditable: 'false',
        role: 'button',
        'aria-label': `Preview ${verseTagLabel(node.attrs.tag)}`,
      }),
      verseTagLabel(node.attrs.tag),
    ];
  },

  addInputRules() {
    return [
      new InputRule({
        find: /\[[^\][\n]{1,80}\]$/,
        undoable: false,
        handler: ({ state, range, match }) => {
          const tag = match[0];
          if (!isVerseTag(tag) || isEscapedAt(match.input ?? '', match.index ?? 0)) return null;
          state.tr
            .replaceWith(range.from, range.to, this.type.create({ tag }))
            .setMeta(justTypedChip, range.from);
        },
      }),
    ];
  },

  addPasteRules() {
    return [
      new PasteRule({
        find: /\[[^\][\n]{1,80}\](?!\()/g,
        handler: ({ state, range, match }) => {
          const tag = match[0];
          if (!isVerseTag(tag) || isEscapedAt(match.input ?? '', match.index ?? 0)) return;
          state.tr.replaceWith(range.from, range.to, this.type.create({ tag }));
        },
      }),
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin<number | null>({
        key: justTypedChip,
        state: {
          init: () => null,
          apply: (tr, prev) => {
            const created = tr.getMeta(justTypedChip);
            if (created !== undefined) return created;
            if (tr.docChanged || tr.selectionSet) return null;
            return prev;
          },
        },
      }),
    ];
  },

  addKeyboardShortcuts() {
    return {
      Backspace: ({ editor }) => {
        const chipPos = justTypedChip.getState(editor.state);
        if (chipPos == null) return false;
        const { selection, doc } = editor.state;
        const chip = doc.nodeAt(chipPos);
        if (!selection.empty || chip?.type !== this.type || selection.from !== chipPos + chip.nodeSize) {
          return false;
        }
        const typed = String(chip.attrs.tag).replace(/\]$/, '');
        return editor
          .chain()
          .command(({ tr }) => {
            tr.replaceWith(chipPos, chipPos + chip.nodeSize, editor.schema.text(typed)).setMeta(justTypedChip, null);
            return true;
          })
          .run();
      },
    };
  },

  renderText({ node }) {
    return node.attrs.tag;
  },

  markdownTokenizer: {
    name: 'verseChip',
    level: 'inline',
    start: (src: string) => findVerseTagStart(src),
    tokenize: (src: string) => {
      if (findVerseTagStart(src) !== 0) return undefined;
      CANDIDATE_TAG.lastIndex = 0;
      const match = CANDIDATE_TAG.exec(src);
      if (!match || match.index !== 0) return undefined;
      return { type: 'verseChip', raw: match[0], attributes: { tag: match[0] } };
    },
  },

  parseMarkdown: (token, h) => h.createNode('verseChip', { tag: token.attributes?.tag ?? token.raw }),

  renderMarkdown: (node) => node.attrs?.tag ?? '',

  addCommands() {
    return {
      insertVerseChip:
        (tag: string) =>
        ({ chain }) =>
          chain()
            .insertContent([
              { type: 'verseChip', attrs: { tag } },
              { type: 'text', text: ' ' },
            ])
            .run(),
    };
  },
});
