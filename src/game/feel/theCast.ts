import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';

/**
 * Fishing was a float that was simply there, a row of dots, and a line saying
 * something was on the hook. No rod, no line, no splash, and nobody pulling.
 *
 * Now the rod goes back over your shoulder and forward, and the float flies out
 * on its line and lands in a ring of water. While you wait the line hangs
 * slack. Something noses at it. Then the float goes under, the line snaps
 * tight, the rod bends right over and whatever it is drags it from side to
 * side - and leaps clean out of the water, a dark shape against the splash,
 * before you know what it is.
 *
 * It is drawn inside the time a cast already took: the dots come when they did,
 * and the answer after the last of them. It is only nosed at when it is going to
 * bite, so "Not even a nibble..." is true. With less motion asked for the rod is
 * out, the line is on the water, and a bite is the rod bent and the float under.
 * Pure: `ui/TheCast.ts` draws it. `THE_CAST` false is the float by itself.
 */
export const THE_CAST: boolean = true;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Back over the shoulder until here, and forward until here, when it lets the float go. */
const BACK_MS = 260;
export const LETS_GO_MS = 350;
/** The float in the air, by how many tiles out it goes. */
const FLIGHT_MS = 200;
const FLIGHT_EACH_MS = 50;
/** How far out it is cast, where there is that much water. */
export const FARTHEST = 3;
const RING_MS = 620;
/** Something goes by under it, now and then. */
const LAPS_EVERY_MS = 1_500;
/** It is nosed at twice before it is taken. */
const NOSED_AT = [780, 420] as const;
const NOSE_MS = 170;
/** What is on the line first leaps this long after it bit, and every so often after. */
export const LEAPS_AFTER_MS = 460;
export const LEAPS_EVERY_MS = 1_900;
export const LEAP_MS = 620;
const LEAP_PX = 27;
const LEAPS_ACROSS_PX = 20;
const LEAP_TURNS = 55;
const DRAGS_PX = 9;
const DRAGS_MS = 950;
/** Wound in, with nothing on it. */
export const COMES_IN_MS = 260;

export interface Ring {
  /** How wide it has spread, 0 to 1. */
  readonly spread: number;
  /** Where along its drag it was made. */
  readonly aside: number;
}

export interface CastNow {
  /** -1 back over the shoulder, 0 out over the water. */
  readonly lean: number;
  /** 0 straight, 1 bent right over. */
  readonly bend: number;
  /** The float, `out` of its way from the rod's tip to where it lands and `up` in whole pixels off that way; null in the hand. */
  readonly float: { readonly out: number; readonly up: number; readonly aside: number; readonly isUnder: boolean } | null;
  /** How far the line hangs, in pixels. */
  readonly slack: number;
  readonly rings: readonly Ring[];
  /** Water thrown up, from where the float is. */
  readonly drops: readonly Point[];
  /** What is on the line, out of the water: which way it leaps, and how far through it is, 0 to 1. */
  readonly leap: { readonly way: 'left' | 'right'; readonly through: number; readonly aside: number } | null;
}

const held = (share: number): number => Math.max(0, Math.min(1, share));
const eased = (share: number): number => 1 - (1 - held(share)) ** 2;

/** When it lands, `far` tiles out. */
export function landsAt(far: number): number {
  return LETS_GO_MS + FLIGHT_MS + FLIGHT_EACH_MS * far;
}

const scattered = (index: number): number => {
  const roll = Math.sin((index + 1) * 127.1) * 43_758.5;
  return roll - Math.floor(roll);
};

/** A splash: drops up and out, and down again. */
function splash(ms: number, count: number, high: number): readonly Point[] {
  const share = ms / 380;
  if (share < 0 || share >= 1) {
    return [];
  }
  return Array.from({ length: count }, (_drop, index) => {
    // The same ones every time, and no two alike: evenly spread they went up as a neat little arch.
    const [across, strong] = [scattered(index), scattered(index + 40)];
    const way = ((index + across) / count) * 2 - 1;
    const rise = high * (0.35 + 0.65 * strong) * (1 - 0.35 * Math.abs(way));
    return { x: Math.round(way * (3 + 10 * share)), y: -Math.round(4 * rise * share * (1 - share)) };
  });
}

const ringOf = (ms: number, aside = 0): readonly Ring[] => (ms >= 0 && ms < RING_MS ? [{ spread: ms / RING_MS, aside }] : []);

/** `ms` into a cast `far` tiles out, that is answered at `endsAt`. */
export function castOut(ms: number, far: number, endsAt: number, bites: boolean, still = false): CastNow {
  const lands = landsAt(far);
  if (still) {
    return { lean: 0, bend: 0, float: { out: 1, up: 0, aside: 0, isUnder: false }, slack: 4, rings: [], drops: [], leap: null };
  }
  const forward = held((ms - BACK_MS) / (LETS_GO_MS - BACK_MS));
  const lean = ms < BACK_MS ? -eased(ms / BACK_MS) : -1 + forward;
  if (ms < LETS_GO_MS) {
    return { lean, bend: ms < BACK_MS ? 0 : 0.35 * (1 - forward), float: null, slack: 0, rings: [], drops: [], leap: null };
  }
  const flown = held((ms - LETS_GO_MS) / (lands - LETS_GO_MS));
  if (flown < 1) {
    return { lean: 0, bend: 0.3 * (1 - flown), float: { out: flown, up: -Math.round((9 + 5 * far) * 4 * flown * (1 - flown)), aside: 0, isUnder: false }, slack: 0, rings: [], drops: [], leap: null };
  }
  const since = ms - lands;
  const noses = bites ? NOSED_AT.map((before) => ms - (endsAt - before)).find((nosing) => nosing >= 0 && nosing < NOSE_MS + RING_MS) : undefined;
  const isNosed = noses !== undefined && noses < NOSE_MS;
  const lap = since % LAPS_EVERY_MS;
  return {
    lean: 0,
    bend: isNosed ? 0.18 : 0,
    // Up and down a pixel, as it always sat.
    float: { out: 1, up: isNosed ? 2 : Math.floor(since / 400) % 2, aside: 0, isUnder: false },
    slack: isNosed ? 1 : Math.round(3 * eased(since / 500)) + (Math.floor(since / 700) % 2),
    rings: noses !== undefined ? ringOf(noses) : ringOf(lap),
    drops: splash(since, 5, 7),
    leap: null,
  };
}

/** How far along it has dragged the line, and which way round. */
function dragged(ms: number): number {
  return Math.round(DRAGS_PX * Math.sin((ms / DRAGS_MS) * Math.PI * 2) * held(ms / 260));
}

/** `ms` since it bit, for as long as the line that says so is up. */
export function onTheHook(ms: number, still = false): CastNow {
  if (still) {
    return { lean: 0, bend: 1, float: { out: 1, up: 0, aside: 0, isUnder: true }, slack: 0, rings: [], drops: [], leap: null };
  }
  const aside = dragged(ms);
  const leaping = ms < LEAPS_AFTER_MS ? -1 : (ms - LEAPS_AFTER_MS) % LEAPS_EVERY_MS;
  const isOut = leaping >= 0 && leaping < LEAP_MS;
  const from = dragged(ms - Math.max(0, leaping));
  const share = leaping / LEAP_MS;
  // It is pulled over as it bites, gives while the thing is in the air, and shakes all the while.
  const strain = isOut ? 0.55 : 0.88;
  return {
    lean: 0,
    bend: held(strain * eased(ms / 130) + (Math.floor(ms / 60) % 2) * 0.12),
    float: { out: 1, up: 0, aside: isOut ? from : aside, isUnder: true },
    slack: 0,
    rings: [...ringOf(ms % 420, dragged(ms - (ms % 420))), ...ringOf((ms % 420) + 210, dragged(ms - (ms % 420) - 210))],
    drops: ms < LEAPS_AFTER_MS ? splash(ms, 7, 10) : isOut ? splash(leaping, 11, 20) : splash(leaping - LEAP_MS, 9, 13),
    // Every other one the other way.
    leap: isOut ? { way: Math.floor((ms - LEAPS_AFTER_MS) / LEAPS_EVERY_MS) % 2 === 0 ? 'left' : 'right', through: share, aside: from } : null,
  };
}

/** `ms` since nothing took it: the float back in to the hand, or null once it is. */
export function comesIn(ms: number): CastNow | null {
  const share = ms / COMES_IN_MS;
  return share >= 1 ? null : { lean: -0.25 * share, bend: 0.25 * (1 - share), float: { out: 1 - share, up: -Math.round(20 * share * (1 - share)), aside: 0, isUnder: false }, slack: 0, rings: ringOf(ms), drops: splash(ms, 3, 5), leap: null };
}

// -- the rod ----------------------------------------------------------------

/** A rod is a curve from the hands: where its middle is pulled to, and its tip. */
interface Held {
  readonly middle: Point;
  readonly tip: Point;
}
interface HeldFacing {
  /** From the top left of the tile they stand on. */
  readonly hands: Point;
  readonly back: Held;
  readonly out: Held;
  readonly bent: Held;
}

const TO_THE_RIGHT: HeldFacing = {
  hands: { x: 12, y: 8 },
  back: { middle: { x: -3, y: -11 }, tip: { x: -13, y: -15 } },
  out: { middle: { x: 6, y: -8 }, tip: { x: 13, y: -15 } },
  bent: { middle: { x: 9, y: -17 }, tip: { x: 18, y: -5 } },
};
const mirrored = ({ x, y }: Point): Point => ({ x: -x, y });
const flipped = ({ middle, tip }: Held): Held => ({ middle: mirrored(middle), tip: mirrored(tip) });

const HOLDING: Readonly<Record<Direction, HeldFacing>> = {
  right: TO_THE_RIGHT,
  left: { hands: { x: 3, y: 8 }, back: flipped(TO_THE_RIGHT.back), out: flipped(TO_THE_RIGHT.out), bent: flipped(TO_THE_RIGHT.bent) },
  // Their back to you, and the rod up past their head.
  up: { hands: { x: 12, y: 5 }, back: { middle: { x: 4, y: -4 }, tip: { x: 8, y: 5 } }, out: { middle: { x: 3, y: -9 }, tip: { x: 3, y: -19 } }, bent: { middle: { x: 9, y: -17 }, tip: { x: -3, y: -22 } } },
  // Out towards you, so it is short.
  down: { hands: { x: 4, y: 9 }, back: { middle: { x: -4, y: -8 }, tip: { x: -5, y: -17 } }, out: { middle: { x: -3, y: -3 }, tip: { x: -2, y: 5 } }, bent: { middle: { x: -8, y: 0 }, tip: { x: 2, y: 11 } } },
};

const between = (a: Point, b: Point, share: number): Point => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share });

/** The whole pixels of a curve, each once, in order. */
function curve(from: Point, middle: Point, to: Point): readonly Point[] {
  const steps = 2 * Math.ceil(Math.max(Math.abs(from.x - to.x), Math.abs(from.y - to.y), Math.abs(from.x - middle.x) + Math.abs(from.y - middle.y), 1));
  const pixels: Point[] = [];
  for (let step = 0; step <= steps; step += 1) {
    const share = step / steps;
    const on = between(between(from, middle, share), between(middle, to, share), share);
    const pixel = { x: Math.round(on.x), y: Math.round(on.y) };
    const last = pixels.at(-1);
    if (!last || last.x !== pixel.x || last.y !== pixel.y) {
      pixels.push(pixel);
    }
  }
  return pixels;
}

/** The rod's pixels from the hands to the tip, from the top left of the tile they stand on. */
export function rodAt(facing: Direction, lean: number, bend: number): readonly Point[] {
  const { hands, back, out, bent } = HOLDING[facing];
  const [from, to, share] = lean < 0 ? [out, back, -lean] : [out, bent, bend];
  const [middle, tip] = [between(from.middle, to.middle, share), between(from.tip, to.tip, share)];
  return curve(hands, { x: hands.x + middle.x, y: hands.y + middle.y }, { x: hands.x + tip.x, y: hands.y + tip.y });
}

/** The line's pixels from the rod's tip to the float, hanging `slack` pixels. */
export function lineAt(tip: Point, float: Point, slack: number): readonly Point[] {
  const middle = between(tip, float, 0.5);
  return curve(tip, { x: middle.x, y: middle.y + slack * 2 }, float);
}

/** Where the float is, from the same corner, cast from `tip` to `lands` and dragged along `facing`'s bank. */
export function floatAt(facing: Direction, tip: Point, lands: Point, float: NonNullable<CastNow['float']>): Point {
  const on = between(tip, lands, float.out);
  const by = along(facing, float.aside);
  return { x: Math.round(on.x + by.x), y: Math.round(on.y + float.up + by.y) };
}

/** `aside` pixels along the bank `facing` looks out from: up and down the screen when they look across it, and less of it. */
export function along(facing: Direction, aside: number): Point {
  return facing === 'left' || facing === 'right' ? { x: 0, y: Math.round(aside * 0.6) } : { x: aside, y: 0 };
}

export interface Leaping extends Point {
  /** How far round it is, in degrees: nose up as it comes out and nose down as it goes in. */
  readonly angle: number;
}

/** How many pixels of water there are round where it lands, each way. */
export type Room = Readonly<Record<Direction, number>>;
/** Open water, and a bank on that side. */
export const OPEN_WATER_PX = 16;
export const BANK_PX = 1;

export interface ComesDown {
  /** How many tiles out. */
  readonly far: number;
  readonly tile: GridPosition;
  readonly room: Room;
}

/** Where a float cast at `into`, the first of the water, comes down: as far out as there is water, up to `FARTHEST`. */
export function comesDown(into: GridPosition, facing: Direction, isWater: (tile: GridPosition) => boolean): ComesDown {
  const beyond = (from: GridPosition, way: Direction, by: number): GridPosition => ({ x: from.x + DIRECTION_DELTAS[way].x * by, y: from.y + DIRECTION_DELTAS[way].y * by });
  let far = 1;
  while (far < FARTHEST && isWater(beyond(into, facing, far))) {
    far += 1;
  }
  const tile = beyond(into, facing, far - 1);
  const roomTo = (way: Direction): number => (isWater(beyond(tile, way, 1)) ? OPEN_WATER_PX : BANK_PX);
  return { far, tile, room: { up: roomTo('up'), down: roomTo('down'), left: roomTo('left'), right: roomTo('right') } };
}

const kept = (at: number, back: number, on: number): number => Math.max(-back, Math.min(on, at));

/** The same, with nothing dragged up on to a bank. */
export function keptIn(now: CastNow, facing: Direction, room: Room): CastNow {
  const [back, on] = facing === 'left' || facing === 'right' ? [room.up, room.down] : [room.left, room.right];
  const keep = <T extends { readonly aside: number }>(each: T): T => ({ ...each, aside: kept(each.aside, back, on) });
  return { ...now, float: now.float && keep(now.float), rings: now.rings.map(keep), leap: now.leap && keep(now.leap) };
}

/** Where the middle of what has leapt is, over the water it came out of. Towards you it keeps low, or it would be over your own face. */
export function leapAt(facing: Direction, lands: Point, leap: NonNullable<CastNow['leap']>, room: Room): Leaping {
  const by = along(facing, leap.aside);
  const way = leap.way === 'right' ? 1 : -1;
  const high = facing === 'down' ? LEAP_PX * 0.55 : LEAP_PX;
  return {
    x: Math.round(lands.x + kept(by.x + way * (leap.through - 0.5) * LEAPS_ACROSS_PX, room.left, room.right)),
    y: Math.round(lands.y + by.y + 5 - high * 4 * leap.through * (1 - leap.through)),
    angle: Math.round(way * (leap.through * 2 - 1) * LEAP_TURNS),
  };
}
