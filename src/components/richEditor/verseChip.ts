import { Node, mergeAttributes } from '@tiptap/core';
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
