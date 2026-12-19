import {
  createNoteMarkdownManager,
  serializeNoteMarkdown,
  tidySerializedMarkdown,
} from '../../src/components/richEditor/extensions';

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

  it('keeps level 1 and 2 headings as # and ## lines', () => {
    const doc = manager.parse('# Big idea\n\n## Detail\n\nBody text');
    expect(doc.content?.map((n) => [n.type, n.attrs?.level])).toEqual([
      ['heading', 1],
      ['heading', 2],
      ['paragraph', undefined],
    ]);
    expect(roundTrip('# Big idea\n\n## Detail\n\nBody text')).toBe('# Big idea\n\n## Detail\n\nBody text');
  });

  it('writes verse references and other brackets as plain text, unescaped', () => {
    expect(roundTrip('Not a verse [hello]')).toBe('Not a verse [hello]');
    expect(roundTrip('**Key** [Rom 8:28]')).toBe('**Key** [Rom 8:28]');
  });

  it('still escapes characters that would otherwise become formatting', () => {
    expect(roundTrip('2\\*3 and snake\\_case')).toBe('2\\*3 and snake\\_case');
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
