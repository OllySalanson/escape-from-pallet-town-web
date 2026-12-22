import type { WindowLight } from '../base/homeClock';
import { ink, unit } from '../homeward/homewardInks';
import { chance } from '../homeward/homewardTown';
import type { Direction } from '../movement/gridMovement';
import { ARRIVAL_MS, TOUCH_DOWN_MS, arrivalPose, ringShows } from '../world/raidArrival';
import { heldIn, paintBag } from './bagLeftBehind';
import type { Inked } from './inks';
import { LandPainter, cameraFor, eased, mapView, viewBetween, wayTo, type LandCamera, type LandFigure, type LandView, type Screen, type Spot } from './landPaint';
import type { StandingLand } from './landStanding';

/**
 * The dive: the jump into a raid never cuts. The cloud tears open high over the
 * valley and the ground comes up, faster and faster, and is the raid's own map at
 * the moment they touch down on it (Olly, 22 Dec 2026, of the view over the
 * player's shoulder: "it makes the game really pop and feel really cool. What other
 * things can we do").
 *
 * It takes the place of the fall in `world/raidArrival.ts` and of nothing else: the
 * ring closes over the last of it, the press that sticks the landing is timed as it
 * always was, and the thump, the dust and the partner's bounce are the raid's own,
 * on its own map. A save's first jumps see the whole of it; after those it is the
 * last stretch alone, which takes no longer than the landing did without it. Any
 * key before the ring is out ends it, and so does any but OK after. The raid's clock
 * has not started. A player who asks for less motion lands as they always did, with
 * no fall at all.
 *
 * Every frame is worked out from the time alone, Phaser-free; `diveView.ts` shows it.
 *
 * `THE_DIVE` false is the landing without it.
 */
export const THE_DIVE = true;

/** How many of a save's jumps get the whole dive. */
export const WHOLE_DIVES = 3;
/** How long the whole fall is, from the cloud tearing open to touching down. */
export const DIVE_MS = 1_500;
/** How long before touching down the short one opens: the landing's own fall, to the millisecond. */
const SHORT_MS = TOUCH_DOWN_MS;

/** How long before the landing's own clock (`arrivalPose`) starts a dive opens: what it adds to a landing. */
export const diveLead = (whole: boolean): number => (whole ? DIVE_MS - SHORT_MS : 0);
/** What a landing takes with a dive in it, all told. */
export const landingMs = (whole: boolean): number => diveLead(whole) + ARRIVAL_MS;

/** What a press does to a dive, this far into the landing: a try at the landing, the end of the fall, or nothing once they are down. */
export function divePress(elapsedMs: number, isOk: boolean): 'landing' | 'ends' | null {
  if (elapsedMs >= TOUCH_DOWN_MS) {
    return null;
  }
  return isOk && ringShows(elapsedMs) ? 'landing' : 'ends';
}

/** How wide the bright edge of the torn cloud is, of the half-height of the screen. */
const RIM = 0.24;
/** How long the cloud takes to tear open. */
const TEARS_MS = { whole: 620, short: 300 } as const;
/** How high above its tile the partner still is as the player touches down: it lands a beat later, as it always has. */
export const PARTNER_FALLS_FROM = 56;
/** How far to the side of the player the partner falls, on the screen. */
const PARTNER_ASIDE = -58;
/** And the player to the other, when what they left behind is what is between the two of them: on the side it does not go past as the view turns. */
const YOU_ASIDE = 46;
/** How many times its own size somebody is as the cloud opens. */
const CLOSE = 3;
/** How far down the player's picture whoever rides on the cap sits. */
const CAP_SITS = 13;
const QUARTERS: readonly Direction[] = ['up', 'right', 'down', 'left'];

const between = (ms: number, from: number, to: number): number => unit((ms - from) / (to - from));

/** How much of the whole fall is behind them this far into the landing, 0 to 1. */
const fallen = (elapsedMs: number): number => unit(1 - (TOUCH_DOWN_MS - elapsedMs) / DIVE_MS);

/** Which way the view looks as the cloud opens, with nothing down there of theirs. */
const LOOKS = -0.7;
/** With something of theirs down there it looks at that, for this much of the way down before it turns. */
const HOLDS_TILL = 0.36;

/** The view this far through the fall, 0 to 1: out of the cloud looking over the valley, to what they left behind if there is any, and down to the raid's own map. */
export function diveCamera(t: number, middle: Spot, screen: Screen, toIt: number | null = null): LandCamera {
  const looks = toIt ?? LOOKS;
  const turned = toIt === null ? eased(t * 1.15) : eased(t, HOLDS_TILL, 0.97);
  const from: LandView = { x: middle.x, y: middle.y - 40, yaw: looks, size: 0.3, row: screen.height * 0.74, tilt: 0.46, back: 700 };
  const view = viewBetween(from, mapView(middle, screen), t ** 1.7);
  return cameraFor({ ...view, yaw: looks * (1 - turned) });
}

/** Somebody falling: where the bottom of their picture is once they are down, and what they look like from each side at each step. */
export interface Faller {
  readonly foot: Spot;
  readonly from: (facing: Direction, step: number) => Inked | null;
}

export interface DiveKit {
  readonly screen: Screen;
  readonly whole: boolean;
  readonly land: StandingLand;
  readonly sky: WindowLight;
  /** The cloud the jump went into, a sheet that repeats: what tears open is the same one. */
  readonly cloud: Inked | null;
  readonly you: Faller;
  readonly partner: Faller | null;
  /** Whoever rides on the player's cap, for the jump: they are off it and safe home before the ground. */
  readonly cap: Faller['from'] | null;
  /** Everybody and everything else that is out on the map. */
  readonly others: readonly LandFigure[];
  /** The bag the last raid lost, and where it lies (`bagLeftBehind.ts`): the cloud opens looking that way. */
  readonly left?: (Spot & { readonly bag: Inked }) | null;
}

export class DivePainter {
  private readonly kit: DiveKit;
  private readonly painter: LandPainter;
  /** The cloud's own shape, worked out once: how far out each pixel is, and which way, in 256ths of a turn. */
  private readonly out: Float32Array;
  private readonly way: Uint8Array;

  public constructor(kit: DiveKit) {
    this.kit = kit;
    this.painter = new LandPainter(kit.screen, kit.land, kit.sky);
    const { width, height } = kit.screen;
    this.out = new Float32Array(width * height);
    this.way = new Uint8Array(width * height);
    for (let y = 0, at = 0; y < height; y += 1) {
      const dy = (y - height / 2) / (height / 2);
      for (let x = 0; x < width; x += 1, at += 1) {
        const dx = (x - width / 2) / (width / 2);
        this.out[at] = Math.sqrt(dx * dx + dy * dy);
        this.way[at] = (Math.atan2(dy, dx) / (Math.PI * 2)) * 256;
      }
    }
  }

  /** Where on the screen the player is to land, this far into the landing. */
  public lands(elapsedMs: number, middle: Spot): Spot {
    const { screen, you } = this.kit;
    return this.painter.seen(this.camera(fallen(elapsedMs), middle), you.foot) ?? { x: screen.width / 2, y: screen.height / 2 };
  }

  /** The picture this far into the landing, with this point of the map in the middle of the screen. */
  public paint(inks: Uint32Array, elapsedMs: number, middle: Spot): void {
    const { kit, painter } = this;
    const { whole, you, partner } = kit;
    const t = fallen(elapsedMs);
    const ms = t * DIVE_MS;
    const camera = this.camera(t, middle);
    painter.paint(inks, camera, kit.others);
    this.theirs(camera, ms, t);
    this.wind(ms, t);
    const lands = this.lands(elapsedMs, middle);
    const side = kit.left && kit.left.x > you.foot.x ? -1 : 1;
    if (partner) {
      const at = painter.seen(camera, partner.foot) ?? lands;
      this.falls(partner, t, { x: at.x, y: at.y - arrivalPose(TOUCH_DOWN_MS, false, PARTNER_FALLS_FROM).partnerHeight }, side * PARTNER_ASIDE, ms + 140, null);
    }
    this.falls(you, t, lands, kit.left ? side * YOU_ASIDE : 0, ms, kit.cap);
    const open = whole ? ms : ms - (DIVE_MS - SHORT_MS);
    this.cloud(inks, 1 - eased(open, 60, whole ? TEARS_MS.whole : TEARS_MS.short), open);
  }

  private camera(t: number, middle: Spot): LandCamera {
    const { screen, left, you } = this.kit;
    return diveCamera(t, middle, screen, left ? wayTo(you.foot, left) : null);
  }

  /** What they left behind last time, shining: at the edge of the screen that is its way once they are too low to see it, and gone as they are down. */
  private theirs(camera: LandCamera, ms: number, t: number): void {
    const { left, screen, you } = this.kit;
    const shining = 1 - between(t, 0.93, 0.99);
    // Down, it is the raid's own map that has it.
    if (left && shining > 0) {
      const way = wayTo(you.foot, left) - camera.yaw;
      // Behind the view there is only the way to it.
      const at = this.painter.seen(camera, left) ?? { x: screen.width / 2 + Math.sin(way) * 1e5, y: screen.height / 2 - Math.cos(way) * 1e5 };
      paintBag(this.painter, left.bag, heldIn(at, screen), ms, shining);
    }
  }

  /** Wind and scraps of cloud going up past them. */
  private wind(ms: number, t: number): void {
    const { width, height } = this.kit.screen;
    const pale = ink(240, 248, 255);
    for (let each = 0; each < 26; each += 1) {
      const life = (ms / (210 + chance(each, 1) * 160) + chance(each, 2)) % 1;
      const angle = chance(each, 3) * Math.PI * 2;
      const from = 26 + life * life * width * 0.75;
      const long = (3 + life * 26 * (0.4 + t)) * (1 - between(t, 0.86, 1));
      for (let k = 0; k < long; k += 1) {
        this.painter.dot(width / 2 + Math.cos(angle) * (from + k), height / 2 + Math.sin(angle) * (from + k) * 0.7, 1, pale);
      }
    }
  }

  /** Somebody falling away from the view to where they land, turning over as they go. */
  private falls({ from }: Faller, t: number, lands: Spot, aside: number, ms: number, rides: DiveKit['cap']): void {
    const { screen } = this.kit;
    const fell = t ** 1.35;
    const size = CLOSE * (1 / CLOSE) ** fell;
    const turned = QUARTERS[(3 + Math.floor(ms / 95) * 3) % 4];
    const picture = from(turned, 0);
    if (!picture) {
      return;
    }
    const x = (screen.width / 2 + aside) * (1 - fell) + lands.x * fell;
    const foot = screen.height * 0.78 * (1 - fell) + lands.y * fell - Math.sin(fell * Math.PI) * 26 + this.painter.under(picture) * (size - 1);
    this.painter.put(picture, x, foot, size);
    const mate = rides?.(turned, Math.floor(ms / 120) % 2);
    if (mate) {
      this.homeOffTheCap(mate, t, x, foot - (picture.height - CAP_SITS) * size, size);
    }
  }

  /** On the cap till the ground is near, then up off it and home in a wink of light: SAFE is what the edge said of it. */
  private homeOffTheCap(mate: Inked, t: number, x: number, seat: number, size: number): void {
    const off = between(t, 0.7, 0.86);
    const y = seat - off * 26;
    if (off < 1) {
      const small = size * (1 - off * 0.85);
      this.painter.put(mate, x, y + this.painter.under(mate) * small, small, off > 0.35 ? ink(255, 248, 216) : undefined);
    }
    for (let each = 0; off > 0.5 && t < 0.96 && each < 8; each += 1) {
      const out = 4 + (t - 0.78) * 90;
      const angle = (each / 8) * Math.PI * 2;
      this.painter.dot(x + Math.cos(angle) * out, y - 8 + Math.sin(angle) * out, 2, ink(255, 232, 144));
    }
  }

  /** The cloud the jump ends in, tearing open from its middle. */
  private cloud(inks: Uint32Array, amount: number, ms: number): void {
    if (amount <= 0) {
      return;
    }
    const { out, way } = this;
    const [bright, pale] = [ink(248, 248, 248), ink(192, 208, 240)];
    // It drifts as it did when they went into it (`arenaDiveView.ts`), from the same place.
    const sheet = this.kit.cloud;
    const { width, height } = this.kit.screen;
    const across = Math.round(ms / 4);
    const down = Math.round(ms / 2);
    const torn = Float32Array.from({ length: 256 }, (_, turn) => {
      const angle = (turn / 256) * Math.PI * 2;
      return 1 + 0.12 * Math.sin(angle * 5 + ms / 240) + 0.09 * Math.abs(Math.sin(angle * 8 - ms / 190));
    });
    // Whole till it begins to go, rim and all.
    const hole = (1 - amount) * 2.2 - RIM;
    for (let y = 0, at = 0; y < height; y += 1) {
      const row = sheet ? ((y + down) % sheet.height) * sheet.width : 0;
      for (let x = 0; x < width; x += 1, at += 1) {
        const inside = out[at] * torn[way[at]] - hole;
        if (inside >= RIM && sheet) {
          inks[at] = sheet.inks[row + ((x + across) % sheet.width)];
        } else if (inside >= 0) {
          inks[at] = inside > 0.1 ? bright : pale;
        }
      }
    }
  }
}
