import {
  createNoteMarkdownManager,
  serializeNoteMarkdown,
  tidySerializedMarkdown,
} from '../../src/components/richEditor/extensions';
import { findVerseTagStart, isVerseTag, verseTagLabel } from '../../src/components/richEditor/verseChip';

const manager = createNoteMarkdownManager();
const roundTrip = (md: string) => serializeNoteMarkdown(manager, manager.parse(md));

describe('rich editor markdown round trip', () => {
  it.each([
    'Simple line',
    'line one\nline two',
    'Para one\n\nPara two',
    'God is **faithful** and *kind*.',
    '- one\n- two\n- three',
    '1. first\n2. second',
    '> a quote',
    'See [Matt 1:1-3] and [v. 4] here',
    '[John 3:16]\nGod so loved',
    '- item with [v. 2]\n- **bold item**',
    'Link [site](https://example.com)',
    'Faith & works <3 and "quotes" it\'s',
    'Emoji 🙏 and a > b',
  ])('keeps %j unchanged', (md) => {
    expect(roundTrip(md)).toBe(md);
  });

  it('parses verse tags into chips and writes them back as tags', () => {
    const doc = manager.parse('Read [Rom 8:28] today');
    const paragraph = doc.content?.[0];
    expect(paragraph?.content?.map((n) => n.type)).toEqual(['text', 'verseChip', 'text']);
    expect(paragraph?.content?.[1].attrs?.tag).toBe('[Rom 8:28]');
  });

  it('keeps level 1 and 2 headings as # and ## lines', () => {
    const doc = manager.parse('# Big idea\n\n## Detail\n\nBody text');
    expect(doc.content?.map((n) => [n.type, n.attrs?.level])).toEqual([
      ['heading', 1],
      ['heading', 2],
      ['paragraph', undefined],
    ]);
    expect(roundTrip('# Big idea\n\n## Detail\n\nBody text')).toBe('# Big idea\n\n## Detail\n\nBody text');
  });

  it('escapes brackets that are not verse tags so they stay literal text', () => {
    expect(roundTrip('Not a verse [hello]')).toBe('Not a verse \\[hello\\]');
  });
});

describe('verse tag detection', () => {
  it('accepts canonical and legacy tags', () => {
    expect(isVerseTag('[Matt 1:1-3]')).toBe(true);
    expect(isVerseTag('[1 Cor 13:4-7]')).toBe(true);
    expect(isVerseTag('[v. 3-5]')).toBe(true);
  });

  it('rejects unknown books and plain brackets', () => {
    expect(isVerseTag('[Foo 1:2]')).toBe(false);
    expect(isVerseTag('[hello]')).toBe(false);
  });

  it('skips escaped brackets and markdown links', () => {
    expect(findVerseTagStart('\\[Rom 8:28] and [v. 2]')).toBe(16);
    expect(findVerseTagStart('[Rom 8:28](https://x.y)')).toBe(-1);
  });

  it('labels chips without brackets and with en dashes', () => {
    expect(verseTagLabel('[Matt 1:1-3]')).toBe('Matt 1:1–3');
  });
});

describe('tidySerializedMarkdown', () => {
  it('leaves real HTML-looking text and entities encoded', () => {
    expect(tidySerializedMarkdown('&lt;div&gt; &amp;nbsp;')).toBe('&lt;div> &amp;nbsp;');
  });

  it('keeps an encoded > at the start of a line so it cannot become a quote', () => {
    expect(tidySerializedMarkdown('&gt; not a quote')).toBe('&gt; not a quote');
  });
});
