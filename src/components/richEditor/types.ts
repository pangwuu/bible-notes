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
  /** Links this editor to the SectionFormatBar given the same key. */
  formatKey?: string;
}

export interface SectionFormatBarProps {
  /** The formatKey of the RichSectionInput these buttons act on. */
  formatKey: string;
  accentColor: string;
  /** Whether using a button scrolls the note to the cursor. */
  scrollToCursor?: boolean;
}
