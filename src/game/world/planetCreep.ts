import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';

/**
 * Two scarecrows that come after whoever has just taken GARDENER IVY's watering can from
 * beside them, a hop at a time, and are two scarecrows whenever they are looked at:
 * grandmother's footsteps, played by TEAM PLANET (`planetScarecrows.ts`). They are right
 * behind the player as the can is held up. Turned round on, nose to nose, it is they who
 * lose their nerve; and whoever never turns round has a friend at their heels who does.
 *
 * Nobody is ever harder up for it: the can is had already, and whoever walks up to them is
 * looking at them, which is the end of them. What each does in a frame is here;
 * `planetScarecrowsView.ts` draws it.
 */
export type Who = 0 | 1;

/** One of them: the tile the foot of the pole is on, and the hop it is in the middle of. */
export interface Creeper {
  readonly at: GridPosition;
  readonly to: GridPosition | null;
  /** Into the hop; or since it came down from the last one. */
  readonly ms: number;
  /** How many hops it has come: none, and it is where it was found. */
  readonly hops: number;
}

/** Whoever has them behind. */
export interface Followed {
  readonly at: GridPosition;
  readonly facing: Direction;
  /** Whether a pole can come down there: not in water, or in a wall, or on anybody, or on anything a raid is for. */
  readonly open: (tile: GridPosition) => boolean;
}

export const HOP_MS = 250;
export const HOP_HIGH = 13;
/** Between one hop and the next, creeping: just so long that they take turns, with a beat between. */
const RESTS_MS = 330;
const HE_STARTS_MS = 40;
/** They creep a tile at a time, and further only over something in the way; but left behind by more than this they come bounding, with no rest. */
const CREEPS_TILES = 1;
const BOUNDS_TILES = 2;
const LEFT_BEHIND_BY = 4;
/** No pole comes down nearer whoever it is than this, nor nearer the other. */
const ROOM = 2;
/** Near enough to be nose to nose; and near enough behind to be felt there. */
export const NOSE_TO_NOSE = 3;
const AT_THEIR_HEELS = 5;

/** Where they were found, his pole two tiles along from hers. The foot of each is between two tiles until it hops. She goes first. */
export const foundAt = ({ x, y }: GridPosition): readonly [Creeper, Creeper] => {
  const one = (who: Who): Creeper => ({ at: { x: x + 0.5 + who * 2, y }, to: null, ms: who === 0 ? RESTS_MS : HE_STARTS_MS, hops: 0 });
  return [one(0), one(1)];
};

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
 * on the tile between, and far enough back to be in front of them, turned round and a
 * step on. One behind the other to somebody going across, and one to each side behind
 * somebody going up or down, or they would stand over the pair of them.
 */
export const heelsOf = ({ at, facing }: Pick<Followed, 'at' | 'facing'>, who: Who): GridPosition => {
  const { x, y } = DIRECTION_DELTAS[facing];
  return x !== 0 ? { x: at.x - x * (who === 0 ? 3 : 5), y: at.y } : { x: at.x + (who === 0 ? -2 : 2), y: at.y - y * 2 };
};

/** Whether whoever it is would be behind it on the screen: a pole and who is on it are three tiles high, and wide. */
const hides = (tile: GridPosition, { x, y }: GridPosition): boolean => Math.abs(tile.x - x) < 2 && tile.y >= y && tile.y <= y + 2;

const farFrom = (a: GridPosition, b: GridPosition): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The best place to come down nearer to where it wants to be, so far off at the most: or none, and it stays. */
function nextHop(crow: GridPosition, goal: GridPosition, whom: Followed, other: GridPosition, reach: number): GridPosition | null {
  let best: GridPosition | null = null;
  let least = farFrom(crow, goal) - 0.4;
  for (let y = Math.ceil(crow.y - reach); y <= crow.y + reach; y += 1) {
    for (let x = Math.ceil(crow.x - reach); x <= crow.x + reach; x += 1) {
      const tile = { x, y };
      if (farFrom(tile, goal) < least && tilesApart(tile, whom.at) >= ROOM && tilesApart(tile, other) >= ROOM && !hides(tile, whom.at) && whom.open(tile)) {
        best = tile;
        least = farFrom(tile, goal);
      }
    }
  }
  return best;
}

/** One of them, a frame on. A hop begun is come down from, whoever has turned round in the middle of it. */
export function creep(crow: Creeper, who: Who, whom: Followed, other: Creeper, deltaMs: number): Creeper {
  const ms = crow.ms + deltaMs;
  if (crow.to) {
    return ms >= HOP_MS ? { at: crow.to, to: null, ms: 0, hops: crow.hops + 1 } : { ...crow, ms };
  }
  const goal = heelsOf(whom, who);
  const isLeft = crow.hops > 0 && tilesApart(crow.at, whom.at) > LEFT_BEHIND_BY;
  if (isWatched(crow.at, whom) || ms < (isLeft ? 0 : RESTS_MS)) {
    return { ...crow, ms };
  }
  const beside = other.to ?? other.at;
  const to = (isLeft ? null : nextHop(crow.at, goal, whom, beside, CREEPS_TILES)) ?? nextHop(crow.at, goal, whom, beside, BOUNDS_TILES);
  // With nowhere to come down it looks again in a moment, and not every frame.
  return { ...crow, to, ms: to ? 0 : -RESTS_MS };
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
/** Right behind them, with nobody looking. */
export const isAtTheirHeels = (crow: Creeper, whom: Pick<Followed, 'at' | 'facing'>): boolean =>
  crow.hops > 0 && tilesApart(crow.at, whom.at) <= AT_THEIR_HEELS && !isWatched(crow.at, whom);

/** How long they stand it, nose to nose. */
export const STANDS_IT_MS = 800;
/** How long whoever never turns round has them there, before their friend does. */
export const FRIEND_TURNS_MS = 2400;
/** And how long they will come after somebody they never get near enough to. */
export const GIVES_UP_MS = 15_000;
/** From losing it: a look of horror, and then they are off their poles and running. */
export const OFF_THE_POLE_MS = 480;
