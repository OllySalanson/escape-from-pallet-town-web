import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import type { StandoffGround } from './planetStandoff';

/**
 * The little girl's SUN HAT, the last mission of all: TEAM PLANET's MEOWTH has it on.
 *
 * It was the one raid with nobody on it. The hat lay in the grass, was picked up, and
 * that was the run up to the end of the story. Now it lies at THE LOST PICNIC, beside
 * the picnic, and there is a tail sticking out of the back of it. Somebody comes: the
 * hat gets up, has one look at them, drops down over its own eyes and is off round the
 * rug as fast as it can go - at once, if they walk straight up to it.
 *
 * It is far too big for a MEOWTH, and that is the joke and the rule. It runs from the
 * feet it can hear behind it and cannot see a thing in front. Go after it and it is
 * always just round the corner; turn round, and it runs into you. And there is no
 * getting it wrong: it is quicker than anybody on foot, so whoever only chases it is
 * lapped and has it in the back of the legs, whoever stands still has it in the front
 * of them, whoever presses OK has it off its head as it goes by, and left alone it is
 * giddy after `LAPS` and the hat comes off by itself. It cannot be lost and nobody is
 * taught a thing.
 *
 * The hat is the player's, and comes down on their head as it always has
 * (`feel/hatWorn.ts`). MEOWTH sees stars, sees the player, and goes home with the
 * sandwich.
 *
 * Where it is and what moves when is here; `planetHatView.ts` draws it.
 */
export const PLANET_HAT_ERRAND = 'sun-hat';
export const PLANET_HAT_TEXTURE = 'planetHat';
export const PLANET_HAT_PATH = 'assets/planet-hat.png';
/** A square this wide, over a MEOWTH's own (`scripts/draw-planet-hat.mjs`). */
export const PLANET_HAT_CELL = 32;
export const HAT_FRAMES = { on: { down: 0, up: 1, left: 2, right: 3 }, lying: [4, 5], picnic: 6, eaten: 7, sandwich: 8 } as const;

export interface PlanetHat {
  readonly mapId: WorldMapId;
  /** The top of the rug's two tiles, one over the other, which nobody walks over. */
  readonly position: GridPosition;
  /** Where the hat lies, on the ring round it. */
  readonly start: GridPosition;
}

/** Asked of the picnic: with its lunch on it, and after. */
export const PICNIC_SAYS = ['Somebody has had a very small bite out of the sandwich.'] as const;
export const PICNIC_AFTER = ['The sandwich has gone.'] as const;

export const rugTiles = ({ x, y }: GridPosition): GridPosition[] => [{ x, y }, { x, y: y + 1 }];

const RING: readonly (readonly [number, number])[] = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [1, 2], [0, 2], [-1, 2], [-1, 1], [-1, 0]];
/** The ten tiles round the rug, clockwise from its top left corner. */
export const ringRound = ({ x, y }: GridPosition): GridPosition[] => RING.map(([across, down]) => ({ x: x + across, y: y + down }));

const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;
/** How far from where the raid laid the hat the picnic may be, in tiles: the same glade. */
const FARTHEST = 9;

/**
 * Where the picnic is: the nearest ground to the hat with a clear way all round it, out
 * of the tall grass, so nothing wild comes up in the middle of it. `steps` is how far a
 * tile is on foot from the landing, and the hat is on the side of the rug away from
 * whoever comes. Undefined where there is no room, and then it lies in the grass as it
 * always did.
 */
export function hatSeat(thing: GridPosition, ground: StandoffGround, steps: (tile: GridPosition) => number): Pick<PlanetHat, 'position' | 'start'> | undefined {
  const free = (tile: GridPosition): boolean => ground.open(tile) || same(tile, thing);
  const clear = (tile: GridPosition): boolean => ground.walked(tile) && !ground.inGrass(tile);
  let best: GridPosition | undefined;
  let nearest = Number.POSITIVE_INFINITY;
  for (let y = thing.y - FARTHEST; y <= thing.y + FARTHEST; y += 1) {
    for (let x = thing.x - FARTHEST; x <= thing.x + FARTHEST; x += 1) {
      const away = Math.hypot(x - thing.x, y + 0.5 - thing.y);
      if (away < nearest && rugTiles({ x, y }).every((tile) => free(tile) && !ground.inGrass(tile)) && ringRound({ x, y }).every(clear)) {
        best = { x, y };
        nearest = away;
      }
    }
  }
  const start = best && ringRound(best).filter(free).sort((a, b) => steps(b) - steps(a))[0];
  return best && start ? { position: best, start } : undefined;
}

// -- what it does ------------------------------------------------------------

/** Somebody this near the hat has it up, in tiles as the crow flies; or a step from the ring round the rug. */
const UP_WITHIN = 2.5;
export function getsUp(hat: Pick<PlanetHat, 'position' | 'start'>, player: GridPosition): boolean {
  const { x, y } = hat.position;
  const besideTheRing = player.x >= x - 2 && player.x <= x + 2 && player.y >= y - 2 && player.y <= y + 3;
  return besideTheRing || Math.hypot(player.x - hat.start.x, player.y - hat.start.y) <= UP_WITHIN;
}

/** The hat lifts, there are two eyes under it, and it drops over them again; and then it is off. */
export const PEEPS_AT_MS = 90;
export const HAT_DROPS_AT_MS = 430;
export const BOLTS_AT_MS = 560;
const LIFTED = 8;
/** How far off its eyes the hat is, `ms` after it saw somebody, in pixels. */
export function hatLifted(ms: number): number {
  if (ms < PEEPS_AT_MS) {
    return Math.round((LIFTED * Math.max(0, ms)) / PEEPS_AT_MS);
  }
  return ms < HAT_DROPS_AT_MS ? LIFTED : Math.max(0, Math.round(LIFTED * (1 - ((ms - HAT_DROPS_AT_MS) / 60) ** 2)));
}

/** Quicker than a walk (`STEP_DURATION_MS`) and slower than a bicycle. */
export const HAT_STEP_MS = 112;
/** How many times round before it is giddy. */
export const LAPS = 4;

/** How far anybody can grab a hat from, in tiles. */
export const GRABS_WITHIN = 2;

/** Everybody it could run into: where they are, and where they are stepping to. */
export interface InTheWay {
  readonly player: { readonly at: GridPosition; readonly to: GridPosition | null };
  readonly partner: GridPosition | undefined;
}

const facingTo = (from: GridPosition, to: GridPosition): Direction =>
  (Object.keys(DIRECTION_DELTAS) as Direction[]).find((way) => from.x + DIRECTION_DELTAS[way].x === to.x && from.y + DIRECTION_DELTAS[way].y === to.y) ?? 'down';

/**
 * MEOWTH under the hat, from getting up to coming to a stop: a step at a time round
 * the rug, the way that starts away from whoever woke it.
 */
export class HatRun {
  private readonly ring: readonly GridPosition[];
  private way: 1 | -1;
  private at: number;
  private steps = 0;
  private stepMs = 0;
  private ms = 0;
  private stopped: 'you' | 'partner' | 'giddy' | undefined;

  public constructor(hat: Pick<PlanetHat, 'position' | 'start'>, from: GridPosition) {
    this.ring = ringRound(hat.position);
    this.at = this.ring.findIndex((tile) => same(tile, hat.start));
    const away = (way: 1 | -1): number => [1, 2, 3].reduce((far, step) => far + Math.hypot(this.tileAt(step * way).x - from.x, this.tileAt(step * way).y - from.y), 0);
    this.way = away(-1) > away(1) ? -1 : 1;
  }

  /** How long since it saw somebody. */
  public get sinceMs(): number {
    return this.ms;
  }

  public get running(): boolean {
    return this.ms >= BOLTS_AT_MS && !this.stopped;
  }

  /** What stopped it: the player, whoever is at their heel, or having been round too many times. */
  public get ended(): 'you' | 'partner' | 'giddy' | undefined {
    return this.stopped;
  }

  /** The tile it is on, or has just left. */
  public get tile(): GridPosition {
    return this.tileAt(0);
  }

  /** The tile it is running on to. */
  public get next(): GridPosition {
    return this.tileAt(this.way);
  }

  public get facing(): Direction {
    return this.running || this.steps > 0 ? facingTo(this.tile, this.next) : 'down';
  }

  /** How much of the way on to the next tile it is. */
  public get share(): number {
    return this.stopped ? 0 : this.stepMs / HAT_STEP_MS;
  }

  public update(deltaMs: number, around: InTheWay): void {
    if (this.stopped) {
      return;
    }
    const before = this.ms;
    this.ms += deltaMs;
    if (before < BOLTS_AT_MS && this.startledBy(around.player)) {
      this.ms = Math.max(this.ms, BOLTS_AT_MS);
      if ([around.player.at, around.player.to].some((tile) => tile !== null && same(tile, this.next))) {
        this.way = this.way === 1 ? -1 : 1;
      }
      return;
    }
    let left = this.ms - Math.max(before, BOLTS_AT_MS);
    if (left <= 0) {
      return;
    }
    // A long frame is as many steps as it is, each of them looked at (`movement/stepClock.ts`).
    for (; !this.meets(around) && left > 0; ) {
      const step = Math.min(left, HAT_STEP_MS - this.stepMs);
      this.stepMs += step;
      left -= step;
      if (this.stepMs >= HAT_STEP_MS) {
        this.stepMs = 0;
        this.at = this.indexOf(this.way);
        this.steps += 1;
        if (this.steps >= this.ring.length * LAPS) {
          this.stopped = 'giddy';
          return;
        }
      }
    }
  }

  /** Somebody at `from` presses OK: it is off at once if it has not gone yet, and gone past them it has no hat. Whether they have it. */
  public grabbedFrom(from: GridPosition): boolean {
    const near = Math.max(Math.abs(this.tile.x - from.x), Math.abs(this.tile.y - from.y)) <= GRABS_WITHIN;
    if (this.stopped || !near) {
      return false;
    }
    if (!this.running) {
      this.ms = Math.max(this.ms, BOLTS_AT_MS);
      return false;
    }
    this.stopped = 'you';
    return true;
  }

  /** Whether somebody is on top of it before it is ready: they never slowed down, and see it go all the same. */
  private startledBy({ at, to }: InTheWay['player']): boolean {
    return this.ms > PEEPS_AT_MS && [at, to].some((tile) => tile !== null && Math.abs(tile.x - this.tile.x) + Math.abs(tile.y - this.tile.y) <= 1);
  }

  /** Whether it has run into somebody: stood on the tile it is stepping to or on its own, or stepping to the one it is nearly on. */
  private meets({ player, partner }: InTheWay): boolean {
    const [on, next] = [this.tile, this.next];
    // Stepping on to the tile it is on is only close behind it: it is quicker, and gone by the time they are there.
    const arriving = this.stepMs >= HAT_STEP_MS / 2;
    if (same(player.at, next) || same(player.at, on) || (arriving && player.to !== null && same(player.to, next))) {
      this.stopped = 'you';
    } else if (partner && same(partner, next)) {
      this.stopped = 'partner';
    }
    return this.stopped !== undefined;
  }

  private indexOf(steps: number): number {
    return (this.at + steps + this.ring.length * 4) % this.ring.length;
  }

  private tileAt(steps: number): GridPosition {
    return this.ring[this.indexOf(steps)];
  }
}

/** Run into somebody: it sits there with stars round its head, sees who it is, and goes. */
export const SEES_YOU_AT_MS = 900;
export const OFF_AT_MS = 1250;
/** Where each of the three stars is from the top of its head, and whether it is behind it. */
export function starsRound(ms: number): readonly { readonly x: number; readonly y: number; readonly behind: boolean }[] {
  return [0, 1, 2].map((star) => {
    const turn = (ms / 620 + star / 3) * Math.PI * 2;
    return { x: Math.round(Math.cos(turn) * 9), y: Math.round(Math.sin(turn) * 3), behind: Math.sin(turn) < 0 };
  });
}
