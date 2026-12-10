import type { PaintedPicture } from '../world/minimap';
import { ARENA_CENTRE, PIT_RIM, dithered, outsideOval, ovalPointOut } from './arenaHall';
import type { WindowLight } from './homeClock';

/**
 * THE RAID ARENA's pit waking up as somebody comes to its rail, worked out
 * Phaser-free (`pitGlowView.ts` puts it on the screen). It is the invitation:
 * the camera never moves on its own at the rail, and the look over the edge is
 * the player's to take (the peek, `hallCamera.ts`), so the pit has to make them
 * want to - the captain, 29 Nov 2026, picking the peek with the glow because a
 * new player never found the peek alone. One number drives all of it, the pit's pull on the player
 * (`fenceNearness`, from their pixel and not their tile, eased again over time
 * here so nothing ever pops): out on the floor the pit lies dim under its haze
 * and the stone round the player is lit as it always is; walking up to the
 * fence the floor of the pit brightens and its haze thins, light comes up over
 * the kerb and the fence in dithered bands, strongest where the player stands,
 * motes of it rise out of the hole and drift up past the rail, the ways in
 * swell and settle with the pit's slow breath, which is heard, and the stone
 * round the player dims a step or two so the hole is the bright thing on the
 * screen. Every light is stepped - in sixteenths, as the GBA's own fade
 * register steps it, or in dither - never a soft gradient; reduced motion keeps
 * the light and loses everything that moves.
 */

export type Rgb = readonly [number, number, number];

/** How long the glow takes to come most of the way to the pull, so a jump in it (arriving, the jump) is a fade and never a pop. */
const GLOW_EASE_MS = 260;

/** The glow on its way to the pit's pull on the player: eased, and there once it is near enough to make no step of difference. */
export function glowEased(glow: number, pull: number, deltaMs: number): number {
  const next = glow + (pull - glow) * (1 - Math.exp(-Math.max(0, deltaMs) / GLOW_EASE_MS));
  return Math.abs(pull - next) < 0.002 ? pull : next;
}

// --- the hall's light, in sixteenths ---------------------------------------------

/** The stone round the player, in sixteenths of its own light: a step or three darker at the rail, as the GBA darkens a screen. */
export const STONE_DIMMEST = 13;
/** The floor of the pit, in sixteenths of its own light: as dim as this far from the rail, lit wholly at it. */
export const FLOOR_DIMMEST = 13;

/** How lit the hall's stone is for a glow, in whole sixteenths. */
export function stoneLight(glow: number): number {
  return 16 - Math.round(clamp01(glow) * (16 - STONE_DIMMEST));
}

/** How lit the pit's floor is for a glow, in whole sixteenths. */
export function floorLight(glow: number): number {
  return FLOOR_DIMMEST + Math.round(clamp01(glow) * (16 - FLOOR_DIMMEST));
}

/** A tint for so many sixteenths of a picture's light: grey, multiplied over it. */
export function sixteenthsTint(sixteenths: number): number {
  const level = Math.round((Math.max(0, Math.min(16, sixteenths)) / 16) * 255);
  return (level << 16) | (level << 8) | level;
}

/** How much of the pit's haze is left at the rail. It thins in four steps: looking over, the vale comes clear. */
const MIST_LEFT_AT_RAIL = 0.5;

/** How much of its usual strength the haze over the pit has, for a glow. */
export function mistLeft(glow: number): number {
  return 1 - (Math.round(clamp01(glow) * 4) / 4) * (1 - MIST_LEFT_AT_RAIL);
}

// --- light up over the kerb ----------------------------------------------------------

/** How many strengths the light over the kerb comes in: each one more of the same dither lit. */
export const RIM_GLOW_LEVELS = 4;
/** The light over the kerb is drawn as squares of this size, each at a strength of its own. */
export const RIM_GLOW_CELL = 32;
/** How many squares, of every strength, one row of the light's sheet holds. */
const RIM_GLOW_PER_ROW = 16;
/** How far into the hole the light reaches, over the first steps, and how far out past the kerb's inside edge: the kerb, the fence and a little floor. */
const GLOW_IN = 14;
const GLOW_OUT = 38;

/**
 * How much of the light comes up through each part of the band round the rim,
 * as a share of pixels lit: bands, not a gradient, brightest over the kerb's
 * inside edge, where the light comes over, and fading out across the fence on
 * to the floor and down over the first step.
 */
export function rimGlowShare(out: number): number {
  if (out < -GLOW_IN || out >= GLOW_OUT) {
    return 0;
  }
  if (out < 0) {
    return out < -8 ? 0.25 : 0.375;
  }
  return out < 7 ? 0.5 : out < 15 ? 0.375 : out < 23 ? 0.25 : out < 31 ? 0.125 : 0.0625;
}

/** What the light adds to the stone it falls on, for each light of day: the vale's sky, from a long way down. */
const RIM_GLOW_INKS: Readonly<Record<WindowLight, Rgb>> = {
  day: [72, 64, 40],
  dusk: [80, 48, 24],
  night: [32, 44, 80],
};

/** One square of the light over the kerb: where it stands in the hall, and which way round the pit it is. */
export interface RimGlowCell {
  readonly x: number;
  readonly y: number;
  /** Its angle round the pit's middle: nought is east and a quarter turn is south. */
  readonly angle: number;
}

/** The light over the kerb as one sheet: every square of it at every strength, and where each stands. */
export interface RimGlowSheet {
  readonly picture: PaintedPicture;
  readonly cells: readonly RimGlowCell[];
}

/** Where a square's picture at a strength (1 to `RIM_GLOW_LEVELS`) is on the sheet. */
export function rimGlowFrame(index: number, level: number): { readonly x: number; readonly y: number } {
  const column = (index % RIM_GLOW_PER_ROW) * RIM_GLOW_LEVELS + (level - 1);
  return { x: column * RIM_GLOW_CELL, y: Math.floor(index / RIM_GLOW_PER_ROW) * RIM_GLOW_CELL };
}

/**
 * How far from a square's middle the band's edge may be, in pixels of how far
 * out from the rim, and still have a pixel of the square inside the band: the
 * distance from the middle to a corner, and a pixel more. Out from the rim
 * changes by no more than the distance moved and a hair (the rim is near a
 * circle: 312 by 304), and `pitGlow.test.ts` asks every pixel round the rim.
 */
const BAND_REACH = (RIM_GLOW_CELL * Math.SQRT2) / 2 + 1;

/**
 * Whether the square at this corner can have any light in it, from how far
 * out from the rim its middle is. Most squares round the rim are the hole or
 * the hall's floor, nowhere near the band, and asking each of their pixels
 * was most of the sheet's paint: a quarter of a second of a phone's NEW GAME
 * at a quarter of a laptop's speed.
 */
function nearTheBand(x: number, y: number): boolean {
  const out = outsideOval(PIT_RIM, { x: x + RIM_GLOW_CELL / 2, y: y + RIM_GLOW_CELL / 2 });
  return out >= -GLOW_IN - BAND_REACH && out < GLOW_OUT + BAND_REACH;
}

/**
 * Paints the light over the kerb, the whole way round, at each strength: an
 * ordered dither laid in the hall's own pixels, so neighbouring squares at
 * different strengths meet as one pattern, more of it lit, rather than as
 * two. Only the squares with any light in them are kept, packed on one sheet.
 */
export function paintRimGlow(light: WindowLight = 'day'): RimGlowSheet {
  const ink = RIM_GLOW_INKS[light];
  const reach = GLOW_OUT + 1;
  const left = Math.floor((PIT_RIM.x - PIT_RIM.rx - reach) / RIM_GLOW_CELL) * RIM_GLOW_CELL;
  const top = Math.floor((PIT_RIM.y - PIT_RIM.ry - reach) / RIM_GLOW_CELL) * RIM_GLOW_CELL;
  const right = Math.ceil((PIT_RIM.x + PIT_RIM.rx + reach) / RIM_GLOW_CELL) * RIM_GLOW_CELL;
  const bottom = Math.ceil((PIT_RIM.y + PIT_RIM.ry + reach) / RIM_GLOW_CELL) * RIM_GLOW_CELL;
  const cells: RimGlowCell[] = [];
  const shares: Float32Array[] = [];
  for (let y = top; y < bottom; y += RIM_GLOW_CELL) {
    for (let x = left; x < right; x += RIM_GLOW_CELL) {
      if (!nearTheBand(x, y)) {
        continue;
      }
      const share = new Float32Array(RIM_GLOW_CELL * RIM_GLOW_CELL);
      let any = false;
      for (let dy = 0; dy < RIM_GLOW_CELL; dy += 1) {
        for (let dx = 0; dx < RIM_GLOW_CELL; dx += 1) {
          const value = rimGlowShare(outsideOval(PIT_RIM, { x: x + dx + 0.5, y: y + dy + 0.5 }));
          share[dy * RIM_GLOW_CELL + dx] = value;
          any ||= value > 0;
        }
      }
      if (any) {
        cells.push({ x, y, angle: Math.atan2(y + RIM_GLOW_CELL / 2 - ARENA_CENTRE.y, x + RIM_GLOW_CELL / 2 - ARENA_CENTRE.x) });
        shares.push(share);
      }
    }
  }
  const width = RIM_GLOW_PER_ROW * RIM_GLOW_LEVELS * RIM_GLOW_CELL;
  const height = Math.max(1, Math.ceil(cells.length / RIM_GLOW_PER_ROW)) * RIM_GLOW_CELL;
  const data = new Uint8ClampedArray(width * height * 4);
  cells.forEach((cell, index) => {
    for (let level = 1; level <= RIM_GLOW_LEVELS; level += 1) {
      const frame = rimGlowFrame(index, level);
      for (let dy = 0; dy < RIM_GLOW_CELL; dy += 1) {
        for (let dx = 0; dx < RIM_GLOW_CELL; dx += 1) {
          const share = (shares[index][dy * RIM_GLOW_CELL + dx] * level) / RIM_GLOW_LEVELS;
          if (share > 0 && dithered(share, cell.x + dx, cell.y + dy)) {
            const at = ((frame.y + dy) * width + frame.x + dx) * 4;
            data[at] = ink[0];
            data[at + 1] = ink[1];
            data[at + 2] = ink[2];
            data[at + 3] = 255;
          }
        }
      }
    }
  });
  return { picture: { width, height, data }, cells };
}

/** How far round the rim either side of the player the light is at its strongest, in turns of a circle's radian. */
const GLOW_SPREAD = 0.62;
/** The share of the light the rest of the rim has, round from the player. */
const GLOW_ALL_ROUND = 0.3;

/** Which way round the pit's middle a point of the hall is: nought is east and a quarter turn is south. */
export function angleRoundThePit(point: { readonly x: number; readonly y: number }): number {
  return Math.atan2(point.y - ARENA_CENTRE.y, point.x - ARENA_CENTRE.x);
}

/**
 * How strong the light over one square of the kerb is, nought (none) to
 * `RIM_GLOW_LEVELS`: all of it on the stretch of rim the player stands at,
 * and a little the rest of the way round, both only as strong as the glow.
 */
export function rimGlowLevel(glow: number, cellAngle: number, playerAngle: number): number {
  const turn = Math.abs(Math.atan2(Math.sin(cellAngle - playerAngle), Math.cos(cellAngle - playerAngle)));
  const near = Math.max(0, 1 - (turn / GLOW_SPREAD) ** 2);
  const strength = clamp01(glow) * (GLOW_ALL_ROUND + (1 - GLOW_ALL_ROUND) * near);
  return Math.round(strength * RIM_GLOW_LEVELS);
}

// --- the pit's breath ------------------------------------------------------------------

/** One slow breath of the pit: the ways in swell and settle once, and at the rail it is heard. */
export const BREATH_MS = 5600;
/** How far into a breath it is heard, so the sound's loudest comes with the light's brightest. */
export const BREATH_HEARD_AT_MS = BREATH_MS / 2 - 520;
/** How near the rail somebody must be before the pit is heard at all. */
export const BREATH_HEARD_FROM = 0.5;

/** How full the pit's breath is, nought to one, so far into one: in and out, once. */
export function breathSwell(ms: number): number {
  const phase = (((ms % BREATH_MS) + BREATH_MS) % BREATH_MS) / BREATH_MS;
  return 0.5 - 0.5 * Math.cos(phase * Math.PI * 2);
}

/** How many sizes of light a way in takes on: none, and three. */
export const HALO_SIZES = 3;

/**
 * How big the light round a way in is, nought (none) to `HALO_SIZES`: as big as
 * the glow makes it, and a step bigger at the top of every breath. Holding still,
 * it does not swell.
 */
export function haloSize(glow: number, breathMs: number, still: boolean): number {
  const lit = clamp01(glow);
  const swell = still ? 0 : breathSwell(breathMs);
  return Math.max(0, Math.min(HALO_SIZES, Math.round(lit * (HALO_SIZES - 1) + swell * lit)));
}

/** The light round a way in, at each size side by side: dithered rings, stepped, for adding over the floor. */
export function paintLandingHalos(light: WindowLight = 'day'): PaintedPicture {
  const ink: Rgb = light === 'night' ? [40, 56, 104] : [104, 80, 24];
  const size = HALO_FRAME;
  const width = size * HALO_SIZES;
  const data = new Uint8ClampedArray(width * size * 4);
  const middle = size / 2;
  for (let frame = 0; frame < HALO_SIZES; frame += 1) {
    const reach = 4.5 + frame * 1.5;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const away = Math.hypot(x + 0.5 - middle, y + 0.5 - middle);
        if (away > reach) {
          continue;
        }
        const share = away < reach - 2 ? 0.75 : 0.375;
        if (dithered(share, x, y)) {
          const at = (y * width + frame * size + x) * 4;
          data[at] = ink[0];
          data[at + 1] = ink[1];
          data[at + 2] = ink[2];
          data[at + 3] = 255;
        }
      }
    }
  }
  return { width, height: size, data };
}

/** How big each size of a way in's light is drawn, in pixels: odd, so it stands on the light's middle. */
export const HALO_FRAME = 17;

// --- motes ------------------------------------------------------------------------------

/** One speck of the pit's light rising out of it, from where and for how long. */
export interface Mote {
  readonly x: number;
  readonly y: number;
  readonly lifeMs: number;
  /** How far it rises, in pixels. */
  readonly rise: number;
  /** Where its sway starts, in radians. */
  readonly phase: number;
}

/** How far round the rim either side of the player the motes come up, in radians. */
const MOTE_SPREAD = 0.42;
/** The most motes up at once, and how many a second come up at the rail. */
export const MOTES_MOST = 26;
const MOTES_A_SECOND = 7;

/** How many motes come up this frame, and what is carried to the next: more the nearer the rail, none far from it. */
export function motesDue(glow: number, deltaMs: number, carried: number): { readonly due: number; readonly carried: number } {
  const lit = clamp01(glow);
  const owed = carried + (lit * lit * MOTES_A_SECOND * Math.max(0, deltaMs)) / 1000;
  const due = Math.floor(owed);
  return { due, carried: owed - due };
}

/**
 * A mote come up out of the hole near the player, from five rolls in [0, 1):
 * where round the rim and how far in, how long it lasts, how high it goes and
 * where its sway starts. It starts over the steps, inside the kerb, and rises
 * up the screen, which in this game's view is up out of the pit: from the north
 * rail it comes up past the player, from the south it goes up over the hole.
 */
export function moteFrom(rolls: readonly [number, number, number, number, number], playerAngle: number): Mote {
  const angle = playerAngle + (rolls[0] - 0.5) * 2 * MOTE_SPREAD;
  const from = ovalPointOut(PIT_RIM, angle, -(5 + rolls[1] * 22));
  return {
    x: Math.round(from.x),
    y: Math.round(from.y),
    lifeMs: 1800 + rolls[2] * 1500,
    rise: 24 + rolls[3] * 30,
    phase: rolls[4] * Math.PI * 2,
  };
}

/** How bright a mote is drawn, dark to bright: it comes up out of the dark, is lit, and goes out. */
export type MoteInk = 0 | 1 | 2;

/** Where a mote is so long after it came up, in whole pixels, how bright, and whether it is a streak of two; null once it has gone out. */
export function moteAt(mote: Mote, ageMs: number): { readonly x: number; readonly y: number; readonly ink: MoteInk; readonly tall: boolean } | null {
  if (ageMs < 0 || ageMs >= mote.lifeMs) {
    return null;
  }
  const t = ageMs / mote.lifeMs;
  const risen = mote.rise * (1 - (1 - t) * (1 - t));
  const sway = Math.round(Math.sin(mote.phase + ageMs / 560) * 1.5);
  const ink: MoteInk = t < 0.18 || t >= 0.9 ? 0 : t < 0.4 || t >= 0.72 ? 1 : 2;
  return { x: mote.x + sway, y: Math.round(mote.y - risen), ink, tall: ink === 2 && t < 0.6 };
}

/** The motes' inks, dark to bright, for each light of day. */
export const MOTE_INKS: Readonly<Record<WindowLight, readonly [number, number, number]>> = {
  day: [0x887040, 0xd8b048, 0xf8f0b8],
  dusk: [0x885030, 0xe09040, 0xf8d8a0],
  night: [0x485888, 0x88a0d8, 0xd8e8f8],
};

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}
