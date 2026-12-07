import type Phaser from 'phaser';
import { WINDOW_PAPER, drawPixelWindow, type PixelWindowRect } from './pixelWindow';

/**
 * FireRed's map-name board, the one way this game says where you are: a cream
 * plank in a wood frame with a pale rule a pixel inside it, its name in the
 * dialogue's size of letter, dropping in at the top left, resting long enough
 * to read and going back up. The harbour's parts and rooms are named on it
 * (`base/placeNameSign.ts`), and so is a raid's district as it is walked into
 * (`RaidHud`): the raid's was a small cream chip, so one game named its places
 * two ways (the first session's look, 7 Dec 2026).
 */

/** The board's wood, round a cream face: FireRed's sign is a framed plank, not a window. */
export const PLACE_BOARD_WOOD = 0x6b4423;
export const PLACE_BOARD_RULE = 0xc9b78a;
/** How far its name stands in from the wood. */
export const PLACE_BOARD_PADDING = { x: 10, y: 4 } as const;
/** How long the board takes to drop in, and to go back up. */
export const PLACE_BOARD_SLIDE_MS = 220;

/**
 * How far down the board has come, from 0 (out of sight above its seat) to 1
 * (resting), `ms` after it was put up, for a board that rests `holdMs`; null
 * once it has gone back up.
 */
export function boardDrop(ms: number, holdMs: number): number | null {
  if (ms < 0) return 0;
  if (ms < PLACE_BOARD_SLIDE_MS) return ms / PLACE_BOARD_SLIDE_MS;
  if (ms < PLACE_BOARD_SLIDE_MS + holdMs) return 1;
  const leaving = ms - PLACE_BOARD_SLIDE_MS - holdMs;
  return leaving < PLACE_BOARD_SLIDE_MS ? 1 - leaving / PLACE_BOARD_SLIDE_MS : null;
}

/** The board's plank and frame, at this rect; `alpha` fades the plank and its wood, never the name on it. */
export function drawPlaceBoard(graphics: Phaser.GameObjects.Graphics, rect: PixelWindowRect, alpha = 1): void {
  const { x, y, width, height } = rect;
  drawPixelWindow(graphics, rect, { fill: WINDOW_PAPER, fillAlpha: alpha, border: PLACE_BOARD_WOOD, borderAlpha: alpha });
  // The plank's inner rule, a pixel in from the wood all round, in whole pixels.
  graphics.fillStyle(PLACE_BOARD_RULE, alpha);
  graphics.fillRect(x + 2, y + 2, width - 4, 1);
  graphics.fillRect(x + 2, y + height - 3, width - 4, 1);
  graphics.fillRect(x + 2, y + 3, 1, height - 6);
  graphics.fillRect(x + width - 3, y + 3, 1, height - 6);
}
