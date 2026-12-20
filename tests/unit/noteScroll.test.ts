import { sectionTopScrollOffset, tailScrollOffset } from '../../src/utils/noteScroll';

describe('tailScrollOffset', () => {
  it('does not scroll when the section tail is already visible', () => {
    expect(
      tailScrollOffset({
        tailY: 100,
        offsetY: 0,
        viewportHeight: 800,
        keyboardHeight: 0,
      })
    ).toBeNull();
  });

  it('scrolls when the keyboard covers the section tail', () => {
    expect(
      tailScrollOffset({
        tailY: 700,
        offsetY: 0,
        viewportHeight: 800,
        keyboardHeight: 300,
      })
    ).toBe(224);
  });

  it('does not return a negative offset', () => {
    expect(
      tailScrollOffset({
        tailY: 100,
        offsetY: -700,
        viewportHeight: 800,
        keyboardHeight: 0,
      })
    ).toBe(0);
  });
});

describe('sectionTopScrollOffset', () => {
  it('puts the section top just below the top of the viewport', () => {
    expect(sectionTopScrollOffset({ editorY: 900, sectionY: 300 })).toBe(1184);
  });

  it('does not return a negative offset', () => {
    expect(sectionTopScrollOffset({ editorY: 0, sectionY: 4 })).toBe(0);
  });
});
