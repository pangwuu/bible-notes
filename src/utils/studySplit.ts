/** Sizing rules for showing the Bible beside a note on tablets and laptops. */

import type { SplitSizing } from '../components/notes/ResizableSplit';

/** Narrowest window that fits both panes at a readable width (an iPad mini held upright is 744). */
export const STUDY_SPLIT_MIN_WINDOW = 720;
/** A phone on its side can be wider than the limit above, but its screen is never this tall. */
export const STUDY_SPLIT_MIN_SCREEN_SIDE = 600;

export const BIBLE_PANE_MIN_WIDTH = 320;
export const NOTE_PANE_MIN_WIDTH = 360;

export function isPhoneScreen(screen: { width: number; height: number }): boolean {
  return Math.min(screen.width, screen.height) < STUDY_SPLIT_MIN_SCREEN_SIDE;
}

export function fitsStudySplit(
  windowWidth: number,
  screen: { width: number; height: number }
): boolean {
  return windowWidth >= STUDY_SPLIT_MIN_WINDOW && !isPhoneScreen(screen);
}

function maxBiblePaneWidth(windowWidth: number): number {
  return Math.max(BIBLE_PANE_MIN_WIDTH, windowWidth - NOTE_PANE_MIN_WIDTH);
}

export const STUDY_SPLIT_SIZING: SplitSizing = {
  minWidth: BIBLE_PANE_MIN_WIDTH,
  maxWidth: maxBiblePaneWidth,
  defaultWidth: (windowWidth) =>
    Math.min(maxBiblePaneWidth(windowWidth), Math.round(windowWidth / 2)),
};
