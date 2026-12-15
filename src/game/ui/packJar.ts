import { isPackId, STARTING_PACK_ID } from '../items/packs';
import type { PackItemId } from '../items/items';
import { itemIconName } from './icons';

/**
 * The pack on the raid's screen, filling like a jar.
 *
 * Nothing said the pack had a limit until it was full: "full?? I've only got
 * berries", and a MEOWTH refused for room in a pack that looked roomy (four of
 * five players of the usability re-test, 15 Dec 2026). So a find walked over
 * flies off the player's head into a picture of the pack they are wearing, and
 * the picture fills from the bottom as the pack does - the dim pack is the room
 * left, the bright part is what is in it - with nothing to read. It is the
 * animation that taught the captain the pack: "Now I've seen the animation,
 * the stuff going into the loot bag, I do kind of get that now" (26 Nov 2026).
 */

/** How long a find is in the air between the player's head and the pack. */
export const FIND_FLIGHT_MS = 380;

/** How long the pack takes to fill to its new level once the find has landed in it. */
export const JAR_RISE_MS = 220;

/** How long the pack shakes its head at a find it has no room for. */
export const JAR_SHAKE_MS = 360;

/** How much of the empty pack shows: enough to read its shape, dim enough to read as room. */
export const JAR_EMPTY_ALPHA = 0.35;

/**
 * The rows of each pack's 16-pixel icon that have paint in them, top and
 * bottom inclusive, so the jar fills the pack's own outline rather than the
 * empty rows above and below it (`packJar.test.ts` reads them off the art).
 */
export const PACK_JAR_ROWS: Readonly<Record<PackItemId, { readonly top: number; readonly bottom: number }>> = {
  satchel: { top: 3, bottom: 12 },
  'raid-pack': { top: 1, bottom: 13 },
  'ranger-pack': { top: 1, bottom: 14 },
  'hauler-frame': { top: 0, bottom: 15 },
};

/** The pack being worn, or the one a raid falls back to when nobody said (`STARTING_PACK_ID`). */
export function wornPackId(packItemId: string | null | undefined): PackItemId {
  return isPackId(packItemId) ? packItemId : STARTING_PACK_ID;
}

/** The pack's picture, its icon. */
export function packJarIcon(pack: PackItemId): string {
  return itemIconName(pack);
}

/** How full a pack is, 0 to 1, from the squares it has used. */
export function packFill(cellsUsed: number, cellsTotal: number): number {
  return cellsTotal > 0 ? Math.min(1, Math.max(0, cellsUsed / cellsTotal)) : 0;
}

/**
 * How many of the pack picture's painted rows are bright for a pack this full:
 * none only when it is empty and all only when it is full, so a Potion in an
 * empty pack shows, and a pack a square short of full does not look full.
 */
export function jarRowsFilled(fill: number, rows: number): number {
  if (fill <= 0 || rows <= 0) {
    return 0;
  }
  if (fill >= 1) {
    return rows;
  }
  return Math.min(rows - 1, Math.max(1, Math.round(fill * rows)));
}

/** Eased out: quick off the head and slowing into the pack. */
function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

/**
 * How full the pack shows `ageMs` after a find was picked up: the level it was
 * at while the find is in the air, rising to the new one once it has landed.
 */
export function jarLevel(fill: { readonly before: number; readonly after: number }, ageMs: number, flightMs: number): number {
  const rising = (ageMs - flightMs) / JAR_RISE_MS;
  if (rising <= 0) {
    return fill.before;
  }
  return rising >= 1 ? fill.after : fill.before + (fill.after - fill.before) * easeOut(rising);
}

/**
 * Where a thing in the air between two points on the screen is, `progress` of
 * the way: out along an arc that lifts it over the straight line, so it is
 * thrown rather than slid, in whole pixels - but never higher than the higher
 * of its two ends. Both ends are on the screen, so the arc is too: thrown to
 * the clock, which sits at the top, BLUE's starter's face rose out of the
 * window for a frame and came back down into its plate (played in a browser).
 */
export function flightPoint(
  from: { readonly x: number; readonly y: number },
  to: { readonly x: number; readonly y: number },
  progress: number,
): { readonly x: number; readonly y: number } {
  const t = Math.min(1, Math.max(0, progress));
  const along = easeOut(t);
  const lift = Math.min(24, Math.hypot(to.x - from.x, to.y - from.y) / 5) * Math.sin(Math.PI * t);
  return {
    x: Math.round(from.x + (to.x - from.x) * along),
    y: Math.round(Math.max(Math.min(from.y, to.y), from.y + (to.y - from.y) * along - lift)),
  };
}
