import type { GridPosition } from '../movement/gridMovement';
import { districtsForMap, type DistrictArea } from '../world/districts';
import type { PaintedPicture } from '../world/minimap';
import { VALE_QUARTERS } from '../world/valeQuarters';
import type { WorldMapId } from '../worldMap';
import { dithered } from './arenaHall';
import type { Rgb } from './arenaPit';
import { BADGES, type Badge } from './badgeCase';
import { cloudEdgeAway, cloudEdgeField } from './cloudEdge';
import { cloudThickness } from './harbourCloudPaint';

/**
 * A quarter a gym still holds shut, as THE RAID ARENA's telescope shows it
 * (firstmate's `eptw-gyms-loadouts-plan`, section 1.3: "a locked quarter lies
 * under a heavier cloud with the badge's outline pressed into it, like the empty
 * slot in the badge case. A won badge thins that cloud").
 *
 * The heavy cloud covers all of it, walked or not: an old save that walked the
 * Old Quay before Misty held it sees it sealed like everybody else, because it
 * is - its landings are held back too (`valeQuarters.ts`, `isLandingOpen`). Once
 * the leader is beaten the quarter is ordinary ground again, under the ordinary
 * cloud wherever it has not been walked. Phaser-free.
 */

export interface SealedQuarter {
  /** The quarter's name, as the map says it. */
  readonly name: string;
  readonly leader: string;
  readonly building: string;
  readonly badge: Badge;
  /** The tiles it covers: its districts' rectangles. */
  readonly areas: readonly DistrictArea[];
  /** Where its badge is pressed in: the middle of everything it covers. */
  readonly centre: GridPosition;
}

/** The quarters of this map a save has not opened yet. `opened` is `openedDoors`: bosses beaten, and the explorer run's every door. */
export function sealedQuarters(mapId: WorldMapId, opened: readonly string[]): readonly SealedQuarter[] {
  if (mapId !== 'greystone-vale') {
    return [];
  }
  const districts = districtsForMap(mapId);
  return VALE_QUARTERS.flatMap((quarter) => {
    const gym = quarter.gym;
    const badge = gym && BADGES.find((each) => each.bossId === gym.bossId);
    if (!gym || !badge || opened.includes(gym.bossId)) {
      return [];
    }
    const areas = quarter.districts.flatMap((name) => districts.find((district) => district.name === name)?.areas ?? []);
    if (areas.length === 0) {
      return [];
    }
    const left = Math.min(...areas.map((area) => area.x));
    const top = Math.min(...areas.map((area) => area.y));
    const right = Math.max(...areas.map((area) => area.x + area.width));
    const bottom = Math.max(...areas.map((area) => area.y + area.height));
    return [
      {
        name: quarter.name,
        leader: gym.leader,
        building: gym.building,
        badge,
        areas,
        centre: { x: Math.floor((left + right) / 2), y: Math.floor((top + bottom) / 2) },
      },
    ];
  });
}

/** The sealed quarter a tile lies in, if any. */
export function sealedAt(sealed: readonly SealedQuarter[], tile: GridPosition): SealedQuarter | undefined {
  return sealed.find((quarter) =>
    quarter.areas.some((area) => tile.x >= area.x && tile.y >= area.y && tile.x < area.x + area.width && tile.y < area.y + area.height),
  );
}

/** What the card beside the telescope's cursor says over a sealed quarter. */
export function sealedCard(quarter: SealedQuarter): { readonly title: string; readonly lines: readonly string[] } {
  return {
    title: quarter.name,
    lines: [`Sealed. The ${quarter.badge.name} opens it.`, `${quarter.leader.toUpperCase()} holds it, at ${quarter.building.toUpperCase()}.`],
  };
}

/**
 * The heavier cloud's shape. A quarter is its districts' rectangles, and filled
 * in as they stand they were two flat grey boxes with ruled sides, which read as
 * pictures that had not loaded once Oak swung the glass past them (22 Dec 2026).
 * Olly had said it twice of the harbour's cloud: "huge squares of smoke" (1 Dec
 * 2026), and an edge that "changes direction at right angles, which is not how
 * fog behaves" (4 Dec 2026). So it is drawn as the harbour's is, from the
 * distance to the line with its corners rounded off (`cloudEdge.ts`), and that
 * distance is folded over on itself by the game's one field of cloud, so the edge
 * curls. All in tiles, so it is the same bank at every zoom.
 *
 * A round shape inside a square one leaves the square's corners out. Out in the
 * cloud that is only more cloud, but a save that walked the quarter before there
 * was a gym on it would see its corners bare, so there the ordinary cloud lies
 * round the storm as a collar, far enough out to be round itself.
 */
const STORM = {
  /** How far out from the rounded line the edge stands before it folds, and how far past the line itself a fold may reach before it thins away. */
  spill: 7,
  reach: 4,
  /** How much deeper or shallower the lumps of cloud make it, and the most a hollow between them may bite out of it. */
  lumps: 10,
  hollow: 30,
  /** In from the rounded line by this much it is always cloud, whatever the folds do. */
  sure: 3,
} as const;
const COLLAR = { spill: 17, reach: 14, lumps: 7, hollow: 3 } as const;
/** How wide a curve a corner is rounded to. */
const SOFTNESS = 26;
/** How far a fold carries a point sideways. */
const FOLD = 10;
/** How far apart the lumps stand, as the field's own points to a tile. */
const LUMP_PITCH = 0.8;
/** Tiles to a side the depth is averaged over, so an edge is round and not frayed. */
const SMOOTHED = 2;
/** A tile neither lies on or near. */
const NO_CLOUD = -99;

/** How deep in the heavier cloud, and in the collar round it, each tile of the map lies, in tiles in from its curling edge: nought and under is out of it. */
export interface SealedBank {
  readonly width: number;
  readonly height: number;
  readonly storm: Float32Array;
  readonly collar: Float32Array;
}

/** The field of cloud at a point, about nought, and about one either way at its thickest and thinnest. */
const lumpAt = (u: number, v: number): number => (cloudThickness(u, v) - 0.5) / 0.2;

/** The heavier cloud over a map's sealed quarters, or null with none. `isWalked` is the ground this save has seen. */
export function sealedBank(
  sealed: readonly SealedQuarter[],
  map: { readonly width: number; readonly height: number },
  isWalked: (tile: GridPosition) => boolean,
): SealedBank | null {
  if (sealed.length === 0) {
    return null;
  }
  const { width, height } = map;
  const isShut = (x: number, y: number): boolean => sealedAt(sealed, { x: Math.floor(x), y: Math.floor(y) }) !== undefined;
  const isBare = (x: number, y: number): boolean => isShut(x, y) && isWalked({ x: Math.floor(x), y: Math.floor(y) });
  const anyBare = sealed.some((quarter) =>
    quarter.areas.some((area) => {
      for (let y = area.y; y < area.y + area.height; y += 1) {
        for (let x = area.x; x < area.x + area.width; x += 1) {
          if (isWalked({ x, y })) {
            return true;
          }
        }
      }
      return false;
    }),
  );
  const kept = (away: number): number => (away < -STORM.sure ? Math.min(12, 2.5 - away - STORM.sure) : NO_CLOUD);
  return {
    width,
    height,
    storm: foldedCloud(map, isShut, STORM, (_x, _y, rounded) => kept(rounded)),
    collar: anyBare ? foldedCloud(map, isBare, COLLAR, (x, y) => (isBare(x, y) ? 4 : NO_CLOUD)) : new Float32Array(width * height).fill(NO_CLOUD),
  };
}

/** The depth of a cloud over the tiles `lies` names, its edge folded, and never shallower than `least` anywhere. */
function foldedCloud(
  { width, height }: { readonly width: number; readonly height: number },
  lies: (x: number, y: number) => boolean,
  { spill, reach, lumps, hollow }: { readonly spill: number; readonly reach: number; readonly lumps: number; readonly hollow: number },
  least: (x: number, y: number, rounded: number) => number,
): Float32Array {
  const line = cloudEdgeField(width, height, 2, lies, 0);
  const round = cloudEdgeField(width, height, 2, lies, SOFTNESS);
  const depth = new Float32Array(width * height).fill(NO_CLOUD);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const away = cloudEdgeAway(line, x + 0.5, y + 0.5);
      if (away > reach + 16) {
        continue;
      }
      const across = FOLD * lumpAt(x * LUMP_PITCH + 311, y * LUMP_PITCH * 1.3 + 97);
      const down = FOLD * lumpAt(x * LUMP_PITCH + 733, y * LUMP_PITCH * 1.3 + 419);
      const lump = Math.max(-hollow, lumps * lumpAt((x + across) * LUMP_PITCH * 1.25 + 60, (y + down) * LUMP_PITCH * 1.9 + 20));
      const folded = spill + lump - cloudEdgeAway(round, x + across * 0.7, y + down * 0.7);
      // It thins away and is never cut off at a distance, which would be a ruled line again.
      depth[y * width + x] = folded - Math.max(0, away - reach) * 2;
    }
  }
  const even = smoothed(depth, width, height);
  return even.map((deep, at) => {
    const x = at % width;
    const y = Math.floor(at / width);
    return deep === NO_CLOUD ? deep : Math.max(deep, least(x, y, cloudEdgeAway(round, x + 0.5, y + 0.5)));
  });
}

/** Each tile the mean of those round it that lie in or near the bank. */
function smoothed(from: Float32Array, width: number, height: number): Float32Array {
  const to = new Float32Array(from);
  for (let y = SMOOTHED; y < height - SMOOTHED; y += 1) {
    for (let x = SMOOTHED; x < width - SMOOTHED; x += 1) {
      if (from[y * width + x] === NO_CLOUD) {
        continue;
      }
      let sum = 0;
      let count = 0;
      for (let row = y - SMOOTHED; row <= y + SMOOTHED; row += 1) {
        for (let at = row * width + x - SMOOTHED; at <= row * width + x + SMOOTHED; at += 1) {
          if (from[at] !== NO_CLOUD) {
            sum += from[at];
            count += 1;
          }
        }
      }
      to[y * width + x] = sum / count;
    }
  }
  return to;
}

/** The storm's inks from its rim to its heart, as shares of the ordinary cloud's, and how deep each begins. */
const STORM_INKS = [0.82, 0.7, 0.6, 0.52] as const;
const STORM_BEGINS = [0, 6, 15, 25] as const;
/** The ink of a crest: the upper left of a fold near the edge, where the light catches it. */
const CREST_INK = 0.98;
/** How steeply a fold must rise over two pixels to be a crest, and how far in from the edge one is still lit. */
const CREST_RISE = 1;
const CREST_DEPTH = 7;
/** The storm leans to the blue of the game's own cloud shade: how much of the red, green and blue of the ordinary ink it takes. */
const STORM_HUE: Rgb = [0.88, 0.98, 1.16];
/** The collar's two inks, the ordinary cloud's own, its lumps the lighter. */
const COLLAR_INKS = [1.02, 1.16] as const;

/**
 * The heavier cloud and its collar, laid over a picture of the map: pools of a
 * few hard inks, darkest at the heart, going into one another and off the edge on
 * a dither, in whole multiples of eight as the rest of the picture is. `tileOf` is
 * where on the map a pixel is, in tiles. The collar is painted only over ground
 * drawn as walked: everywhere else the picture has its own cloud there already.
 */
export function heavyCloud(
  picture: PaintedPicture,
  bank: SealedBank | null,
  tileOf: (x: number, y: number) => GridPosition,
  isWalked: (tile: GridPosition) => boolean,
  ink: Rgb,
): PaintedPicture {
  const { width, height } = picture;
  const data = new Uint8ClampedArray(picture.data);
  if (!bank) {
    return { width, height, data };
  }
  const inkOf = (share: number, hue: Rgb = [1, 1, 1]): Rgb => {
    const [red, green, blue] = ink.map((value, channel) => Math.min(248, Math.round((value * share * hue[channel]) / 8) * 8));
    return [red, green, blue];
  };
  const pools = STORM_INKS.map((share) => inkOf(share, STORM_HUE));
  const crest = inkOf(CREST_INK, STORM_HUE);
  const [plain, lit] = COLLAR_INKS.map((share) => inkOf(share));
  /** The tile a pixel is on, as an index into the bank, or -1 off the map. */
  const indexAt = (x: number, y: number): number => {
    const tile = tileOf(x, y);
    const column = Math.floor(tile.x);
    const row = Math.floor(tile.y);
    return column < 0 || row < 0 || column >= bank.width || row >= bank.height ? -1 : row * bank.width + column;
  };
  const inkAt = (index: number, x: number, y: number): Rgb | null => {
    const depth = bank.storm[index];
    const even = dithered(0.5, x, y);
    if (depth > 1.5 || (depth > 0 && even)) {
      const beside = depth < CREST_DEPTH ? indexAt(x - 2, y - 2) : -1;
      if (beside >= 0 && bank.storm[beside] > NO_CLOUD && depth - bank.storm[beside] > CREST_RISE) {
        return even || depth < CREST_DEPTH / 2 ? crest : pools[0];
      }
      let pool = 0;
      while (pool < pools.length - 1 && depth > STORM_BEGINS[pool + 1] - (even ? 2 : 0)) {
        pool += 1;
      }
      return pools[pool];
    }
    const round = bank.collar[index];
    if (round <= 0 || (round < 1.5 && !even) || !isWalked({ x: index % bank.width, y: Math.floor(index / bank.width) })) {
      return null;
    }
    return round > 9 || (round > 6 && even) ? lit : plain;
  };
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const at = (y * width + x) * 4;
      const index = data[at + 3] === 0 ? -1 : indexAt(x, y);
      const painted = index < 0 ? null : inkAt(index, x, y);
      if (painted) {
        [data[at], data[at + 1], data[at + 2]] = painted;
      }
    }
  }
  return { width, height, data };
}

/**
 * The badge's shape pressed into the cloud, as the empty slot in the badge case
 * is pressed into its velvet: every pixel of the badge's art as a step darker,
 * with a lighter edge below and to the right where the press catches the light.
 * Hands back the squares to fill, relative to the badge's middle, at `size`
 * screen pixels to a pixel of the art.
 */
export function pressedBadge(badge: Badge, size: number): readonly { readonly x: number; readonly y: number; readonly ink: 'press' | 'edge' }[] {
  const rows = badge.art;
  const half = (rows.length * size) / 2;
  const filled = (x: number, y: number): boolean => (rows[y]?.[x] ?? '.') !== '.';
  const squares: { x: number; y: number; ink: 'press' | 'edge' }[] = [];
  for (let y = 0; y <= rows.length; y += 1) {
    for (let x = 0; x <= rows[0].length; x += 1) {
      if (filled(x, y)) {
        squares.push({ x: x * size - half, y: y * size - half, ink: 'press' });
      } else if (filled(x - 1, y - 1) || filled(x, y - 1) || filled(x - 1, y)) {
        squares.push({ x: x * size - half, y: y * size - half, ink: 'edge' });
      }
    }
  }
  return squares;
}
