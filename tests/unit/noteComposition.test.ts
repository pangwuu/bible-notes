import { colors } from '../../src/constants/theme';
import { SWEDISH_TEMPLATE_MARKDOWN } from '../../src/constants/swedishMethod';
import { Note } from '../../src/types/note';
import {
  cleanNoteSnippet,
  computeNoteComposition,
  DEFAULT_MIN_SEGMENT_RATIO,
  formatCompositionAccessibilitySummary,
  VERSE_ONLY_FALLBACK_WEIGHT,
} from '../../src/utils/noteComposition';

const baseNote: Note = {
  id: 'note_comp_1',
  userId: 'user_1',
  user_id: 'user_1',
  passage: {
    display: 'Romans 8:28',
    books: ['Romans'],
    segments: [
      { book: 'Romans', startChapter: 8, startVerse: 28, endChapter: 8, endVerse: 28 },
    ],
  },
  sections: [],
  lightContent: '',
  questionContent: '',
  arrowContent: '',
  content: '',
  tags: [],
  visibility: 'private',
  createdAt: 1000,
  updatedAt: 1000,
  created_at: 1000,
  updated_at: 1000,
};

describe('noteComposition', () => {
  describe('cleanNoteSnippet', () => {
    it('strips markdown headers, Swedish emojis, and verse tags', () => {
      const raw = '### 💡 Key Idea(s)\nGod works [Rom 8:28] [v. 29] and [⚓ Rom 8:30](verse:Romans:8:30) for good 💡';
      expect(cleanNoteSnippet(raw)).toBe('God works and for good');
    });
  });

  describe('computeNoteComposition', () => {
    it('returns empty array for completely empty note or blank Swedish template markdown', () => {
      expect(computeNoteComposition(baseNote)).toEqual([]);
      expect(
        computeNoteComposition({
          ...baseNote,
          content: SWEDISH_TEMPLATE_MARKDOWN,
        })
      ).toEqual([]);
      expect(
        computeNoteComposition({
          ...baseNote,
          sections: [
            { id: 'light', title: 'Key Idea', content: '   \n  ' },
            { id: 'question', title: 'Question', content: '### ❓ Question(s)\n' },
            { id: 'arrow', title: 'Application', content: '' },
          ],
        })
      ).toEqual([]);
    });

    it('returns a single full-ratio segment when only one section is filled', () => {
      const questionOnly = computeNoteComposition({
        ...baseNote,
        sections: [
          { id: 'light', title: 'Key Idea', content: '' },
          { id: 'question', title: 'Question', content: 'Why does Paul phrase it this way?' },
          { id: 'arrow', title: 'Application', content: '' },
        ],
      });

      expect(questionOnly).toHaveLength(1);
      expect(questionOnly[0]).toMatchObject({
        id: 'question',
        title: 'Question',
        color: colors.accent.question,
        ratio: 1,
      });

      const appOnly = computeNoteComposition({
        ...baseNote,
        sections: [
          { id: 'light', title: 'Key Idea', content: '' },
          { id: 'question', title: 'Question', content: '' },
          { id: 'arrow', title: 'Application', content: 'Pray for patience today.' },
        ],
      });

      expect(appOnly).toHaveLength(1);
      expect(appOnly[0]).toMatchObject({
        id: 'arrow',
        color: colors.accent.application,
        ratio: 1,
      });
    });

    it('computes proportional ratios preserving template order and summing to 1', () => {
      const note: Note = {
        ...baseNote,
        sections: [
          { id: 'light', title: 'Key Idea', content: 'a'.repeat(75) },
          { id: 'question', title: 'Question', content: 'b'.repeat(25) },
          { id: 'arrow', title: 'Application', content: '' },
        ],
      };

      const result = computeNoteComposition(note);
      expect(result).toHaveLength(2);
      expect(result[0].id).toBe('light');
      expect(result[0].color).toBe(colors.accent.keyIdea);
      expect(result[0].ratio).toBeCloseTo(0.75, 5);
      expect(result[1].id).toBe('question');
      expect(result[1].color).toBe(colors.accent.question);
      expect(result[1].ratio).toBeCloseTo(0.25, 5);

      const soapNote: Note = {
        ...baseNote,
        sections: [
          { id: 'scripture', title: 'Scripture', content: 'a'.repeat(20) },
          { id: 'observation', title: 'Observation', content: 'b'.repeat(30) },
          { id: 'application', title: 'Application', content: 'c'.repeat(30) },
          { id: 'prayer', title: 'Prayer', content: 'd'.repeat(20) },
        ],
      };

      const soapResult = computeNoteComposition(soapNote);
      expect(soapResult.map((s) => s.id)).toEqual(['scripture', 'observation', 'application', 'prayer']);
      expect(soapResult.reduce((sum, s) => sum + s.ratio, 0)).toBeCloseTo(1, 5);
    });

    it('applies minimum visibility floor so extreme skew does not hide short sections', () => {
      const skewedNote: Note = {
        ...baseNote,
        sections: [
          { id: 'light', title: 'Key Idea', content: 'a'.repeat(800) },
          { id: 'question', title: 'Question', content: 'b'.repeat(15) },
        ],
      };

      const result = computeNoteComposition(skewedNote);
      expect(result).toHaveLength(2);
      expect(result[1].ratio).toBeCloseTo(DEFAULT_MIN_SEGMENT_RATIO, 5);
      expect(result[0].ratio).toBeCloseTo(1 - DEFAULT_MIN_SEGMENT_RATIO, 5);
      expect(result[0].ratio + result[1].ratio).toBeCloseTo(1, 5);
    });

    it('caps >4 filled sections to top 3 in template order plus an Other segment by default', () => {
      const customNote: Note = {
        ...baseNote,
        sections: [
          { id: 's1', title: 'Context', color: '#E3A53D', content: 'a'.repeat(100) },
          { id: 's2', title: 'Terms', color: '#5B93C4', content: 'b'.repeat(20) },
          { id: 's3', title: 'Cross Refs', color: '#7BA05B', content: 'c'.repeat(80) },
          { id: 's4', title: 'Prayer', color: '#B4789E', content: 'd'.repeat(15) },
          { id: 's5', title: 'Action', color: '#C4664F', content: 'e'.repeat(90) },
          { id: 's6', title: 'Summary', color: '#4B9B94', content: 'f'.repeat(25) },
        ],
      };

      const result = computeNoteComposition(customNote);
      expect(result).toHaveLength(4);
      expect(result.map((s) => s.id)).toEqual(['s1', 's3', 's5', 'other']);
      expect(result[3]).toMatchObject({
        id: 'other',
        title: 'Other sections',
        color: colors.text.disabled,
        length: 60,
        isOverflow: true,
      });
      expect(result.reduce((sum, s) => sum + s.ratio, 0)).toBeCloseTo(1, 5);
    });

    it('supports top-n overflowMode when configured', () => {
      const customNote: Note = {
        ...baseNote,
        sections: [
          { id: 's1', title: 'One', content: 'a'.repeat(100) },
          { id: 's2', title: 'Two', content: 'b'.repeat(20) },
          { id: 's3', title: 'Three', content: 'c'.repeat(80) },
          { id: 's4', title: 'Four', content: 'd'.repeat(60) },
          { id: 's5', title: 'Five', content: 'e'.repeat(90) },
        ],
      };

      const result = computeNoteComposition(customNote, { overflowMode: 'top-n' });
      expect(result).toHaveLength(4);
      expect(result.map((s) => s.id)).toEqual(['s1', 's3', 's4', 's5']);
      expect(result.some((s) => s.isOverflow)).toBe(false);
    });

    it('gives verse-only sections a fallback weight so they remain visible on the spine', () => {
      const verseOnlyNote: Note = {
        ...baseNote,
        sections: [
          {
            id: 'scripture',
            title: 'Scripture',
            content: '[Rom 8:28]',
            verseReferences: [{ startVerse: 28, endVerse: 28, book: 'Romans', chapter: 8 }],
          },
          {
            id: 'application',
            title: 'Application',
            content: 'Trust God in trials.',
          },
        ],
      };

      const result = computeNoteComposition(verseOnlyNote);
      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({
        id: 'scripture',
        length: VERSE_ONLY_FALLBACK_WEIGHT,
      });
      expect(result[1].id).toBe('application');
    });

    it('supports legacy Swedish fields when sections array is empty', () => {
      const legacySwedish: Note = {
        ...baseNote,
        sections: [],
        lightContent: 'a'.repeat(60),
        questionContent: 'b'.repeat(40),
        arrowContent: '',
      };

      const result = computeNoteComposition(legacySwedish);
      expect(result).toHaveLength(2);
      expect(result[0]).toMatchObject({ id: 'light', color: colors.accent.keyIdea });
      expect(result[0].ratio).toBeCloseTo(0.6, 5);
      expect(result[1]).toMatchObject({ id: 'question', color: colors.accent.question });
      expect(result[1].ratio).toBeCloseTo(0.4, 5);
    });

    it('falls back to unstructured note.content with accent.keyIdea', () => {
      const legacyUnstructured: Note = {
        ...baseNote,
        sections: undefined,
        lightContent: undefined as any,
        questionContent: undefined as any,
        arrowContent: undefined as any,
        visibility: 'friends',
        content: 'A simple plain-text reflection.',
      };

      const result = computeNoteComposition(legacyUnstructured);
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        id: 'content',
        title: 'Notes',
        color: colors.accent.keyIdea,
        ratio: 1,
      });
    });
  });

  describe('formatCompositionAccessibilitySummary', () => {
    it('returns empty string for empty segments and formatted list otherwise', () => {
      expect(formatCompositionAccessibilitySummary([])).toBe('');
      const segments = computeNoteComposition({
        ...baseNote,
        sections: [
          { id: 'light', title: 'Key Idea', content: 'Christ is our hope.' },
          { id: 'arrow', title: 'Application', content: 'Share hope today.' },
        ],
      });
      expect(formatCompositionAccessibilitySummary(segments)).toBe('Sections: Key Idea, Application');
    });
  });
});

describe('cleanNoteSnippet formatting', () => {
  it('reduces bold, italic, lists, quotes and escapes to plain text', () => {
    const { cleanNoteSnippet } = require('../../src/utils/noteComposition');
    expect(cleanNoteSnippet('God is **faithful** and *kind*')).toBe('God is faithful and kind');
    expect(cleanNoteSnippet('- one\n- two\n1. three')).toBe('one two three');
    expect(cleanNoteSnippet('> a quote')).toBe('a quote');
    expect(cleanNoteSnippet('2 \\* 3 and \\[hello\\]')).toBe('2 * 3 and [hello]');
    expect(cleanNoteSnippet('snake_case_word stays')).toBe('snake_case_word stays');
  });
});
