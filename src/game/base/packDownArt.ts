import type { GridSize } from '../items';
import { dithered, scatter } from './arenaHall';
import { BAG, clothOf, FINGERTIP, paintPack, SAID, type Box } from './bagRoomArt';
import { UNDERFOOT, type Stand } from './teamRoomArt';

/**
 * The pack put down on a raid (Olly, 22 Dec 2026): the player's own green bag,
 * open on the ground where they stand, and their team stood round it. PACK and
 * TEAM are the two halves of it, so there is one place to know in the one
 * moment nobody has time to look for anything.
 *
 * The raid is still there round the edge of it, stopped. What is painted here
 * is a pool of light on the ground they are on, made of the very tile that is
 * under them, going out to nothing before it reaches the sides; a phone, whose
 * whole glass it has, is ground from edge to edge. `packDown` is where
 * everything stands. The things in the bag and the team are buttons laid over
 * it (`ui/packDownView.ts`). Phaser-free.
 */

export interface PackDownAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  /** Played by finger: everything to press is a fingertip across. */
  readonly touch: boolean;
  readonly pack: GridSize;
  /** How many are on the raid. */
  readonly team: number;
}

/** Everything but `unit` is in game pixels. */
export interface PackDown {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  /** One square across. */
  readonly cell: number;
  readonly bag: Box;
  readonly squares: Box;
  /** Everybody's place, the one who goes out first first. */
  readonly places: readonly Stand[];
  /** One place across. */
  readonly pitch: number;
  /** The row on the ground up against the front of the bag, for what lies there; it is always kept, so a thing put down changes nothing's size. */
  readonly ground: Box;
  /** How many lie along it. */
  readonly columns: number;
  /** All that is lit: everybody, the bag and what lies in front of it. */
  readonly light: Box;
  readonly foot: Box;
  readonly stackedFoot: boolean;
  /** The ground goes from edge to edge, with nothing of the raid round it. */
  readonly whole: boolean;
}

const SQUARE = 20;
const EDGE = 5;
/** The row over somebody's feet the top of them is under. */
const HEAD = 52;
/** How much further back a second row stands: roomy, or close as a crowd does before anything is drawn smaller. */
const ROWS = [45, 36] as const;
/** The bag's handle, and a little air, between it and the feet of whoever is behind it. */
const HANDLE = 9;
const PITCH = 45;
/** Closer than this and nobody in a row can be made out. */
const LEAST_PITCH = 40;
/** Its side pocket, and a little air. */
const POCKET = 5;
/** How far up the bag's front what lies there comes, short of its squares. */
const LEANS = BAG.foot;
/** The most a second row stands further back again, where the screen is tall enough to let them out of each other's way. */
const EASE = 26;

interface Stood {
  /** Everybody's feet, from the middle of the bag's top edge. */
  readonly feet: readonly { readonly x: number; readonly y: number; readonly tall: number }[];
  /** The room they take over the bag. */
  readonly over: number;
  readonly pitch: number;
}

/** A tall screen: rows of three behind the bag, or all in the one, whoever goes first in the row nearest it. */
function behind(team: number, width: number, tip: number, row: number, along: number): Stood | null {
  const abreast = Math.min(along, Math.max(3, team));
  const pitch = Math.min(60, Math.floor((width - 8) / abreast));
  const rows = Math.max(1, Math.ceil(team / abreast));
  if (pitch < Math.max(LEAST_PITCH, tip + 4) || (rows > 1 && row - 6 < tip)) {
    return null;
  }
  const feet = Array.from({ length: team }, (_, at) => {
    const back = Math.floor(at / abreast);
    const inRow = Math.min(abreast, team - back * abreast);
    const from = (at % abreast) - (inRow - 1) / 2;
    return {
      x: Math.round(from * pitch),
      // Round it, not in a line behind it: whoever is in the middle stands back a little.
      y: -HANDLE - back * row - (inRow > 2 && Math.abs(from) < 1 ? 4 : 0),
      tall: rows > 1 && back === 0 ? Math.min(row - UNDERFOOT, HEAD) - 6 : HEAD - 6,
    };
  });
  return { feet, over: HEAD + HANDLE + (rows - 1) * row, pitch };
}

/** A wide one: either side of it in turn, and with five or six of them two behind it where there is the height. */
function either(team: number, width: number, tip: number, bag: { readonly width: number; readonly height: number }, round: boolean): Stood | null {
  const pitch = Math.max(PITCH, tip + 4);
  const near = bag.width / 2 + POCKET + pitch / 2;
  const back = round && team > 4;
  const feet = Array.from({ length: team }, (_, at) => {
    const place = Math.floor(at / 2);
    const way = at % 2 === 0 ? -1 : 1;
    return place === 2 && back
      ? { x: way * Math.round(pitch * 0.68), y: -HANDLE, tall: HEAD - 6 }
      : { x: way * Math.round(near + place * pitch), y: bag.height - 3 - [0, 16, 8][place], tall: HEAD - 6 };
  });
  const furthest = Math.max(0, ...feet.map(({ x }) => Math.abs(x))) + pitch / 2;
  return furthest > width / 2 - 1 ? null : { feet, over: Math.max(back ? HEAD + HANDLE : 0, HEAD + 16 - (bag.height - 3), HANDLE), pitch };
}

interface Way {
  readonly around: 'round' | 'beside' | 'behind';
  readonly row: number;
  /** How many stand abreast behind the bag. */
  readonly along: number;
}

function fitted(ask: PackDownAsk, unit: number, way: Way, eased = false): PackDown | null {
  const { around, row, along } = way;
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 0;
  const cell = Math.max(SQUARE, tip);
  const stackedFoot = ask.touch && width < 260;
  const said = stackedFoot ? SAID.over + cell + 3 : Math.max(SAID.beside, tip);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const squares = { width: ask.pack.width * cell, height: ask.pack.height * cell };
  const size = { width: squares.width + BAG.side * 2, height: squares.height + BAG.top + BAG.foot };
  const team = around === 'behind' ? behind(ask.team, width, tip, row, along) : either(ask.team, width, tip, size, around === 'round');
  if (!team || size.width > width - 4) {
    return null;
  }
  // Somebody stood beside the bag has their feet where the row would go on to.
  const columns = Math.min(9, Math.floor((around === 'behind' ? width - EDGE * 2 : size.width) / cell));
  const lying = cell - LEANS;
  // The X and the clock have the corners, and nobody stands under them.
  const corners = ask.touch ? cell + 4 : 22;
  const top = around === 'behind' || (around === 'round' && ask.team > 4) ? corners : Math.min(corners, 12);
  const slack = foot.y - 2 - top - (team.over + size.height + lying);
  if (slack < 0) {
    return null;
  }
  if (around === 'behind' && ask.team > along && slack > 8 && !eased) {
    return fitted(ask, unit, { ...way, row: row + Math.min(EASE, Math.floor(slack / 2)) }, true);
  }
  const bag: Box = { ...size, x: Math.round((width - size.width) / 2), y: top + team.over + Math.round(slack * 0.55) };
  const middle = bag.x + size.width / 2;
  const places = team.feet.map(({ x, y, tall }): Stand => ({ x: Math.round(middle + x), y: bag.y + y, tall }));
  const reach = Math.max(size.width / 2 + 34, ...places.map(({ x }) => Math.abs(x - middle) + 30));
  const head = Math.min(bag.y - 6, ...places.map(({ y }) => y - HEAD));
  const front = bag.y + size.height + lying;
  return {
    unit,
    width,
    height,
    cell,
    bag,
    squares: { x: bag.x + BAG.side, y: bag.y + BAG.top, ...squares },
    places,
    pitch: team.pitch,
    ground: { x: Math.round((width - columns * cell) / 2), y: bag.y + size.height - LEANS, width: columns * cell, height: cell },
    columns,
    light: { x: Math.round(middle - reach), y: head, width: Math.round(reach * 2), height: front - head },
    foot,
    stackedFoot,
    whole: ask.touch,
  };
}

/** What is held up over somebody for them, in a bubble (`.team-hand`), and how far over the top of their head it is. */
const BUBBLE = { width: 32, height: 28, over: 4 };
/** What there is to see of somebody, from their feet up. */
const BODY = { width: 44, height: 44 };
/** More of the bubble than this over whoever stands behind and they cannot be made out: a quarter of it. */
const HIDES = (BUBBLE.width * BUBBLE.height) / 4;

/**
 * How far to one side the bubble over somebody goes, so that it is beside
 * whoever stands behind them and not over them: on a small phone the POTION
 * held out to the one in the middle hid GEODUDE whole (22 Dec 2026). Straight
 * over their head wherever it hides nobody. `head` is how tall they are.
 */
export function bubbleAside({ places, pitch, width }: PackDown, index: number, head: number): number {
  const { x, y } = places[index];
  const top = y - head - BUBBLE.over - BUBBLE.height;
  const hides = (aside: number): number =>
    places.reduce((all, other, at) => {
      const across = Math.min(x + aside + BUBBLE.width / 2, other.x + BODY.width / 2) - Math.max(x + aside - BUBBLE.width / 2, other.x - BODY.width / 2);
      const down = Math.min(top + BUBBLE.height, other.y) - Math.max(top, other.y - BODY.height);
      return at === index ? all : all + Math.max(0, across) * Math.max(0, down);
    }, 0);
  if (hides(0) <= HIDES) {
    return 0;
  }
  const between = Math.round(pitch / 2);
  return [between, -between]
    .filter((aside) => x + aside - BUBBLE.width / 2 >= 0 && x + aside + BUBBLE.width / 2 <= width)
    .reduce((best, aside) => (hides(aside) < hides(best) ? aside : best), 0);
}

/** Where everything stands, at the biggest whole pixel it all fits at: round the bag, beside it, or on an upright phone behind it. */
export function packDown(ask: PackDownAsk): PackDown {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  const arounds: readonly Way['around'][] = ask.height > ask.width ? ['behind', 'round', 'beside'] : ['round', 'beside', 'behind'];
  for (let device = most; device >= 1; device -= 1) {
    for (const [row, along] of [[ROWS[0], 3], [ROWS[1], 3], [ROWS[1], 6]] as const) {
      for (const around of arounds) {
        const room = fitted(ask, device / ask.ratio, { around, row, along });
        if (room) {
          return room;
        }
      }
    }
  }
  // A window smaller than any the game is played in still gets a bag rather than nothing.
  const room = fitted({ ...ask, width: 480, height: 400, touch: false }, 1, { around: 'round', row: ROWS[0], along: 3 });
  if (!room) {
    throw new Error('The pack has no room at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 480, ask.height / 400)) };
}

/* --- Painting it ------------------------------------------------------------ */

export type Rgb = readonly [number, number, number];

/** A tile of the map, sixteen pixels square, four bytes a pixel. */
export type GroundTile = Uint8ClampedArray;
export const GROUND_TILE = 16;

/** Grass, for where the ground cannot be read. */
const PLAIN: Rgb = [112, 200, 120];
const GOLD: readonly Rgb[] = [[176, 120, 40], [248, 200, 64], [248, 232, 152]];
/** How bright the ground is from the dark at the edge to the middle of the light. */
const LIGHT = [0.3, 0.44, 0.6, 0.76, 0.9, 1, 1.06] as const;

/** The ground there is most of round the player: the tile under them may be a doorstep or a flower. `stands` is where somebody could be. */
export function groundRoundHere(
  tiles: readonly (readonly number[])[],
  at: { readonly x: number; readonly y: number },
  stands: (x: number, y: number) => boolean = () => true,
  reach = 3,
): number {
  const seen = new Map<number, number>();
  for (let y = at.y - reach; y <= at.y + reach; y += 1) {
    for (let x = at.x - reach; x <= at.x + reach; x += 1) {
      const tile = tiles[y]?.[x] ?? -1;
      const away = Math.max(Math.abs(x - at.x), Math.abs(y - at.y));
      if (tile >= 0 && (away === 0 || stands(x, y))) {
        // What is right under them counts for more than what is over there.
        seen.set(tile, (seen.get(tile) ?? 0) + 1 / (1 + away));
      }
    }
  }
  return [...seen].reduce((most, one) => (one[1] > most[1] ? one : most), [-1, 0])[0];
}

/** A pool of light on the ground, and the picture it is in: all of `PackDown` that the ground itself is painted from. */
export type LitGround = Pick<PackDown, 'width' | 'height' | 'light' | 'whole'>;

/** How far out of the light a point is: 0 in the middle of it, 1 where it is gone. It is fuller than a ring, as they stand along the sides of it. */
function outOfTheLight({ width, height, light, whole }: LitGround, x: number, y: number): number {
  const across = Math.abs(x + 0.5 - (light.x + light.width / 2)) / (whole ? width * 0.8 : light.width / 2 + 12);
  const down = Math.abs(y + 0.5 - (light.y + light.height / 2)) / (whole ? height * 0.72 : light.height / 2 + 22);
  return Math.cbrt(across ** 3 + down ** 3);
}

export type Put = (x: number, y: number, ink: Rgb) => void;

export const putInto =
  (into: Uint8ClampedArray, { width, height }: { readonly width: number; readonly height: number }): Put =>
  (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return;
    }
    const at = (y * width + x) * 4;
    into[at] = r;
    into[at + 1] = g;
    into[at + 2] = b;
    into[at + 3] = 255;
  };

/** The bag alone, over the ground it has been put down on: a picture of its own, so it can be seen to land. */
export function paintPutDown(into: Uint8ClampedArray, room: PackDown, pack: string | undefined): void {
  paintPack({ ...room, rail: null }, clothOf(pack), putInto(into, room));
}

/** The ground somebody is on with a light on it, made of the very tile under them. What is left clear is whatever was there before. */
export function paintLitGround(into: Uint8ClampedArray, lit: LitGround, tile?: GroundTile): void {
  const { width, height, whole } = lit;
  const put = putInto(into, lit);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const out = outOfTheLight(lit, x, y);
      // Its edge breaks up, as the light in the hall does, rather than being cut round.
      if (!whole && (out >= 1 || (out > 0.8 && !dithered((1 - out) / 0.2, x, y)))) {
        continue;
      }
      const from = ((y % GROUND_TILE) * GROUND_TILE + (x % GROUND_TILE)) * 4;
      const ink: Rgb = tile && tile[from + 3] > 0 ? [tile[from], tile[from + 1], tile[from + 2]] : PLAIN;
      const level = Math.max(0, Math.min(LIGHT.length - 1.001, (1 - out * 0.86) * (LIGHT.length - 1) + 0.6 + (scatter(x >> 1, y >> 1) - 0.5) * 0.3));
      const by = LIGHT[Math.floor(level) + (dithered(level - Math.floor(level), x, y) ? 1 : 0)];
      put(x, y, [Math.min(255, ink[0] * by), Math.min(255, ink[1] * by), Math.min(255, ink[2] * by)]);
    }
  }
}

/** Paints the ground, the shade the bag lies in and the ring whoever goes first stands in, four bytes a pixel. What is left clear is the raid. */
export function paintPackDown(into: Uint8ClampedArray, room: PackDown, tile?: GroundTile): void {
  const { width, height, bag, places } = room;
  const put = putInto(into, room);
  paintLitGround(into, room, tile);
  const darken = (x: number, y: number, strength: number): void => {
    if (x < 0 || y < 0 || x >= width || y >= height || !dithered(strength, x, y)) {
      return;
    }
    const at = (y * width + x) * 4;
    into[at] *= 0.5;
    into[at + 1] *= 0.48;
    into[at + 2] *= 0.56;
  };
  // The bag's weight on the ground: its own shape, down and to the right of it, as the light is from the top left.
  const under = new Uint8Array(width * height);
  paintPack({ ...room, rail: null }, clothOf(undefined), (x, y) => {
    if (x >= 0 && y >= 0 && x < width && y < height) {
      under[y * width + x] = 1;
    }
  });
  const shaded = (x: number, y: number, by: number): boolean => x >= by && y >= by && under[(y - by) * width + x - by] === 1;
  for (let y = bag.y; y < Math.min(height, bag.y + bag.height + 8); y += 1) {
    for (let x = bag.x; x < Math.min(width, bag.x + bag.width + 14); x += 1) {
      darken(x, y, shaded(x, y, 4) ? 1 : shaded(x, y, 6) ? 0.5 : 0);
    }
  }
  // Whoever goes out first stands in a ring of gold, as they have the gold place on TEAM's bench.
  const [first] = places;
  if (first && places.length > 1) {
    for (let dy = -6; dy <= 6; dy += 1) {
      for (let dx = -22; dx <= 22; dx += 1) {
        const ring = Math.hypot(dx / 22, dy / 6);
        if (ring <= 1 && ring > 0.74) {
          put(first.x + dx, first.y + dy, GOLD[dy < -2 ? 2 : dy > 3 ? 0 : 1]);
        }
      }
    }
  }
}
