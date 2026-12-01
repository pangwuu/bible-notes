import { parseBracketVerses, parseYouVersionHtml } from '../../src/services/bibleService';
import { verseSeparator } from '../../src/components/bibleReader/ScriptureView';

describe('paragraph-aware verse parsing', () => {
  test('ESV text: blank line before a verse starts a paragraph; poetry lines run on as prose', () => {
    const raw =
      'For God So Loved the World\n\n' +
      '  [16] For God so loved the world. [17] For God did not send his Son.\n\n' +
      '  [18] Whoever believes in him is not condemned.\n\n' +
      'Blessed Is the Man\n\n' +
      '  [1] Blessed is the man\n    who walks not in the counsel of the wicked,\n' +
      '  [2] but his delight is in the law of the LORD. (ESV)';

    const verses = parseBracketVerses(raw);
    const byNum = Object.fromEntries(verses.map((v) => [v.verseNumber, v]));

    expect(byNum[16].heading).toBe('For God So Loved the World');
    expect(byNum[17].breakBefore).toBeUndefined();
    expect(byNum[18].breakBefore).toBe('paragraph');
    expect(byNum[1].heading).toBe('Blessed Is the Man');
    expect(byNum[1].breakBefore).toBe('paragraph');
    expect(byNum[1].text).toBe('Blessed is the man who walks not in the counsel of the wicked,');
    expect(byNum[2].breakBefore).toBeUndefined();
    expect(byNum[2].text).toBe('but his delight is in the law of the LORD.');
  });

  test('YouVersion HTML: <p> blocks start paragraphs; q lines run on as prose', () => {
    const html =
      '<div class="p"><span class="v">1</span>In the beginning. <span class="v">2</span>The earth was void.</div>' +
      '<div class="p"><span class="v">3</span>And God said.</div>' +
      '<div class="q1"><span class="v">4</span>Blessed is the man</div>' +
      '<div class="q2">who walks not in counsel;</div>' +
      '<div class="q1"><span class="v">5</span>but his delight</div>' +
      '<div class="nb"><span class="v">6</span>continues here.</div>';

    const verses = parseYouVersionHtml(html);
    const byNum = Object.fromEntries(verses.map((v) => [v.verseNumber, v]));

    expect(byNum[2].breakBefore).toBeUndefined();
    expect(byNum[3].breakBefore).toBe('paragraph');
    expect(byNum[4].breakBefore).toBeUndefined();
    expect(byNum[4].text).toBe('Blessed is the man who walks not in counsel;');
    expect(byNum[5].breakBefore).toBeUndefined();
    expect(byNum[6].breakBefore).toBeUndefined();
  });

  test('a stanza break (USFM b) between poetry lines still starts a new paragraph', () => {
    const html =
      '<div class="q1"><span class="v">1</span>Blessed is the man</div>' +
      '<div class="b"></div>' +
      '<div class="q1"><span class="v">2</span>but his delight</div>';

    const verses = parseYouVersionHtml(html);

    expect(verses[1].breakBefore).toBe('paragraph');
    expect(verses.every((v) => !v.text.includes('\n'))).toBe(true);
  });

  test('YouVersion transformed HTML merges a verse split across paragraphs', () => {
    const html =
      '<div class="q1"><span class="yv-v" v="1">Blessed is the man</span></div>' +
      '<div class="q2"><span class="yv-v" v="1">who walks not</span></div>' +
      '<div class="q1"><span class="yv-v" v="2">but his delight</span></div>';

    const verses = parseYouVersionHtml(html);

    expect(verses.map((v) => v.verseNumber)).toEqual([1, 2]);
    expect(verses[0].text).toBe('Blessed is the man who walks not');
    expect(verses[1].breakBefore).toBeUndefined();
  });
});

describe('verseSeparator', () => {
  const run = { verseNumber: 2, text: 'x' };
  const para = { verseNumber: 3, text: 'x', breakBefore: 'paragraph' as const };

  test('paragraph layout follows the printed breaks', () => {
    expect(verseSeparator(run, 'paragraphs')).toBe('');
    expect(verseSeparator(para, 'paragraphs')).toBe('\n ');
  });

  test('verse-per-line layout breaks before every verse', () => {
    expect(verseSeparator(run, 'verse-per-line')).toBe('\n');
    expect(verseSeparator(para, 'verse-per-line')).toBe('\n');
  });
});
