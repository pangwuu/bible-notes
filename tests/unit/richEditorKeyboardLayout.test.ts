import { computeEditingLayout } from '../../src/components/richEditor/keyboardLayout';

describe('computeEditingLayout', () => {
  it('fills the screen above the toolbar when no keyboard is showing', () => {
    expect(
      computeEditingLayout({ innerHeight: 844, visibleHeight: 844, visibleOffsetTop: 0, toolbarHeight: 48 })
    ).toEqual({ rootHeight: 796, toolbarTop: 796, keyboardOpen: false });
  });

  it('fits the app between the top of the screen and the keyboard', () => {
    expect(
      computeEditingLayout({ innerHeight: 844, visibleHeight: 508, visibleOffsetTop: 0, toolbarHeight: 48 })
    ).toEqual({ rootHeight: 460, toolbarTop: 460, keyboardOpen: true });
  });

  it('follows the visible area when iOS has panned the page', () => {
    const layout = computeEditingLayout({
      innerHeight: 844,
      visibleHeight: 508,
      visibleOffsetTop: 120,
      toolbarHeight: 48,
    });
    expect(layout.toolbarTop).toBe(580);
    expect(layout.rootHeight).toBe(460);
  });
});
