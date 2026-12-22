import type { WindowLight } from '../base/homeClock';
import { ink, unit } from '../homeward/homewardInks';
import type { Direction } from '../movement/gridMovement';
import { paintSpark } from './goldSpark';
import type { Inked } from './inks';
import { LandPainter, cameraFor, eased, mapView, viewBetween, type LandCamera, type LandFigure, type LandView, type Screen, type Spot } from './landPaint';
import type { StandingLand } from './landStanding';
import type { Faller } from './theDive';
import { TornCloud } from './tornCloud';

/**
 * Losing: the dive (`theDive.ts`) run backwards. They are lifted off the ground
 * where they fell with their partner, whoever is safe on their cap and what THE
 * LOCKER kept, up past the view and away; and what they dropped is left behind, a
 * gold spark getting smaller in the valley, till the cloud closes round it. The
 * next dive comes down past that same spark (`goldSpark.ts`), so they have seen
 * where to go back to (Olly's go-ahead of 22 Dec 2026, after the dive).
 *
 * Out of time, the valley is as grey as the last seconds left it (`feel/lastSeconds.ts`)
 * and goes black instead, and the spark is the last colour and the last light in it:
 * "fade to black if you don't make it" (the captain, 16 Dec 2026).
 *
 * Losing happens often, so a save sees the whole of it twice; after that, and
 * whenever nothing was left behind, it is over sooner than the wait it takes the
 * place of. Any key or tap ends it, on the picture it was going to end on, which
 * the losing card then stands in. Nobody who asks for less motion sees it, nor
 * does a raid lost indoors or given up from the title.
 *
 * Every frame is worked out from the time alone, Phaser-free; `riseView.ts` shows it.
 *
 * `THE_RISE` false is a loss without it.
 */
export const THE_RISE = true;

/** How many of a save's losses get the whole of it. */
export const WHOLE_RISES = 2;

type Stretch = readonly [from: number, to: number];
interface RiseTimes {
  readonly lasts: number;
  /** When they go up past the view, when the view itself goes up, and when the cloud closes or the dark comes. */
  readonly lifts: Stretch;
  readonly climbs: Stretch;
  readonly shuts: Stretch;
}
const WHOLE: RiseTimes = { lasts: 2_400, lifts: [280, 1_240], climbs: [320, 2_200], shuts: [1_300, 2_340] };
const SHORT: RiseTimes = { lasts: 1_250, lifts: [60, 660], climbs: [80, 1_150], shuts: [560, 1_220] };

export const riseTimes = (whole: boolean): RiseTimes => (whole ? WHOLE : SHORT);

/** How much of the cloud is still open round the spark as it ends, of the half-height of the screen. */
const LEFT_OPEN = 0.86;
const WIDE_OPEN = 2.7;
/** How far round where they fell the ground keeps its colour, in pixels of the map: what the raid itself kept round them. */
export const KEEPS_ITS_COLOUR = 56;
/** How dark the valley is as the clock's loss ends, in sixteenths. */
const DARKEST = 13;
const BLACK = ink(8, 8, 16);
const WHITE = ink(255, 255, 255);
/** How many times their own size somebody is as they go by the view. */
const CLOSE = 3;
/** How far down the player's picture whoever rides on the cap sits. */
const CAP_SITS = 13;
/** Turning over as they go, a quarter at a time. */
const QUARTERS: readonly Direction[] = ['down', 'left', 'up', 'right'];
const TURNS_MS = 130;

/** The view this far up, 0 to 1: from the raid's own map to high over it, still on where they fell. */
export function riseCamera(t: number, middle: Spot, fell: Spot, screen: Screen): LandCamera {
  const to: LandView = { x: fell.x, y: fell.y - 24, yaw: 0.6, size: 0.3, row: screen.height * 0.6, tilt: 0.56, back: 720 };
  return cameraFor({ ...viewBetween(mapView(middle, screen), to, t), yaw: 0.6 * eased(t) });
}

export interface RiseKit {
  readonly screen: Screen;
  readonly whole: boolean;
  /** Lost to the clock rather than in a fight. */
  readonly dark: boolean;
  /** How much of the valley's colour had gone by then, in sixteenths. */
  readonly greyed: number;
  readonly land: StandingLand;
  readonly sky: WindowLight;
  readonly cloud: Inked | null;
  /** The point of the map in the middle of the raid's own screen. */
  readonly middle: Spot;
  readonly you: Faller;
  readonly partner: Faller | null;
  readonly cap: Faller['from'] | null;
  /** What THE LOCKER kept: it goes with them. */
  readonly kept: readonly Inked[];
  /** The bag they dropped, or null with nothing left behind. */
  readonly bag: Inked | null;
  readonly others: readonly LandFigure[];
}

export class RisePainter {
  private readonly kit: RiseKit;
  private readonly painter: LandPainter;
  private readonly cloud: TornCloud | null;

  public constructor(kit: RiseKit) {
    this.kit = kit;
    this.painter = new LandPainter(kit.screen, kit.land, kit.sky);
    this.cloud = kit.dark ? null : new TornCloud(kit.screen, kit.cloud, this.fellAt(riseTimes(kit.whole).lasts));
  }

  /** Where on the screen they fell, this far in: where the spark is. */
  public fellAt(ms: number): Spot & { readonly scale: number } {
    const { screen, you } = this.kit;
    return this.painter.seen(this.camera(ms), you.foot) ?? { x: screen.width / 2, y: screen.height / 2, scale: 1 };
  }

  public paint(inks: Uint32Array, ms: number): void {
    const { painter, cloud } = this;
    const { whole, dark, greyed, you, partner, cap, bag, others } = this.kit;
    const { lifts, shuts } = riseTimes(whole);
    painter.paint(inks, this.camera(ms), bag ? [...others, { ...you.foot, y: you.foot.y + 1 - this.hop(ms), picture: bag }] : others);
    const shut = eased(ms, ...shuts);
    const fell = this.fellAt(ms);
    if (greyed > 0) {
      painter.drain(greyed, { x: fell.x, y: fell.y - 8 * fell.scale, radius: KEEPS_ITS_COLOUR * fell.scale });
    }
    if (dark) {
      painter.wash(BLACK, Math.round(DARKEST * shut));
    } else if (shut > 0) {
      cloud?.paint(inks, WIDE_OPEN + (LEFT_OPEN - WIDE_OPEN) * shut, ms);
    }
    if (bag) {
      // Off their feet, it is seen for what it is.
      paintSpark(painter, { x: fell.x, y: fell.y - 4 }, ms, eased(ms, (lifts[0] + lifts[1]) / 2, lifts[1] + 200));
    }
    if (partner) {
      this.goesUp(partner, ms - 90, 34);
    }
    this.goesUp(you, ms, 0, cap);
    if (!dark) {
      painter.wash(WHITE, Math.round(13 * (1 - unit(ms / 170))));
    }
  }

  private camera(ms: number): LandCamera {
    const { whole, middle, you, screen } = this.kit;
    return riseCamera(eased(ms, ...riseTimes(whole).climbs), middle, you.foot, screen);
  }

  /** How far off the ground the bag is: it drops from them and bounces the once. */
  private hop(ms: number): number {
    const t = ms / (this.kit.whole ? 260 : 140);
    return t < 0.55 ? 14 * (1 - (t / 0.55) ** 2) : 4 * Math.sin(Math.PI * unit((t - 0.55) / 0.45));
  }

  /** Somebody going up from where they stood, past the view and out of it over the top. */
  private goesUp({ foot, from }: Faller, ms: number, aside: number, rides?: Faller['from'] | null): void {
    const { painter } = this;
    const { whole, screen, kept } = this.kit;
    const [starts, gone] = riseTimes(whole).lifts;
    const t = unit((ms - starts) / (gone - starts));
    const at = painter.seen(this.camera(ms), foot);
    const turned = QUARTERS[Math.floor(Math.max(0, ms - starts) / TURNS_MS) % 4];
    const picture = from(turned, 0);
    if (t >= 1 || !at || !picture) {
      return;
    }
    const up = t ** 1.6;
    const size = CLOSE ** up;
    const x = at.x * (1 - up) + (screen.width / 2 + aside * size) * up;
    const y = at.y * (1 - up) - 16 * up + painter.under(picture) * (size - 1);
    const mine = rides === undefined ? [] : kept;
    this.circling(mine, ms, x, y - 12 * size, size, t, false);
    painter.put(picture, x, y, size);
    const mate = rides?.(turned, Math.floor(ms / 120) % 2);
    if (mate) {
      painter.put(mate, x, y - (picture.height - CAP_SITS) * size + painter.under(mate) * size, size);
    }
    this.circling(mine, ms, x, y - 12 * size, size, t, true);
  }

  /** What was kept going round them, the near side of it in front of them and the far side behind. */
  private circling(kept: readonly Inked[], ms: number, x: number, y: number, size: number, t: number, near: boolean): void {
    const out = unit(t * 5) * size;
    kept.forEach((picture, each) => {
      const angle = ms / 170 + (each / kept.length) * Math.PI * 2;
      if (out > 0 && Math.sin(angle) >= 0 === near) {
        this.painter.put(picture, x + Math.cos(angle) * 19 * out, y + Math.sin(angle) * 6 * out + picture.height * size * 0.3, size * 0.6);
      }
    });
  }
}
