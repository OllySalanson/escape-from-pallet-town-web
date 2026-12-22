import { TILE_SIZE } from '../worldMap';
import type { GridPosition } from '../movement/gridMovement';
import { WOBBLE_MS } from './planetLaunch';

/**
 * TEAM PLANET's plan for the S.S. ANNE's bell, the eleventh mission: a net, slung
 * between two poles over their own heads, to come down on the player.
 *
 * Underneath they are the pair stood in the way as they are on the fourth mission
 * (`planetStandoff.ts`), but nobody comes up to anybody. Up it goes, and it comes
 * down on the two of them, and that is how they are fought: in it. Beaten, it comes
 * off them, and very nearly makes thieves of them (`planetBell.ts`).
 *
 * What moves when is here; `planetNetView.ts` draws it.
 */
/** The net and its poles, one after the other (`scripts/draw-planet-net.mjs`): each a square this wide, the pair of them side by side along the foot of it. */
export const PLANET_NET_TEXTURE = 'planetNet';
export const PLANET_NET_PATH = 'assets/planet-net.png';
export const PLANET_NET_CELL = 48;
export const NET_FRAMES = { slung: 0, spread: 1, down: [2, 3], pegged: 4, landedOn: 5, poles: 6 } as const;

/** Spoken to from the side, which is asking them to fight: they are busy. */
export const NET_SAYS = 'VENUS: "Shh! Stand THERE. This is a trap!"';

type Spot = { readonly x: number; readonly y: number };

/** Seen, they let it go this long after, and it is down on them just before a trainer who has seen the player speaks (`APPROACH_ALERT_MS` and the breath after it). */
export const NET_GOES_AT_MS = 90;
export const NET_LANDS_AT_MS = 560;
const NET_HIGH = 46;

/** How far over where it was slung the net is, `ms` after they were seen; undefined while it is still slung, and once it is on them. */
export function netThrown(ms: number): number | undefined {
  const share = (ms - NET_GOES_AT_MS) / (NET_LANDS_AT_MS - NET_GOES_AT_MS);
  // Up in no time, a beat at the top of it, and down.
  return share < 0 || share >= 1 ? undefined : Math.round(NET_HIGH * (1 - (2 * share - 1) ** 4));
}

/** Which way the net bulges, `ms` after it came down on them: this way and that, and then only now and again. */
export function struggle(ms: number): 0 | 1 {
  if (ms < 900) {
    return (Math.floor(ms / 90) % 2) as 0 | 1;
  }
  const now = ms % 1500;
  return now < 360 ? ((Math.floor(now / 90) % 2) as 0 | 1) : 0;
}

/** Beaten, it is off them before they are off the ground: over the bell, or with no bell there to go over, out of the top of any screen this long after. */
export const NET_LIFTS_AT_MS = WOBBLE_MS - 160;
const LIFTED_MS = 640;
const LIFTED_HIGH = 460;
/** How far up it is, `ms` after they were beaten; undefined once it is out of sight. */
export function netLifted(ms: number): number | undefined {
  const share = (ms - NET_LIFTS_AT_MS) / LIFTED_MS;
  return share >= 1 ? undefined : Math.round(LIFTED_HIGH * Math.max(0, share) ** 2);
}

/** The left of a cell and the top of it, with the pair of them stood on `stands` along the foot of it. */
export function netOver([her, him]: readonly [GridPosition, GridPosition]): Spot {
  return { x: ((her.x + him.x + 1) / 2) * TILE_SIZE - PLANET_NET_CELL / 2, y: (Math.max(her.y, him.y) + 1) * TILE_SIZE - PLANET_NET_CELL };
}

/** And of a cell with the net spread out in it lying on one tile. */
const SPREAD_MIDDLE = 24;
export function netLyingOn(tile: GridPosition): Spot {
  return { x: (tile.x + 0.5) * TILE_SIZE - PLANET_NET_CELL / 2, y: (tile.y + 0.5) * TILE_SIZE + 2 - SPREAD_MIDDLE };
}
