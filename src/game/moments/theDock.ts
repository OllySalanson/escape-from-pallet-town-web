import type { BaseMapDefinition } from '../base/baseMap';
import type { WindowLight } from '../base/homeClock';
import { DITHER, ink, into, unit } from '../homeward/homewardInks';
import { chance } from '../homeward/homewardTown';
import type { GridPosition } from '../movement/gridMovement';
import type { Standing } from './hunterEyes';
import type { Inked } from './inks';
import { LandPainter, behind, cameraFor, eased, mapView, viewBetween, type LandCamera, type Screen, type Spot } from './landPaint';
import type { StandingLand } from './landStanding';

/**
 * Walk off the end of the ferry pier and you sit down on it instead. Your team hops
 * down along the edge beside you, the view comes round behind you all, and there is
 * the sea at the hour it really is: birds going home over it by day, the sun going
 * down into it, the moon and now and then a star falling (Olly, 22 Dec 2026: "it
 * makes the game really pop and feel really cool. What other things can we do").
 *
 * There is nothing in it. No reward, no words, and nobody says it is there. It lasts
 * for as long as they sit, and any key gets them up. The pier is under the portal's
 * cloud till the last of the town is home, so it is found by somebody with nothing
 * left to run from.
 *
 * Every frame is worked out from the time alone, Phaser-free; `dockView.ts` shows it.
 *
 * `THE_DOCK` false is a pier that ends.
 */
export const THE_DOCK = true;

/** The planks at the end of the ferry pier, and the way off them. */
const END = { y: 51, from: 27, to: 29 } as const;
export const atTheEndOfThePier = ({ x, y }: GridPosition): boolean => THE_DOCK && y === END.y && x >= END.from && x <= END.to;

/** The first row of the harbour the open sea is on: anything over it is a pond, or the shallows of a beach. */
const SEA_FROM = 41;
/** Whether the open sea is at a tile, on the harbour's map or off the edge of it. */
export const isOpenSea = ({ width, height, terrain }: Pick<BaseMapDefinition, 'width' | 'height' | 'terrain'>, x: number, y: number): boolean =>
  y >= height || (y >= SEA_FROM && (x < 0 || x >= width || terrain[y][x] === 'water'));

/** How long somebody stood there doing nothing has to be, to sit down of their own accord. */
export const SITS_AFTER_MS = 2_500;
/** How long it takes to come in over the harbour, to sit down, and to get up, with how much of that last is the view's own way back. */
const IN_MS = 180;
const DOWN_MS = 950;
export const UP_MS = 480;
const BACK_UP = 0.65;
const TILE = 16;
/** How many of them there is room for, how far apart they like to be, and how far in from the end of the planks they are, in pixels of the map. */
const ABREAST = 4;
const APART = 15;
const IN = 3;
/** How much of somebody sat on an edge is over it. */
const LEGS = 4;

/** Round behind them as they sit, to look out over the water with them; `up` is how much of the way back up again they are. */
export function dockCamera(ms: number, up: number, middle: Spot, seat: Spot, screen: Screen): { readonly camera: LandCamera; readonly down: number } {
  const down = eased(ms, IN_MS, IN_MS + DOWN_MS) * (1 - eased(up, 0, BACK_UP));
  // The swell of it, just.
  const swell = Math.sin(ms / 1_400) * 0.006;
  return { camera: cameraFor(viewBetween(mapView(middle, screen), behind(seat, Math.PI, screen, { row: screen.height * 0.9, tilt: 0.36 + swell }), down)), down };
}

/** How much of the view there is over the harbour, in sixteenths: it is the harbour's own map at both ends, but for its sea and whoever is about. */
export const dockShows = (ms: number, up: number): number => Math.round(unit(Math.min(ms / IN_MS, (1 - up) / (1 - BACK_UP))) * 16) / 16;

export interface PlanksEnd {
  readonly y: number;
  readonly left: number;
  readonly right: number;
}

/** The end of the planks somebody is stood on: the last of them past their feet, and how far they go either way. */
export function endOfThePlanks({ floor: { cells, atlas, across, down, left, top } }: StandingLand, foot: Spot): PlanksEnd {
  const bare = (x: number, y: number): boolean => {
    const px = x - left;
    const py = y - top;
    return px < 0 || py < 0 || px >= across * TILE || py >= down * TILE || atlas[(cells[(py >> 4) * across + (px >> 4)] << 8) | ((py & 15) << 4) | (px & 15)] === 0;
  };
  const end = { y: Math.round(foot.y), left: Math.round(foot.x), right: Math.round(foot.x) };
  while (end.y > foot.y - TILE && bare(end.left, end.y - 1)) {
    end.y -= 1;
  }
  while (!bare(end.left - 1, end.y - IN)) {
    end.left -= 1;
  }
  while (!bare(end.right, end.y - IN)) {
    end.right += 1;
  }
  return end;
}

/** Where each of them sits: the player as near as can be to where they stood, and the rest from beside them out, all of them on the planks. */
export function seatsAlong({ y, left, right }: PlanksEnd, foot: Spot, others: number): { readonly middle: Spot; readonly seats: readonly Spot[] } {
  const many = Math.min(ABREAST, others + 1);
  const apart = many > 1 ? Math.min(APART, (right - left - 10) / (many - 1)) : 0;
  const x = many > 1 ? Math.max(foot.x - TILE, Math.min(foot.x + TILE, (left + right) / 2)) : foot.x;
  const places = Array.from({ length: many }, (_, place) => x + (place - (many - 1) / 2) * apart);
  const from = (of: number) => (a: number, b: number): number => Math.abs(a - of) - Math.abs(b - of);
  const own = [...places].sort(from(foot.x))[0];
  return { middle: { x, y: y - IN }, seats: places.sort(from(own)).map((each) => ({ x: each, y: y - IN })) };
}

export interface DockKit {
  readonly screen: Screen;
  readonly land: StandingLand;
  readonly sky: WindowLight;
  readonly you: Standing;
  /** The team, whoever is first by the player's side. */
  readonly team: readonly Standing[];
}

export class DockPainter {
  private readonly kit: DockKit;
  private readonly painter: LandPainter;
  private readonly seated = new Map<Inked, Inked>();
  private readonly middle: Spot;
  private readonly seats: readonly Spot[];

  public constructor(kit: DockKit) {
    this.kit = kit;
    ({ middle: this.middle, seats: this.seats } = seatsAlong(endOfThePlanks(kit.land, kit.you.foot), kit.you.foot, kit.team.length));
    this.painter = new LandPainter(kit.screen, kit.land, kit.sky);
  }

  /** `up` is how much of the way they are to standing again, 0 to 1. */
  public paint(inks: Uint32Array, ms: number, middle: Spot, up = 0): void {
    const { screen, you, team } = this.kit;
    const { camera, down } = dockCamera(ms, up, middle, this.middle, screen);
    this.painter.paint(inks, camera, [], { sea: ms });
    if (camera.horizon > 0) {
      this.light(inks, camera.horizon, ms);
    }
    const settled = down > 0.55;
    const [own, ...others] = this.seats;
    others.map((seat, each) => ({ seat, each })).reverse().forEach(({ seat, each }) => {
      this.sit(camera, team[each], seat, each + 1, settled, ms);
    });
    this.sit(camera, you, { x: you.foot.x + (own.x - you.foot.x) * down, y: you.foot.y + (own.y - you.foot.y) * down }, 0, settled, ms);
  }

  private sit(camera: LandCamera, who: Standing, seat: Spot, order: number, settled: boolean, ms: number): void {
    const picture = who.from(settled ? 'up' : who.facing, 0);
    const at = this.painter.seen(camera, seat);
    if (!picture || !at) {
      return;
    }
    // Each hops down on to the edge a moment after the last, and breathes in their own time.
    const hop = Math.sin(eased(ms, 420 + order * 110, 660 + order * 110) * Math.PI) * 9 * at.scale;
    const breath = settled && Math.floor(ms / 620 + order * 0.7) % 4 === 0 ? 1 : 0;
    this.painter.put(settled ? this.sitting(picture) : picture, at.x, at.y - hop + breath, at.scale);
  }

  /** Somebody sat on an edge, from behind: their legs are over it. */
  private sitting(picture: Inked): Inked {
    let sat = this.seated.get(picture);
    if (!sat) {
      const height = picture.height - this.painter.under(picture) - LEGS;
      sat = { width: picture.width, height, inks: picture.inks.slice(0, picture.width * height) };
      this.seated.set(picture, sat);
    }
    return sat;
  }

  /** The sun going down or the moon up, its road on the water, and whatever goes by at that hour. */
  private light(inks: Uint32Array, horizon: number, ms: number): void {
    const { screen, sky } = this.kit;
    if (sky !== 'day') {
      this.shine(inks, horizon, ms, sky === 'night');
    }
    if (sky === 'night') {
      this.fallingStar(horizon, ms);
    } else {
      this.birds(screen.width, horizon, ms, sky === 'day' ? ink(88, 104, 144) : ink(72, 48, 96));
    }
  }

  private shine(inks: Uint32Array, horizon: number, ms: number, night: boolean): void {
    const { width, height } = this.kit.screen;
    const x = Math.round(width * 0.68);
    const y = Math.round(night ? horizon * 0.42 : horizon - 6);
    const reach = night ? 11 : 19;
    const disc = night ? ink(248, 248, 224) : ink(255, 232, 144);
    const glow = night ? ink(176, 192, 240) : ink(255, 184, 96);
    const crater = ink(216, 216, 200);
    for (let py = Math.max(0, y - reach * 3); py <= Math.min(height - 1, horizon, y + reach * 3); py += 1) {
      for (let px = Math.max(0, x - reach * 3); px < Math.min(width, x + reach * 3); px += 1) {
        const out = Math.hypot(px - x, py - y) / reach;
        const at = py * width + px;
        if (out < 1) {
          inks[at] = night && Math.hypot(px - x + 4, py - y + 3) < 3.2 ? crater : disc;
        } else if ((1 - (out - 1) / 2) * 0.62 > DITHER[(py & 3) * 4 + (px & 3)]) {
          inks[at] = into(inks[at], glow, 6);
        }
      }
    }
    // Its road on the water: dashes, wider as they come nearer, that never stay put.
    for (let row = Math.max(0, Math.ceil(horizon) + 1); row < height; row += 1) {
      const near = (row - horizon) / (height - horizon);
      const wide = (night ? 5 : 9) + near * (night ? 20 : 34);
      for (let dash = 0; dash < 3; dash += 1) {
        const tick = Math.floor(ms / 170 + chance(row, dash) * 9);
        if (chance(row * 7 + dash, tick) >= 0.5) {
          continue;
        }
        const long = 2 + Math.floor(chance(tick, row + dash) * (3 + near * 9));
        const from = Math.round(x + (chance(row + dash * 31, tick) - 0.5) * 2 * wide - long / 2);
        for (let k = 0; k < long; k += 1) {
          if (this.painter.isSea(from + k, row)) {
            inks[row * width + from + k] = near < 0.75 ? disc : glow;
          }
        }
      }
    }
  }

  /** One falls now and then, for whoever is still sat there. */
  private fallingStar(horizon: number, ms: number): void {
    const falls = ((ms % 5_200) - 2_100) / 400;
    if (falls <= 0 || falls >= 1) {
      return;
    }
    const { width } = this.kit.screen;
    // Never twice from the same place.
    const from = 0.08 + chance(Math.floor(ms / 5_200), 17) * 0.4;
    for (let k = 0; k < 16; k += 1) {
      this.painter.dot(width * from + (falls * 90 - k) * 1.1, horizon * 0.16 + (falls * 90 - k) * 0.36, 1, k < 3 ? ink(255, 255, 255) : ink(160, 176, 232));
    }
  }

  /** A flight of birds going home along the sky. */
  private birds(width: number, horizon: number, ms: number, wing: number): void {
    const lead = ((ms / 34 + 40) % (width + 120)) - 40;
    for (let each = 0; each < 7; each += 1) {
      const back = Math.ceil(each / 2);
      const x = lead - back * 9;
      const y = horizon * 0.4 + (each % 2 === 0 ? 1 : -1) * back * 4 - lead * 0.05;
      const lift = Math.floor(ms / 160 + each) % 2 === 0 ? 1 : 0;
      this.painter.dot(x, y, 1, wing);
      for (const side of [-2, -1, 1, 2]) {
        this.painter.dot(x + side, y - lift, 1, wing);
      }
    }
  }
}
