import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { Editor } from '@tiptap/core';
import { EditorContent, useEditor } from '@tiptap/react';
import { colors, noteProse, radii } from '../../constants/theme';
import { SANS_FONT_FAMILY, type NoteProse } from '../../constants/noteProse';
import { isIosBrowser } from '../../utils/pwaInstall';
import { useNoteProse } from '../../hooks/useTextSettings';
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
import { RichSectionInputProps, SectionFormatBarProps } from './types';
import { computeEditingLayout } from './keyboardLayout';
import { applyFormat, formatChain, isScrollHeld } from './formatScroll';
import { canIndent, canOutdent, indent, outdent } from './listIndent';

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

  const editorRef = useRef<Editor | null>(null);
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
        handleScrollToSelection: () => editorRef.current !== null && isScrollHeld(editorRef.current),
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

  editorRef.current = editor;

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

  const prose = useNoteProse();

  const { formatKey } = props;
  useEffect(() => {
    if (!editor || !formatKey) return;
    return registerSectionEditor(formatKey, editor);
  }, [editor, formatKey]);

  return (
    <div
      ref={containerRef}
      className="bn-rich-editor-shell"
      style={{
        ...proseCssVars(prose),
        ['--bn-accent' as any]: accentColor,
        ['--bn-min-height' as any]: `${minHeight}px`,
      }}
    >
      <EditorContent editor={editor} />
    </div>
  );
}

type FormatAction = {
  key: string;
  label: string;
  icon: React.ReactNode;
  /** Shorter form of a worded icon, for when the button sits in the row. */
  inlineIcon?: React.ReactNode;
  isActive?: (editor: Editor) => boolean;
  isEnabled?: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
};

const headingIcon = (level: 1 | 2) => (
  <span className="bn-format-heading-icon">
    H<small>{level}</small>
  </span>
);

/** Text styles: in the row where there's room, otherwise in the panel behind "Aa". */
const TEXT_STYLE_ROWS: FormatAction[][] = [
  [
    {
      key: 'h1',
      label: 'Heading',
      icon: <span className="bn-format-heading">Heading</span>,
      inlineIcon: headingIcon(1),
      isActive: (e) => e.isActive('heading', { level: 1 }),
      run: (e) => formatChain(e).toggleHeading({ level: 1 }).run(),
    },
    {
      key: 'h2',
      label: 'Subheading',
      icon: <span className="bn-format-subheading">Subheading</span>,
      inlineIcon: headingIcon(2),
      isActive: (e) => e.isActive('heading', { level: 2 }),
      run: (e) => formatChain(e).toggleHeading({ level: 2 }).run(),
    },
  ],
  [
    {
      key: 'bold',
      label: 'Bold',
      icon: <span style={{ fontWeight: 700, fontFamily: 'Georgia, serif' }}>B</span>,
      isActive: (e) => e.isActive('bold'),
      run: (e) => formatChain(e).toggleBold().run(),
    },
    {
      key: 'italic',
      label: 'Italic',
      icon: <span style={{ fontStyle: 'italic', fontFamily: 'Georgia, serif' }}>I</span>,
      isActive: (e) => e.isActive('italic'),
      run: (e) => formatChain(e).toggleItalic().run(),
    },
    {
      key: 'quote',
      label: 'Quote',
      icon: <QuoteIcon />,
      isActive: (e) => e.isActive('blockquote'),
      run: (e) => formatChain(e).toggleBlockquote().run(),
    },
  ],
];

const LIST_ACTIONS: FormatAction[] = [
  {
    key: 'bullet',
    label: 'Bulleted list',
    icon: <ListIcon numbered={false} />,
    isActive: (e) => e.isActive('bulletList'),
    run: (e) => formatChain(e).toggleBulletList().run(),
  },
  {
    key: 'ordered',
    label: 'Numbered list',
    icon: <ListIcon numbered />,
    isActive: (e) => e.isActive('orderedList'),
    run: (e) => formatChain(e).toggleOrderedList().run(),
  },
  {
    key: 'outdent',
    label: 'Decrease indent',
    icon: <IndentIcon direction="out" />,
    isEnabled: canOutdent,
    run: outdent,
  },
  {
    key: 'indent',
    label: 'Increase indent',
    icon: <IndentIcon direction="in" />,
    isEnabled: canIndent,
    run: indent,
  },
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

function FormatButton({
  action,
  editor,
  inline = false,
  scrollToCursor,
  onRun,
}: {
  action: FormatAction;
  editor: Editor;
  inline?: boolean;
  scrollToCursor: boolean;
  onRun?: () => void;
}) {
  const active = action.isActive?.(editor);
  const enabled = action.isEnabled?.(editor) ?? true;
  return (
    <button
      type="button"
      aria-label={action.label}
      aria-pressed={active}
      // Not `disabled`: a disabled button swallows the pointer events that keepEditorFocus
      // needs, so tapping one would blur the editor and close the keyboard.
      aria-disabled={!enabled}
      title={action.label}
      className={active ? 'bn-format-button is-active' : 'bn-format-button'}
      {...keepEditorFocus}
      onClick={() => {
        if (!enabled) return;
        applyFormat(editor, action.run, scrollToCursor);
        onRun?.();
      }}
    >
      {(inline && action.inlineIcon) || action.icon}
    </button>
  );
}

/** Label row width that fits all nine buttons (about 415px) and still leaves room for the label. */
const ALL_BUTTONS_MIN_ROW_WIDTH = 560;

/**
 * Formatting buttons for the section being written in, right-aligned in its label row.
 * Every target is 44px. A wide row shows every button; a phone has room for five beside
 * the label, so there the text styles sit in a panel behind "Aa". The label row is always 44px tall, so the text
 * below doesn't move when the bar appears.
 */
export function SectionFormatBar({ formatKey, accentColor, scrollToCursor = false }: SectionFormatBarProps) {
  const editor = useSectionEditor(formatKey);
  const [stylesOpen, setStylesOpen] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);
  const panelId = useId();
  const [showAll, setShowAll] = useState(false);

  // Measured on the row rather than the window, so it stays right wherever the editor is
  // placed. A layout effect, so the first paint already has the right set of buttons.
  useLayoutEffect(() => {
    const row = barRef.current?.parentElement;
    if (!row) return;
    const measure = () => {
      const fits = row.clientWidth >= ALL_BUTTONS_MIN_ROW_WIDTH;
      setShowAll(fits);
      if (fits) setStylesOpen(false);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    return () => observer.disconnect();
  }, [editor]);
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

  useEffect(() => {
    if (!stylesOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setStylesOpen(false);
    };
    const onKeyDown = () => setStylesOpen(false);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [stylesOpen]);

  if (!editor) return null;

  const hasTextStyle = TEXT_STYLE_ROWS.flat().some((action) => action.isActive?.(editor));

  return (
    <div
      ref={barRef}
      className="bn-format-controls"
      role="toolbar"
      aria-label="Text formatting"
      style={{ ['--bn-accent' as any]: accentColor }}
    >
      {showAll ? (
        TEXT_STYLE_ROWS.map((row) => (
          <div key={row[0].key} className="bn-format-group">
            {row.map((action) => (
              <FormatButton
                key={action.key}
                action={action}
                editor={editor}
                scrollToCursor={scrollToCursor}
                inline
              />
            ))}
          </div>
        ))
      ) : (
        <button
          type="button"
          aria-label="Text style"
          aria-expanded={stylesOpen}
          aria-controls={stylesOpen ? panelId : undefined}
          title="Text style"
          className={hasTextStyle || stylesOpen ? 'bn-format-button is-active' : 'bn-format-button'}
          {...keepEditorFocus}
          onClick={() => setStylesOpen((open) => !open)}
        >
          <span className="bn-format-aa">Aa</span>
        </button>
      )}
      {LIST_ACTIONS.map((action) => (
        <FormatButton
          key={action.key}
          action={action}
          editor={editor}
          scrollToCursor={scrollToCursor}
          onRun={() => setStylesOpen(false)}
        />
      ))}
      {stylesOpen ? (
        <div id={panelId} className="bn-format-panel" role="group" aria-label="Text style" {...keepEditorFocus}>
          {TEXT_STYLE_ROWS.map((row) => (
            <div key={row[0].key} className="bn-format-panel-row">
              {row.map((action) => (
                <FormatButton
                  key={action.key}
                  action={action}
                  editor={editor}
                  scrollToCursor={scrollToCursor}
                  onRun={() => setStylesOpen(false)}
                />
              ))}
            </div>
          ))}
        </div>
      ) : null}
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
  usePreventFocusZoom(useNoteProse().body.fontSize);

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

/** Safari zooms the page when a text box with text smaller than this gets focus. */
const MIN_SIZE_WITHOUT_ZOOM = 16;

/**
 * Capping the page's scale stops that zoom. It has to be in place before the tap, so it
 * lasts as long as the editor is open. Only for iOS: Android would lose pinch zoom.
 */
function usePreventFocusZoom(fontSize: number) {
  const needed = fontSize < MIN_SIZE_WITHOUT_ZOOM;
  useLayoutEffect(() => {
    if (!needed || !isIosBrowser()) return;
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!viewport) return;
    const original = viewport.content;
    viewport.content = `${original}, maximum-scale=1`;
    return () => {
      viewport.content = original;
    };
  }, [needed]);
}

function ListIcon({ numbered }: { numbered: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      {[4, 10, 16].map((y, i) =>
        numbered ? (
          <text key={y} x="0.5" y={y + 2.7} fontSize="7.5" fontWeight="700" fill="currentColor" fontFamily="system-ui">
            {i + 1}
          </text>
        ) : (
          <circle key={y} cx="3" cy={y} r="1.6" fill="currentColor" />
        )
      )}
      {[4, 10, 16].map((y) => (
        <rect key={`l${y}`} x="7" y={y - 0.9} width="12" height="1.8" rx="0.9" fill="currentColor" />
      ))}
    </svg>
  );
}

function IndentIcon({ direction }: { direction: 'in' | 'out' }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
      <rect x="1" y="3.1" width="18" height="1.8" rx="0.9" fill="currentColor" />
      <rect x="9" y="9.1" width="10" height="1.8" rx="0.9" fill="currentColor" />
      <rect x="1" y="15.1" width="18" height="1.8" rx="0.9" fill="currentColor" />
      <path
        d={direction === 'in' ? 'M2 7.4 L4.8 10 L2 12.6' : 'M4.8 7.4 L2 10 L4.8 12.6'}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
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

const SERIF_FALLBACK = 'Georgia, serif';
/** The stack react-native-web uses for "System", so the note view matches the editor. */
const SANS_STACK = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';

/** The note's text settings as CSS variables, so changing one restyles open editors. */
function proseCssVars(prose: NoteProse): React.CSSProperties {
  const { faces } = prose;
  const family = (name?: string) =>
    name === SANS_FONT_FAMILY ? SANS_STACK : `'${name}', '${faces.regular.fontFamily}', ${SERIF_FALLBACK}`;
  const px = (value: number) => `${value}px`;
  return {
    '--bn-font': family(faces.regular.fontFamily),
    '--bn-font-heading': family(faces.semiBold.fontFamily),
    '--bn-weight-heading': faces.semiBold.fontWeight,
    '--bn-font-bold': family(faces.bold.fontFamily),
    '--bn-weight-bold': faces.bold.fontWeight,
    '--bn-font-italic': family(faces.italic.fontFamily),
    '--bn-style-italic': faces.italic.fontStyle,
    '--bn-size': px(prose.body.fontSize),
    '--bn-line': px(prose.body.lineHeight),
    '--bn-h1-size': px(prose.heading1.fontSize),
    '--bn-h1-line': px(prose.heading1.lineHeight),
    '--bn-h2-size': px(prose.heading2.fontSize),
    '--bn-h2-line': px(prose.heading2.lineHeight),
    '--bn-h3-size': px(prose.heading3.fontSize),
    '--bn-h3-line': px(prose.heading3.lineHeight),
    '--bn-list-indent': px(prose.listIndent),
  } as React.CSSProperties;
}

function ensureGlobalStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ELEMENT_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ELEMENT_ID;
  const q = noteProse.blockquote;
  style.textContent = `
.bn-rich-editor-shell { cursor: text; }
.bn-rich-editor {
  outline: none;
  box-sizing: border-box;
  min-height: var(--bn-min-height);
  padding: 4px 0 28px;
  color: ${colors.text.primary};
  font-family: var(--bn-font);
  font-size: var(--bn-size);
  line-height: var(--bn-line);
  caret-color: var(--bn-accent);
  white-space: pre-wrap;
  word-break: break-word;
  -webkit-user-select: text;
  user-select: text;
}
.bn-rich-editor p { margin: 0; }
.bn-rich-editor p + p, .bn-rich-editor ul + p, .bn-rich-editor ol + p, .bn-rich-editor blockquote + p { margin-top: ${noteProse.paragraphGap}px; }
.bn-rich-editor strong { font-family: var(--bn-font-bold); font-weight: var(--bn-weight-bold); }
.bn-rich-editor em { font-family: var(--bn-font-italic); font-style: var(--bn-style-italic); }
.bn-rich-editor strong em, .bn-rich-editor em strong { font-family: var(--bn-font-italic); font-weight: 700; }
.bn-rich-editor h1, .bn-rich-editor h2, .bn-rich-editor h3 { font-family: var(--bn-font-heading); font-weight: var(--bn-weight-heading); margin: ${noteProse.headingMargin.top}px 0 ${noteProse.headingMargin.bottom}px; }
.bn-rich-editor h1 { font-size: var(--bn-h1-size); line-height: var(--bn-h1-line); }
.bn-rich-editor h2 { font-size: var(--bn-h2-size); line-height: var(--bn-h2-line); }
.bn-rich-editor h3 { font-size: var(--bn-h3-size); line-height: var(--bn-h3-line); }
.bn-rich-editor ul, .bn-rich-editor ol { margin: 4px 0; padding-left: var(--bn-list-indent); }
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
  position: relative;
  display: flex;
  flex-shrink: 0;
  margin-right: -10px;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
}
.bn-format-button {
  position: relative;
  z-index: 0;
  width: 44px;
  height: 44px;
  padding: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  color: ${colors.text.secondary};
  font-family: inherit;
  font-size: 18px;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
/* The visible highlight is smaller than the 44px touch target, so neighbours don't look crammed. */
.bn-format-button::before {
  content: '';
  position: absolute;
  z-index: -1;
  inset: 4px;
  border-radius: ${radii.controls}px;
}
.bn-format-button.is-active { color: ${colors.text.primary}; }
.bn-format-button.is-active::before, .bn-format-button:active::before { background: ${colors.bg.surfaceRaised}; }
@media (hover: hover) {
  .bn-format-button:hover { color: ${colors.text.primary}; }
}
.bn-format-button:focus-visible { outline: none; }
.bn-format-button:focus-visible::before { box-shadow: 0 0 0 2px var(--bn-accent); }
.bn-format-button[aria-disabled='true'] { color: ${colors.text.disabled}; cursor: default; }
.bn-format-button[aria-disabled='true']::before { background: transparent; }
.bn-format-group { position: relative; display: flex; margin-right: 9px; }
.bn-format-group::after {
  content: '';
  position: absolute;
  top: 12px;
  bottom: 12px;
  right: -5px;
  width: 1px;
  background: ${colors.border.hairline};
}
.bn-format-heading-icon { font-size: 17px; font-weight: 700; letter-spacing: -0.2px; }
.bn-format-heading-icon small { font-size: 11px; font-weight: 700; }
.bn-format-aa { font-size: 18px; font-weight: 600; letter-spacing: -0.3px; }
.bn-format-panel {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  padding: 4px;
  border: 1px solid ${colors.border.hairline};
  border-radius: ${radii.controls}px;
  background: ${colors.bg.surface};
}
.bn-format-panel-row { display: flex; }
.bn-format-panel .bn-format-button { flex: 1; }
.bn-format-heading { font-size: 17px; font-weight: 700; }
.bn-format-subheading { font-size: 15px; font-weight: 600; }
`;
  document.head.appendChild(style);
}
