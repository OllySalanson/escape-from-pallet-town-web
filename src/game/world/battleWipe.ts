/**
 * The world going to pieces into a fight: what the screen does between the
 * step that started a fight and the battle coming up.
 *
 * It was a fade to black, the same 180ms blink for a Rattata in the grass, a
 * trainer who walked up and the hunter who caught you (the first session's
 * look, 8 Dec 2026: every fight in a first session opened on it, the first
 * PIDGEY included). FireRed never cuts straight to a fight: the screen flashes
 * and then comes apart in a pattern, chosen by the kind of fight and where it
 * is, so the pattern says something before a word is read. EarthBound's swirl
 * does the same with colour, telling who got the jump on whom.
 *
 * Here the screen flashes twice, then goes to black a tile at a time, on the
 * map's own 16-pixel grid, each tile's square growing from its middle in four
 * whole-pixel steps, in rings round the player:
 *
 * - a wild Pokemon bursts out at the player - from the grass, the water, a
 *   shimmer - so the rings run outward from their feet;
 * - a trainer, or a guard that charges, comes at them, so the rings close in
 *   from the edge of the screen and the last thing left standing is the player;
 * - the hunter closes in the same way, but its flashes are the red of its
 *   glow at the edge of the screen (`HunterEdgeGlow`), the red the captain
 *   asked to announce it (2026-10-29).
 *
 * Two flashes in the first fifth of a second and no more: under the three a
 * second that flashing content must stay within. A player who asks for reduced
 * motion gets the plain fade it replaced (`WorldScene.transitionToBattle`).
 *
 * Pure, and timed only by the elapsed milliseconds it is handed, so it is the
 * same at any frame rate and under a stepped loop.
 */
import { HUNTER_GLOW_INK } from './hunterWarning';

/** What the wipe shows: which way the rings run, and the flashes' colour. */
export interface BattleWipe {
  /** The rings close in on the player from the edge of the screen, rather than burst out from their feet. */
  readonly closesIn: boolean;
  readonly flashInk: number;
}

/** FireRed's own flash. */
export const WIPE_WHITE = 0xf8f8f8;

/** One flash, up and down. */
export const WIPE_FLASH_MS = 100;
/** How many flashes before the world goes. */
export const WIPE_FLASHES = 2;
/** How long one tile takes to go black, from a dot in its middle to the whole tile. */
export const WIPE_TILE_MS = 120;
/** From the first ring starting to go to the last one starting. */
export const WIPE_SPREAD_MS = 400;
/** The whole wipe: once this has passed, every tile on screen is black. */
export const BATTLE_WIPE_MS = WIPE_FLASHES * WIPE_FLASH_MS + WIPE_SPREAD_MS + WIPE_TILE_MS;

/** The steps a tile's square goes through, in pixels on a side: always whole, always centred. */
const TILE_STEPS = 4;
/** The flash at its brightest: the world shows through it even then. */
const FLASH_PEAK = 0.75;
/** A flash's own steps, up and down: FireRed's palette fades move in whole steps, never smoothly. */
const FLASH_STEPS = 3;

/**
 * The wipe for a fight, read off what the world hands the battle: a trainer
 * or a charging guard closes in, the hunter in its own red, and anything else
 * wild bursts out.
 */
export function battleWipeFor(encounter: { readonly hunterBattle?: boolean; readonly trainer?: unknown; readonly wild?: { readonly guard?: string } }): BattleWipe {
  if (encounter.trainer !== undefined) {
    return { closesIn: true, flashInk: encounter.hunterBattle ? HUNTER_GLOW_INK : WIPE_WHITE };
  }
  return { closesIn: encounter.wild?.guard !== undefined, flashInk: WIPE_WHITE };
}

/** The ink the world goes to: the black the battle fades in from. */
export const WIPE_INK = 0x000000;

/**
 * How strong the flash over the whole screen is this far in, 0 to
 * `FLASH_PEAK`, in whole steps. Nothing once the flashes are over.
 */
export function wipeFlashAlpha(elapsedMs: number): number {
  if (elapsedMs < 0 || elapsedMs >= WIPE_FLASHES * WIPE_FLASH_MS) {
    return 0;
  }
  const into = elapsedMs % WIPE_FLASH_MS;
  const half = WIPE_FLASH_MS / 2;
  const rise = into < half ? into / half : (WIPE_FLASH_MS - into) / half;
  return (Math.round(rise * FLASH_STEPS) / FLASH_STEPS) * FLASH_PEAK;
}

/**
 * Where a tile stands in the wipe's order, 0 for the first to go: its
 * distance from the player's tile, counted outward for a fight that bursts
 * out and inward from the farthest tile on screen for one that closes in.
 */
export function wipeRing(wipe: BattleWipe, across: number, down: number, farthest: number): number {
  const distance = Math.hypot(across, down);
  return wipe.closesIn ? Math.max(0, farthest - distance) : distance;
}

/**
 * How big a tile's black square is this far in, in pixels on a side: 0 until
 * its ring's turn, then a whole-pixel step at a time up to the whole tile.
 * `farthest` is the ring the last tile on screen stands in.
 */
export function wipeSquare(elapsedMs: number, ring: number, farthest: number, tileSize: number): number {
  const starts = WIPE_FLASHES * WIPE_FLASH_MS + (farthest > 0 ? (Math.min(ring, farthest) / farthest) * WIPE_SPREAD_MS : 0);
  const into = elapsedMs - starts;
  if (into <= 0) {
    return 0;
  }
  const step = Math.min(TILE_STEPS, Math.ceil(into / (WIPE_TILE_MS / TILE_STEPS)));
  return (step * tileSize) / TILE_STEPS;
}

/**
 * The farthest any tile on screen stands from the player's tile, in tiles:
 * the corner tile farthest from them. `view` is the first and last tiles on
 * screen each way.
 */
export function wipeFarthest(player: { readonly x: number; readonly y: number }, view: { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }): number {
  const across = Math.max(player.x - view.left, view.right - player.x);
  const down = Math.max(player.y - view.top, view.bottom - player.y);
  return Math.hypot(across, down);
}
