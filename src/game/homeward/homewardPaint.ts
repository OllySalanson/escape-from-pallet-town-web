import type { WindowLight } from '../base/homeClock';
import { windowPanes } from '../base/litWindows';
import type { ExitVehicle } from '../world/exitVehicles';
import { FLIES_MS, hopsHome, placesHome, thingFlies, type HomePlace, type RideHomeFrame } from './rideHome';
import { chance, homeLights, type HomeLights, type HomeTown, type Pixels, type TownThing } from './homewardTown';

/**
 * The ride home, painted a frame at a time: the sky, the sea and the way over
 * it, the town across it and the valley's last trees, all in whole game pixels.
 * What a frame would work out again is worked out once (`HomewardPainter`'s
 * constructor): every picture in the hour's light, the sky, the sea's ripples,
 * so a frame is copies and spans, cheap enough for a weak phone. A colour is one
 * number here, as a canvas holds it. Phaser-free.
 */

type Rgb = readonly [number, number, number];

const ink = (red: number, green: number, blue: number): number => ((255 << 24) | (blue << 16) | (green << 8) | red) >>> 0;
const inkOf = ([red, green, blue]: Rgb): number => ink(red, green, blue);
/** One ink going into another, in sixteenths. */
const into = (from: number, to: number, share: number): number =>
  ((((from & 0xff00ff) * (16 - share) + (to & 0xff00ff) * share) >>> 4) & 0xff00ff) |
  ((((from & 0x00ff00) * (16 - share) + (to & 0x00ff00) * share) >>> 4) & 0x00ff00) |
  0xff000000;
const mix = (a: number, b: number, share: number): number => a + (b - a) * share;
const mixed = (a: Rgb, b: Rgb, share: number): Rgb => [mix(a[0], b[0], share), mix(a[1], b[1], share), mix(a[2], b[2], share)];
const unit = (value: number): number => Math.max(0, Math.min(1, value));

/** A four by four ordered dither, as thresholds from 0 to 1. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((step) => (step + 0.5) / 16);

interface Hour {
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

const HOURS: Readonly<Record<WindowLight, Hour>> = {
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

/** How wide the view is, as the distance to the screen in screen-widths: the jump's. */
const FOCAL_SHARE = 0.62;
/** How much of the town's own depth is kept: less than all of it, so what stands at the back is not lost behind the front. */
const TOWN_DEPTH = 0.6;
/** Half the bridge's width, half the rails', and how far apart the rail's posts stand, in the harbour's pixels. */
const BRIDGE = 58;
const POSTS = 44;
const POST_TALL = 15;
/** A lamp on every so many posts. */
const LAMPS = 5;
const TREES = 40;
const LANES = 3;

/** A picture in the hour's light: nothing where it is clear. */
interface Shaded {
  readonly width: number;
  readonly height: number;
  readonly inks: Uint32Array;
}

const RIPPLES_ACROSS = 256;
const RIPPLES_AWAY = 256;
const CLOUD_SIZE = 40;
/** How long a light takes to settle, from the burst it comes on with. */
export const LIGHT_SETTLES_MS = 420;

/** Everybody who is going home, each as seen from behind. */
export interface HomewardRiders {
  /** The player: pedalling, or standing. */
  readonly you: readonly Pixels[];
  /** The row of their picture their head starts at. */
  readonly headTop: number;
  /** The team, the partner first, each with its two steps. */
  readonly team: readonly (readonly Pixels[])[];
  /** Whoever rides on their cap. */
  readonly cap: readonly Pixels[] | null;
  /** The bird each of them is on, its wings up and down, when that is the ride. */
  readonly bird: readonly Pixels[] | null;
}

export interface HomewardLook {
  readonly town: HomeTown;
  readonly sky: WindowLight;
  readonly ride: ExitVehicle;
  /** One of the valley's trees, and a lamp of the harbour's. */
  readonly tree: Pixels;
  readonly lamp: Pixels | null;
  readonly riders: HomewardRiders;
  /** What is brought home, a picture to a light. */
  readonly things: readonly (Pixels | null)[];
}

/** How far up its bird somebody sits, in their own pixels. */
const SEAT_ON_BIRD = 12;
/** The row of a picture the feet of a figure stand on: the team's (`PARTNER_FEET_PIXEL_Y`) and the player's. */
const FEET = 30;
/** How far down the head whoever rides on it sits: as at the pit's edge, and higher on the rider, whose cap is all there is to see of them. */
const ON_THE_CAP = 5;
const ON_THE_RIDERS_CAP = 2;
/** How far off the middle a window has to be to light, clear of whoever is riding. */
const CLEAR_OF_THEM = 30;

export class HomewardPainter {
  private readonly width: number;
  private readonly height: number;
  private readonly focal: number;
  private readonly look: HomewardLook;
  private readonly lights: HomeLights;
  private readonly hour: Hour;
  private readonly skyRows: number;
  private readonly skyInks: Uint32Array;
  private readonly ripples: Uint8Array;
  private readonly pictures = new Map<Pixels, Shaded>();
  private readonly shining = new Map<Pixels, Shaded>();
  private readonly town: readonly Shaded[];
  private readonly tree: Shaded;
  private readonly lamp: Shaded | null;
  private readonly puff: Shaded;
  private readonly low: number;
  private readonly places: readonly HomePlace[];
  private inks: Uint32Array = new Uint32Array(0);

  /** `last` is the ride's last frame, which the windows that light have to be seen in, and `count` how many come on. */
  public constructor(size: { readonly width: number; readonly height: number }, last: RideHomeFrame, look: HomewardLook, awake: number, count: number) {
    this.width = size.width;
    this.height = size.height;
    this.focal = size.width * FOCAL_SHARE;
    this.look = look;
    this.hour = HOURS[look.sky];
    this.low = inkOf(this.hour.low);
    this.skyRows = last.horizon + 1;
    this.skyInks = this.paintSky();
    this.ripples = layRipples();
    this.town = look.town.things.map((thing) => this.inTheLight(thing.pixels, thing.name === 'raidArena'));
    this.tree = this.inTheLight(look.tree);
    this.lamp = look.lamp ? this.inTheLight(look.lamp) : null;
    this.puff = this.paintPuff();
    this.places = placesHome(look.riders.team.length, look.ride);
    this.lights = homeLights(look.town, awake, count, (thing, window) => this.sees(thing, window, last));
  }

  /** How many lights come on: fewer than were asked for only in a town with no more windows to light. */
  public get comes(): number {
    return this.lights.comes.length;
  }

  /** How big a thing `away` pixels off is drawn. */
  private scaleAt(away: number): number {
    return this.focal / away;
  }

  /** Where a thing of the town is on the screen, home being this far off: its left and top edge, and how big. */
  private stands(thing: TownThing, frame: Pick<RideHomeFrame, 'away' | 'high' | 'horizon'>): { readonly x: number; readonly y: number; readonly scale: number } {
    const scale = this.scaleAt(frame.away + thing.back * TOWN_DEPTH);
    const wide = Math.max(1, Math.round(thing.pixels.width * scale));
    const tall = Math.max(1, Math.round(thing.pixels.height * scale));
    return {
      x: Math.round(this.width / 2 + thing.x * scale - wide / 2),
      y: Math.round(frame.horizon + frame.high * scale) - tall,
      scale,
    };
  }

  /** Paints a frame of it, `ms` in, into a canvas's own pixels: each light comes on when its thing lands. */
  public paint(canvas: Uint8ClampedArray, frame: RideHomeFrame, ms: number, lands: readonly number[]): void {
    if (this.inks.buffer !== canvas.buffer || this.inks.length !== this.width * this.height) {
      this.inks = new Uint32Array(canvas.buffer, canvas.byteOffset, this.width * this.height);
    }
    const quay = frame.horizon + frame.high * this.scaleAt(frame.away);
    this.paintSkyAndSea(frame);
    this.paintGround(frame, quay);
    const haze = Math.round(unit((frame.away - 420) / 2_400) * 9);
    this.paintTown(frame, haze);
    this.paintLights(frame, ms, quay, lands);
    if (this.look.ride === 'bike' || this.look.ride === 'minecart') {
      this.paintTheWay(frame, quay);
    }
    if (this.look.ride === 'boat') {
      this.paintDeck(frame, ms);
    }
    this.paintValley(frame);
    this.paintRiders(frame, ms, lands);
    this.paintThings(frame, ms, lands);
  }

  // -- worked out once ----------------------------------------------------------

  /** A picture as the hour has it, or as so much less of the hour has it for what is near. THE RAID ARENA's pit shines by itself, whatever the hour. */
  private inTheLight(pixels: Pixels, pit = false, near = 0): Shaded {
    const known = this.pictures.get(pixels);
    if (known) {
      return known;
    }
    const { width, height, data } = pixels;
    // What each strength of each colour comes to in this light, worked out once: THE RAID ARENA alone is 180,000 pixels.
    const [red, green, blue] = this.hour.light.map((channel) => Uint8Array.from({ length: 256 }, (_, strength) => strength * mix(channel, 1, near)));
    const inks = new Uint32Array(width * height);
    for (let at = 0, from = 0; at < inks.length; at += 1, from += 4) {
      if (data[from + 3] >= 128) {
        inks[at] = ink(red[data[from]], green[data[from + 1]], blue[data[from + 2]]);
      }
    }
    if (pit) {
      for (let at = 0, from = 0; at < inks.length; at += 1, from += 4) {
        if (inks[at] !== 0 && inThePit(at % width, Math.floor(at / width), width)) {
          inks[at] = ink(data[from], data[from + 1], data[from + 2]);
        }
      }
    }
    const shaded = { width, height, inks };
    this.pictures.set(pixels, shaded);
    return shaded;
  }

  private paintSky(): Uint32Array {
    const { width, skyRows, hour } = this;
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

  /** A lump of the portal's cloud, sunlit on top and blue under. */
  private paintPuff(): Shaded {
    const steps: readonly Rgb[] = [[152, 176, 224], [192, 208, 240], [224, 232, 248], [248, 248, 248]];
    const [red, green, blue] = this.hour.light;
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

  // -- a frame of it --------------------------------------------------------------

  private paintSkyAndSea({ horizon, high, gone }: RideHomeFrame): void {
    const { width, height, inks, focal, skyRows, hour, ripples } = this;
    const skyRow = Math.min(skyRows - 1, horizon);
    for (let y = 0; y <= skyRow; y += 1) {
      const from = (y + skyRows - 1 - skyRow) * width;
      inks.set(this.skyInks.subarray(from, from + width), y * width);
    }
    const sea = hour.sea.map(inkOf);
    const foam = inkOf(hour.foam);
    const soft = into(sea[0], foam, 6);
    for (let y = Math.max(0, horizon + 1); y < height; y += 1) {
      const below = y - horizon;
      const away = (high * focal) / below;
      const depth = unit(below / (height - horizon)) ** 0.55 * 2;
      const step = Math.min(1, Math.floor(depth));
      const share = depth - step;
      const row = y * width;
      const thresholds = (y & 3) * 4;
      const near = sea[step];
      const nearer = sea[step + 1];
      const across = away / focal;
      const rippled = ((Math.floor(away + gone) % RIPPLES_AWAY) + RIPPLES_AWAY) % RIPPLES_AWAY;
      const ripple = away > 1_100 ? -1 : rippled * RIPPLES_ACROSS;
      const crest = away > 420 ? soft : foam;
      // The two blues as they meet along this row, which comes round every four pixels.
      const water = [0, 1, 2, 3].map((x) => (share > DITHER[thresholds + x] ? nearer : near));
      for (let x = 0; x < 4; x += 1) inks[row + x] = water[x];
      for (let done = 4; done < width; done *= 2) inks.copyWithin(row + done, row, row + Math.min(done, width - done));
      if (ripple < 0) continue;
      let side = -(width / 2) * across + RIPPLES_ACROSS * 64;
      for (let x = 0; x < width; x += 1, side += across) {
        if (ripples[ripple + (side & (RIPPLES_ACROSS - 1))] === 1) inks[row + x] = crest;
      }
    }
  }

  /** The town's own ground, seen edge on: the lawns, FOSSIL AVENUE's runner up the middle and the quay along the water. */
  private paintGround({ horizon, high, away }: RideHomeFrame, quay: number): void {
    const { width, height, inks, focal, hour, look } = this;
    const [red, green, blue] = hour.light;
    const lit = (r: number, g: number, b: number): number => ink(r * red, g * green, b * blue);
    const grass = lit(112, 184, 104);
    const runner = lit(192, 40, 48);
    const stone = lit(216, 208, 192);
    const wall = lit(136, 128, 136);
    const last = Math.min(height - 1, Math.round(quay));
    const first = Math.max(0, Math.floor(horizon + high * this.scaleAt(away + 700 * TOWN_DEPTH)));
    for (let y = first; y <= last; y += 1) {
      const scale = Math.max(0.01, y - horizon) / high;
      const colour = y === last ? wall : y >= last - 1 ? stone : grass;
      const from = Math.max(0, Math.round(width / 2 + look.town.from * scale));
      const to = Math.min(width, Math.round(width / 2 + look.town.to * scale));
      inks.fill(colour, y * width + from, y * width + to);
      if (y < last) {
        const half = 24 * Math.min(scale, focal / away);
        inks.fill(runner, y * width + Math.max(0, Math.round(width / 2 - half)), y * width + Math.min(width, Math.round(width / 2 + half)));
      }
    }
  }

  private paintTown(frame: RideHomeFrame, haze: number): void {
    const { things, cloud } = this.look.town;
    let lump = 0;
    const cloudBehind = (back: number): void => {
      for (; lump < cloud.length && cloud[lump].back >= back; lump += 1) {
        const { x, back: at, lift, round } = cloud[lump];
        const scale = this.scaleAt(frame.away + at * TOWN_DEPTH);
        const wide = Math.max(3, round * 2 * scale);
        this.stand(this.puff, this.width / 2 + x * scale, frame.horizon + (frame.high - lift) * scale + wide * 0.36, wide / CLOUD_SIZE, (wide * 0.72) / CLOUD_SIZE, haze);
      }
    };
    things.forEach((thing, index) => {
      cloudBehind(thing.back);
      const { x, y, scale } = this.stands(thing, frame);
      const tall = Math.max(1, Math.round(thing.pixels.height * scale));
      this.standAt(this.town[index], x, y, Math.max(1, Math.round(thing.pixels.width * scale)), tall, haze);
    });
    cloudBehind(Number.NEGATIVE_INFINITY);
  }

  /** A picture stood up with its foot in the middle of here. */
  private stand(picture: Shaded, x: number, foot: number, across: number, up: number, haze = 0): void {
    const wide = Math.max(1, Math.round(picture.width * across));
    const tall = Math.max(1, Math.round(picture.height * up));
    this.standAt(picture, Math.round(x - wide / 2), Math.round(foot) - tall, wide, tall, haze);
  }

  private standAt({ width: across, height: up, inks: from }: Shaded, left: number, top: number, wide: number, tall: number, haze: number): void {
    const { width, height, inks, low } = this;
    const first = Math.max(0, -left);
    const last = Math.min(wide, width - left);
    if (last <= first) {
      return;
    }
    const stepX = across / wide;
    const stepY = up / tall;
    for (let y = Math.max(0, -top); y < tall && top + y < height; y += 1) {
      const row = Math.floor((y + 0.5) * stepY) * across;
      let at = (top + y) * width + left + first;
      let column = (first + 0.5) * stepX;
      for (let x = first; x < last; x += 1, at += 1, column += stepX) {
        const colour = from[row + (column | 0)];
        if (colour !== 0) {
          inks[at] = haze > 0 ? into(colour, low, haze) : colour;
        }
      }
    }
  }

  // -- the lights ------------------------------------------------------------------

  /** Whether a window is on the screen, and clear of who is riding, as the ride ends. */
  private sees(thing: TownThing, window: { readonly x: number; readonly width: number }, last: RideHomeFrame): boolean {
    const { x, scale } = this.stands(thing, last);
    const middle = x + (window.x + window.width / 2) * scale;
    return middle > 10 && middle < this.width - 10 && Math.abs(middle - this.width / 2) > CLEAR_OF_THEM;
  }

  private paintLights(frame: RideHomeFrame, ms: number, quay: number, lands: readonly number[]): void {
    const { things } = this.look.town;
    const { on, comes } = this.lights;
    const light = ({ thing, window }: { readonly thing: number; readonly window: number }, sinceMs: number | null): void => {
      const { x, y, scale } = this.stands(things[thing], frame);
      const burst = sinceMs === null ? 0 : unit(1 - sinceMs / LIGHT_SETTLES_MS);
      for (const pane of windowPanes(things[thing].windows[window])) {
        this.lightPane(
          x + Math.round(pane.x * scale),
          y + Math.round(pane.y * scale),
          Math.max(1, Math.round(pane.width * scale)),
          Math.max(1, Math.round(pane.height * scale)),
          sinceMs === null ? 0 : 1 + burst,
          ms,
          Math.round(quay) + 1,
        );
      }
    };
    on.forEach((each) => light(each, null));
    comes.forEach((each, order) => {
      const since = ms - lands[order];
      if (since >= 0) {
        light(each, since);
      }
    });
  }

  /** Gold glass, its glow round it in rings, and its streak on the water. A light that has come on this ride glows wider, and comes on with a glint. */
  private lightPane(left: number, top: number, wide: number, tall: number, fresh: number, ms: number, water: number): void {
    const { width, height, inks } = this;
    const reach = 2 + Math.round(fresh * 3);
    const strong = fresh > 0 ? 1 : this.hour.stars ? 0.85 : 0.6;
    const glass = inkOf(this.hour.glass);
    const glow = inkOf(this.hour.glow);
    for (let y = Math.max(0, top - reach); y < Math.min(height, top + tall + reach); y += 1) {
      for (let x = Math.max(0, left - reach); x < Math.min(width, left + wide + reach); x += 1) {
        const dx = Math.max(0, left - x, x - left - wide + 1);
        const dy = Math.max(0, top - y, y - top - tall + 1);
        const at = y * width + x;
        if (dx === 0 && dy === 0) {
          inks[at] = fresh > 1.4 ? ink(255, 252, 232) : glass;
        } else if ((1 - Math.hypot(dx, dy) / (reach + 0.5)) * strong > DITHER[(y & 3) * 4 + (x & 3)]) {
          inks[at] = into(inks[at], glow, fresh > 0 ? 11 : 8);
        }
      }
    }
    if (fresh > 1) {
      const long = Math.round(3 + (fresh - 1) * 10);
      const glint = ink(255, 248, 208);
      const x = left + (wide >> 1);
      const y = top + (tall >> 1);
      for (let out = 1; out <= long; out += 1) {
        if (out > long * 0.6 && out % 2 === 0) {
          continue;
        }
        for (const [px, py] of [[x + out, y], [x - out, y], [x, y + out], [x, y - out]] as const) {
          if (px >= 0 && py >= 0 && px < width && py < height) {
            inks[py * width + px] = glint;
          }
        }
      }
    }
    const streak = inkOf(this.hour.onTheWater);
    const deep = Math.min(26, Math.max(4, Math.round((height - water) * 0.24)));
    for (let y = water; y < Math.min(height, water + deep); y += 1) {
      if ((y + Math.floor(ms / 110)) % 3 === 0) {
        continue;
      }
      const sway = Math.round(Math.sin(y * 1.1 + ms / 130 + left) * 1.3);
      if ((1 - (y - water) / deep) * 0.95 > DITHER[(y & 3) * 4 + ((left + sway) & 3)]) {
        const from = Math.max(0, left + sway);
        inks.fill(streak, y * width + from, y * width + Math.min(width, Math.max(from, left + sway + Math.max(1, wide - 1))));
      }
    }
  }

  // -- the way home -----------------------------------------------------------------

  /** The bridge over the sea, as the Cycling Road is one, or the mine's rails on their trestle. */
  private paintTheWay(frame: RideHomeFrame, quay: number): void {
    const { width, height, inks, focal, hour, look } = this;
    const { horizon, high, gone } = frame;
    const [red, green, blue] = hour.light;
    // It is pale, and nearer than the town: the hour takes less out of it.
    const lit = (r: number, g: number, b: number): number => ink(r * mix(red, 1, 0.3), g * mix(green, 1, 0.3), b * mix(blue, 1, 0.3));
    const middle = width / 2;
    const span = (y: number, from: number, to: number, colour: number): void => {
      const left = Math.max(0, Math.round(middle + from));
      const right = Math.min(width, Math.round(middle + to));
      if (right > left) {
        inks.fill(colour, y * width + left, y * width + right);
      }
    };
    const kerb = lit(104, 112, 144);
    const edge = lit(240, 240, 248);
    const slabs = [lit(208, 208, 224), lit(198, 198, 216)];
    const seam = lit(168, 168, 192);
    const line = lit(248, 208, 96);
    const steel = lit(200, 208, 224);
    const wood = lit(144, 104, 72);
    const beam = lit(96, 64, 56);
    for (let y = Math.max(0, Math.round(quay) + 1); y < height; y += 1) {
      const away = (high * focal) / (y - horizon);
      const scale = focal / away;
      const along = away + gone;
      if (look.ride === 'bike') {
        span(y, -BRIDGE * scale, BRIDGE * scale, kerb);
        span(y, (4 - BRIDGE) * scale, (BRIDGE - 4) * scale, edge);
        const joint = along / 32 - Math.floor(along / 32) < Math.max(0.04, away / focal / 32);
        span(y, (8 - BRIDGE) * scale, (BRIDGE - 8) * scale, joint ? seam : slabs[Math.floor(along / 32) & 1]);
        if (!joint && Math.floor(along / 24) % 2 === 0) {
          span(y, -1.6 * scale, 1.6 * scale, line);
        }
      } else {
        if (along / 14 - Math.floor(along / 14) < 0.45) {
          span(y, -30 * scale, 30 * scale, wood);
        }
        for (const side of [-1, 1]) {
          span(y, side * 27 * scale - 2.4 * scale, side * 27 * scale + 2.4 * scale, beam);
          span(y, side * 17 * scale - 1.7 * scale, side * 17 * scale + 1.7 * scale, steel);
        }
      }
    }
    if (look.ride === 'bike') {
      this.paintRails(frame, lit);
    }
  }

  /** The bridge's rail either side, with a post at every step of it and a lamp on some. */
  private paintRails({ horizon, high, gone, away }: RideHomeFrame, lit: (r: number, g: number, b: number) => number): void {
    const { width, height, inks } = this;
    const light = lit(248, 248, 248);
    const body = lit(176, 192, 224);
    const dark = lit(96, 104, 144);
    const middle = width / 2;
    const first = Math.max(0, Math.round(horizon + high * this.scaleAt(away)));
    for (let y = first; y < height + 40; y += 1) {
      const scale = (y - horizon) / high;
      const top = Math.round(y - (POST_TALL - 1) * scale);
      const thick = Math.max(1, Math.round(1.7 * scale));
      for (const side of [-1, 1]) {
        const x = Math.round(middle + side * BRIDGE * scale);
        if (x < 0 || x >= width) {
          continue;
        }
        for (let down = 0; down < thick; down += 1) {
          const row = top + down;
          if (row >= 0 && row < height) {
            inks[row * width + x] = down === 0 ? light : body;
          }
        }
      }
    }
    for (let post = 16; post >= 1; post -= 1) {
      const off = post * POSTS - (gone % POSTS);
      if (off < 24 || off > away) {
        continue;
      }
      const scale = this.scaleAt(off);
      const foot = Math.round(horizon + high * scale);
      const wide = Math.max(1, Math.round(3 * scale));
      const lamp = this.lamp && Math.round((off + gone) / POSTS) % LAMPS === 0;
      for (const side of [-1, 1]) {
        const x = middle + side * BRIDGE * scale;
        if (lamp && this.lamp) {
          this.stand(this.lamp, x, foot, scale * 1.3, scale * 1.3);
          if (this.hour !== HOURS.day) {
            this.glow(Math.round(x), Math.round(foot - 26 * scale * 1.3), Math.round(9 * scale));
          }
          continue;
        }
        const left = Math.round(x - wide / 2);
        for (let y = Math.max(0, Math.round(foot - POST_TALL * scale)); y < Math.min(height, foot); y += 1) {
          for (let k = Math.max(0, -left); k < wide && left + k < width; k += 1) {
            inks[y * width + left + k] = k === 0 ? light : k === wide - 1 && wide > 2 ? dark : body;
          }
        }
      }
    }
  }

  /** A lamp's light round it. */
  private glow(x: number, y: number, reach: number): void {
    const { width, height, inks } = this;
    const gold = ink(255, 208, 112);
    for (let py = Math.max(0, y - reach); py < Math.min(height, y + reach); py += 1) {
      for (let px = Math.max(0, x - reach); px < Math.min(width, x + reach); px += 1) {
        const near = 1 - Math.hypot(px - x, py - y) / reach;
        if (near > 0 && near * 1.1 > DITHER[(py & 3) * 4 + (px & 3)]) {
          inks[py * width + px] = into(inks[py * width + px], gold, near > 0.6 ? 11 : 7);
        }
      }
    }
  }

  /** The last of the valley either side of them, going by. */
  private paintValley({ horizon, high, gone, valley }: RideHomeFrame): void {
    for (let row = Math.floor((valley + gone) / TREES); row * TREES - gone > 14; row -= 1) {
      const off = row * TREES - gone;
      const scale = this.scaleAt(off);
      const foot = horizon + (high + 2) * scale;
      for (let lane = LANES - 1; lane >= 0; lane -= 1) {
        for (const side of [-1, 1]) {
          const out = BRIDGE + 20 + lane * 30 + chance(row, lane * 2 + side) * 14;
          const size = scale * (1.25 + chance(lane, row * 3 + side) * 0.4);
          this.stand(this.tree, this.width / 2 + side * out * scale, foot, size, size);
        }
      }
    }
  }
  // -- who is riding ---------------------------------------------------------------

  /** The row the nearest of them stand on. */
  private get foot(): number {
    return this.height - 2;
  }

  /** Somebody riding, whom the hour takes less out of than the town: they are who this is about. */
  private upClose(picture: Pixels): Shaded {
    return this.inTheLight(picture, false, 0.55);
  }

  /** A colour for something near, which the hour takes less out of than the town. */
  private near(red: number, green: number, blue: number): number {
    const [r, g, b] = this.hour.light;
    return ink(red * mix(r, 1, 0.3), green * mix(g, 1, 0.3), blue * mix(b, 1, 0.3));
  }

  private paintRiders(frame: RideHomeFrame, ms: number, lands: readonly number[]): void {
    const { width, height, look, places } = this;
    const { you, headTop, team, cap, bird } = look.riders;
    const step = Math.floor(ms / 110) % 2;
    // On the map they are its own size, in the middle of it; the view comes down to them.
    const size = (scale: number): number => 1 + (scale - 1) * frame.down;
    const middle = height / 2 + 8;
    const footAt = (down: number): number => middle + (frame.horizon + (this.foot - frame.horizon) * down - middle) * frame.down;
    const spread = 0.34 + 0.66 * frame.down;
    const seat = (picture: Pixels, x: number, foot: number, scale: number, wings: number): void => {
      if (bird) {
        const hover = Math.round(Math.sin(ms / 190 + x) * 2);
        this.stand(this.upClose(bird[(step + wings) % bird.length]), x, foot + hover, scale, scale);
        this.stand(this.upClose(picture), x, foot + hover - SEAT_ON_BIRD * scale, scale, scale);
      } else {
        this.stand(this.upClose(picture), x, foot, scale, scale);
      }
    };
    // The furthest first, so whoever is nearer stands in front.
    for (let order = team.length - 1; order >= 0; order -= 1) {
      const place = places[order];
      const scale = size(place.scale);
      const hop = bird ? 0 : look.ride === 'boat' || look.ride === 'minecart' ? Math.max(0, hopsHome(ms, order, team.length, lands) - 1) : hopsHome(ms, order, team.length, lands);
      // In the cart they stand on something, so the smallest of them sees over its wall.
      const below = (team[order][0].height - FEET - (look.ride === 'minecart' ? 7 : 0)) * scale;
      seat(team[order][(step + order) % 2], width / 2 + place.x * spread, footAt(place.down) + below - hop * scale, scale, order);
    }
    const scale = size(3);
    const yourFoot = footAt(1) + (you[0].height > 32 ? 0 : (you[0].height - FEET - 1) * scale);
    seat(you[Math.floor(ms / 90) % you.length], width / 2, yourFoot, scale, 0);
    if (cap) {
      const top = yourFoot - you[0].height * scale - (bird ? SEAT_ON_BIRD * scale : 0);
      this.stand(this.upClose(cap[Math.floor(ms / 230) % 2]), width / 2, top + (headTop + (look.ride === 'bike' ? ON_THE_RIDERS_CAP : ON_THE_CAP) + cap[0].height - FEET) * scale, scale, scale);
    }
    if (look.ride === 'minecart') {
      this.paintCart(ms, footAt(1), size(3), team.length);
    }
  }

  /** Each thing brought home, out of the pack and across the water to the window it lights. */
  private paintThings(frame: RideHomeFrame, ms: number, lands: readonly number[]): void {
    const { town } = this.look;
    this.lights.comes.forEach(({ thing, window }, order) => {
      if (ms < lands[order] - FLIES_MS || ms >= lands[order]) {
        return;
      }
      const { x, y, scale } = this.stands(town.things[thing], frame);
      const box = town.things[thing].windows[window];
      const to = { x: x + (box.x + box.width / 2) * scale, y: y + (box.y + box.height / 2) * scale };
      const at = thingFlies(ms, lands[order], { x: this.width / 2, y: this.foot - 58 }, to);
      if (!at) {
        return;
      }
      for (let tail = 1; tail <= 4; tail += 1) {
        const was = thingFlies(ms - tail * 26, lands[order], { x: this.width / 2, y: this.foot - 58 }, to);
        if (was) {
          this.spark(was.x, was.y, tail < 3);
        }
      }
      const picture = this.look.things[order];
      if (picture) {
        this.stand(this.shaded(picture), at.x, at.y + (picture.height * at.scale) / 2, at.scale, at.scale);
      } else {
        this.spark(at.x, at.y, true);
      }
    });
  }

  private spark(x: number, y: number, big: boolean): void {
    const gold = ink(255, 224, 128);
    this.dot(x, y, ink(255, 252, 232));
    if (big) {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        this.dot(x + dx, y + dy, gold);
      }
    }
  }

  private dot(x: number, y: number, colour: number): void {
    const px = Math.round(x);
    const py = Math.round(y);
    if (px >= 0 && py >= 0 && px < this.width && py < this.height) {
      this.inks[py * this.width + px] = colour;
    }
  }

  private span(y: number, from: number, to: number, colour: number): void {
    if (y < 0 || y >= this.height) {
      return;
    }
    const left = Math.max(0, Math.round(from));
    const right = Math.min(this.width, Math.round(to));
    if (right > left) {
      this.inks.fill(colour, y * this.width + left, y * this.width + right);
    }
  }

  /** The boat's deck from its stern, coming to its bow ahead of them, white walls either side and the sea parting round it. */
  private paintDeck({ horizon, high, gone }: RideHomeFrame, ms: number): void {
    const { width, height, focal } = this;
    const bob = Math.round(Math.sin(ms / 260));
    const wall = this.near(248, 248, 248);
    const shade = this.near(184, 192, 216);
    const hull = this.near(56, 72, 136);
    const planks = [this.near(200, 152, 104), this.near(184, 136, 96)];
    const seam = this.near(136, 96, 72);
    const foam = inkOf(this.hour.foam);
    const deck = high - 7;
    for (let y = Math.max(0, horizon + 1); y < height; y += 1) {
      const away = (deck * focal) / Math.max(0.5, y - bob - horizon);
      const half = deckHalf(away);
      if (half <= 0) {
        continue;
      }
      const scale = focal / away;
      const inside = half * scale;
      const thick = Math.max(1, 5 * scale);
      const middle = width / 2;
      // The water it throws off, then the hull, its white wall, and the deck inside.
      const spray = thick * (1.6 + 0.5 * Math.sin((away + gone) / 9));
      this.span(y + 2, middle - inside - thick - spray, middle + inside + thick + spray, foam);
      this.span(y + 1, middle - inside - thick * 1.5, middle + inside + thick * 1.5, hull);
      this.span(y, middle - inside - thick, middle + inside + thick, wall);
      this.span(y, middle - inside, middle + inside, shade);
      const board = 13 * scale;
      for (let plank = Math.ceil(-inside / board) - 1; plank * board < inside; plank += 1) {
        const from = Math.max(2 * scale - inside, plank * board);
        const to = Math.min(inside - 2 * scale, (plank + 1) * board);
        this.span(y, middle + from, middle + to, planks[plank & 1]);
        if (scale > 1 && from > 2 * scale - inside) {
          this.span(y, middle + from, middle + from + 1, seam);
        }
      }
    }
  }

  /** The mine cart they stand in, its back wall across the foot of the screen. */
  private paintCart(ms: number, foot: number, scale: number, team: number): void {
    const middle = this.width / 2;
    const half = ((team > 4 ? 150 : team > 2 ? 122 : team > 0 ? 82 : 38) / 3) * scale;
    const jolt = Math.floor(ms / 120) % 3 === 0 ? 1 : 0;
    const top = Math.round(foot - 11 * scale) + jolt;
    const inkLine = this.near(40, 40, 56);
    const rows = [this.near(208, 216, 232), this.near(152, 160, 184), this.near(120, 128, 152), this.near(88, 96, 120)];
    const tall = Math.round(13 * scale);
    for (let y = 0; y < tall; y += 1) {
      const reach = half - (y / tall) * 7 * scale;
      const rim = y < 2.6 * scale;
      this.span(top + y, middle - reach - scale, middle + reach + scale, inkLine);
      this.span(top + y, middle - reach, middle + reach, y < scale ? rows[0] : rim ? rows[1] : y > tall - 3 * scale ? rows[3] : rows[2]);
    }
    for (let bolt = -half + 6 * scale; bolt < half - 4 * scale; bolt += 12 * scale) {
      for (let y = 0; y < scale; y += 1) {
        this.span(Math.round(top + 5 * scale + y), middle + bolt, middle + bolt + scale, rows[0]);
      }
    }
    this.span(top - 1, middle - half - scale, middle + half + scale, inkLine);
  }

  /** A picture as it is, whatever the hour: what is carried home shines. */
  private shaded(pixels: Pixels): Shaded {
    const known = this.shining.get(pixels);
    if (known) {
      return known;
    }
    const inks = new Uint32Array(pixels.width * pixels.height);
    for (let at = 0; at < inks.length; at += 1) {
      if (pixels.data[at * 4 + 3] >= 128) {
        inks[at] = ink(pixels.data[at * 4], pixels.data[at * 4 + 1], pixels.data[at * 4 + 2]);
      }
    }
    const shaded = { width: pixels.width, height: pixels.height, inks };
    this.shining.set(pixels, shaded);
    return shaded;
  }
}

/** Half the deck's width so far ahead of the view: full at the stern, and in to nothing at the bow. */
function deckHalf(away: number): number {
  const FULL_TO = 96;
  const BOW = 250;
  if (away >= BOW) {
    return 0;
  }
  return away <= FULL_TO ? 60 : 60 * Math.sqrt(1 - ((away - FULL_TO) / (BOW - FULL_TO)) ** 2);
}

/** Whether a pixel of the colosseum's picture is in its pit, where the vale lies shining. */
function inThePit(x: number, y: number, width: number): boolean {
  return Math.abs(y - 145) < 28 && ((x - width / 2) / 64) ** 2 + ((y - 145) / 28) ** 2 < 1;
}

/** The sea's ripples: short bright dashes, in rows, over a square of sea that repeats. */
function layRipples(): Uint8Array {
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
