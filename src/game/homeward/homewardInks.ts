import type { WindowLight } from '../base/homeClock';
import { chance } from './homewardTown';

/** The hour's colours, and the sky they make, for every view that is painted pixel by pixel. Phaser-free. */

export type Rgb = readonly [number, number, number];

export const ink = (red: number, green: number, blue: number): number => ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
export const inkOf = ([red, green, blue]: Rgb): number => ink(red, green, blue);
/** One ink going into another, in sixteenths. */
export const into = (from: number, to: number, share: number): number =>
  ((((from & 0xff00ff) * (16 - share) + (to & 0xff00ff) * share) >>> 4) & 0xff00ff) |
  ((((from & 0x00ff00) * (16 - share) + (to & 0x00ff00) * share) >>> 4) & 0x00ff00) |
  0xff000000;
export const mix = (a: number, b: number, share: number): number => a + (b - a) * share;
export const mixed = (a: Rgb, b: Rgb, share: number): Rgb => [mix(a[0], b[0], share), mix(a[1], b[1], share), mix(a[2], b[2], share)];
export const unit = (value: number): number => Math.max(0, Math.min(1, value));

/** A four by four ordered dither, as thresholds from 0 to 1. */
export const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((step) => (step + 0.5) / 16);

export interface Hour {
  /** The sky from its top to the horizon, and the clouds in it. */
  readonly top: Rgb;
  readonly low: Rgb;
  readonly cloud: Rgb;
  /** The sea from the horizon to under them, and its ripples. */
  readonly sea: readonly [Rgb, Rgb, Rgb];
  readonly foam: Rgb;
  /** What the hour leaves of a colour. */
  readonly light: Rgb;
  /** A lit window's glass, and the glow round it: deeper by day, when it has white cloud to show against. */
  readonly glass: Rgb;
  readonly glow: Rgb;
  /** What a lit window lays on the water. */
  readonly onTheWater: Rgb;
  readonly stars: boolean;
}

export const HOURS: Readonly<Record<WindowLight, Hour>> = {
  day: {
    top: [80, 152, 232], low: [208, 240, 248], cloud: [248, 248, 248],
    sea: [[104, 184, 232], [72, 152, 216], [48, 120, 192]], foam: [208, 240, 248],
    light: [1, 1, 1], glass: [255, 208, 48], glow: [255, 168, 40], onTheWater: [248, 232, 160], stars: false,
  },
  dusk: {
    top: [80, 72, 144], low: [248, 176, 112], cloud: [248, 208, 168],
    sea: [[216, 136, 120], [128, 96, 144], [72, 64, 120]], foam: [248, 200, 152],
    light: [0.92, 0.78, 0.8], glass: [255, 216, 80], glow: [255, 176, 56], onTheWater: [248, 200, 104], stars: false,
  },
  night: {
    top: [16, 20, 56], low: [56, 72, 136], cloud: [80, 96, 152],
    sea: [[48, 64, 128], [32, 44, 100], [20, 28, 72]], foam: [120, 152, 208],
    light: [0.5, 0.52, 0.72], glass: [248, 216, 112], glow: [255, 200, 96], onTheWater: [240, 184, 88], stars: true,
  },
};

/** The hour's sky, its clouds and its stars, from its top to the horizon. */
export function paintSkyInto(width: number, skyRows: number, sky: WindowLight): Uint32Array {
  const hour = HOURS[sky];
  const inks = new Uint32Array(width * skyRows);
  const STEPS = 7;
  const steps = Array.from({ length: STEPS + 1 }, (_, step) => inkOf(mixed(hour.top, hour.low, step / STEPS)));
  for (let y = 0; y < skyRows; y += 1) {
    const depth = unit(y / (skyRows - 1)) ** 1.4 * STEPS;
    const step = Math.floor(depth);
    for (let x = 0; x < width; x += 1) {
      inks[y * width + x] = steps[Math.min(STEPS, step + (depth - step > DITHER[(y & 3) * 4 + (x & 3)] ? 1 : 0))];
    }
  }
  if (hour.stars) {
    const star = ink(232, 240, 248);
    const faint = ink(136, 152, 208);
    for (let each = 0; each < width / 4; each += 1) {
      const at = Math.floor(chance(each, 3) * width) + Math.floor(chance(each, 9) ** 1.3 * skyRows * 0.86) * width;
      inks[at] = each % 3 === 0 ? star : faint;
    }
  }
  const cloud = [inkOf(mixed(hour.low, hour.cloud, 0.55)), inkOf(mixed(hour.low, hour.cloud, 0.9))];
  for (let each = 0; each < 6; each += 1) {
    const middle = Math.floor((chance(each, 40) * 1.2 - 0.1) * width);
    const foot = Math.floor(skyRows * (0.2 + 0.11 * each));
    const reach = 16 + Math.floor(chance(each, 50) * 30);
    for (let x = -reach; x <= reach; x += 1) {
      // Two or three lumps, flat underneath.
      const lump = Math.max(0, 1 - Math.abs(x / reach) ** 2) * (3 + 2 * Math.sin(x * 0.31 + each) + 1.5 * Math.sin(x * 0.13 + each * 2));
      for (let up = 0; up < Math.min(8, lump); up += 1) {
        const px = middle + x;
        const py = foot - up;
        if (px >= 0 && px < width && py >= 0) {
          inks[py * width + px] = cloud[up + 1.5 > lump ? 1 : up === 0 ? 0 : 1];
        }
      }
    }
  }
  return inks;
}

/** How big a lump of the portal's cloud is painted, each way. */
export const CLOUD_SIZE = 40;

/** A lump of the portal's cloud in this light, sunlit on top and blue under. */
export function cloudLump([red, green, blue]: Rgb): { readonly width: number; readonly height: number; readonly inks: Uint32Array } {
  const steps: readonly Rgb[] = [[152, 176, 224], [192, 208, 240], [224, 232, 248], [248, 248, 248]];
  const lift = (channel: number, share: number): number => channel * (share + (1 - share) * 0.2);
  const lit = steps.map(([r, g, b]) => ink(lift(r, red), lift(g, green), lift(b, blue)));
  const inks = new Uint32Array(CLOUD_SIZE * CLOUD_SIZE);
  const middle = (CLOUD_SIZE - 1) / 2;
  for (let y = 0; y < CLOUD_SIZE; y += 1) {
    for (let x = 0; x < CLOUD_SIZE; x += 1) {
      const dx = (x - middle) / middle;
      const dy = (y - middle) / middle;
      const threshold = DITHER[(y & 3) * 4 + (x & 3)];
      if (dx * dx + dy * dy > 1) {
        continue;
      }
      // Lit from the top left, in four clean steps with a little dither where they meet: scaled down, more of it is only noise.
      const up = unit(0.62 - dy * 0.6 - dx * 0.2) * 3 + (threshold - 0.5) * 0.3;
      inks[y * CLOUD_SIZE + x] = lit[Math.max(0, Math.min(3, Math.round(up)))];
    }
  }
  return { width: CLOUD_SIZE, height: CLOUD_SIZE, inks };
}

export const RIPPLES_ACROSS = 256;
export const RIPPLES_AWAY = 256;

/** The sea's ripples: short bright dashes, in rows, over a square of sea that repeats. */
export function layRipples(): Uint8Array {
  const ripples = new Uint8Array(RIPPLES_ACROSS * RIPPLES_AWAY);
  const ROW = 16;
  const ACROSS = 32;
  for (let row = 0; row < RIPPLES_AWAY / ROW; row += 1) {
    for (let cell = 0; cell < RIPPLES_ACROSS / ACROSS; cell += 1) {
      const roll = chance(cell, row);
      if (roll < 0.45) {
        continue;
      }
      const from = cell * ACROSS + Math.floor(chance(row, cell + 31) * 14);
      const long = 7 + Math.floor(roll * 15);
      const at = row * ROW + 2 + Math.floor(chance(row + 9, cell) * 10);
      for (let x = 0; x < long; x += 1) {
        const dip = x < 2 || x > long - 3 ? 1 : 0;
        for (let deep = 0; deep < 2; deep += 1) {
          ripples[((at + dip + deep) % RIPPLES_AWAY) * RIPPLES_ACROSS + ((from + x) % RIPPLES_ACROSS)] = 1;
        }
      }
    }
  }
  return ripples;
}
