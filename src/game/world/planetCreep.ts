import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';

/**
 * Two scarecrows that come after whoever is not looking at them, a hop at a time, and
 * are two scarecrows to whoever is: grandmother's footsteps, played by TEAM PLANET over
 * GARDENER IVY's watering can (`planetScarecrows.ts`). Turned round on with their noses
 * all but touching somebody, it is they who lose their nerve; and whoever never turns
 * round has a friend at their heels who does.
 *
 * It stops nobody, and nobody is ever harder up for it: they are in nobody's way, and
 * the can is had whatever they do. What each does in a frame is here;
 * `planetScarecrowsView.ts` draws it.
 */
export type Who = 0 | 1;

/** One of them: the tile the foot of the pole is on, and the hop it is in the middle of. */
export interface Creeper {
  readonly at: GridPosition;
  readonly to: GridPosition | null;
  readonly ms: number;
  /** How many hops it has come: none, and it is where it was found. */
  readonly hops: number;
}

/** Whoever has them behind. */
export interface Followed {
  readonly at: GridPosition;
  readonly facing: Direction;
  /** Whether a pole can come down there: not in water, or in a wall, or on anybody. */
  readonly open: (tile: GridPosition) => boolean;
}

/** Where they were found, his pole two tiles along from hers. The foot of each is between two tiles until it hops. */
export const foundAt = ({ x, y }: GridPosition): readonly [Creeper, Creeper] => {
  const one = (who: Who): Creeper => ({ at: { x: x + 0.5 + who * 2, y }, to: null, ms: 0, hops: 0 });
  return [one(0), one(1)];
};

export const HOP_MS = 250;
export const HOP_HIGH = 13;
/** As far as a hop goes, over whatever is in the way of it. */
const HOP_TILES = 2;
/** No pole comes down nearer whoever it is than this, nor on top of the other. */
const ROOM = 2;
/** Near enough to be nose to nose; and near enough behind to be felt there. */
export const NOSE_TO_NOSE = 3;
const AT_THEIR_HEELS = 5;

export const tilesApart = (a: GridPosition, b: GridPosition): number => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Whether whoever is looking that way has it in front of them, and not to one side or behind. */
export const isWatched = (crow: GridPosition, { at, facing }: Pick<Followed, 'at' | 'facing'>): boolean => {
  const { x, y } = DIRECTION_DELTAS[facing];
  const along = (crow.x - at.x) * x + (crow.y - at.y) * y;
  const aside = Math.abs((crow.x - at.x) * y) + Math.abs((crow.y - at.y) * x);
  return along > 0 && aside <= along + 2;
};

/**
 * Where each wants to be: right behind them, clear of the friend at their heels, who is
 * on the tile between. One behind the other to somebody going across, and at a shoulder
 * each of somebody going up or down, or they would stand over the pair of them.
 */
export const heelsOf = ({ at, facing }: Pick<Followed, 'at' | 'facing'>, who: Who): GridPosition => {
  const { x, y } = DIRECTION_DELTAS[facing];
  return x !== 0 ? { x: at.x - x * (who === 0 ? 3 : 5), y: at.y } : { x: at.x + (who === 0 ? -2 : 2), y: at.y - y };
};

/** The best place to come down nearer to where it wants to be, or none, and it waits for them to walk on. */
export function nextHop(crow: GridPosition, goal: GridPosition, whom: Followed, other: GridPosition): GridPosition | null {
  const far = (tile: GridPosition): number => Math.hypot(tile.x - goal.x, tile.y - goal.y);
  let best: GridPosition | null = null;
  let least = far(crow) - 0.4;
  for (let y = Math.ceil(crow.y - HOP_TILES); y <= crow.y + HOP_TILES; y += 1) {
    for (let x = Math.ceil(crow.x - HOP_TILES); x <= crow.x + HOP_TILES; x += 1) {
      const tile = { x, y };
      if (far(tile) < least && tilesApart(tile, whom.at) >= ROOM && tilesApart(tile, other) >= ROOM && whom.open(tile)) {
        best = tile;
        least = far(tile);
      }
    }
  }
  return best;
}

/** One of them, a frame on. A hop begun is come down from, whoever has turned round in the middle of it. */
export function creep(crow: Creeper, who: Who, whom: Followed, other: Creeper, deltaMs: number): Creeper {
  if (crow.to) {
    const ms = crow.ms + deltaMs;
    return ms >= HOP_MS ? { at: crow.to, to: null, ms: 0, hops: crow.hops + 1 } : { ...crow, ms };
  }
  if (isWatched(crow.at, whom)) {
    return crow;
  }
  const to = nextHop(crow.at, heelsOf(whom, who), whom, other.to ?? other.at);
  return to ? { ...crow, to, ms: 0 } : crow;
}

/** Where it is, along its hop, and how many pixels off the ground. */
export const inTheAir = ({ at, to, ms }: Creeper): GridPosition & { readonly high: number } => {
  const share = to ? Math.min(1, ms / HOP_MS) : 0;
  const between = (from: number, till: number): number => from + (till - from) * share;
  return { x: between(at.x, to?.x ?? at.x), y: between(at.y, to?.y ?? at.y), high: Math.round(HOP_HIGH * Math.sin(Math.PI * share)) };
};

/** It has come all this way, it is right there, and they are looking at it. */
export const isCaught = (crow: Creeper, whom: Pick<Followed, 'at' | 'facing'>): boolean =>
  crow.hops > 0 && !crow.to && tilesApart(crow.at, whom.at) <= NOSE_TO_NOSE && isWatched(crow.at, whom);
/** Walked right up to, or into. */
export const isTooClose = (crow: Creeper, whom: Pick<Followed, 'at'>): boolean => tilesApart(crow.at, whom.at) < ROOM;
/** Right behind them, with nobody looking. */
export const isAtTheirHeels = (crow: Creeper, whom: Pick<Followed, 'at' | 'facing'>): boolean =>
  crow.hops > 0 && tilesApart(crow.at, whom.at) <= AT_THEIR_HEELS && !isWatched(crow.at, whom);

/** How long they stand it, nose to nose. */
export const STANDS_IT_MS = 700;
/** How long whoever has the can and never turns round has them there, before their friend does. */
export const FRIEND_TURNS_MS = 2400;
/** And how long they will come after somebody who has it, if they never get near enough. */
export const GIVES_UP_MS = 15_000;
/** From losing it: a look of horror, and then they are off their poles and running. */
export const OFF_THE_POLE_MS = 480;
