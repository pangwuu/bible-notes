/** Sizing rules for the bookshelf rail in the wide Notes layout. */

export const RAIL_MIN_WIDTH = 280;
/** Room the notes list always keeps, however far the rail is dragged. */
export const NOTES_PANE_MIN_WIDTH = 440;

/** Below this, a touch screen has too little spare width for resizing to be worthwhile. */
export const TOUCH_RESIZE_MIN_WINDOW = 1000;

export function defaultRailWidth(windowWidth: number): number {
  return Math.min(440, Math.max(320, Math.round(windowWidth * 0.42)));
}

export function maxRailWidth(windowWidth: number): number {
  return Math.max(RAIL_MIN_WIDTH, windowWidth - NOTES_PANE_MIN_WIDTH);
}

export function clampRailWidth(railWidth: number, windowWidth: number): number {
  return Math.round(
    Math.min(maxRailWidth(windowWidth), Math.max(RAIL_MIN_WIDTH, railWidth))
  );
}
