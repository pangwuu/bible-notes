/**
 * Measurements for formatted text, built from the reader's text settings. The web editor
 * turns these into CSS and the note view into react-native-markdown-display styles, so a
 * note looks the same whether it is being written or read.
 */

import type { TextStyle } from 'react-native';

export type ReadingFont = 'serif' | 'sans';
export type LineSpacing = 'compact' | 'normal' | 'relaxed';

export const DEFAULT_TEXT_SIZE = 16;

export const LINE_SPACING_MULTIPLIER: Record<LineSpacing, number> = {
  compact: 1.35,
  normal: 1.5,
  relaxed: 1.75,
};

/** React Native and react-native-web both resolve this name to the platform's UI font. */
export const SANS_FONT_FAMILY = 'System';
export const SERIF_FONT_FAMILY = 'SourceSerifPro';

export function readingFontFamily(font: ReadingFont): string {
  return font === 'sans' ? SANS_FONT_FAMILY : SERIF_FONT_FAMILY;
}

export function readingLineHeight(fontSize: number, spacing: LineSpacing): number {
  return Math.round(fontSize * LINE_SPACING_MULTIPLIER[spacing]);
}

type FontFace = Pick<TextStyle, 'fontFamily' | 'fontWeight' | 'fontStyle'>;

interface NoteFontFaces {
  regular: FontFace;
  semiBold: FontFace;
  bold: FontFace;
  italic: FontFace;
}

// The serif weights are registered as separate font families, so bold/italic must switch
// family; a fontWeight on the regular family can't select another file. The system font is
// one family that does respond to weight and style.
const FACES: Record<ReadingFont, NoteFontFaces> = {
  serif: {
    regular: { fontFamily: SERIF_FONT_FAMILY },
    semiBold: { fontFamily: 'SourceSerifPro-SemiBold', fontWeight: 'normal' },
    bold: { fontFamily: 'SourceSerifPro-Bold', fontWeight: 'normal' },
    italic: { fontFamily: 'SourceSerifPro-Italic', fontStyle: 'normal' },
  },
  sans: {
    regular: { fontFamily: SANS_FONT_FAMILY },
    semiBold: { fontFamily: SANS_FONT_FAMILY, fontWeight: '600' },
    bold: { fontFamily: SANS_FONT_FAMILY, fontWeight: '700' },
    italic: { fontFamily: SANS_FONT_FAMILY, fontStyle: 'italic' },
  },
};

export interface TextSettings {
  fontSize: number;
  lineSpacing: LineSpacing;
  font: ReadingFont;
}

export const DEFAULT_TEXT_SETTINGS: TextSettings = {
  fontSize: DEFAULT_TEXT_SIZE,
  lineSpacing: 'normal',
  font: 'serif',
};

function createNoteProse({ fontSize, lineSpacing, font }: TextSettings) {
  const scale = fontSize / DEFAULT_TEXT_SIZE;
  const scaled = (value: number) => Math.round(value * scale);
  const heading = (size: number, lineHeight: number) => ({
    fontSize: scaled(size),
    lineHeight: scaled(lineHeight),
  });
  return {
    /** Identifies this combination of settings, for caching styles built from it. */
    key: `${font}-${fontSize}-${lineSpacing}`,
    font,
    faces: FACES[font],
    body: { fontSize, lineHeight: readingLineHeight(fontSize, lineSpacing) },
    heading1: heading(24, 30),
    heading2: heading(20, 26),
    heading3: heading(17, 24),
    headingMargin: { top: 8, bottom: 4 },
    paragraphGap: 8,
    listIndent: scaled(22),
    /** Matches the browser's disc marker at body size. */
    bulletDiameter: scaled(5),
    /** Space between a list number and its text. */
    markerGap: 5,
    listItemGap: 2,
    blockquote: { borderWidth: 3, paddingLeft: 12, paddingVertical: 2, marginVertical: 6 },
  };
}

export type NoteProse = ReturnType<typeof createNoteProse>;

const cache = new Map<string, NoteProse>();

/** Returns the same object for the same settings, so it is safe to use as a dependency. */
export function getNoteProse(settings: TextSettings): NoteProse {
  const key = `${settings.font}-${settings.fontSize}-${settings.lineSpacing}`;
  let prose = cache.get(key);
  if (!prose) {
    prose = createNoteProse(settings);
    cache.set(key, prose);
  }
  return prose;
}
