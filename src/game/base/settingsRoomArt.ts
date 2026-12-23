import { paintLitGround, shadeUnder, type GroundTile, type LitGround, type Put, type Rgb } from './roomGround';
import { FINGERTIP, type Box, type Feet } from './roomMeasures';

/**
 * SETTINGS (Olly, 22 Dec 2026: "a place with somebody in it"): the things in the
 * room you change are what you change. A radio plays or it does not, the telly's
 * picture fills it or it does not, a house has its name over it or it has not,
 * and your partner dances to the radio for as long as it is on. It was a page of
 * rows with ON at the end of each.
 *
 * `settingsRoom` is where everything stands and `paintThing` is each of them, a
 * game pixel to the pixel; they are buttons laid over the ground
 * (`ui/settingsRoom.ts`). Phaser-free.
 */

export type SettingsThing = 'names' | 'music' | 'screen' | 'rumble' | 'sound' | 'feedback';

export interface SettingsRoomAsk {
  /** The room there is, in CSS pixels. */
  readonly width: number;
  readonly height: number;
  /** Device pixels to a CSS pixel, so a game pixel is a whole number of them. */
  readonly ratio: number;
  /** How big the game draws one of its pixels, in CSS pixels. */
  readonly world: number;
  readonly touch: boolean;
  /** What there is to change here. */
  readonly things: readonly SettingsThing[];
}

/** Everything but `unit` is in game pixels. */
export interface SettingsRoom extends LitGround {
  /** One game pixel, in CSS pixels. */
  readonly unit: number;
  /** Where each of them stands, in the order they are asked for. */
  readonly places: readonly { readonly thing: SettingsThing; readonly at: Feet }[];
  readonly you: Feet;
  readonly partner: Feet;
  readonly foot: Box;
  readonly stackedFoot: boolean;
}

/** Side by side on a wide screen, the radio as near the middle as it comes: the outer ones are nearer us. */
const ABREAST: readonly SettingsThing[] = ['rumble', 'names', 'music', 'sound', 'screen', 'feedback'];
const APART = 50;
/** On a tall one those furthest off stand behind, clear of the notes that come up off the radio. */
const BEHIND: readonly SettingsThing[] = ['names', 'music', 'screen'];
const FRONT: readonly SettingsThing[] = ['rumble', 'sound', 'feedback'];
const FRONT_APART = 60;
const BACK_ROWS: readonly number[] = [76, 70, 64, 58];
/** You and your partner, in front of them all with your backs to us. */
const YOU_FRONT = { wide: 38, tall: 46 } as const;
/** From the ground a thing stands on to the top of the highest there is over one: the notes. */
const OVER = 54;
const EDGE = 5;
/** One line, and its switch. */
const SAID_ONCE = 28;

const row = (things: readonly SettingsThing[], apart: number, curve: number, back = 0): { thing: SettingsThing; at: Feet }[] =>
  things.map((thing, index) => {
    const out = index - (things.length - 1) / 2;
    return { thing, at: { x: Math.round(out * apart), y: Math.round(out * out * curve) - back } };
  });

function stood(things: readonly SettingsThing[], tall: boolean, back: number): { thing: SettingsThing; at: Feet }[] {
  const here = (some: readonly SettingsThing[]): SettingsThing[] => some.filter((thing) => things.includes(thing));
  if (!tall) {
    return row(here(ABREAST), APART, 3.5);
  }
  const [behind, front] = [here(BEHIND), here(FRONT)];
  // Three or fewer are one row, with the radio in the middle of it.
  return things.length <= 3
    ? row(here(ABREAST), FRONT_APART, 8)
    : [...row(behind, behind.length === 2 ? 88 : FRONT_APART, 4, back), ...row(front, FRONT_APART, 8)];
}

function fitted(ask: SettingsRoomAsk, unit: number): SettingsRoom | null {
  const width = Math.floor(ask.width / unit / 2) * 2;
  const height = Math.floor(ask.height / unit);
  const stackedFoot = ask.touch && width < 260;
  const said = Math.max(SAID_ONCE, ask.touch ? Math.ceil(FINGERTIP / unit - 0.01) + 4 : 0);
  const foot: Box = { x: EDGE, y: height - said - 3, width: width - EDGE * 2, height: said };
  const front = stackedFoot ? YOU_FRONT.tall : YOU_FRONT.wide;
  const bottom = front + 4;
  const topOf = (places: ReturnType<typeof stood>): number => Math.min(...places.map(({ thing, at }) => at.y - (thing === 'sound' ? OVER : PICTURES[thing].tall)));
  const slackOf = (places: ReturnType<typeof stood>): number => foot.y - 4 - (bottom - topOf(places)) - 2;
  const places = BACK_ROWS.map((back) => stood(ask.things, stackedFoot, back)).find((each) => slackOf(each) >= 0);
  const reach = Math.max(...(places ?? []).map(({ at }) => Math.abs(at.x) + 16));
  if (!places || reach > width / 2) {
    return null;
  }
  const middle = width / 2;
  const ground = 2 + Math.floor(slackOf(places) / 2) - topOf(places);
  const on = ({ x, y }: Feet): Feet => ({ x: middle + x, y: ground + y });
  const lit = Math.max(96, reach + 30);
  return {
    unit, width, height, foot, stackedFoot, whole: ask.touch,
    places: places.map(({ thing, at }) => ({ thing, at: on(at) })),
    you: on({ x: -11, y: front }),
    partner: on({ x: 14, y: front }),
    light: { x: middle - lit, y: ground + topOf(places) + 2, width: lit * 2, height: bottom - topOf(places) },
  };
}

/** Where everything stands, at the biggest whole pixel it all fits at. */
export function settingsRoom(ask: SettingsRoomAsk): SettingsRoom {
  const most = Math.max(1, Math.round((ask.touch ? Math.ceil(2 * ask.ratio - 0.01) / ask.ratio : Math.max(1, ask.world)) * ask.ratio));
  for (let device = most; device >= 1; device -= 1) {
    const room = fitted(ask, device / ask.ratio);
    if (room) {
      return room;
    }
  }
  // A window smaller than any the game is played in still has all of it.
  const room = fitted({ ...ask, width: 480, height: 270, touch: false }, 1);
  if (!room) {
    throw new Error('There is no room for the settings at any size.');
  }
  return { ...room, unit: Math.max(0.25, Math.min(ask.width / 480, ask.height / 270)) };
}

/** The ground, and the shade under everything on it: four bytes a pixel. */
export function paintSettingsRoom(into: Uint8ClampedArray, room: SettingsRoom, tile: GroundTile | undefined, who: { readonly you: boolean; readonly partner: boolean }): void {
  paintLitGround(into, room, tile);
  room.places.forEach(({ thing, at }) => shadeUnder(into, room, at, SHADES[thing]));
  if (who.you) {
    shadeUnder(into, room, who.partner ? room.you : { ...room.you, x: room.width / 2 }, 7);
  }
  if (who.partner) {
    shadeUnder(into, room, room.partner, 8);
  }
}

/* --- Each of them ------------------------------------------------------------ */

/** How a thing is just now. */
export interface ThingLook {
  readonly on: boolean;
  /** How far up it is, for the one that is turned up and down. */
  readonly level?: number;
  /** Beats since it was last changed, and since the screen came up; still, both are as if long ago. */
  readonly since: number;
  readonly beat: number;
  /** The cursor is on it. */
  readonly looked: boolean;
}

/** How long a beat is, in milliseconds. */
export const BEAT_MS = 110;
/** So long after anything changed that it has settled. */
export const SETTLED = 99;

/** The picture each is painted in: its middle is over where it stands, and its last row but one is on the ground, with the one under it for the gold round it. */
export const PICTURES: Readonly<Record<SettingsThing, { readonly wide: number; readonly tall: number }>> = {
  names: { wide: 34, tall: 37 },
  music: { wide: 30, tall: 34 },
  screen: { wide: 34, tall: 32 },
  rumble: { wide: 36, tall: 20 },
  sound: { wide: 62, tall: 60 },
  feedback: { wide: 20, tall: 34 },
};
/** How much of each a hand can be on, up from the ground: the notes over the radio are not the radio. */
export const HELD_BY: Readonly<Record<SettingsThing, { readonly wide: number; readonly tall: number }>> = {
  names: { wide: 32, tall: 34 },
  music: { wide: 28, tall: 31 },
  screen: { wide: 32, tall: 29 },
  rumble: { wide: 32, tall: 18 },
  sound: { wide: 30, tall: 27 },
  feedback: { wide: 18, tall: 29 },
};
const SHADES: Readonly<Record<SettingsThing, number>> = { names: 14, music: 12, screen: 14, rumble: 12, sound: 14, feedback: 8 };

const INK: Rgb = [38, 32, 40];
const WHITE: Rgb = [250, 248, 240];
const GOLD: Rgb = [240, 196, 84];
const RED: Rgb = [214, 60, 56];
const WOOD: Rgb = [184, 112, 64];
const SKY: Rgb = [136, 200, 240];

const mixed = (a: Rgb, b: Rgb, share: number): Rgb => [0, 1, 2].map((at) => Math.round(a[at] + (b[at] - a[at]) * share)) as unknown as Rgb;

function filled(put: Put, x: number, y: number, wide: number, tall: number, ink: Rgb): void {
  for (let down = 0; down < tall; down += 1) {
    for (let across = 0; across < wide; across += 1) {
      put(x + across, y + down, ink);
    }
  }
}

/** A box with its corners off: ink round it, lit along the top and down the left, dark along the foot. */
function box(put: Put, x: number, y: number, wide: number, tall: number, ink: Rgb): void {
  for (let j = 0; j < tall; j += 1) {
    for (let i = 0; i < wide; i += 1) {
      const [side, end] = [i === 0 || i === wide - 1, j === 0 || j === tall - 1];
      if (!(side && end)) {
        put(x + i, y + j, side || end ? INK : j === 1 ? mixed(ink, WHITE, 0.45) : i === 1 ? mixed(ink, WHITE, 0.22) : j === tall - 2 ? mixed(ink, INK, 0.38) : i === wide - 2 ? mixed(ink, INK, 0.2) : ink);
      }
    }
  }
}

function disc(put: Put, cx: number, cy: number, far: number, ink: (dx: number, dy: number, out: number) => Rgb): void {
  for (let y = Math.floor(cy - far); y <= cy + far; y += 1) {
    for (let x = Math.floor(cx - far); x <= cx + far; x += 1) {
      const out = Math.hypot(x - cx, y - cy);
      if (out <= far) {
        put(x, y, ink(x - cx, y - cy, out));
      }
    }
  }
}

function lettered(put: Put, x: number, y: number, rows: readonly string[], ink: Rgb): void {
  rows.forEach((line, down) => [...line].forEach((each, across) => each === '#' && put(x + across, y + down, ink)));
}

const NOTES: readonly (readonly string[])[] = [
  ['.######', '.######', '.#....#', '.#....#', '##...##', '##...##'],
  ['..##..', '..#.#.', '..#..#', '..#...', '###...', '###...'],
];

/** One of the notes coming up off the radio, on white so it is read on any ground. */
function note(put: Put, x: number, y: number, which: number): void {
  const rows = NOTES[which];
  for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    lettered(put, x + i, y + j, rows, WHITE);
  }
  lettered(put, x, y, rows, INK);
}

/** How far up its notes go, a beat at a time, and round again; the second is half way behind the first. */
const RISE = 14;

/** 28 across and 26 down, in the middle of its picture with the notes over it. */
function radio(put: Put, { on, since, beat }: ThingLook): void {
  const [x, y] = [17, 34];
  // Its aerial goes up as it comes on, and is laid along it when it is off.
  const up = Math.min(9, on ? 3 + since * 3 : 9 - since * 3);
  if (up > 0 && (on || since < 3)) {
    for (let i = 0; i < up; i += 1) {
      put(x + 20 + (i >> 1), y + 8 - i, i === up - 1 ? RED : INK);
      put(x + 21 + (i >> 1), y + 8 - i, i === up - 1 ? RED : INK);
    }
  } else {
    filled(put, x + 14, y + 8, 11, 1, INK);
    put(x + 25, y + 8, RED);
  }
  // The handle, the case, and its feet.
  filled(put, x + 6, y + 6, 9, 1, INK);
  for (const side of [5, 15]) {
    filled(put, x + side, y + 7, 1, 2, INK);
  }
  box(put, x, y + 9, 28, 15, WOOD);
  filled(put, x + 3, y + 24, 4, 1, INK);
  filled(put, x + 21, y + 24, 4, 1, INK);
  // What it sounds out of, swelling on the beat.
  const swell = on && beat % 4 < 2 ? 5.5 : 4.9;
  disc(put, x + 8, y + 16, 5.9, (dx, dy, out) => (out > swell ? INK : out < 1.6 ? [60, 50, 56] : (dx + dy) % 2 === 0 ? [104, 84, 76] : [222, 198, 156]));
  // Its dial, lit, with the needle on it, and two knobs.
  filled(put, x + 16, y + 11, 10, 5, INK);
  filled(put, x + 17, y + 12, 8, 3, on ? [255, 232, 140] : [74, 68, 78]);
  filled(put, x + (on ? 21 : 18), y + 12, 1, 3, on ? RED : [110, 102, 112]);
  for (const knob of [18, 23]) {
    disc(put, x + knob, y + 19, 2.1, () => INK);
    put(x + knob, y + 19, on ? GOLD : [150, 140, 140]);
  }
}

/** What comes up out of the radio, to either side of it and swaying, for as long as it is on. */
function notes(put: Put, { on, since, beat }: ThingLook): void {
  for (const which of [0, 1]) {
    const at = (beat + which * (RISE / 2)) % RISE;
    // The last of it is only air.
    if (on && at < RISE - 2 && since > at) {
      const sway = [0, 1, 1, 0, -1, -1][at % 6];
      note(put, (which ? 44 : 10) + (which ? 1 : -1) * (at >> 2) + sway, 40 - at * 3, which);
    }
  }
}

/** Sky, a green roof and the grass, with a cloud going over: the town, small. */
function townAt(u: number, v: number, beat: number): Rgb {
  if (v < 0.5) {
    if (Math.abs(u - 0.5) < 0.26 && v > 0.22) {
      return Math.floor(u * 24) % 2 ? [88, 176, 72] : [120, 208, 96];
    }
    const over = (u * 24 + 40 - ((beat >> 3) % 32)) % 32;
    return v < 0.2 && over < 5 ? WHITE : SKY;
  }
  if (v < 0.72 && Math.abs(u - 0.5) < 0.24) {
    return Math.abs(u - 0.5) < 0.06 ? [70, 56, 60] : [240, 232, 200];
  }
  return v > 0.86 ? [208, 184, 120] : [112, 200, 152];
}

/** How much of the glass the picture has, a beat at a time, out to the edges of it. */
const PICTURE: readonly (readonly [number, number])[] = [[12, 7], [16, 10], [22, 13], [24, 14]];

/** 30 across and 28 down. */
function telly(put: Put, { on, since, beat }: ThingLook): void {
  const [x, y] = [2, 3];
  for (let i = 0; i < 5; i += 1) {
    put(x + 14 - i, y + 5 - i, INK);
    put(x + 15 + i, y + 5 - i, INK);
  }
  box(put, x, y + 5, 30, 21, [112, 116, 136]);
  filled(put, x + 3, y + 26, 4, 2, INK);
  filled(put, x + 23, y + 26, 4, 2, INK);
  filled(put, x + 2, y + 7, 26, 16, INK);
  filled(put, x + 3, y + 8, 24, 14, [30, 26, 36]);
  const step = Math.min(PICTURE.length - 1, since);
  const [wide, tall] = PICTURE[on ? step : PICTURE.length - 1 - step];
  for (let j = 0; j < tall; j += 1) {
    for (let i = 0; i < wide; i += 1) {
      put(x + 15 - wide / 2 + i, y + 15 - (tall >> 1) + j, townAt((i + 0.5) / wide, (j + 0.5) / tall, beat));
    }
  }
  put(x + 26, y + 24, on ? [120, 220, 120] : RED);
}

const NAME: readonly string[] = [
  '#..#..#..#...#.###',
  '##.#.#.#.##.##.#..',
  '#.##.###.#.#.#.##.',
  '#..#.#.#.#...#.#..',
  '#..#.#.#.#...#.###',
];
/** The plate comes up over the roof from behind it, a little too far, and settles; and goes down the way it came. */
const COMES_UP: readonly number[] = [9, 3, -2, -1, 0];

/** 30 across and 34 down: a POKéMON CENTER, with its name over it or not. */
function house(put: Put, { on, since }: ThingLook): void {
  const [x, y] = [2, 3];
  const step = on ? Math.min(COMES_UP.length - 1, since) : COMES_UP.length - 2 - since;
  if (step >= 0) {
    const top = y + 1 + COMES_UP[step];
    box(put, x, top - 1, 30, 11, WHITE);
    filled(put, x + 2, top, 26, 9, WHITE);
    lettered(put, x + 6, top + 2, NAME, INK);
    filled(put, x + 13, top + 9, 4, 1, WHITE);
    put(x + 12, top + 9, INK);
    put(x + 17, top + 9, INK);
    filled(put, x + 13, top + 10, 4, 1, INK);
    filled(put, x + 14, top + 10, 2, 1, WHITE);
    filled(put, x + 14, top + 11, 2, 1, INK);
  }
  const roof: Rgb = [220, 76, 68];
  for (let j = 0; j < 8; j += 1) {
    const inset = Math.max(0, 3 - j);
    for (let i = inset; i < 26 - inset; i += 1) {
      const edge = j === 0 || i === inset || i === 25 - inset || j === 7;
      put(x + 2 + i, y + 14 + j, edge ? INK : j === 1 ? mixed(roof, WHITE, 0.5) : j % 2 ? roof : mixed(roof, INK, 0.16));
    }
  }
  filled(put, x + 3, y + 22, 24, 11, INK);
  filled(put, x + 4, y + 22, 22, 10, [240, 234, 214]);
  filled(put, x + 4, y + 22, 22, 1, [190, 180, 170]);
  // Its ball, its glass doors, and a window either side.
  disc(put, x + 14.5, y + 17.5, 3.6, (_across, down, out) => (out > 2.7 ? INK : down < -0.6 ? RED : down < 0.6 ? INK : WHITE));
  filled(put, x + 12, y + 25, 6, 8, INK);
  filled(put, x + 13, y + 26, 2, 6, SKY);
  filled(put, x + 15, y + 26, 2, 6, [176, 224, 250]);
  for (const side of [6, 20]) {
    filled(put, x + side, y + 25, 4, 4, INK);
    filled(put, x + side + 1, y + 26, 2, 2, SKY);
  }
}

/** 16 across and 28 down: a pillar box, with a letter in the mouth of it that goes in and out as it is looked at. */
function postbox(put: Put, { looked, beat }: ThingLook): void {
  const [x, y] = [2, 5];
  const red: Rgb = [214, 52, 52];
  box(put, x + 1, y, 14, 5, red);
  filled(put, x, y + 3, 16, 1, INK);
  box(put, x + 2, y + 4, 12, 20, red);
  box(put, x + 1, y + 24, 14, 4, [60, 52, 60]);
  const goneIn = looked ? [0, 1, 2, 3, 3, 2, 1, 0, 0, 0, 0, 0][beat % 12] : 0;
  const top = y + 2 + goneIn;
  for (let j = top; j < y + 9; j += 1) {
    filled(put, x + 4, j, 8, 1, j === top ? INK : WHITE);
    put(x + 4, j, INK);
    put(x + 11, j, INK);
  }
  if (goneIn < 3) {
    filled(put, x + 7, top + 2, 2, 2, RED);
  }
  filled(put, x + 3, y + 9, 10, 2, INK);
  filled(put, x + 5, y + 14, 6, 5, WHITE);
  filled(put, x + 6, y + 15, 4, 1, INK);
  filled(put, x + 6, y + 17, 3, 1, INK);
}

/** 30 across and 16 down: what is in your hands, and it shaking. */
function handheld(put: Put, { on, since, looked, beat }: ThingLook): void {
  const shakes = on && (since < 6 || (looked && beat % 16 < 5));
  const x = 5 + (shakes ? (beat % 2 ? 1 : -1) : 0);
  const y = 4;
  box(put, x, y, 26, 15, [124, 108, 200]);
  filled(put, x + 7, y + 2, 12, 10, INK);
  filled(put, x + 8, y + 3, 10, 8, on ? [168, 224, 160] : [96, 112, 96]);
  filled(put, x + 2, y + 6, 4, 1, INK);
  filled(put, x + 3, y + 5, 2, 3, INK);
  filled(put, x + 22, y + 4, 2, 2, RED);
  filled(put, x + 20, y + 7, 2, 2, RED);
  if (on) {
    for (const [side, away] of [[3, -1], [32, 1]]) {
      filled(put, side, y + 3, 1, 9, INK);
      filled(put, side + away * 2, y + 5, 1, 5, INK);
    }
  }
}

/** 26 across and 30 down: how loud it is in lamps along its front. */
function gramophone(put: Put, { level = 0, beat }: ThingLook): void {
  const [x, y] = [2, 3 - (level > 0 && beat % 4 < 2 ? 1 : 0)];
  for (let i = 0; i < 9; i += 1) {
    filled(put, x + 7 + (i >> 1), y + 19 - i, 3, 1, INK);
    put(x + 8 + (i >> 1), y + 19 - i, GOLD);
  }
  disc(put, x + 15, y + 8, 8.3, (dx, dy, out) => (out > 7.4 ? INK : out > 5.6 ? (dx + dy < 0 ? mixed(GOLD, WHITE, 0.5) : GOLD) : out > 3.4 ? mixed(GOLD, INK, 0.25) : out > 2 ? mixed(GOLD, INK, 0.5) : INK));
  box(put, x + 1, 22, 24, 11, [150, 82, 52]);
  for (let i = 0; i < 5; i += 1) {
    filled(put, x + 4 + i * 4, 26, 3, 3, INK);
    put(x + 5 + i * 4, 27, i < level ? [140, 232, 120] : [92, 60, 48]);
  }
}

const PAINTERS: Readonly<Record<SettingsThing, (put: Put, look: ThingLook) => void>> = {
  names: house, music: gramophone, screen: telly, rumble: handheld, sound: radio, feedback: postbox,
};

/** One of them into a picture of its own, clear round it: four bytes a pixel. */
export function paintThing(into: Uint8ClampedArray, thing: SettingsThing, look: ThingLook): void {
  const { wide, tall } = PICTURES[thing];
  into.fill(0);
  const put: Put = (x, y, [r, g, b]) => {
    if (x >= 0 && y >= 0 && x < wide && y < tall) {
      into.set([r, g, b, 255], (y * wide + x) * 4);
    }
  };
  PAINTERS[thing](put, look);
  if (look.looked) {
    lightRound(into, wide, tall, put);
  }
  if (thing === 'sound') {
    notes(put, look);
  }
}

/** The gold the cursor puts round whatever it is on. */
function lightRound(into: Uint8ClampedArray, wide: number, tall: number, put: Put): void {
  const there = Array.from({ length: wide * tall }, (_pixel, at) => into[at * 4 + 3] > 0);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const beside = (x > 0 && there[y * wide + x - 1]) || (x < wide - 1 && there[y * wide + x + 1]) || (y > 0 && there[(y - 1) * wide + x]) || (y < tall - 1 && there[(y + 1) * wide + x]);
      if (!there[y * wide + x] && beside) {
        put(x, y, GOLD);
      }
    }
  }
}
