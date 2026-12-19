import type { AnyExtension } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import HardBreak from '@tiptap/extension-hard-break';
import { Placeholder } from '@tiptap/extensions';
import { Markdown, MarkdownManager } from '@tiptap/markdown';
import { VerseChip } from './verseChip';

/**
 * The plain TextInput stored a single Enter as "\n". Parsing with `breaks: true`
 * turns those into hard breaks, and rendering hard breaks back as "\n" (instead of
 * Tiptap's default trailing-double-space form) keeps existing notes byte-for-byte
 * the same when they're opened and saved again.
 */
const LineBreak = HardBreak.extend({
  renderMarkdown: () => '\n',
});

/**
 * Only formats that the formatting controls offer and that the note view already renders.
 * Anything else (underline, code, horizontal rules) is switched off so the editor
 * can't create something that wouldn't survive the round trip to markdown.
 */
export function createNoteExtensions(options: { placeholder?: string } = {}): AnyExtension[] {
  const extensions: AnyExtension[] = [
    StarterKit.configure({
      hardBreak: false,
      underline: false,
      code: false,
      codeBlock: false,
      horizontalRule: false,
      heading: { levels: [1, 2, 3] },
      link: { openOnClick: false, autolink: false, linkOnPaste: false },
      trailingNode: false,
    }),
    LineBreak,
    VerseChip,
    Markdown.configure({ markedOptions: { breaks: true, gfm: true } }),
  ];
  if (options.placeholder !== undefined) {
    extensions.push(
      Placeholder.configure({
        placeholder: options.placeholder,
        showOnlyCurrent: false,
      })
    );
  }
  return extensions;
}

/** A standalone converter between markdown and editor documents, using the same schema as the editor. */
export function createNoteMarkdownManager(): MarkdownManager {
  return new MarkdownManager({
    extensions: createNoteExtensions(),
    markedOptions: { breaks: true, gfm: true },
  });
}

/**
 * Tiptap HTML-encodes `&`, `<` and `>` in text. The note view decodes them, but the
 * stored text is also read as plain text (list previews, search), so undo the
 * encoding wherever the bare character can't be mistaken for HTML or an entity.
 */
export function tidySerializedMarkdown(markdown: string): string {
  return markdown
    .replace(/&lt;(?![A-Za-z/!?])/g, '<')
    .split('\n')
    .map((line) => {
      const leading = line.match(/^\s*(&gt;)?/)?.[0] ?? '';
      return leading + line.slice(leading.length).replace(/&gt;/g, '>');
    })
    .join('\n')
    .replace(/&amp;(?!#?[A-Za-z0-9]+;)/g, '&');
}

export function serializeNoteMarkdown(manager: MarkdownManager, doc: Parameters<MarkdownManager['serialize']>[0]): string {
  return tidySerializedMarkdown(manager.serialize(doc));
}
