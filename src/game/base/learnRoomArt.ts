import { PokemonType } from '../pokemon/PokemonType';
import { dithered } from './arenaHall';
import { FINGERTIP, SAID, type Box } from './bagRoomArt';
import { GROUND_TILE, paintLitGround, putInto, type GroundTile, type Put, type Rgb } from './packDownArt';
import { UNDERFOOT, type Stand } from './teamRoomArt';

/**
 * Four moves and a fifth (Olly, 22 Dec 2026): whoever is learning it stood in
 * a pool of light, wherever they are, with the four they know floating round
 * their head as thoughts and the new one right over it, shining. It was a page
 * of rows, with them the size of a stamp in the corner of it.
 *
 * What is painted here is the ground they are on, out to nothing before it
 * reaches the sides, and the bubbles. The fight, the raid or the room is still
 * there round it; a phone, whose whole glass it has, is ground from edge to
 * edge. `learnRoom` is where everything stands, and the moves are buttons laid
 * over it (`ui/moveChooser.ts`). Phaser-free.
 */

export interface LearnRoomAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  /** Played by finger: everything to press is a fingertip across. */
  readonly touch: boolean;
  /** How far the top of whoever is learning it is over the ground (`headOf`). */
  readonly head: number;
}

interface Spot {
  readonly x: number;
  readonly y: number;
}

/** Everything but `unit` is in game pixels. */
export interface LearnRoom {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  /** Where whoever is learning it has their feet. */
  readonly stand: Stand;
  /** The middle of the new move's bubble, over their head. */
  readonly incoming: Spot;
  /** The middle of each of the four they know. */
  readonly places: readonly Spot[];
  /** Little bubbles on the way from them to each thought: the middle of each, and how big. */
  readonly trail: readonly (Spot & { readonly out: number })[];
  /** All that is lit. */
  readonly light: Box;
  readonly foot: Box;
  readonly stackedFoot: boolean;
  /** The ground goes from edge to edge, with nothing of the place round it. */
  readonly whole: boolean;
}

/** One bubble across, and the row its name is written in under it. */
export const BUBBLE = 36;
export const NAMED = 11;
const HALF = BUBBLE / 2;
const EDGE = 5;
/** What shines out from behind the new one. */
const SHINE = 6;
/** A name, two lines of what it does beside its buttons, or three over them. */
const WORDS = { beside: SAID.beside, over: SAID.over + 11 } as const;
/** Four places either side of them on a wide screen: across from them, and up from the ground. */
const HIGHEST = 80;
const ROUND: readonly (readonly [number, number])[] = [[-76, HIGHEST], [76, HIGHEST], [-108, 24], [108, 24]];
/** And two abreast over their head on a tall one, not quite in line. */
const ABREAST = 45;
const LEANS: readonly number[] = [0, 3, 0, 3];
const MOST_AIR = 22;

function fitted(ask: LearnRoomAsk, unit: number): LearnRoom | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 0;
  const stackedFoot = ask.touch && width < 260;
  const said = stackedFoot ? WORDS.over + Math.max(20, tip) + 3 : Math.max(WORDS.beside, tip);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const middle = width / 2;
  const lowest = foot.y - UNDERFOOT - 3;
  const tall = ask.head;
  // From the ground up to the middle of the new one, its name just clear of the top of them.
  const over = tall + 2 + NAMED + HALF;
  if (stackedFoot) {
    const slack = lowest - 2 - (over + HALF + 2 * (BUBBLE + NAMED) + 3);
    if (slack < 0 || width < ABREAST * 4 - 4) {
      return null;
    }
    const air = Math.min(MOST_AIR, Math.floor(slack / 3));
    const feet = lowest - Math.floor((slack - air * 2) / 3);
    const incoming = { x: middle, y: feet - over - Math.floor(air / 2) };
    const row = (back: number): number => incoming.y - (BUBBLE + NAMED + air) * back;
    const places = LEANS.map((lean, at): Spot => ({ x: middle + (at % 2 ? ABREAST : -ABREAST), y: row(at < 2 ? 2 : 1) - 3 + lean }));
    return {
      unit, width, height, foot, stackedFoot, whole: ask.touch,
      stand: { x: middle, y: feet, tall },
      incoming,
      places,
      trail: [],
      light: { x: 0, y: places[0].y - HALF, width, height: feet - places[0].y + HALF },
    };
  }
  const reach = Math.max(...ROUND.map(([x]) => x)) + BUBBLE + 3;
  // Over the four of them too, however small whoever is under it is.
  const above = Math.max(over, HIGHEST + 12);
  const slack = lowest - 2 - (above + HALF + SHINE);
  if (slack < 0 || reach > middle) {
    return null;
  }
  const feet = lowest - Math.floor(slack * 0.4);
  const incoming = { x: middle, y: feet - above };
  const places = ROUND.map(([x, up]): Spot => ({ x: middle + x, y: feet - up }));
  const from = { x: middle, y: feet - tall * 0.72 };
  const gap = above - over;
  const up = gap < 14 ? [] : [[0.32, 2.2], [0.72, 3.4]].map(([share, out]) => ({ x: middle, y: Math.round(feet - tall - 2 - gap * share), out }));
  const trail = places.flatMap(({ x, y }) => {
    const [across, down] = [x - from.x, y - from.y];
    const far = Math.hypot(across, down);
    // Out from beside them to just short of the bubble, the second bigger than the first.
    return [[HALF + 13, 2.2], [HALF + 5, 3.4]].map(([short, out]) => ({ x: Math.round(from.x + across * (1 - short / far)), y: Math.round(from.y + down * (1 - short / far)), out }));
  });
  const top = incoming.y - HALF - SHINE;
  return {
    unit, width, height, foot, stackedFoot, whole: ask.touch,
    stand: { x: middle, y: feet, tall },
    incoming,
    places,
    trail: [...trail, ...up],
    light: { x: middle - reach, y: top, width: reach * 2, height: feet + 6 - top },
  };
}

/** Where everything is, at the biggest whole pixel it all fits at. */
export function learnRoom(ask: LearnRoomAsk): LearnRoom {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    const room = fitted(ask, device / ask.ratio);
    if (room) {
      return room;
    }
  }
  // A window smaller than any the game is played in still gets somebody to ask.
  const room = fitted({ ...ask, width: 400, height: 225, touch: false }, 1);
  if (!room) {
    throw new Error('There is no room to learn a move at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 400, ask.height / 225)) };
}

/* --- Painting it ------------------------------------------------------------ */

const INK: Rgb = [34, 29, 30];
const CREAM: Rgb = [248, 247, 233];
const WHITE: Rgb = [255, 255, 255];
const GOLD: readonly Rgb[] = [[176, 120, 40], [240, 196, 84], [255, 236, 160]];

/** Each type's own colour, as its badge has it (`.px-type`). */
export const TYPE_INK: Readonly<Record<PokemonType, Rgb>> = {
  [PokemonType.Normal]: [168, 168, 120],
  [PokemonType.Fire]: [240, 128, 48],
  [PokemonType.Water]: [104, 144, 240],
  [PokemonType.Grass]: [120, 200, 80],
  [PokemonType.Electric]: [248, 208, 48],
  [PokemonType.Ice]: [152, 216, 216],
  [PokemonType.Fighting]: [192, 48, 40],
  [PokemonType.Ground]: [224, 192, 104],
  [PokemonType.Rock]: [184, 160, 56],
  [PokemonType.Flying]: [168, 144, 240],
  [PokemonType.Poison]: [160, 64, 160],
  [PokemonType.Bug]: [168, 184, 32],
  [PokemonType.Ghost]: [112, 88, 152],
  [PokemonType.Psychic]: [248, 88, 136],
  [PokemonType.Dragon]: [112, 56, 248],
  [PokemonType.Dark]: [112, 88, 72],
  [PokemonType.Steel]: [184, 184, 208],
};

const mixed = (one: Rgb, other: Rgb, share: number): Rgb => [0, 1, 2].map((at) => Math.round(one[at] + (other[at] - one[at]) * share)) as unknown as Rgb;

/** The ground, and what trails up from them to each thought: four bytes a pixel. */
export function paintLearnRoom(into: Uint8ClampedArray, room: LearnRoom, tile?: GroundTile): void {
  paintLitGround(into, room, tile);
  const put = putInto(into, room);
  for (const { x, y, out } of room.trail) {
    const reach = Math.ceil(out) + 1;
    for (let dy = -reach; dy <= reach; dy += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const far = Math.hypot(dx, dy);
        if (far <= out + 1) {
          put(x + dx, y + dy, far > out ? INK : CREAM);
        }
      }
    }
  }
}

/**
 * A thought: an ink rim, its own colour lit from the top left - a move's type,
 * here - and cream inside, with the light on the skin of it as on a soap
 * bubble's. `lit` is the one that is looked at, rimmed in gold.
 */
export function paintBubble(put: Put, hue: Rgb, lit: boolean, across = BUBBLE): void {
  const half = across / 2;
  const centre = (across - 1) / 2;
  for (let y = 0; y < across; y += 1) {
    for (let x = 0; x < across; x += 1) {
      const [dx, dy] = [x - centre, y - centre];
      const out = Math.hypot(dx, dy);
      if (out > half - 0.4) {
        continue;
      }
      // How much of the light, from the top left, this way out of the middle has.
      const facing = -(dx + dy) / (Math.max(out, 0.1) * Math.SQRT2);
      const deep = half - 0.4 - out;
      if (lit ? deep < 2 : deep < 1) {
        put(x, y, lit ? GOLD[facing > 0.5 ? 2 : facing < -0.5 ? 0 : 1] : INK);
      } else if (lit && deep < 3) {
        put(x, y, INK);
      } else if (deep < 4) {
        put(x, y, facing > 0.35 ? mixed(hue, WHITE, 0.4) : facing < -0.45 ? mixed(hue, INK, 0.3) : hue);
      } else if (deep > 5 && ((deep < 7.4 && facing > 0.9) || (deep < 6.4 && facing < -0.96))) {
        put(x, y, WHITE);
      } else {
        const share = Math.min(1, (out / (half - 4)) ** 3 * (0.62 - facing * 0.3));
        put(x, y, dithered(share, x, y) ? mixed(CREAM, hue, 0.38) : CREAM);
      }
    }
  }
}

/** How wide a picture of what shines out from behind a bubble this wide is. */
export const shineAcross = (bubble: number): number => bubble + SHINE * 2 + 4;
export const SHINES = shineAcross(BUBBLE);
/** What shines out from behind the new one: two pictures of it, side by side, a beat apart. */
export function paintShine(put: Put, bubble = BUBBLE): void {
  const across = shineAcross(bubble);
  const half = bubble / 2;
  const centre = (across - 1) / 2;
  for (let beat = 0; beat < 2; beat += 1) {
    for (let y = 0; y < across; y += 1) {
      for (let x = 0; x < across; x += 1) {
        const [dx, dy] = [x - centre, y - centre];
        const out = Math.hypot(dx, dy);
        const turn = ((Math.atan2(dy, dx) / (Math.PI * 2)) * 12 + 12 + beat / 2) % 1;
        // Out along twelve rays, each to a point.
        const point = half + SHINE + 1.5 - Math.abs(turn - 0.5) * 14;
        if (out > half - 1 && out < point) {
          put(x + beat * across, y, out < half + 2.5 ? GOLD[2] : GOLD[1]);
        }
      }
    }
  }
}

/** Boards, for a room at base, whose own floor is not to hand under a screen. */
export function floorboards(): GroundTile {
  const tile = new Uint8ClampedArray(GROUND_TILE * GROUND_TILE * 4);
  const boards: readonly Rgb[] = [[168, 116, 72], [152, 104, 64]];
  for (let y = 0; y < GROUND_TILE; y += 1) {
    for (let x = 0; x < GROUND_TILE; x += 1) {
      const board = y >> 3;
      const along = (x + board * 7) % GROUND_TILE;
      // Long boards with no joints in them: a joint every sixteen pixels is a wall of bricks.
      const grain = (y % 8 === 2 && along > 3 && along < 12) || (y % 8 === 5 && (along < 5 || along > 13));
      const ink = y % 8 === 7 ? [116, 76, 50] : y % 8 === 0 ? mixed(boards[board], WHITE, 0.14) : grain ? mixed(boards[board], INK, 0.1) : boards[board];
      tile.set([...ink, 255], (y * GROUND_TILE + x) * 4);
    }
  }
  return tile;
}
