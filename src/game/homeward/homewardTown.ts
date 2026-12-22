import type { BaseMapDefinition } from '../base/baseMap';
import { CLOUD_BANKS, cloudBankIndexAt } from '../base/harbourCloud';
import { findWindows, type WindowBox } from '../base/litWindows';

/**
 * The player's own harbour, stood up to be ridden home to: every building, tree
 * and boat of the map they walk (`base/baseMap.ts`, their builds where they put
 * them), each its own picture upright on its own spot, seen from out at sea. What
 * they have not woken lies under the portal's cloud with its roofs through it, as
 * it does in the harbour (`base/harbourCloud.ts`), so the town they come home to
 * is as far on as they are. Phaser-free: whoever asks says how a prop is drawn.
 */

/** A picture's pixels, as a canvas gives them. */
export interface Pixels {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}

/** One thing standing in the town, in pixels of the harbour. */
export interface TownThing {
  readonly name: string;
  readonly pixels: Pixels;
  /** How far to the side of the way in its middle is, and how far behind the quay it stands. */
  readonly x: number;
  readonly back: number;
  /** The bank of cloud it lies under until that wakes, or null for what no cloud covers. */
  readonly bank: number | null;
  readonly windows: readonly WindowBox[];
}

/** A lump of the cloud over a bank that has not woken. */
export interface TownCloud {
  readonly x: number;
  readonly back: number;
  /** How far off the ground its middle is, and how big it is. */
  readonly lift: number;
  readonly round: number;
}

export interface HomeTown {
  /** Furthest first. */
  readonly things: readonly TownThing[];
  readonly cloud: readonly TownCloud[];
  /** How far the town runs to the left and right of the way in. */
  readonly from: number;
  readonly to: number;
}

const TILE = 16;
/** The way home comes in up the middle of FOSSIL AVENUE, so THE RAID ARENA stands at the end of it. */
const WAY_IN = 28.5 * TILE;
/** The row the quay ends at: what stands past it is a boat. */
const QUAY_ROW = 44;
/** The harbour's wood goes on a long way behind the town: this much of it is seen. */
const WOOD_FROM_ROW = 17;
/**
 * The colosseum stands without the two statues at the foot of its avenue, which
 * would hide its door from out here, on a green rise with the runner up it: drawn
 * from above as it is, the foot of its round wall would be hung in the sky.
 */
const ARENA = { name: 'raidArena', rows: 19, wallFrom: 150, door: 235, runner: 24 } as const;
/** How many tiles tall something is before it shows over the cloud. */
const OVER_THE_CLOUD = 3;
const BOATS: ReadonlySet<string> = new Set(['ssAnne', 'raidFerry']);

/** A number from 0 to 1 that is always the same for the same two. */
export function chance(a: number, b: number): number {
  let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

/**
 * The town with this many of its banks awake. `draw` is a prop's picture by its
 * name, `size` the tiles it is planted over.
 */
export function homeTown(
  map: Pick<BaseMapDefinition, 'width' | 'planted'>,
  awake: number,
  size: (name: string) => { readonly width: number; readonly height: number },
  draw: (name: string) => Pixels | null,
): HomeTown {
  const things: TownThing[] = [];
  // A picture and its windows are worked out once, however many of it stand there: most of the town is one tree.
  const drawn = new Map<string, { readonly pixels: Pixels; readonly windows: readonly WindowBox[] } | null>();
  const pictureOf = (name: string): { readonly pixels: Pixels; readonly windows: readonly WindowBox[] } | null => {
    const known = drawn.get(name);
    if (known !== undefined) {
      return known;
    }
    const whole = draw(name);
    const pixels = whole && name === ARENA.name ? onItsRise(whole) : whole;
    const picture =
      pixels && pixels.height > TILE
        ? { pixels, windows: name === 'tree' || name === ARENA.name ? [] : findWindows(pixels.data, pixels.width, pixels.height) }
        : null;
    drawn.set(name, picture);
    return picture;
  };
  for (const prop of map.planted) {
    const { width, height } = size(prop.name);
    const foot = prop.y + height;
    const bank = cloudBankIndexAt({ x: Math.floor(prop.x + width / 2), y: foot - 1 });
    const shut = bank !== null && bank >= awake;
    const boat = BOATS.has(prop.name);
    const tree = prop.name === 'tree';
    if ((foot > QUAY_ROW && !boat) || (tree && foot < WOOD_FROM_ROW) || (shut && (tree || boat || height < OVER_THE_CLOUD))) {
      continue;
    }
    const picture = pictureOf(prop.name);
    if (!picture) {
      continue;
    }
    things.push({
      name: prop.name,
      ...picture,
      x: (prop.x + width / 2) * TILE - WAY_IN,
      back: (QUAY_ROW - (prop.name === ARENA.name ? prop.y + ARENA.rows : foot)) * TILE,
      bank,
    });
  }
  return {
    things: things.sort((a, b) => b.back - a.back),
    cloud: cloudOver(awake).sort((a, b) => b.back - a.back),
    from: -WAY_IN,
    to: map.width * TILE - WAY_IN,
  };
}

const LAWN = [[120, 200, 112], [104, 184, 104]] as const;
const RUNNER = { red: [192, 40, 48], step: [152, 24, 40], gold: [232, 184, 88] } as const;

function onItsRise({ width, data: whole }: Pixels): Pixels {
  const height = ARENA.rows * TILE;
  const data = whole.slice(0, width * height * 4);
  const middle = width / 2;
  for (let y = ARENA.wallFrom; y < height; y += 1) {
    const reach = middle * Math.sqrt(1 - ((height - y) / (height - ARENA.wallFrom + 16)) ** 2);
    for (let x = Math.ceil(middle - reach); x < middle + reach; x += 1) {
      const at = (y * width + x) * 4;
      if (data[at + 3] >= 128) {
        continue;
      }
      const off = Math.abs(x + 0.5 - middle);
      const step = (y - ARENA.door) % 10;
      const ink =
        y >= ARENA.door && off < ARENA.runner
          ? off > ARENA.runner - 4 ? RUNNER.gold : step < 2 ? RUNNER.step : RUNNER.red
          : LAWN[Math.floor((y + (off * off) / 900) / 12) & 1];
      data.set([ink[0], ink[1], ink[2], 255], at);
    }
  }
  return { width, height, data };
}

/** How far apart the lumps of the cloud lie, in tiles. */
const LUMPS = 3;

function cloudOver(awake: number): TownCloud[] {
  return CLOUD_BANKS.slice(awake).flatMap((bank) =>
    bank.areas.flatMap((area) => {
      const lumps: TownCloud[] = [];
      for (let y = area.y; y < Math.min(QUAY_ROW, area.y + area.height); y += LUMPS) {
        for (let x = area.x; x < area.x + area.width; x += LUMPS) {
          lumps.push({
            x: (x + Math.min(LUMPS, area.x + area.width - x) / 2 + chance(x, y) - 0.5) * TILE - WAY_IN,
            back: (QUAY_ROW - Math.min(QUAY_ROW, y + 2)) * TILE,
            lift: 10 + chance(y, x) * 22,
            round: 20 + chance(x + 7, y) * 18,
          });
        }
      }
      return lumps;
    }),
  );
}

/** One window of the town: which thing it is in, and which of its windows it is. */
export interface TownWindow {
  readonly thing: number;
  readonly window: number;
}

export interface HomeLights {
  /** The windows lit already, of everything that is awake. */
  readonly on: readonly TownWindow[];
  /** The ones that come on as they ride in, in the order they do. */
  readonly comes: readonly TownWindow[];
}

/**
 * Which windows are lit and which come on for what is brought home. A light
 * comes on first where the town has yet to wake, the place that wakes next before
 * any other, and shines out through its cloud; with nowhere like that left in sight
 * it is one of the town's own that was dark. Only a window `seen` as the ride ends is one.
 */
export function homeLights(town: HomeTown, awake: number, count: number, seen: (thing: TownThing, window: WindowBox) => boolean): HomeLights {
  const all = town.things.flatMap((thing, index) =>
    thing.windows.map((window, order) => ({ thing: index, window: order, bank: thing.bank ?? -1, seen: seen(thing, window) })),
  );
  // One to a building before any has a second, so they come on across the town rather than all in one house.
  const spread = (windows: typeof all, sooner: (a: number, b: number) => number): typeof all => {
    const had = new Map<number, number>();
    return windows
      .map((each) => {
        const turn = had.get(each.thing) ?? 0;
        had.set(each.thing, turn + 1);
        return { each, turn };
      })
      .sort((a, b) => a.turn - b.turn || sooner(a.each.bank, b.each.bank))
      .map(({ each }) => each);
  };
  const asleep = spread(all.filter((each) => each.bank >= awake && each.seen), (a, b) => a - b);
  // The town's own, those that woke last first.
  const woken = spread(all.filter((each) => each.bank < awake && each.seen), (a, b) => b - a);
  const comes = [...asleep, ...woken].slice(0, count);
  return {
    on: all.filter((each) => each.bank < awake && !comes.includes(each)).map(windowOf),
    comes: comes.map(windowOf),
  };
}

const windowOf = ({ thing, window }: TownWindow): TownWindow => ({ thing, window });
