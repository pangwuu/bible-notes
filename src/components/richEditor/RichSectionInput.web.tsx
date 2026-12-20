import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';
import { colors, noteProse, radii } from '../../constants/theme';
import { createNoteExtensions, tidySerializedMarkdown } from './extensions';
import {
  clearActiveEditor,
  getActiveEditor,
  getSectionEditor,
  registerSectionEditor,
  revealActiveCaret,
  setActiveEditor,
  subscribeActiveEditor,
  subscribeSectionEditors,
} from './activeEditor';
import { RichSectionInputProps } from './types';
import { computeEditingLayout } from './keyboardLayout';

const STYLE_ELEMENT_ID = 'bn-rich-editor-styles';
/** Room kept above and below the cursor when scrolling it into view. */
const CARET_MARGIN = { top: 72, bottom: 32, left: 0, right: 0 };

function serialize(editor: Editor, json = editor.getJSON()): string {
  return editor.markdown ? tidySerializedMarkdown(editor.markdown.serialize(json)) : '';
}

/**
 * Maps a document position to a character offset in the saved markdown by
 * serialising everything before it. Sections are short, so this is cheap, and it
 * lets the existing string-based verse insertion keep working unchanged.
 */
function markdownOffsetAt(editor: Editor, pos: number): number {
  const prefix = editor.state.doc.cut(0, pos);
  return serialize(editor, prefix.toJSON()).length;
}

function positionForMarkdownOffset(editor: Editor, offset: number): number {
  let lo = 0;
  let hi = editor.state.doc.content.size;
  while (lo < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (markdownOffsetAt(editor, mid) < offset) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** End of the region that differs between two strings, measured in `next`. */
function changedRegionEnd(prev: string, next: string): number {
  let suffix = 0;
  while (
    suffix < prev.length &&
    suffix < next.length &&
    prev[prev.length - 1 - suffix] === next[next.length - 1 - suffix]
  ) {
    suffix++;
  }
  return next.length - suffix;
}

export function RichSectionInput(props: RichSectionInputProps) {
  const { value, placeholder, accentColor, accessibilityLabel, editable = true, minHeight } = props;
  const propsRef = useRef(props);
  propsRef.current = props;
  const lastMarkdown = useRef(value);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    ensureGlobalStyles();
  }, []);

  const extensions = useMemo(() => createNoteExtensions({ placeholder }), [placeholder]);

  const editor = useEditor(
    {
      extensions,
      content: value,
      contentType: 'markdown',
      editable,
      immediatelyRender: true,
      shouldRerenderOnTransaction: false,
      editorProps: {
        attributes: {
          class: 'bn-rich-editor',
          'aria-label': accessibilityLabel,
          'aria-multiline': 'true',
          role: 'textbox',
          autocapitalize: 'sentences',
          spellcheck: 'true',
        },
        scrollMargin: CARET_MARGIN,
        scrollThreshold: CARET_MARGIN,
      },
      onUpdate: ({ editor: ed }) => {
        const markdown = serialize(ed);
        if (markdown === lastMarkdown.current) return;
        lastMarkdown.current = markdown;
        propsRef.current.onChangeText(markdown);
      },
      onSelectionUpdate: ({ editor: ed }) => {
        const { from, to } = ed.state.selection;
        propsRef.current.onSelectionChange?.(markdownOffsetAt(ed, from), markdownOffsetAt(ed, to));
      },
      onFocus: ({ editor: ed }) => {
        setActiveEditor(ed);
        propsRef.current.onFocus?.();
        const { from, to } = ed.state.selection;
        propsRef.current.onSelectionChange?.(markdownOffsetAt(ed, from), markdownOffsetAt(ed, to));
      },
      onBlur: ({ editor: ed, event }) => {
        const next = event?.relatedTarget as HTMLElement | null;
        if (!next?.closest?.('.bn-format-controls')) clearActiveEditor(ed);
        propsRef.current.onBlur?.();
      },
    },
    [extensions]
  );

  // The parent can change the markdown too (verse tags inserted from the passage,
  // or removed via a pill). Re-import it, and put the cursor just after the change.
  useEffect(() => {
    if (!editor || value === lastMarkdown.current) return;
    const previous = lastMarkdown.current;
    lastMarkdown.current = value;
    editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false });
    const target = changedRegionEnd(previous, value);
    const pos = positionForMarkdownOffset(editor, target);
    editor.commands.setTextSelection(Math.min(pos, editor.state.doc.content.size));
  }, [editor, value]);

  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      propsRef.current.onContentSizeChange?.(el.offsetWidth, el.offsetHeight);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => () => {
    if (editor) clearActiveEditor(editor);
  }, [editor]);

  const { formatKey } = props;
  useEffect(() => {
    if (!editor || !formatKey) return;
    return registerSectionEditor(formatKey, editor);
  }, [editor, formatKey]);

  return (
    <div
      ref={containerRef}
      className="bn-rich-editor-shell"
      style={{ ['--bn-accent' as any]: accentColor, ['--bn-min-height' as any]: `${minHeight}px` }}
    >
      <EditorContent editor={editor} />
    </div>
  );
}

type FormatAction = {
  key: string;
  label: string;
  icon: React.ReactNode;
  isActive: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
};

const headingIcon = (level: 1 | 2) => (
  <span className="bn-format-heading-icon">
    H<small>{level}</small>
  </span>
);

const FORMAT_GROUPS: FormatAction[][] = [
  [
    {
      key: 'h1',
      label: 'Heading 1',
      icon: headingIcon(1),
      isActive: (e) => e.isActive('heading', { level: 1 }),
      run: (e) => e.chain().focus().toggleHeading({ level: 1 }).run(),
    },
    {
      key: 'h2',
      label: 'Heading 2',
      icon: headingIcon(2),
      isActive: (e) => e.isActive('heading', { level: 2 }),
      run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
    },
  ],
  [
    {
      key: 'bold',
      label: 'Bold',
      icon: <span style={{ fontWeight: 700, fontFamily: 'Georgia, serif' }}>B</span>,
      isActive: (e) => e.isActive('bold'),
      run: (e) => e.chain().focus().toggleBold().run(),
    },
    {
      key: 'italic',
      label: 'Italic',
      icon: <span style={{ fontStyle: 'italic', fontFamily: 'Georgia, serif' }}>I</span>,
      isActive: (e) => e.isActive('italic'),
      run: (e) => e.chain().focus().toggleItalic().run(),
    },
  ],
  [
    {
      key: 'bullet',
      label: 'Bulleted list',
      icon: <ListIcon numbered={false} />,
      isActive: (e) => e.isActive('bulletList'),
      run: (e) => e.chain().focus().toggleBulletList().run(),
    },
    {
      key: 'ordered',
      label: 'Numbered list',
      icon: <ListIcon numbered />,
      isActive: (e) => e.isActive('orderedList'),
      run: (e) => e.chain().focus().toggleOrderedList().run(),
    },
    {
      key: 'quote',
      label: 'Quote',
      icon: <QuoteIcon />,
      isActive: (e) => e.isActive('blockquote'),
      run: (e) => e.chain().focus().toggleBlockquote().run(),
    },
  ],
];

/** Keeps focus (and the on-screen keyboard) in the editor while a button is tapped. */
const keepEditorFocus = {
  onPointerDown: (e: React.PointerEvent) => e.preventDefault(),
  onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
};

function useActiveEditor(): Editor | null {
  const [editor, setEditor] = useState<Editor | null>(getActiveEditor());
  useEffect(() => subscribeActiveEditor(setEditor), []);
  return editor;
}

function useSectionEditor(key: string): Editor | null {
  const [editor, setEditor] = useState<Editor | null>(() => getSectionEditor(key));
  useEffect(() => {
    setEditor(getSectionEditor(key));
    return subscribeSectionEditors(() => setEditor(getSectionEditor(key)));
  }, [key]);
  return editor;
}

/**
 * Formatting buttons for the section being written in, right-aligned in its label row.
 * The negative vertical margin keeps the row the same height with or without the bar,
 * so the text below doesn't move when it appears.
 */
export function SectionFormatBar({ formatKey, accentColor }: { formatKey: string; accentColor: string }) {
  const editor = useSectionEditor(formatKey);
  const [, forceRender] = useState(0);

  useEffect(() => {
    if (!editor) return;
    const update = () => forceRender((n) => n + 1);
    editor.on('transaction', update);
    return () => {
      editor.off('transaction', update);
    };
  }, [editor]);

  useEffect(() => {
    ensureGlobalStyles();
  }, []);

  if (!editor) return null;

  return (
    <div
      className="bn-format-controls bn-format-bar"
      role="toolbar"
      aria-label="Text formatting"
      style={{ ['--bn-accent' as any]: accentColor }}
    >
      {FORMAT_GROUPS.map((group, gi) => (
        <div key={gi} className="bn-format-group">
          {group.map((action) => {
            const active = action.isActive(editor);
            return (
              <button
                key={action.key}
                type="button"
                aria-label={action.label}
                aria-pressed={active}
                title={action.label}
                className={active ? 'bn-format-button is-active' : 'bn-format-button'}
                {...keepEditorFocus}
                onClick={() => action.run(editor)}
              >
                {action.icon}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/**
 * While a section is being edited, resize the app to the area the keyboard
 * leaves visible (see computeEditingLayout). iOS otherwise slides the whole page
 * up to show the cursor; this keeps the header still and does all scrolling
 * inside the note's own scroll view.
 */
export function KeyboardFit() {
  const isEditing = useActiveEditor() !== null;

  useLayoutEffect(() => {
    if (!isEditing || typeof window === 'undefined') return;
    const root = document.getElementById('root');
    const vv = window.visualViewport;
    const previousRootHeight = root?.style.height ?? '';
    // The strip under the shrunk app shows the page itself, and iOS shrinks the app as
    // soon as the keyboard starts sliding up. Paint the page the note's colour so that
    // strip can't flash as a lighter block before the keyboard covers it.
    const page = [document.documentElement, document.body];
    const previousPageColors = page.map((el) => el.style.backgroundColor);
    page.forEach((el) => {
      el.style.backgroundColor = colors.bg.base;
    });
    let frame = 0;
    let lastVisibleHeight = -1;
    let revealPending = false;

    const apply = (revealCaret: boolean) => {
      // Several events arrive together (window + visualViewport resize); coalesce
      // them into one frame without losing a pending reveal.
      revealPending = revealPending || revealCaret;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const reveal = revealPending;
        revealPending = false;
        if (window.scrollY !== 0) window.scrollTo(0, 0);
        const layout = computeEditingLayout({
          innerHeight: window.innerHeight,
          visibleHeight: vv ? vv.height : window.innerHeight,
        });
        if (root) root.style.height = `${layout.rootHeight}px`;
        if (reveal) revealActiveCaret();
      });
    };

    const onResize = () => {
      const height = vv ? vv.height : window.innerHeight;
      const changed = Math.abs(height - lastVisibleHeight) > 1;
      lastVisibleHeight = height;
      apply(changed);
    };
    const onPan = () => apply(false);

    onResize();
    vv?.addEventListener('resize', onResize);
    vv?.addEventListener('scroll', onPan);
    window.addEventListener('resize', onResize);
    return () => {
      cancelAnimationFrame(frame);
      vv?.removeEventListener('resize', onResize);
      vv?.removeEventListener('scroll', onPan);
      window.removeEventListener('resize', onResize);
      if (root) root.style.height = previousRootHeight;
      page.forEach((el, i) => {
        el.style.backgroundColor = previousPageColors[i];
      });
    };
  }, [isEditing]);

  return null;
}

function ListIcon({ numbered }: { numbered: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      {[5, 10, 15].map((y, i) =>
        numbered ? (
          <text key={y} x="1" y={y + 3} fontSize="6.5" fill="currentColor" fontFamily="system-ui">
            {i + 1}
          </text>
        ) : (
          <circle key={y} cx="3" cy={y} r="1.6" fill="currentColor" />
        )
      )}
      {[5, 10, 15].map((y) => (
        <rect key={`l${y}`} x="7" y={y - 0.9} width="12" height="1.8" rx="0.9" fill="currentColor" />
      ))}
    </svg>
  );
}

function QuoteIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <rect x="2" y="3" width="2.2" height="14" rx="1.1" fill="currentColor" />
      {[6, 10, 14].map((y) => (
        <rect key={y} x="7" y={y - 0.9} width="11" height="1.8" rx="0.9" fill="currentColor" />
      ))}
    </svg>
  );
}

function ensureGlobalStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  const f = noteProse.fonts;
  const q = noteProse.blockquote;
  style.textContent = `
.bn-rich-editor-shell { cursor: text; }
.bn-rich-editor {
  outline: none;
  box-sizing: border-box;
  min-height: var(--bn-min-height);
  padding: 4px 0 28px;
  color: ${colors.text.primary};
  font-family: '${f.regular}', Georgia, serif;
  font-size: ${noteProse.body.fontSize}px;
  line-height: ${noteProse.body.lineHeight}px;
  caret-color: var(--bn-accent);
  white-space: pre-wrap;
  word-break: break-word;
  -webkit-user-select: text;
  user-select: text;
}
.bn-rich-editor p { margin: 0; }
.bn-rich-editor p + p, .bn-rich-editor ul + p, .bn-rich-editor ol + p, .bn-rich-editor blockquote + p { margin-top: ${noteProse.paragraphGap}px; }
.bn-rich-editor strong { font-family: '${f.bold}', '${f.regular}', Georgia, serif; font-weight: normal; }
.bn-rich-editor em { font-family: '${f.italic}', '${f.regular}', Georgia, serif; font-style: normal; }
.bn-rich-editor strong em, .bn-rich-editor em strong { font-family: '${f.italic}', Georgia, serif; font-weight: 700; }
.bn-rich-editor h1, .bn-rich-editor h2, .bn-rich-editor h3 { font-family: '${f.semiBold}', '${f.regular}', Georgia, serif; font-weight: normal; margin: ${noteProse.headingMargin.top}px 0 ${noteProse.headingMargin.bottom}px; }
.bn-rich-editor h1 { font-size: ${noteProse.heading1.fontSize}px; line-height: ${noteProse.heading1.lineHeight}px; }
.bn-rich-editor h2 { font-size: ${noteProse.heading2.fontSize}px; line-height: ${noteProse.heading2.lineHeight}px; }
.bn-rich-editor h3 { font-size: ${noteProse.heading3.fontSize}px; line-height: ${noteProse.heading3.lineHeight}px; }
.bn-rich-editor ul, .bn-rich-editor ol { margin: 4px 0; padding-left: ${noteProse.listIndent}px; }
.bn-rich-editor li { margin: ${noteProse.listItemGap}px 0; }
.bn-rich-editor li::marker { color: var(--bn-accent); }
.bn-rich-editor blockquote {
  margin: ${q.marginVertical}px 0;
  padding: ${q.paddingVertical}px 0 ${q.paddingVertical}px ${q.paddingLeft}px;
  border-left: ${q.borderWidth}px solid var(--bn-accent);
  color: ${colors.text.secondary};
}
.bn-rich-editor a { color: var(--bn-accent); text-decoration: underline; }
.bn-rich-editor .is-editor-empty:first-child::before {
  content: attr(data-placeholder);
  color: ${colors.text.secondary};
  float: left;
  height: 0;
  pointer-events: none;
}
.bn-format-controls {
  display: flex;
  align-items: center;
  gap: 2px;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
}
.bn-format-bar { margin: -7px -4px -7px auto; }
.bn-format-group { display: flex; gap: 2px; }
.bn-format-group + .bn-format-group { margin-left: 3px; padding-left: 3px; border-left: 1px solid ${colors.border.hairline}; }
.bn-format-heading-icon { font-weight: 700; font-size: 15px; letter-spacing: -0.2px; }
.bn-format-heading-icon small { font-size: 10px; font-weight: 700; }
.bn-format-button {
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: ${radii.controls}px;
  background: transparent;
  color: ${colors.text.secondary};
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}
.bn-format-button { width: 28px; font-size: 16px; }
.bn-format-button svg { width: 17px; height: 17px; }
.bn-format-button.is-active { background: ${colors.bg.surfaceRaised}; color: ${colors.text.primary}; }
`;
  document.head.appendChild(style);
}
