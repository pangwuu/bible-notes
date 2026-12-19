export interface RichSectionInputProps {
  /** Markdown for this section; the editor shows it formatted, never as raw syntax. */
  value: string;
  onChangeText: (markdown: string) => void;
  placeholder: string;
  accentColor: string;
  accessibilityLabel: string;
  editable?: boolean;
  minHeight: number;
  onFocus?: () => void;
  onBlur?: () => void;
  /** Cursor position as a character offset into `value`, so verse tags can be inserted at the cursor. */
  onSelectionChange?: (start: number, end: number) => void;
  onContentSizeChange?: (width: number, height: number) => void;
  /** Called with the raw tag (e.g. "[Matt 1:1-3]") when a verse chip is tapped. */
  /**
   * `reopen` turns the tapped chip back into editable `[John 3:16` text and returns a
   * function that puts the cursor there.
   */
  onPressVerseTag?: (tag: string, reopen: () => () => void) => void;
}
