import type { WindowLight } from '../base/homeClock';
import { DITHER, ink, into, unit } from '../homeward/homewardInks';
import type { Direction } from '../movement/gridMovement';
import { SPOTTED_BOXES, SPOTTED_TALL, SPOTTED_WIDE } from '../world/spottedMark';
import { GETS_THERE_MS, STILL, type Entrance, type MovedAbout } from './entrance';
import { fadedInks, type Inked } from './inks';
import { LandPainter, behind, cameraFor, downAndBack, eased, mapView, viewBetween, type LandCamera, type LandFigure, type Screen, type Spot } from './landPaint';
import { greyLand, type StandingLand } from './landStanding';

/**
 * Through the hunter's eyes: the moment a raid's first hunter sees you, you see
 * yourself as they do. The view swings down off the map to behind their shoulder,
 * with you small in front of them and the dark closing in round you, their heart
 * going, and up again to where you both stand, and then it is a chase (Olly, 22 Dec
 * 2026: "it makes the game really pop and feel really cool. What other things can
 * we do").
 *
 * Once a raid, and nothing is lost by it: neither the clock nor the hunter goes on
 * while it plays, their "!" is only put up as it ends, so you have every moment of
 * the start on them you had, and any key ends it. The first few a save sees are the
 * long one. None with less motion asked for.
 *
 * Every frame is worked out from the time alone, Phaser-free; `raidMoment.ts` plays it over the raid.
 *
 * `HUNTER_EYES` false is a hunter seeing you as it was.
 */
export const HUNTER_EYES = true;

/** How many of a save's get the long one. */
export const WHOLE_LOOKS = 3;
/** How long one is, how long of that the view takes going down and coming back, and the beats of their heart. */
const LOOKS = {
  whole: { ms: 1_900, down: 480, back: 380, marked: 560, beats: [560, 760, 1_060, 1_260] },
  short: { ms: 1_150, down: 330, back: 330, marked: 360, beats: [360, 560] },
} as const;
/** Further off than this the two of them are not in one picture, in tiles. */
export const LOOKS_AS_FAR_AS = 12;
/** How far to one side of the hunter the view looks past them, in pixels of the map. */
const PAST_THEM = 17;

/** Where who they bring is stood: off to the side they hold nothing on, and a little in front, in pixels of the map. */
const BESIDE = { aside: 19, ahead: 7 };
/** How long it jumps for as their name goes up, and how high. */
const JUMPS = { ms: 320, high: 6 };

export const lookMs = (whole: boolean): number => (whole ? LOOKS.whole : LOOKS.short).ms;
/** The beats of their heart between two moments. */
export const heartBeats = (whole: boolean, was: number, ms: number): number => (whole ? LOOKS.whole : LOOKS.short).beats.filter((beat) => was < beat && ms >= beat).length;

/** Where it is seen from this far in, and how much of the way down that is. */
export function lookCamera(ms: number, whole: boolean, middle: Spot, hunter: Spot, you: Spot, screen: Screen): { readonly camera: LandCamera; readonly down: number } {
  const look = whole ? LOOKS.whole : LOOKS.short;
  const down = downAndBack(ms, look.ms, look.down, look.back);
  const straight = Math.atan2(you.x - hunter.x, hunter.y - you.y);
  const past = { x: hunter.x + Math.cos(straight) * PAST_THEM, y: hunter.y + Math.sin(straight) * PAST_THEM };
  const yaw = Math.atan2(you.x - past.x, past.y - you.y);
  // Leaning in on them the whole time it looks.
  const lean = unit((ms - look.down) / (look.ms - look.back - look.down));
  // A phone held upright has the height for more of the way between them, and none to spend on sky.
  const tall = screen.height > screen.width;
  const to = behind(past, yaw, screen, { tilt: tall ? 0.74 : 0.56, size: (tall ? 3.6 : 3) + lean * 0.4, row: screen.height * ((tall ? 0.9 : 1) + lean * 0.05) });
  return { camera: cameraFor(viewBetween(mapView(middle, screen), to, down)), down };
}

const QUARTERS: readonly Direction[] = ['up', 'right', 'down', 'left'];
const OPPOSITE: Readonly<Record<Direction, Direction>> = { up: 'down', down: 'up', left: 'right', right: 'left' };

/** Which side of somebody facing this way is seen, looking this way at them. */
export function sideSeen(facing: Direction, yaw: number): Direction {
  const turned = QUARTERS.indexOf(facing) - Math.round(yaw / (Math.PI / 2));
  return QUARTERS[((turned % 4) + 4) % 4];
}

/** Somebody it is about: the bottom of their picture, which way they face and what they look like from each side. */
export interface Standing {
  readonly foot: Spot;
  readonly facing: Direction;
  readonly from: (facing: Direction, step: number) => Inked | null;
}

export interface LookKit {
  readonly screen: Screen;
  readonly whole: boolean;
  readonly land: StandingLand;
  readonly sky: WindowLight;
  readonly hunter: Standing;
  readonly you: Standing;
  readonly partner: Standing | null;
  readonly others: readonly LandFigure[];
  /** Who they said they would bring, stood at their free side for as long as the view is down behind them. */
  readonly beside?: Standing | null;
  /** How much of the valley's colour has gone, in sixteenths: they and you keep yours (`feel/zeroHour.ts`). */
  readonly greyed?: number;
  /** Something of their own in it (`hunterEntrance.ts`), in place of the dark and the heart. */
  readonly entrance?: Entrance | null;
}

export class LookPainter {
  private readonly kit: LookKit;
  private readonly painter: LandPainter;
  private readonly others: readonly LandFigure[];
  /** How dark each pixel ever gets, worked out once. */
  private readonly edges: Uint8Array;

  public constructor(kit: LookKit) {
    this.kit = kit;
    const greyed = kit.greyed ?? 0;
    this.painter = new LandPainter(kit.screen, greyed > 0 ? greyLand(kit.land, greyed) : kit.land, kit.sky, greyed);
    this.others = greyed > 0 ? kit.others.map((each) => ({ ...each, picture: { ...each.picture, inks: fadedInks(each.picture.inks, greyed) } })) : kit.others;
    const { width, height } = kit.screen;
    this.edges = Uint8Array.from({ length: width * height }, (_, at) => {
      const x = at % width;
      const y = Math.floor(at / width);
      const dx = (x - width / 2) / (width * 0.5);
      const dy = (y - height * 0.46) / (height * 0.5);
      return Math.round(unit((Math.sqrt(dx * dx * 0.8 + dy * dy * 0.7) - 0.62) / 0.75) * 160 + DITHER[(y & 3) * 4 + (x & 3)] * 16);
    });
  }

  public paint(inks: Uint32Array, ms: number, middle: Spot): void {
    const { screen, whole, hunter, you, partner, beside, entrance } = this.kit;
    const { camera, down } = lookCamera(ms, whole, middle, hunter.foot, you.foot, screen);
    const moved = entrance?.you(ms) ?? STILL;
    const standing = ({ foot, facing, from }: Standing, kept: boolean, step = 0, { aside, lift, sunk = 0, at = foot, turned = false }: MovedAbout = STILL): LandFigure[] => {
      const whole = from(sideSeen(turned ? OPPOSITE[facing] : facing, camera.yaw), step);
      const rows = whole ? Math.ceil(whole.height * (1 - sunk)) : 0;
      return whole && rows > 0 ? [{ x: at.x + aside, y: at.y, lift, picture: sunk > 0 ? { ...whole, height: rows, inks: whole.inks.subarray(0, rows * whole.width) } : whole, kept }] : [];
    };
    const deep = down > 0.25;
    this.painter.paint(
      inks,
      camera,
      [...this.others, ...(entrance?.standing(ms) ?? []), ...(beside ? standing(deep ? { ...beside, from: (_side, step) => beside.from('right', step) } : beside, deep, Math.floor(ms / 230) % 2, this.bringing(beside, ms, down)) : []), ...(partner ? standing(partner, deep, Math.floor(ms / 230) % 2, { aside: -moved.aside, lift: moved.lift }) : []), ...standing(you, deep, 0, moved), ...standing(hunter, deep, 0, entrance?.them?.(ms))],
      { down: deep, laid: entrance?.ground(ms), over: entrance?.shade?.(ms) },
    );
    if (!entrance) {
      this.closeIn(inks, down, ms);
    }
    const at = this.painter.seen(camera, you.foot);
    const marked = eased(ms, (whole ? LOOKS.whole : LOOKS.short).marked, (whole ? LOOKS.whole : LOOKS.short).marked + 80);
    if (at && marked > 0 && down > 0.6 && ms < (entrance?.unmarked ?? Infinity)) {
      this.mark(at.x, at.y - (30 + moved.lift) * at.scale - Math.round(Math.sin(marked * Math.PI) * 4));
    }
    entrance?.over(inks, ms, down > 0.6 ? at : null);
  }

  /**
   * Where who they brought is by now: at their heels on the map, and at their side while
   * the view is down behind them, off its feet as the name goes up. There it is seen
   * looking up at them, not at you: the back of it could have been anybody.
   */
  private bringing({ foot }: Standing, ms: number, down: number): MovedAbout {
    const { hunter, you } = this.kit;
    const long = Math.max(1, Math.hypot(you.foot.x - hunter.foot.x, you.foot.y - hunter.foot.y));
    const [alongX, alongY] = [(you.foot.x - hunter.foot.x) / long, (you.foot.y - hunter.foot.y) / long];
    const side = { x: hunter.foot.x + alongY * BESIDE.aside + alongX * BESIDE.ahead, y: hunter.foot.y - alongX * BESIDE.aside + alongY * BESIDE.ahead };
    const jumps = unit((ms - GETS_THERE_MS) / JUMPS.ms);
    return { aside: 0, lift: Math.abs(Math.sin(jumps * Math.PI * 2)) * JUMPS.high, at: { x: foot.x + (side.x - foot.x) * down, y: foot.y + (side.y - foot.y) * down } };
  }

  /** The dark coming in from the edges as somebody fixes on one thing. */
  private closeIn(inks: Uint32Array, amount: number, ms: number): void {
    const held = amount * (1 + 0.1 * Math.sin(ms / 110));
    const dark = ink(16, 8, 32);
    const shares = Uint8Array.from({ length: 177 }, (_, step) => Math.min(13, Math.floor((step * held) / 11)));
    for (let at = 0; at < inks.length; at += 1) {
      const share = shares[this.edges[at]];
      if (share > 0) {
        inks[at] = into(inks[at], dark, share);
      }
    }
  }

  /** The raid's own "!", over a head. */
  private mark(x: number, foot: number): void {
    const left = Math.round(x) - Math.floor(SPOTTED_WIDE / 2);
    const top = Math.round(foot) - SPOTTED_TALL;
    for (const { colour, x: from, y, width, height } of SPOTTED_BOXES) {
      const inked = ink((colour >> 16) & 255, (colour >> 8) & 255, colour & 255);
      for (let row = 0; row < height; row += 1) {
        for (let column = 0; column < width; column += 1) {
          this.painter.dot(left + from + column, top + y + row, 1, inked);
        }
      }
    }
  }
}
