import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import type { StandoffGround } from './planetStandoff';

/**
 * TEAM PLANET gone fishing, with the ANGLER's own lures: the fifth mission, and the
 * last of most people's first sitting, which was left empty until two new players
 * both asked of it "They STOLE it. Where are they?" (22 Dec 2026).
 *
 * MEOWTH is at the end of the boards with a rod, PLUTO is behind it and VENUS is
 * waiting to be impressed. Somebody comes, and the float goes under: something
 * three tiles long has it. PLUTO takes hold of MEOWTH and VENUS takes hold of
 * PLUTO, and all three are off up the river on their heels, leaving orbit. Their
 * boots stay where they were stood.
 *
 * Nobody is fought and nothing is in the way: they are drawn and nothing else, as
 * on the first three missions (`planetSightings.ts`), and gone before anybody
 * could walk into them. Where they are and what moves when is here;
 * `planetFishingView.ts` draws it.
 */
export const PLANET_FISHING_ERRAND = 'tackle-box';

export interface PlanetFishing {
  readonly mapId: WorldMapId;
  /** Where MEOWTH sits, at the water's edge, and the way its line goes out. */
  readonly cat: GridPosition;
  readonly out: Direction;
  /** Where she stands, and he. He is right behind it. */
  readonly her: GridPosition;
  readonly him: GridPosition;
  /** How many tiles of open water there are to be towed over. */
  readonly water: number;
}

const WAYS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const SIDES: Readonly<Record<Direction, readonly Direction[]>> = { up: ['right', 'left'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] };
const step = (from: GridPosition, way: Direction, by = 1): GridPosition => ({ x: from.x + DIRECTION_DELTAS[way].x * by, y: from.y + DIRECTION_DELTAS[way].y * by });
/** How far from the thing they are looked for, how little water they can be towed off over, and how much is any use. */
const WITHIN = 12;
const LEAST_WATER = 9;
const MOST_WATER = 22;

/**
 * Where they fish: at the end of some boards or a bank near the thing, with a long
 * straight run of water in front and room for the two of them behind. Up the screen
 * is the best way to be towed, since it is their backs that are seen going, and then
 * the nearest to the thing is. Undefined where there is no such water.
 */
export function fishingSeat(
  thing: GridPosition,
  ground: Pick<StandoffGround, 'open' | 'inGrass'>,
  isWater: (tile: GridPosition) => boolean,
): Omit<PlanetFishing, 'mapId'> | undefined {
  let best: Omit<PlanetFishing, 'mapId'> | undefined;
  let bestScore = -Infinity;
  const fits = (tile: GridPosition): boolean => ground.open(tile) && !ground.inGrass(tile) && !(tile.x === thing.x && tile.y === thing.y);
  for (let y = thing.y - WITHIN; y <= thing.y + WITHIN; y += 1) {
    for (let x = thing.x - WITHIN; x <= thing.x + WITHIN; x += 1) {
      const cat = { x, y };
      if (!fits(cat)) {
        continue;
      }
      for (const out of WAYS) {
        const him = step(cat, out, -1);
        const behind = step(cat, out, -2);
        const her = SIDES[out].map((side) => step(him, side)).find(fits) ?? behind;
        // Where the last of them takes hold may be grass: she is there half a second.
        if (!isWater(step(cat, out)) || !fits(him) || !ground.open(behind) || !fits(her)) {
          continue;
        }
        let water = 0;
        while (water < MOST_WATER && isWater(step(cat, out, water + 1))) {
          water += 1;
        }
        const score = (out === 'up' ? 6 : 0) + Math.min(water, 14) - Math.hypot(x - thing.x, y - thing.y);
        if (water >= LEAST_WATER && score > bestScore) {
          best = { cat, out, her, him, water };
          bestScore = score;
        }
      }
    }
  }
  return best;
}

/** From somebody coming: the float goes, a shadow comes up under it, they take hold of each other, and are off. */
export const FLOAT_GOES_AT_MS = 0;
export const SHADOW_AT_MS = 260;
export const HOLD_ON_AT_MS = 620;
export const HOLD_ON_MS = 220;
export const TOWED_AT_MS = 1050;
/** Once the last of them is past where it comes up, so the words are never over anybody. */
export const SHOUT_AT_MS = TOWED_AT_MS + 480;
/** How far out the float is, in pixels from the middle of MEOWTH's tile, and how far behind each is the next one holding on. */
export const FLOAT_OUT = 34;
export const BETWEEN = 11;

/** How far they have been towed by then, in pixels: a jerk, and then faster and faster. */
export const towedBy = (ms: number): number => {
  const since = Math.max(0, ms - TOWED_AT_MS);
  return Math.round(since * 0.07 + (since * since) / 5200);
};
/** When the last of them is off the end of `water` tiles. */
export function towedOffMs(water: number): number {
  let ms = TOWED_AT_MS;
  while (towedBy(ms) < water * 16) {
    ms += 10;
  }
  return ms;
}
/** Skipping over the water as a flat stone does, each of them a beat behind the last: how many pixels up. */
export const skipping = (ms: number, who: number): number => (ms < TOWED_AT_MS ? 0 : Math.round(4 * Math.abs(Math.sin((ms - TOWED_AT_MS) / 95 - who * 0.9))));
/** How long the shadow under the float is, in pixels. */
export const shadowLong = (ms: number): number => Math.round(Math.min(1, Math.max(0, ms - SHADOW_AT_MS) / 420) * 46);
/** The float while nothing has it: a pixel up and a pixel down. */
export const floatBobs = (ms: number): number => Math.round(Math.sin(ms / 330));
