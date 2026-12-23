import type { PidgeyNow } from '../base/pidgeyFindsJoy';
import { sameTile } from '../base/partner';
import { SEND_OUT_OPEN_MS } from '../base/partnerSendOut';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { facingToward } from './guards';

/**
 * Lost on the way home from MISSION 1, the PIDGEY just caught knows the way.
 *
 * Nothing hunts anybody on that raid and no clock is on the screen
 * (`hub/pidgeyMission.ts`), so nothing ever called a player who wandered off with
 * their PIDGEY caught and the bike come for them: one walked about MILLBROOK for
 * eight minutes, with the green arrow on the screen all the while (the judge of the
 * first ten minutes, 22 Dec 2026).
 *
 * So after a while no nearer the ride, it comes out of its ball. It looks at them,
 * thinks of the ride, flies a little of the way, comes down on the road where they can
 * see it, and calls. Come up to, it is off again. Left, it comes back for them, and after a few
 * goes it gives up and gets back in its ball for a good while: somebody having a
 * look round is not nagged. Nobody says a word, their feet are never taken, and
 * nothing waits for it. Home from this raid it does the same for JOY
 * (`base/pidgeyFindsJoy.ts`).
 *
 * Phaser-free: `pidgeyKnowsTheWayView.ts` draws it.
 */

/** No nearer the ride for this long, and somebody is not on their way to it. */
export const STRAYED_MS = 20_000;
/** This many steps nearer than they have been yet, and they are. */
export const NEARER_BY = 4;

/** How somebody is getting on with going home: the nearest the ride they have been, and how long since they got nearer. */
export interface Stray {
  readonly nearest: number;
  readonly ms: number;
}

export const setsOut = (stepsToRide: number): Stray => ({ nearest: stepsToRide, ms: 0 });

export const strayedOn = (stray: Stray, stepsToRide: number, deltaMs: number): Stray =>
  stepsToRide <= stray.nearest - NEARER_BY ? setsOut(stepsToRide) : { ...stray, ms: stray.ms + deltaMs };

/** Whether it comes out for them now: twice as long to wait after every time it has. */
export const lostNow = (stray: Stray, timesOut: number): boolean => stray.ms >= STRAYED_MS * 2 ** timesOut;

/** What it has to know of the ground, asked of the raid as it stands. */
export interface TheWay {
  /** The walk left to the ride from a tile, in steps and with grass counted dearer (`compassRoute.ts`), or less than nothing where there is none. */
  toRide(tile: GridPosition): number;
  /** The tile this many steps on along the walk to the ride. */
  along(from: GridPosition, steps: number): GridPosition;
  /** Whether it can come down there: on the screen with a little to spare, open, and nobody on it. */
  lands(tile: GridPosition): boolean;
  /** Whether a tile is on the screen. */
  seen(tile: GridPosition): boolean;
}

/** Whoever it is leading: the tile they are on, and where they are drawn, part-way between two, in tiles. */
export interface Led {
  readonly tile: GridPosition;
  readonly at: GridPosition;
}

/** What is heard of it: out of its ball, its call, and back in. */
export type PidgeySound = 'out' | 'call' | 'in';

/** How far along the walk it flies ahead, where the screen has the room. */
const AHEAD_STEPS = 7;
/** And the least that is worth flying. */
const LEAST_AHEAD_STEPS = 2;
/** Come this close, they are with it, and it goes on. */
const WITH_IT_TILES = 2;
/** Out of its ball, it has a look at them before it goes, for long enough to see what it is thinking of. */
export const LOOKS_MS = 1_500;
/** Down for this long at least, so it is seen to land. */
const DOWN_MS = 260;
/** Not come up to, it calls, and calls again. */
export const CALLS_AFTER_MS = 2_400;
const CALLS_EVERY_MS = 3_200;
/** Waited this long, it comes back for them. */
export const COMES_BACK_MS = 8_000;
/** Sooner if they have gone right off and it is not on the screen. */
const LEFT_BEHIND_MS = 1_200;
/** Come back for them this often with nobody following, it gives up. */
export const GIVES_UP_AFTER = 3;
/** Each tile through the air: nearly twice as quick as they walk. */
const FLIES_TILE_MS = 80;
const LEAST_FLIGHT_MS = 280;
/** How high it flies, in pixels. */
const FLIES_AT = 16;
const WING_MS = 90;
const HOP = { forMs: 260, high: 5 } as const;

type Doing =
  | { readonly is: 'ball' | 'looks' | 'sits'; readonly at: GridPosition }
  | { readonly is: 'flies'; readonly from: GridPosition; readonly to: GridPosition }
  /** Back to whoever caught it, wherever they have got to. */
  | { readonly is: 'home'; readonly from: GridPosition };

const apart = (a: GridPosition, b: GridPosition): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const flightMs = (from: GridPosition, to: GridPosition): number => Math.max(LEAST_FLIGHT_MS, Math.hypot(to.x - from.x, to.y - from.y) * FLIES_TILE_MS);

/** Where it comes down next for somebody stood at `from`: as far ahead of them as can be seen, or null with nowhere to go to. */
export function nextPerch(from: GridPosition, way: TheWay): GridPosition | null {
  for (let steps = AHEAD_STEPS; steps >= LEAST_AHEAD_STEPS; steps -= 1) {
    const tile = way.along(from, steps);
    // Never on the ride's own tile, which is theirs to step on to.
    if (apart(from, tile) >= LEAST_AHEAD_STEPS && way.toRide(tile) > 0 && way.lands(tile)) {
      return tile;
    }
  }
  return null;
}

/** One time out of its ball, from the throw until it is back in. */
export class PidgeyShowsTheWay {
  private doing: Doing;
  /** Since it began doing that. */
  private ms = 0;
  /** All along, for its wings. */
  private wingMs = 0;
  private callsAt = CALLS_AFTER_MS;
  private hoppedAt: number | null = null;
  /** How often it has come back for somebody who was not following. */
  private leftBehind = 0;
  private facing: Direction = 'down';
  private back = false;

  /** Thrown down on to `at`. */
  public constructor(at: GridPosition) {
    this.doing = { is: 'ball', at };
  }

  /** Back in its ball: there is nothing more to it. */
  public get done(): boolean {
    return this.back;
  }

  /** How long since its ball was thrown, for the ball's own flight and sparks. */
  public get thrownMs(): number {
    return this.wingMs;
  }

  /**
   * Thinking of the ride, for them to see: as it comes out, and from its first call
   * to somebody who has not come. Not of anything while it flies, nor to somebody
   * right behind it.
   */
  public get thinks(): boolean {
    return this.doing.is === 'looks' ? this.ms >= DOWN_MS : this.doing.is === 'sits' && this.ms >= CALLS_AFTER_MS;
  }

  /** A frame on, and what is heard in it. */
  public update(deltaMs: number, led: Led, way: TheWay): readonly PidgeySound[] {
    if (this.back) {
      return [];
    }
    this.ms += deltaMs;
    this.wingMs += deltaMs;
    const { doing } = this;
    switch (doing.is) {
      case 'ball':
        if (this.ms < SEND_OUT_OPEN_MS) {
          return [];
        }
        this.begin({ is: 'looks', at: doing.at }, this.ms - SEND_OUT_OPEN_MS);
        this.looksAt(led.tile, doing.at);
        this.hoppedAt = DOWN_MS;
        return ['out', 'call'];
      case 'looks':
        this.looksAt(led.tile, doing.at);
        if (this.ms >= LOOKS_MS) {
          this.goesOn(doing.at, led.tile, way);
        }
        return [];
      case 'flies':
        if (this.ms >= flightMs(doing.from, doing.to)) {
          this.begin({ is: 'sits', at: doing.to }, this.ms - flightMs(doing.from, doing.to));
          this.looksAt(led.tile, doing.to);
          this.callsAt = CALLS_AFTER_MS;
        }
        return [];
      case 'sits':
        return this.waitsFor(doing.at, led.tile, way);
      case 'home':
        if (this.ms < flightMs(doing.from, led.at)) {
          this.facing = facingToward(doing.from, led.tile);
          return [];
        }
        this.back = true;
        return ['in'];
    }
  }

  /** Where it is, for somebody drawn at `led`: null while it is in its ball. */
  public now(led: Led): PidgeyNow | null {
    const { doing, facing } = this;
    if (doing.is === 'ball') {
      return null;
    }
    const wing: 0 | 1 = Math.floor(this.wingMs / WING_MS) % 2 === 0 ? 0 : 1;
    if (doing.is === 'flies' || doing.is === 'home') {
      const to = doing.is === 'flies' ? doing.to : led.at;
      const share = Math.min(1, this.ms / flightMs(doing.from, to));
      return {
        x: doing.from.x + (to.x - doing.from.x) * share,
        y: doing.from.y + (to.y - doing.from.y) * share,
        lift: Math.round(FLIES_AT * Math.min(1, share * 4, (1 - share) * 4)),
        facing,
        pose: wing,
        seen: true,
      };
    }
    const hop = this.hoppedAt === null ? 0 : Math.min(1, Math.max(0, (this.ms - this.hoppedAt) / HOP.forMs));
    const lift = Math.round(HOP.high * Math.sin(Math.PI * hop));
    return { ...doing.at, lift, facing, pose: lift > 0 ? 1 : 0, seen: true };
  }

  private waitsFor(at: GridPosition, player: GridPosition, way: TheWay): readonly PidgeySound[] {
    this.looksAt(player, at);
    if (this.ms < DOWN_MS) {
      return [];
    }
    // With it, or gone on past it.
    if (apart(player, at) <= WITH_IT_TILES || way.toRide(player) <= way.toRide(at)) {
      this.leftBehind = 0;
      this.goesOn(at, player, way, true);
      return [];
    }
    if (this.ms >= COMES_BACK_MS || (this.ms >= LEFT_BEHIND_MS && !way.seen(at))) {
      this.leftBehind += 1;
      if (this.leftBehind >= GIVES_UP_AFTER) {
        this.begin({ is: 'home', from: at });
      } else {
        this.goesOn(at, player, way);
      }
      return [];
    }
    if (this.ms >= this.callsAt) {
      this.hoppedAt = this.callsAt;
      this.callsAt += CALLS_EVERY_MS;
      return ['call'];
    }
    return [];
  }

  /** Off to the next place ahead of them, or home with nowhere further to lead somebody who is `withIt`: the ride is in front of them. */
  private goesOn(from: GridPosition, player: GridPosition, way: TheWay, withIt = false): void {
    const to = nextPerch(player, way);
    if (!to || (withIt && way.toRide(to) >= way.toRide(from))) {
      this.begin({ is: 'home', from });
      return;
    }
    if (sameTile(from, to)) {
      // Nowhere better to be: it waits where it is.
      this.begin({ is: 'sits', at: from }, DOWN_MS);
      this.callsAt = CALLS_AFTER_MS;
      return;
    }
    this.begin({ is: 'flies', from, to });
    this.facing = facingToward(from, to);
  }

  private begin(doing: Doing, alreadyMs = 0): void {
    this.doing = doing;
    this.ms = alreadyMs;
    this.hoppedAt = null;
  }

  private looksAt(player: GridPosition, at: GridPosition): void {
    if (!sameTile(player, at)) {
      this.facing = facingToward(at, player);
    }
  }
}
