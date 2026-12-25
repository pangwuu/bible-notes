const { parseUsjBook } = require('../../scripts/seed/seedFirestoreBibles');

const verse = (number: string) => ({ type: 'verse', marker: 'v', number });
const para = (marker: string, ...content: unknown[]) => ({ type: 'para', marker, content });

describe('parseUsjBook', () => {
  test('joins lines of poetry with a space and leaves out notes', () => {
    const [chapter] = parseUsjBook({
      content: [
        { type: 'chapter', marker: 'c', number: '23' },
        para('s1', 'The LORD Is My Shepherd'),
        para('d', ' ', verse('1'), 'A Psalm of David.'),
        para('q1', 'The LORD is my shepherd;', { type: 'note', marker: 'f', content: ['See Revelation 7:17.'] }),
        para('q2', 'I shall not want.'),
        para('q1', ' ', verse('2'), 'He makes me lie down in green pastures;'),
      ],
    });

    expect(chapter).toEqual({
      chapterNumber: 23,
      verses: [
        {
          verseNumber: 1,
          text: 'A Psalm of David. The LORD is my shepherd; I shall not want.',
          heading: 'The LORD Is My Shepherd',
        },
        { verseNumber: 2, text: 'He makes me lie down in green pastures;' },
      ],
    });
  });

  test('keeps parallel references, book titles and acrostic letters out of the verse before them', () => {
    const [chapter] = parseUsjBook({
      content: [
        { type: 'chapter', marker: 'c', number: '1' },
        para('p', verse('42'), 'The sons of Dishan: Uz and Aran.'),
        para('s1', 'The Kings of Edom'),
        para('r', '(', { type: 'ref', content: ['Genesis 36:31–43'] }, ')'),
        para('ms', 'BOOK II'),
        para('qa', 'ב'),
        para('p', verse('43'), 'These are the kings'),
      ],
    });

    expect(chapter.verses).toEqual([
      { verseNumber: 42, text: 'The sons of Dishan: Uz and Aran.' },
      { verseNumber: 43, text: 'These are the kings', heading: 'The Kings of Edom' },
    ]);
  });

  test('closes the gap a note leaves without running words together', () => {
    const note = { type: 'note', marker: 'f', content: ['a note'] };
    const [chapter] = parseUsjBook({
      content: [
        { type: 'chapter', marker: 'c', number: '1' },
        para('p', verse('1'), 'Ashan,', note, 'Juttah, and his role ', note, '. “the grain.”', note, 'Is it'),
      ],
    });

    expect(chapter.verses[0].text).toBe('Ashan, Juttah, and his role. “the grain.” Is it');
  });
});
