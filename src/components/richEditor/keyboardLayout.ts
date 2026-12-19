export interface ViewportMetrics {
  /** Layout viewport height (`window.innerHeight`); iOS doesn't shrink it for the keyboard. */
  innerHeight: number;
  /** Visible area height (`visualViewport.height`); shrinks when the keyboard opens. */
  visibleHeight: number;
  /** How far iOS has panned the visible area down the page (`visualViewport.offsetTop`). */
  visibleOffsetTop: number;
  toolbarHeight: number;
}

export interface EditingLayout {
  /** Height to give the app root so its bottom edge sits on top of the toolbar. */
  rootHeight: number;
  /** `top` for the fixed toolbar so it sits directly above the keyboard. */
  toolbarTop: number;
  keyboardOpen: boolean;
}

const KEYBOARD_THRESHOLD = 120;

/**
 * While a note section is being edited, the app is resized to the area the
 * keyboard leaves visible, minus the toolbar. Scrolling then only ever happens
 * inside the note's own scroll view, instead of iOS sliding the whole page.
 */
export function computeEditingLayout(m: ViewportMetrics): EditingLayout {
  const visible = Math.max(0, Math.min(m.visibleHeight, m.innerHeight));
  const rootHeight = Math.max(0, Math.round(visible - m.toolbarHeight));
  return {
    rootHeight,
    toolbarTop: Math.round(m.visibleOffsetTop + rootHeight),
    keyboardOpen: m.innerHeight - m.visibleHeight > KEYBOARD_THRESHOLD,
  };
}
