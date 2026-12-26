import { DEFAULT_TEXT_SETTINGS, getNoteProse } from '../../src/constants/noteProse';
import { getNoteMarkdownStyles } from '../../src/constants/theme';

describe('note text styles', () => {
  it('leaves notes looking as they did before the settings existed', () => {
    const prose = getNoteProse(DEFAULT_TEXT_SETTINGS);
    expect(prose.body).toEqual({ fontSize: 16, lineHeight: 24 });
    expect(prose.heading1).toEqual({ fontSize: 24, lineHeight: 30 });
    expect(prose.heading2).toEqual({ fontSize: 20, lineHeight: 26 });
    expect(prose.heading3).toEqual({ fontSize: 17, lineHeight: 24 });
    expect(prose.listIndent).toBe(22);
  });

  it('keeps headings in proportion to the text size', () => {
    const prose = getNoteProse({ ...DEFAULT_TEXT_SETTINGS, fontSize: 24 });
    expect(prose.heading1.fontSize / prose.body.fontSize).toBe(1.5);
    expect(prose.listIndent).toBe(33);
  });

  it('changes only the space between lines with line spacing', () => {
    const at = (lineSpacing: 'compact' | 'relaxed') => getNoteProse({ ...DEFAULT_TEXT_SETTINGS, lineSpacing });
    expect(at('compact').body).toEqual({ fontSize: 16, lineHeight: 22 });
    expect(at('relaxed').body).toEqual({ fontSize: 16, lineHeight: 28 });
  });

  it('makes bold visible in both fonts', () => {
    const serif = getNoteMarkdownStyles('#fff', getNoteProse(DEFAULT_TEXT_SETTINGS)) as any;
    const sans = getNoteMarkdownStyles('#fff', getNoteProse({ ...DEFAULT_TEXT_SETTINGS, font: 'sans' })) as any;
    expect(serif.strong.fontFamily).toBe('SourceSerifPro-Bold');
    expect(sans.strong).toMatchObject({ fontFamily: 'System', fontWeight: '700' });
  });
});
