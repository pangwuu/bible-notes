export interface ViewportMetrics {
  /** Layout viewport height (`window.innerHeight`); iOS doesn't shrink it for the keyboard. */
  innerHeight: number;
  /** Visible area height (`visualViewport.height`); shrinks when the keyboard opens. */
  visibleHeight: number;
}

export interface EditingLayout {
  /** Height to give the app root so its bottom edge sits on top of the keyboard. */
  rootHeight: number;
  keyboardOpen: boolean;
}

const KEYBOARD_THRESHOLD = 120;

/**
 * While a note section is being edited, the app is resized to the area the
 * keyboard leaves visible. Scrolling then only ever happens inside the note's
 * own scroll view, instead of iOS sliding the whole page.
 */
export function computeEditingLayout(m: ViewportMetrics): EditingLayout {
  const visible = Math.max(0, Math.min(m.visibleHeight, m.innerHeight));
  return {
    rootHeight: Math.round(visible),
    keyboardOpen: m.innerHeight - m.visibleHeight > KEYBOARD_THRESHOLD,
  };
}
