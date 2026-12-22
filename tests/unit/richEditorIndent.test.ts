import { Editor } from '@tiptap/core';
import { createNoteExtensions } from '../../src/components/richEditor/extensions';
import { canIndent, canOutdent, indent, outdent } from '../../src/components/richEditor/listIndent';

function editorAt(markdown: string, text: string): Editor {
  const editor = new Editor({
    element: null,
    extensions: createNoteExtensions(),
    content: markdown,
    contentType: 'markdown',
  });
  let target = -1;
  editor.state.doc.descendants((node, pos) => {
    if (node.isText && node.text === text) target = pos;
  });
  expect(target).toBeGreaterThan(-1);
  editor.commands.setTextSelection(target);
  return editor;
}

describe('list indentation', () => {
  it.each([
    ['- one\n- two', '- one\n  - two'],
    ['1. one\n2. two', '1. one\n   1. two'],
  ])('nests an item under the one above and back: %j', (flat, nested) => {
    const editor = editorAt(flat, 'two');
    expect(canIndent(editor)).toBe(true);
    indent(editor);
    expect(editor.getMarkdown()).toBe(nested);
    expect(canIndent(editor)).toBe(false);
    outdent(editor);
    expect(editor.getMarkdown()).toBe(flat);
  });

  it('cannot indent the first item, but can take it out of the list', () => {
    const editor = editorAt('- one\n- two', 'one');
    expect(canIndent(editor)).toBe(false);
    expect(canOutdent(editor)).toBe(true);
    outdent(editor);
    expect(editor.getMarkdown()).toBe('one\n\n- two');
  });

  it('is unavailable in a plain paragraph', () => {
    const editor = editorAt('hello', 'hello');
    expect(canIndent(editor)).toBe(false);
    expect(canOutdent(editor)).toBe(false);
  });
});
