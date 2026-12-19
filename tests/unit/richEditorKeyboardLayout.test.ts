import { computeEditingLayout } from '../../src/components/richEditor/keyboardLayout';

describe('computeEditingLayout', () => {
  it('fills the screen when no keyboard is showing', () => {
    expect(computeEditingLayout({ innerHeight: 844, visibleHeight: 844 })).toEqual({
      rootHeight: 844,
      keyboardOpen: false,
    });
  });

  it('fits the app between the top of the screen and the keyboard', () => {
    expect(computeEditingLayout({ innerHeight: 844, visibleHeight: 508 })).toEqual({
      rootHeight: 508,
      keyboardOpen: true,
    });
  });

  it('never grows past the layout viewport', () => {
    expect(computeEditingLayout({ innerHeight: 600, visibleHeight: 640 }).rootHeight).toBe(600);
  });
});
