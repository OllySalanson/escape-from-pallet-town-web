import type { WindowLight } from '../base/homeClock';
import { unit } from '../homeward/homewardInks';
import type { Spot } from './landPaint';

/**
 * What the edge of the screen is asked by whatever a hunter puts there
 * (`ui/HunterEdge.ts`): which way from the middle each of it is, and how much of it
 * there is on that side when it comes from one. Phaser-free.
 */

/** A turn, in as many parts as the edge is told apart in: 0 is to the right, going down. */
export const EDGE_WAYS = 32;

export const wayFrom = (x: number, y: number): number => Math.round((Math.atan2(y, x) / (Math.PI * 2)) * EDGE_WAYS + EDGE_WAYS) % EDGE_WAYS;

/** Some of it: how much there is, 0 to 1, and towards which of the ways, or all round. */
export interface EdgePart {
  readonly grown: number;
  readonly towards: number | null;
}

/** The raid it is over: its light, where on the screen you are, and where whoever is bringing it is, if that is at the edge of it. Nothing there may hide them. */
export interface EdgeOver {
  readonly light: WindowLight;
  readonly you: Spot;
  readonly walksOn: Spot | null;
}

/** How much of it there is this way: most towards where it comes from and none on the far side. */
export function shareTowards(way: number, { grown, towards }: EdgePart): number {
  const off = towards === null ? 0 : Math.abs(((way - towards + EDGE_WAYS * 1.5) % EDGE_WAYS) - EDGE_WAYS / 2) / (EDGE_WAYS / 2);
  return grown * unit(1.25 - off * 1.9);
}
