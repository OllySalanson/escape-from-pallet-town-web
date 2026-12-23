import { dithered, scatter, stoneAt } from './arenaHall';
import { FINGERTIP, SAID, type Box } from './bagRoomArt';
import { inTheArch, paintKitRoom, type KitRoom } from './kitRoomArt';

/**
 * TEAM (Olly, 22 Dec 2026): the red bench by the gate to the pit, with whoever
 * is coming sat along it and the gold seat first, and the lawn in front of it
 * with everybody who is staying at home. Two places again, so there is one
 * thing to read: who is on the bench.
 *
 * `teamRoom` is where everybody stands on whatever screen it is asked to fill,
 * and `paintTeamRoom` paints it a game pixel to the pixel in the same stone,
 * light and gold as RESCUE and BAG (`kitRoomArt.ts`). Everybody in it is a
 * button of the screen's own, laid over it (`ui/teamView.ts`). Phaser-free.
 */

export interface TeamRoomAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels: nobody is drawn bigger than in the harbour. */
  readonly world: number;
  /** Played by finger: everybody is a fingertip across. */
  readonly touch: boolean;
  /** The most who could ever be at home at once: how big everything is drawn goes by them, so nothing is drawn again smaller as somebody goes home. */
  readonly others: number;
  /** How many the lawn is laid for now, where that is fewer: only how far apart its rows are goes by them. */
  readonly home?: number;
}

/** Where somebody stands: the middle of them, and the row their feet are on. */
export interface Stand {
  readonly x: number;
  readonly y: number;
  /** How far over their feet a press is still on them, and not on whoever is behind. */
  readonly tall: number;
}

/** How far under their feet a press is still on them. */
export const UNDERFOOT = 5;

/** Everything but `unit` is in game pixels. */
export interface TeamRoom {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  readonly width: number;
  readonly height: number;
  readonly rail: number;
  /** The row the wall meets the floor. */
  readonly wallFoot: number;
  /** The bench, or on an upright phone the two halves of it, one in front of the other: each is its cushions and its plank. */
  readonly benches: readonly Box[];
  /** One place on the bench across. */
  readonly seat: number;
  /** The six of them, the gold one first. */
  readonly seats: readonly Stand[];
  /** The gate to the pit, where there is room for it. */
  readonly gate: { readonly middle: number; readonly half: number; readonly top: number; readonly spring: number } | null;
  readonly lawn: Box;
  /** One place on the lawn across, and how many there are along it and down it. */
  readonly pitch: number;
  readonly columns: number;
  readonly rows: number;
  /** It has every row there is room for, and could still have more at home than places. */
  readonly crowded: boolean;
  /** Every place on the lawn, the back row first. */
  readonly places: readonly Stand[];
  /** What is said along the foot. */
  readonly foot: Box;
  /** The foot's buttons stand under its words rather than beside them. */
  readonly stackedFoot: boolean;
}

export const SEATS = 6;
const RAIL = 4;
const EDGE = 5;
/** A cushion from its back edge to the plank it lies on, that plank, and the legs under it. */
const CUSHION = 13;
const PLANK = 4;
const LEGS = 9;
/** How far onto the cushion their feet are. */
const FEET_IN = 5;
const LEAST_SEAT = 46;
/** The gate and the wall either side of it. */
const GATE = 70;
/** The room over a row's feet for the ones standing on it, and for a row with another in front: roomy first, then close. */
const HEADROOM = [
  { bench: 62, second: 60, row: 50, lawn: 44 },
  { bench: 58, second: 52, row: 48, lawn: 44 },
  { bench: 50, second: 44, row: 46, lawn: 44 },
];
/**
 * Before anything is drawn smaller than it is on BAG and RESCUE they stand
 * close, as a crowd does: the back row up against the bench and the front row
 * over its feet (`lawn` is how far onto the grass the back row stands).
 */
const CLOSE: Headroom = { bench: 50, second: 44, row: 33, lawn: 30 };
type Headroom = (typeof HEADROOM)[number];

/** A lawn with people stood about on it: one place across, how many along and down, and each of them. */
export type LawnGrid = Pick<TeamRoom, 'pitch' | 'columns' | 'rows' | 'crowded' | 'places'>;

export interface LawnAsk {
  readonly width: number;
  readonly touch: boolean;
  /** A fingertip, in game pixels. */
  readonly tip: number;
  /** Where the back row has its feet, and where the front row does. */
  readonly furthest: number;
  readonly nearest: number;
  readonly others: number;
  readonly home?: number;
}

/** Everybody's place on a lawn, or nothing where there is no room for one row. TEAM's, and the one THE DAY-CARE's fence stands on. */
export function lawnGrid({ width, touch, tip, furthest, nearest, others, home }: LawnAsk, head: Pick<Headroom, 'row' | 'lawn'>): LawnGrid | null {
  const columns = Math.max(3, Math.floor((width - 14) / (touch ? Math.max(41, tip + 4) : 47)));
  const pitch = Math.min(56, Math.floor((width - 14) / columns));
  if (nearest < furthest) {
    return null;
  }
  // A row is a fingertip deep, and nobody stands further off their place than that leaves.
  const most = 1 + Math.floor((nearest - furthest) / Math.max(head.row, touch ? tip + 6 : 0));
  const rows = Math.min(most, Math.max(1, Math.ceil((home ?? others) / columns)));
  const apart = rows > 1 ? Math.min(62, Math.floor((nearest - furthest) / (rows - 1))) : 0;
  // What room is left over is shared behind them and in front of them.
  const back = furthest + Math.round((nearest - furthest - apart * (rows - 1)) * 0.6);
  const lawnLeft = Math.round((width - columns * pitch) / 2);
  const places = Array.from({ length: columns * rows }, (_, at) => {
    const column = at % columns;
    const row = Math.floor(at / columns);
    // Nobody lines up to be looked at: each stands a little off their place, and
    // whoever is at either end a little in from it, or a wide one goes off the glass.
    const end = column === 0 ? 2 : column === columns - 1 ? -2 : 0;
    return {
      x: lawnLeft + Math.round(pitch * (column + 0.5)) + (end || Math.round((scatter(column + 3, row + 11) - 0.5) * 4)),
      y: back + row * apart + Math.round((scatter(column * 7 + 1, row + 5) - 0.5) * 6),
      tall: Math.min(52, row === 0 ? head.lawn + 6 : apart - UNDERFOOT - 6),
    };
  });
  return { pitch, columns, rows, crowded: rows === most && others > columns * rows, places };
}

function fitted(ask: TeamRoomAsk, unit: number, head: Headroom): TeamRoom | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const tip = ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) : 17;
  const stackedFoot = ask.touch && width < 260;
  const over = ask.touch ? Math.max(tip, 22) + 6 : 31;
  // BAG's own foot, so the one press for them is where it is there.
  const said = stackedFoot ? SAID.over + tip + 3 : Math.max(SAID.beside, ask.touch ? tip : 0);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const floor = foot.y - 4;

  const along = width - EDGE * 2;
  const halves = along >= SEATS * LEAST_SEAT ? 1 : 2;
  const gated = halves === 1 && along - GATE >= SEATS * LEAST_SEAT;
  const each = SEATS / halves;
  const seat = Math.min(56, Math.floor((along - (gated ? GATE : 0)) / each));
  if (seat < (halves === 1 ? LEAST_SEAT : 44)) {
    return null;
  }
  const benchWide = seat * each;
  const benchLeft = gated ? EDGE + Math.max(0, Math.round((along - GATE - benchWide) / 2)) : Math.round((width - benchWide) / 2);
  const first = over + head.bench;
  const benches: Box[] = [];
  const seats: Stand[] = [];
  for (let half = 0; half < halves; half += 1) {
    const feet = first + half * (head.second + CUSHION + PLANK - FEET_IN);
    benches.push({ x: benchLeft, y: feet - FEET_IN, width: benchWide, height: CUSHION + PLANK });
    for (let at = 0; at < each; at += 1) {
      seats.push({ x: benchLeft + Math.round(seat * (at + 0.5)), y: feet, tall: Math.min(56, half === 0 ? head.bench - 4 : head.second + 6) });
    }
  }
  const last = benches[benches.length - 1];
  const wallFoot = last.y + last.height + 3;
  const lawnTop = last.y + last.height + LEGS + 2;

  const grid = lawnGrid({ width, touch: ask.touch, tip, furthest: lawnTop + head.lawn, nearest: floor - 7, others: ask.others, home: ask.home }, head);
  if (!grid) {
    return null;
  }
  const half = 25;
  const top = Math.max(over + 2, wallFoot - 84);
  return {
    unit,
    width,
    height,
    rail: RAIL,
    wallFoot,
    benches,
    seat,
    seats,
    gate: gated ? { middle: Math.round((benchLeft + benchWide + width) / 2), half, top, spring: top + half } : null,
    lawn: { x: 0, y: lawnTop, width, height: floor - lawnTop },
    ...grid,
    foot,
    stackedFoot,
  };
}

/**
 * Where everybody stands: at the biggest whole pixel with a row of the lawn to
 * show, or two of them on an upright phone, whose rows are shorter.
 */
export function teamRoom(ask: TeamRoomAsk): TeamRoom {
  const all: TeamRoomAsk = { ...ask, home: ask.others };
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  const wants = (room: TeamRoom, rows: number): boolean => room.rows >= Math.min(rows, Math.ceil(ask.others / room.columns));
  for (const rows of [ask.touch && ask.height > ask.width ? 2 : 1, 1]) {
    for (let device = most; device >= 1; device -= 1) {
      // Everybody it can show at once, and as roomy as that leaves it.
      const unit = device / ask.ratio;
      const best = HEADROOM.map((head) => ({ head, room: fitted(all, unit, head) })).reduce((one, other) => ((other.room?.rows ?? 0) > (one.room?.rows ?? 0) ? other : one));
      const close = { head: CLOSE, room: fitted(all, unit, CLOSE) };
      const stood = [best, close].find(({ room }) => room && wants(room, rows));
      if (stood?.room) {
        return fitted(ask, unit, stood.head) ?? stood.room;
      }
    }
  }
  // A window smaller than any the game is played in still gets a room rather than nothing.
  const room = fitted({ ...ask, width: 400, height: 240, touch: false }, 1, HEADROOM[0]);
  if (!room) {
    throw new Error('The team has no room at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 400, ask.height / 240)) };
}

/* --- Painting it ------------------------------------------------------------ */

type Rgb = readonly [number, number, number];
type Put = (x: number, y: number, ink: Rgb) => void;

const OUTLINE: Rgb = [24, 16, 24];
const RED: readonly Rgb[] = [[88, 8, 24], [128, 16, 32], [168, 32, 40], [208, 56, 56], [240, 112, 96]];
const GILT: readonly Rgb[] = [[104, 64, 16], [152, 96, 24], [208, 144, 32], [248, 200, 64], [248, 232, 152]];
const WOOD: readonly Rgb[] = [[64, 40, 32], [104, 64, 40], [144, 92, 52], [184, 128, 72], [216, 168, 104]];
const CREAM: readonly Rgb[] = [[136, 104, 72], [208, 184, 136], [240, 224, 176]];
const TURF: readonly Rgb[] = [[24, 64, 48], [40, 96, 56], [64, 128, 64], [88, 160, 72], [120, 192, 88], [160, 216, 112]];
const SOIL: Rgb = [64, 44, 36];
const IRON: Rgb = [48, 48, 64];
const IRON_LIT: Rgb = [112, 112, 136];
/** Down the way to the pit: dark at the crown and the arena's own light at the end of it. */
const WAY: readonly Rgb[] = [[16, 12, 24], [32, 20, 32], [64, 32, 36], [112, 56, 40], [176, 96, 48], [232, 160, 72], [248, 216, 128]];
const PETALS: readonly Rgb[] = [[248, 248, 240], [248, 216, 96], [240, 152, 168]];

/** A colour between two of a ramp's, dithered to it. */
function on(ramp: readonly Rgb[], level: number, x: number, y: number): Rgb {
  const clamped = Math.max(0, Math.min(ramp.length - 1, level));
  const whole = Math.floor(clamped);
  return ramp[Math.min(ramp.length - 1, dithered(clamped - whole, x, y) ? whole + 1 : whole)];
}

function wallOf(room: TeamRoom): KitRoom {
  const { width, height, gate, benches } = room;
  const middle = gate?.middle ?? Math.round(width / 2);
  const over = benches.map((bench) => ({ x: Math.round(bench.x + bench.width / 2), y: bench.y - 26 }));
  const wide = benches[0].width > 240 ? [-1, 1].map((side) => ({ x: over[0].x + side * Math.round(benches[0].width * 0.3), y: over[0].y })) : over;
  return {
    width,
    height,
    middle,
    wallFoot: room.wallFoot,
    stood: room.wallFoot + 20,
    front: room.wallFoot + 40,
    arch: gate ? { half: gate.half, top: gate.top, spring: gate.spring } : { half: 0, top: 0, spring: 0 },
    rail: room.rail,
    torches: [],
    glows: wide,
    drapes: [],
    runner: false,
  };
}

export function paintTeamRoom(into: Uint8ClampedArray, room: TeamRoom): void {
  const { width, height } = room;
  const put: Put = (x, y, [r, g, b]) => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return;
    }
    const at = (y * width + x) * 4;
    into[at] = r;
    into[at + 1] = g;
    into[at + 2] = b;
    into[at + 3] = 255;
  };
  const wall = wallOf(room);
  if (room.gate) {
    paintWayDown(room.gate, room.wallFoot, wall, put);
  }
  paintKitRoom(into, wall);
  paintLawn(room, put);
  for (const [half, bench] of room.benches.entries()) {
    shadeUnder(into, room, bench);
    paintBench(room, bench, half === 0, half === room.benches.length - 1, put);
  }
}

/** Through the gate: the way down to the pit, its light at the foot, and the portcullis drawn up out of the way. */
export function paintWayDown(gate: NonNullable<TeamRoom['gate']>, wallFoot: number, wall: KitRoom, put: Put): void {
  const deep = wallFoot - gate.top;
  for (let y = gate.top; y < wallFoot; y += 1) {
    for (let x = gate.middle - gate.half; x < gate.middle + gate.half; x += 1) {
      if (!inTheArch(wall, x, y)) {
        continue;
      }
      const across = (x + 0.5 - gate.middle) / gate.half;
      const down = (y - gate.top) / deep;
      // The mouth at the far end is a smaller arch, and the way to it narrows and catches its light.
      const mouth = Math.hypot(across / 0.44, Math.max(0, 0.62 - down) / 0.24);
      const inMouth = mouth < 1 && down < 0.86;
      const ground = down >= 0.86 - Math.max(0, Math.abs(across) - 0.44) * -0.24;
      const level = inMouth
        ? 5.9 - mouth * 0.7
        : ground
          ? 4.6 - Math.abs(across) * 1.8 - (down - 0.86) * 3
          : 3.5 - (mouth - 1) * 1.5 - Math.abs(across) * 0.9;
      const course = Math.floor(y / 9);
      const joint = !inMouth && !ground && (y % 9 === 8 || (x + course * 7) % 15 === 14);
      put(x, y, on(WAY, level - (joint ? 0.7 : 0), x, y));
    }
  }
  // Its teeth hang in the crown.
  const teeth = gate.top + 13;
  for (let x = gate.middle - gate.half; x < gate.middle + gate.half; x += 1) {
    const bar = (((x - gate.middle) % 9) + 9) % 9;
    for (let y = gate.top; y < teeth + 5; y += 1) {
      if (!inTheArch(wall, x, y)) {
        continue;
      }
      const point = y >= teeth ? bar === 1 && y < teeth + 4 : bar < 3;
      const cross = y >= teeth - 5 && y < teeth - 2;
      if (point || cross) {
        put(x, y, (cross && !point ? y === teeth - 5 : bar === 0) ? IRON_LIT : bar === 2 || y === teeth - 3 ? OUTLINE : IRON);
      }
    }
  }
}

/** The lawn, kerbed in the hall's stone: mown in stripes, lit where the bench is, tufts and a few flowers in it. */
export function paintLawn(room: Pick<TeamRoom, 'lawn' | 'width'>, put: Put): void {
  const { lawn, width } = room;
  const foot = lawn.y + lawn.height;
  for (let y = lawn.y - 3; y < foot + 4; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (y < lawn.y) {
        const joint = (x + 11) % 29 === 0;
        put(x, y, y === lawn.y - 1 ? OUTLINE : joint ? stoneAt(2, x, y) : stoneAt(y === lawn.y - 3 ? 7.4 : 5.6, x, y));
        continue;
      }
      if (y >= foot) {
        const down = y - foot;
        put(x, y, down === 0 ? TURF[0] : down === 3 ? OUTLINE : dithered(0.4, x, y) ? SOIL : [48, 32, 32]);
        continue;
      }
      const across = Math.abs(x + 0.5 - width / 2) / (width / 2);
      const down = (y - lawn.y) / lawn.height;
      const stripe = Math.floor((x + (y - lawn.y) * 0.22 * (x < width / 2 ? -1 : 1)) / 22) % 2 === 0 ? 0.32 : -0.12;
      const shade = Math.max(0, 1 - (y - lawn.y) / 5) * 1.3;
      const light = 3.25 - across * across * 1.1 - Math.abs(down - 0.45) * 0.7 + stripe - shade;
      put(x, y, on(TURF, light + (scatter(x, y) - 0.5) * 0.35, x, y));
    }
  }
  // Tufts: three blades and the shade at their foot.
  const tufts = Math.round((width * lawn.height) / 420);
  for (let at = 0; at < tufts; at += 1) {
    const x = Math.floor(scatter(at, 71) * (width - 8)) + 4;
    const y = lawn.y + 6 + Math.floor(scatter(at, 72) * (lawn.height - 9));
    const flower = scatter(at, 73) > 0.84;
    if (flower) {
      const petal = PETALS[Math.floor(scatter(at, 74) * PETALS.length)];
      put(x, y - 1, petal);
      put(x - 1, y, petal);
      put(x + 1, y, petal);
      put(x, y + 1, petal);
      put(x, y, petal === PETALS[1] ? [208, 136, 48] : PETALS[1]);
      put(x, y + 2, TURF[1]);
      continue;
    }
    for (const [dx, tall] of [[-2, 2], [0, 4], [2, 3]] as const) {
      for (let up = 0; up < tall; up += 1) {
        put(x + dx, y - up, up === tall - 1 ? TURF[5] : TURF[4]);
      }
      put(x + dx, y + 1, TURF[1]);
    }
  }
}

/** The bench stands clear of the wall, and what it stands over is darker for it. */
function shadeUnder(into: Uint8ClampedArray, { width, height }: TeamRoom, bench: Box): void {
  for (let y = bench.y - 6; y < bench.y + bench.height + LEGS + 1; y += 1) {
    for (let x = bench.x + 1; x < bench.x + bench.width + 5; x += 1) {
      const under = y >= bench.y + bench.height;
      if (x < 0 || y < 0 || x >= width || y >= height || !dithered(under ? 0.85 : 0.6, x, y)) {
        continue;
      }
      const at = (y * width + x) * 4;
      into[at] *= 0.45;
      into[at + 1] *= 0.42;
      into[at + 2] *= 0.5;
    }
  }
}

/** The bench: cushions side by side, the first of the first half in gold, on a pale plank on turned legs. */
function paintBench({ seat }: TeamRoom, bench: Box, first: boolean, near: boolean, put: Put): void {
  const plank = bench.y + CUSHION;
  const right = bench.x + bench.width;
  // Its low back, behind whoever is on it.
  for (let y = bench.y - 9; y < bench.y; y += 1) {
    for (let x = bench.x + 2; x < right - 2; x += 1) {
      const down = y - (bench.y - 9);
      const from = Math.min(x - (bench.x + 2), right - 3 - x);
      const gold = first && x < bench.x + seat;
      const button = (x - bench.x) % 14 === 7 && down === 5;
      const ink = down === 0 || from === 0 ? OUTLINE : down < 3 ? on(WOOD, down === 1 ? 3.8 : 1.6, x, y) : button ? OUTLINE : on(gold ? GILT : RED, 1.1 + (down === 3 ? -0.6 : 0) + ((x - bench.x) % 14 < 7 ? 0.35 : 0), x, y);
      put(x, y, ink);
    }
  }
  for (let y = bench.y; y < plank; y += 1) {
    for (let x = bench.x; x < right; x += 1) {
      const place = Math.floor((x - bench.x) / seat);
      const own = x - bench.x - place * seat;
      const down = y - bench.y;
      const edge = Math.min(own, seat - 1 - own);
      if (edge === 0 && (down < 2 || down === CUSHION - 1)) {
        continue;
      }
      const ramp = first && place === 0 ? GILT : RED;
      if (edge === 0 || down === 0 || down === CUSHION - 1) {
        put(x, y, OUTLINE);
        continue;
      }
      // The top of it, dented where somebody sits, over its front with a piped edge between.
      const top = down < 8;
      const dent = Math.hypot((own + 0.5 - seat / 2) / 15, (down - FEET_IN + 0.5) / 2.9);
      let level = top ? 3.1 - Math.abs(own / seat - 0.4) * 0.9 : 1.9 - (down - 8) * 0.25;
      level += edge < 3 ? -0.5 : 0;
      level += down === 1 ? 0.7 : 0;
      level = down === 8 ? 3.9 : level;
      level = dent < 1 && top ? 1.1 : dent < 1.22 && top && down > FEET_IN ? 4 : level;
      put(x, y, on(ramp, level, x, y));
    }
  }
  for (let y = plank; y < plank + PLANK; y += 1) {
    for (let x = bench.x - 2; x < right + 2; x += 1) {
      const end = x === bench.x - 2 || x === right + 1;
      put(x, y, end || y === plank + PLANK - 1 ? OUTLINE : on(CREAM, y === plank ? 0.4 : y === plank + 1 ? 2 : 1.1, x, y));
    }
  }
  const legs = near ? LEGS : LEGS - 2;
  const stands = bench.width > 240 ? [0.03, 0.34, 0.66, 0.97] : [0.06, 0.94];
  for (const share of stands) {
    const middle = Math.round(bench.x + bench.width * share);
    for (let y = plank + PLANK; y < plank + PLANK + legs; y += 1) {
      const waist = y - plank - PLANK === 3 ? 1 : 0;
      for (let x = middle - 5 + waist; x < middle + 5 - waist; x += 1) {
        const from = x - (middle - 5 + waist);
        const edge = from === 0 || x === middle + 4 - waist || y === plank + PLANK + legs - 1;
        put(x, y, edge ? OUTLINE : on(WOOD, 3.4 - from * 0.32, x, y));
      }
    }
  }
}
