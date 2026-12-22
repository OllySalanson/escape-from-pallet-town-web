import type { WindowLight } from '../base/homeClock';
import { chance } from '../film/pixels';
import { DITHER, ink, into } from '../homeward/homewardInks';
import type { Direction } from '../movement/gridMovement';
import type { OmenBird } from '../world/omens';
import { sideSeen, type Standing } from './hunterEyes';
import type { Inked } from './inks';
import { LandPainter, NIGHTFALL, eased, lookingUp, type GroundShadow, type LandFigure, type Screen, type Spot } from './landPaint';
import type { StandingLand } from './landStanding';

/**
 * A legendary bird comes home as you find where it roosts: its shadow goes over you,
 * the view comes down behind you as you turn to look, the sky darkens, and it comes
 * down out of it in its own light and lands (Olly, 22 Dec 2026: "it makes the game
 * really pop and feel really cool. What other things can we do").
 *
 * Its perch is empty until it does, and it comes the first time in a raid that you are
 * near and can see where it stands. After that it is where it always was, for the rest
 * of the raid, and nothing about meeting it is any different. Any key ends it with the
 * bird landed, neither the clock nor a hunter goes on while it plays, and with less
 * motion asked for the bird is simply there.
 *
 * Every frame is worked out from the time alone, Phaser-free; `raidMoment.ts` plays it
 * over the raid.
 *
 * `LEGEND_LANDS` false is a bird that is on its perch from the start.
 */
export const LEGEND_LANDS = true;

/** How many of a save's get the long one. */
export const WHOLE_LANDINGS = 3;
/** How near somebody standing still is, in tiles, when it comes, and somebody walking on. */
const COMES_AT = 7;
const COMES_ANYWAY_AT = 5;
/** Nearer than this it is on its perch, whatever else has the screen. */
const THERE_AT = 3;

/** What a bird that has not landed yet does with somebody this near: nothing, comes down, or is there. `free` is a screen with nothing else on it, and its perch in sight. */
export function birdDoes(apart: number, walking: boolean, free: () => boolean): 'waits' | 'lands' | 'stands' {
  if (apart <= (walking ? COMES_ANYWAY_AT : COMES_AT) && free()) {
    return 'lands';
  }
  return apart <= THERE_AT ? 'stands' : 'waits';
}

/** How long one is, when they look up, when the bird is first seen and when it lands. */
const LANDINGS = {
  whole: { length: 3_000, from: 380, seen: 860, lands: 1_950 },
  short: { length: 2_000, from: 80, seen: 330, lands: 1_120 },
} as const;
const landing = (whole: boolean): (typeof LANDINGS)[keyof typeof LANDINGS] => (whole ? LANDINGS.whole : LANDINGS.short);
export const legendMs = (whole: boolean): number => landing(whole).length;
export const legendLandsAt = (whole: boolean): number => landing(whole).lands;

/** Each bird's own light, what comes off it and which way that goes, and what it lands in. */
const BIRDS: Readonly<Record<OmenBird, { readonly glow: number; readonly hot: number; readonly rises: 1 | -1; readonly dust: readonly [number, number] }>> = {
  articuno: { glow: ink(120, 200, 255), hot: ink(240, 252, 255), rises: -1, dust: [ink(248, 252, 255), ink(176, 208, 240)] },
  zapdos: { glow: ink(255, 224, 72), hot: ink(255, 252, 216), rises: 1, dust: [ink(232, 224, 208), ink(176, 160, 136)] },
  moltres: { glow: ink(255, 144, 40), hot: ink(255, 248, 208), rises: 1, dust: [ink(232, 224, 208), ink(176, 160, 136)] },
};
/** How big it is beside everybody else, and as the map has it. */
const SIZE = 1.9;
const SIZE_ON_THE_MAP = 0.5;
/** How far up it comes from, in pixels of the map. */
const FROM_UP = 230;
/** How dark it goes, in sixteenths. */
const DARKEST = 7;
const FLASH = ink(255, 248, 232);

/** A great bird from under it, its wings wide, flying the way `along` runs back from. */
const WINGED = (across: number, along: number): boolean => {
  const out = Math.abs(across);
  const front = -0.34 + 0.42 * out ** 1.6;
  const back = 0.2 - 0.12 * out + 0.09 * Math.sin(out * 26);
  return (
    (out < 0.94 && along > front && along < back) ||
    (out / 0.13) ** 2 + ((along + 0.12) / 0.62) ** 2 < 1 ||
    (along > 0.3 && along < 0.86 - out * 0.7 && out < 0.05 + (along - 0.3) * 0.62)
  );
};

/** Which way its perch is from them, as a view looks (0 is up the map, turning right), and the nearest way they can turn to face it. */
export const wayTo = (you: Spot, perch: Spot): number => Math.atan2(perch.x - you.x, you.y - perch.y);
const facingAlong = (yaw: number): Direction => (['up', 'right', 'down', 'left'] as const)[((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4];

/** Where its shadow is this far in: from behind them, over them, and on to its perch. Null once it has landed. */
export function legendShadow(ms: number, whole: boolean, you: Spot, perch: Spot): GroundShadow | null {
  const { lands } = landing(whole);
  if (ms >= lands) {
    return null;
  }
  const yaw = wayTo(you, perch);
  const gone = Math.min(1, ms / (lands * 0.52));
  const along = gone * 290 - 200;
  const aside = 190 - gone * 220;
  return {
    x: you.x + Math.sin(yaw) * along + Math.cos(yaw) * aside,
    y: you.y - Math.cos(yaw) * along + Math.sin(yaw) * aside,
    wide: 96 * (0.86 + 0.14 * Math.sin(ms / 95)),
    deep: 78,
    yaw: yaw - 0.65,
    shape: WINGED,
  };
}

export interface LegendKit {
  readonly screen: Screen;
  readonly whole: boolean;
  readonly land: StandingLand;
  readonly sky: WindowLight;
  readonly you: Standing;
  readonly partner: Standing | null;
  readonly others: readonly LandFigure[];
  readonly bird: OmenBird;
  readonly picture: Inked;
  readonly perch: Spot;
}

export class LegendPainter {
  private readonly kit: LegendKit;
  private readonly painter: LandPainter;
  private inks: Uint32Array = new Uint32Array(0);

  public constructor(kit: LegendKit) {
    this.kit = kit;
    this.painter = new LandPainter(kit.screen, kit.land, kit.sky);
  }

  public paint(inks: Uint32Array, ms: number, middle: Spot): void {
    this.inks = inks;
    const { screen, whole, you, partner, others, perch } = this.kit;
    const { length, from, lands } = landing(whole);
    const yaw = wayTo(you.foot, perch);
    const { camera, down } = lookingUp(ms, { from, length, up: 0.16, yaw }, middle, you.foot, screen);
    const since = ms - lands;
    const shaken = since >= 0 && since < 320 ? Math.round(Math.sin(since / 18) * 5 * (1 - since / 320)) : 0;
    const deep = down > 0.25;
    const standing = ({ foot, facing, from: side }: Standing): LandFigure[] => {
      const picture = side(sideSeen(deep ? facingAlong(yaw) : facing, camera.yaw), 0);
      return picture ? [{ ...foot, picture, kept: deep }] : [];
    };
    this.painter.paint(
      inks,
      { ...camera, horizon: camera.horizon + shaken },
      [...others, this.flying(ms, down), ...(partner ? standing(partner) : []), ...standing(you)],
      { down: deep, over: legendShadow(ms, whole, you.foot, perch) },
    );
    if (since >= 0 && since < 90) {
      this.painter.wash(FLASH, Math.round(8 * (1 - since / 90)));
    }
  }

  /** The bird where it is this far in, drawn in its turn: the dark over all that is beyond it, then its light, then itself. */
  private flying(ms: number, down: number): LandFigure {
    const { whole, bird, picture, perch } = this.kit;
    const { seen, lands } = landing(whole);
    const t = Math.max(0, Math.min(1, (ms - seen) / (lands - seen)));
    const landed = ms >= lands;
    // Down out of the sky in one long curve, slower as its wings catch it.
    const high = (1 - t) ** 1.9;
    const dark = Math.round(DARKEST * eased(ms, 0, lands * 0.36) * (1 - eased(ms, lands, lands + 260)));
    return {
      ...perch,
      picture,
      kept: true,
      draws: (at) => {
        this.painter.wash(NIGHTFALL, dark);
        if (t <= 0) {
          return dark;
        }
        const scale = at.scale * (landed ? SIZE_ON_THE_MAP + (SIZE - SIZE_ON_THE_MAP) * down : SIZE);
        const x = at.x + Math.sin(high * 2.2) * 60 * at.scale;
        const foot = at.y - high * FROM_UP * at.scale;
        const { glow, hot, rises, dust } = BIRDS[bird];
        const shining = (0.55 + 0.35 * t) * (landed ? down : 1);
        this.light(x, foot - 32 * scale, 62 * scale * (0.86 + 0.14 * Math.sin(ms / 90)), glow, shining);
        if (landed) {
          this.burst(x, foot - this.painter.under(picture) * scale, (ms - lands) / 460, scale * 0.8, dust);
        }
        const flap = landed ? (ms < lands + 90 ? 0.82 : 1) : Math.floor(ms / 105) % 2 === 0 ? 1 : 0.9;
        this.painter.put(picture, x, foot, scale, undefined, flap);
        if (down > 0.3) {
          this.shed(ms, x, foot - 28 * scale, scale * 0.8, rises, glow, hot);
        }
        // Whoever is nearer than it stands in its light.
        return Math.round(dark * (1 - shining * 0.75));
      },
    };
  }

  /** Its own light round it, in rings. */
  private light(x: number, y: number, reach: number, colour: number, strength: number): void {
    const { width, height } = this.kit.screen;
    const { inks } = this;
    for (let row = Math.max(0, Math.floor(y - reach)); row < Math.min(height, y + reach); row += 1) {
      for (let column = Math.max(0, Math.floor(x - reach)); column < Math.min(width, x + reach); column += 1) {
        const near = (1 - Math.hypot(column - x, row - y) / reach) * strength + (DITHER[(row & 3) * 4 + (column & 3)] - 0.5) * 0.16;
        if (near > 0.06) {
          const at = row * width + column;
          inks[at] = into(inks[at], colour, near > 0.5 ? 9 : near > 0.28 ? 6 : 3);
        }
      }
    }
  }

  /** Embers going up off it, or snow coming down. */
  private shed(ms: number, x: number, y: number, size: number, rises: 1 | -1, glow: number, hot: number): void {
    for (let each = 0; each < 22; each += 1) {
      const life = ((ms + chance(each, 1) * 900) % 900) / 900;
      const side = (chance(each, 2) - 0.5) * 70 * size;
      this.painter.dot(x + side + Math.sin(life * 7 + each) * 5, y - (chance(each, 4) - 0.5) * 40 * size - rises * life * 34 * size, life < 0.5 ? 2 : 1, life < 0.3 ? hot : glow);
    }
  }

  /** What it lands on, thrown up round it. */
  private burst(x: number, y: number, t: number, scale: number, [light, dark]: readonly [number, number]): void {
    if (t >= 1) {
      return;
    }
    for (let each = 0; each < 40; each += 1) {
      const angle = (each / 40) * Math.PI * 2;
      const out = (16 + 46 * (1 - (1 - t) ** 2.4)) * scale * (0.86 + chance(each, 7) * 0.28);
      const size = Math.max(1, Math.round((1 - t) * 3 * scale));
      this.painter.dot(x + Math.cos(angle) * out, y + Math.sin(angle) * out * 0.3 - Math.sin(t * Math.PI) * chance(each, 5) * 16 * scale, size, each % 3 === 0 ? dark : light);
    }
  }
}
