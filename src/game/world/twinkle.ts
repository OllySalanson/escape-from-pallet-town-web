/**
 * A four-pointed twinkle that pulses in whole pixels: a prize's gold light and
 * the shimmering grass's glints (`WorldScene.createPrizeGleam`,
 * `createShimmer`).
 *
 * Both were tweened in scale, between 1 and 0.6, which drew their two-pixel
 * bars 1.2 pixels wide and their arms a fraction of a pixel long: finer than
 * any pixel the world is drawn in, so the light over a prize shimmered in
 * half-pixels beside a coin drawn in whole ones (the mid-game look, 10 Dec
 * 2026, `docs/screens/whole-pixel-twinkle/`). Now the light fades as it did and
 * the arms shorten with it a whole pixel at a time, the heart in step, the
 * bars keeping their width, as a sprite's frames would.
 *
 * Phaser-free: the scene draws the rectangles this hands it.
 */

export interface TwinkleRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * How far a twinkle's arms reach from its middle, in whole pixels, at `lit`
 * between 0 (its dimmest, reaching `least`) and 1 (full, reaching `full`).
 */
export function twinkleReach(full: number, least: number, lit: number): number {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(lit) ? lit : 1));
  return Math.round(least + (full - least) * clamped);
}

/**
 * How wide a twinkle's heart is at a reach: as wide as it is at full in step
 * with the arms, an even number of pixels so it stays centred, and never under
 * two. A heart kept whole while the arms drew in made the dim twinkle a blob
 * rather than a small star.
 */
export function twinkleHeart(heartAtFull: number, full: number, reach: number): number {
  return Math.max(2, 2 * Math.round((heartAtFull / 2) * (reach / full)));
}

/** How lit a twinkle is, 0 to 1, read off its alpha between its dimmest and full. */
export function litFromAlpha(alpha: number, dimmest: number): number {
  return dimmest >= 1 ? 1 : (alpha - dimmest) / (1 - dimmest);
}

/**
 * The rectangles of a twinkle centred on 0,0: two crossed bars `thickness`
 * wide reaching `reach` each way, and a square heart `heart` across. With an
 * even `thickness` and `heart` every edge is a whole pixel.
 */
export function twinkleRects(reach: number, thickness: number, heart: number): readonly TwinkleRect[] {
  const half = thickness / 2;
  const heartHalf = heart / 2;
  return [
    { x: -half, y: -reach, width: thickness, height: reach * 2 },
    { x: -reach, y: -half, width: reach * 2, height: thickness },
    { x: -heartHalf, y: -heartHalf, width: heart, height: heart },
  ];
}

/**
 * The light a rare find is drawn under: gold, the same gold as its caption and
 * its HUD chip, so the three read as one thing. The reach is two tiles across
 * and the pulse is slow enough to be noticed from the edge of the screen
 * without being the thing the eye is stuck on. The raid draws it over the
 * prize (`WorldScene.createPrizeGleam`), and the win card over a prize it
 * walked out past (`ExtractionScene`), so the light it is remembered by is the
 * light it was seen by.
 */
export const PRIZE_GLEAM_COLOUR = 0xfacc15;
export const PRIZE_GLEAM_REACH = 8;
/** How far its arms reach at its dimmest, as its light fades: six tenths of full, to a whole pixel. */
export const PRIZE_GLEAM_LEAST = 5;
export const PRIZE_GLEAM_DIM = 0.35;
export const PRIZE_GLEAM_PULSE_MS = 900;

/** A prize's light at a reach, centred on 0,0: gold bars two pixels wide and a heart four across at full. */
export function prizeGleamRects(reach: number): readonly TwinkleRect[] {
  return twinkleRects(reach, 2, twinkleHeart(4, PRIZE_GLEAM_REACH, reach));
}
