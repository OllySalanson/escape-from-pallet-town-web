/**
 * How far down its top-right corner the page stands buttons over the game, in
 * game pixels: SETTINGS and HELP, in a window with no margin to hold them
 * (`stageFrame.ts`'s `controlsOver`; 1024x768, 1200x768, 1280x960). Zero
 * everywhere else.
 *
 * What the game draws in that corner - the raid's clock, the dialogue box
 * seated at the top - stands below it, so the buttons never sit over the time
 * or a line (the visual hunt, 6 Dec 2026).
 */
let reserved = 0;

/** Says how far down the corner the buttons reach, in game pixels; zero when there are none over it. */
export function reserveTopRightCorner(gamePixels: number): void {
  reserved = Math.max(0, Math.ceil(gamePixels));
}

/** How far down the game's top-right corner is taken, in game pixels. */
export function topRightCornerReserved(): number {
  return reserved;
}
