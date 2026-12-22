import type { WindowLight } from '../base/homeClock';
import { drawShip, holdsWith, RING_CHUNKS, type Riding } from '../film/planetShip';
import { OPENING_RAIDS } from '../hub/firstRaid';
import type { Direction } from '../movement/gridMovement';
import { createSeededRng } from '../run/rng';
import { sideSeen, type Standing } from './hunterEyes';
import { LandPainter, eased, lookingUp, type GroundShadow, type LandFigure, type Screen, type Spot } from './landPaint';
import type { StandingLand } from './landStanding';

/**
 * TEAM PLANET's ship goes over a raid: its shadow slides up the ground and over you,
 * the view comes down behind you as you look up, and there it is, bigger than the sky,
 * going away over the wood with your town still riding round on its ring (Olly, 22 Dec
 * 2026: "it makes the game really pop and feel really cool. What other things can we
 * do").
 *
 * What is on the ring is what you have not won back: a chunk of it is gone for every
 * place that has come home (`film/planetShip.ts`), so each time it comes there is less
 * of it, and once PIKACHU is home it never comes again.
 *
 * About one raid in five, never a save's first two, and only while nobody is after you.
 * Neither the clock nor a hunter goes on while it plays, and any key ends it. None with
 * less motion asked for.
 *
 * Every frame is worked out from the time alone, Phaser-free; `raidMoment.ts` plays it
 * over the raid.
 *
 * `SHIP_OVER` false is a sky with nothing in it.
 */
export const SHIP_OVER = true;

/** How often it comes, in raids, and the first raid it may: the first on the full clock. */
const ONE_RAID_IN = 5;
const FIRST_RAID = OPENING_RAIDS + 1;
/** How far into a raid it comes, at the soonest and at the latest. */
const COMES_MS = [40_000, 130_000] as const;
/** How long after a legendary bird's shadow has begun to cross. */
const AFTER_AN_OMEN_MS = 25_000;
/** With less than this on the clock it does not come at all. */
export const SHIP_LEAVES_MS = 60_000;
/** How long it waits for somebody walking to stand still a moment, so the next step they press is not what ends it. */
export const SHIP_WAITS_MS = 10_000;
/** With a legendary bird this near, in tiles, it waits: whoever has found one is looking at that. */
export const SHIP_KEEPS_OFF = 14;
/** Its own stream off a raid's seed, so nothing else a raid rolls moves by it. */
const SHIP_STREAM = 0x5419_b10b;

/** When it goes over this raid, on the raid's clock, or null for a raid it does not. `omenAtMs` is when a legendary bird's shadow crosses (`world/omens.ts`), if one does: the sky is only ever one thing's at a time. */
export function shipComesAt(seed: number, raid: number, home: number, omenAtMs = Number.NEGATIVE_INFINITY): number | null {
  if (!SHIP_OVER || raid < FIRST_RAID || home >= RING_CHUNKS) {
    return null;
  }
  const rng = createSeededRng(seed ^ SHIP_STREAM);
  if (rng.next() * ONE_RAID_IN >= 1) {
    return null;
  }
  return Math.max(Math.round(COMES_MS[0] + rng.next() * (COMES_MS[1] - COMES_MS[0])), omenAtMs + AFTER_AN_OMEN_MS);
}

/** How many of a save's get the long one. */
export const WHOLE_SHIPS = 3;
/** How long one is, when they look up, and when the ship itself comes over them. */
const SHIPS = {
  whole: { length: 3_000, from: 380, comes: 620 },
  short: { length: 2_000, from: 120, comes: 330 },
} as const;
/** Half the hull as it goes away over the wood, and how many times that it is overhead. */
const HULL = 24;
const OVERHEAD = 7;
/** Big enough to have everything on it that it has overhead. */
const OUT_OF_SIGHT = 41;
const AWAY = 0.55;

export const shipMs = (whole: boolean): number => (whole ? SHIPS.whole : SHIPS.short).length;

/** The ship from under it: a planet and its ring. */
const RINGED = (across: number, along: number): boolean => {
  const ring = across * across + ((along - across * 0.3) / 0.3) ** 2;
  return (ring < 1 && ring > 0.7) || across * across + along * along < 0.36;
};

/** Where its shadow is this far in: up the map from behind you, over you, and on. */
export function shipShadow(ms: number, whole: boolean, you: Spot): GroundShadow {
  return { x: you.x + 20, y: you.y + 250 - (ms / shipMs(whole)) * 800, wide: 124, deep: 124, yaw: 0, shape: RINGED };
}

export interface ShipKit {
  readonly screen: Screen;
  readonly whole: boolean;
  readonly land: StandingLand;
  readonly sky: WindowLight;
  readonly you: Standing;
  readonly partner: Standing | null;
  readonly others: readonly LandFigure[];
  /** What the town lost, on the ring, and how many places have come home. */
  readonly riding: readonly Riding[];
  readonly home: number;
}

export class ShipPainter {
  private readonly kit: ShipKit;
  private readonly painter: LandPainter;
  private readonly holds: (chunk: number) => boolean;

  public constructor(kit: ShipKit) {
    this.kit = kit;
    this.painter = new LandPainter(kit.screen, kit.land, kit.sky);
    this.holds = holdsWith(kit.home);
    // Drawn once out of sight as the raid stops, or the first sight of it is the slowest frame there is.
    drawShip({ width: 90, height: 90, data: new Uint32Array(90 * 90) }, 45, 45, OUT_OF_SIGHT, { ms: 0, holds: this.holds });
  }

  public paint(inks: Uint32Array, ms: number, middle: Spot): void {
    const { screen, whole, you, partner, others, sky, riding } = this.kit;
    const { length, from, comes } = whole ? SHIPS.whole : SHIPS.short;
    const { camera, down, up } = lookingUp(ms, { from, length, up: 0.25 }, middle, you.foot, screen);
    const deep = down > 0.25;
    const standing = ({ foot, facing, from: side }: Standing): LandFigure[] => {
      // Whichever way they were going, they turn to look at it.
      const turned: Direction = deep ? 'up' : facing;
      const picture = side(sideSeen(turned, camera.yaw), 0);
      return picture ? [{ ...foot, picture, kept: deep }] : [];
    };
    this.painter.paint(inks, camera, [...others, ...(partner ? standing(partner) : []), ...standing(you)], { down: deep, over: shipShadow(ms, whole, you.foot) });
    if (up <= 0.02) {
      return;
    }
    // Overhead it is bigger than the screen, and it goes away over the wood.
    const gone = eased(ms, comes, length - 200);
    const scale = OVERHEAD * (AWAY / OVERHEAD) ** gone;
    // What rides on the ring is as big as the ship is, and never a blur of blown-up pixels.
    const size = Math.max(0.35, Math.min(2, Math.round(scale) / 3));
    drawShip(
      { width: screen.width, height: screen.height, data: inks },
      screen.width / 2 + 22 + 34 * gone,
      camera.horizon - 26 - screen.height * 0.95 * (scale / OVERHEAD) ** 0.72 + Math.sin(ms / 300) * 1.5,
      HULL * scale,
      { ms, evening: sky === 'dusk' ? 1 : 0, riding: riding.map((thing) => ({ ...thing, scale: (thing.scale ?? 1) * size })), holds: this.holds },
    );
  }
}
