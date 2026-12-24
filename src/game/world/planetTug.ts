import { DIRECTION_DELTAS, type Direction, type GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { canBeWalkedRound, type StandoffGround, type StandoffSeat } from './planetStandoff';

/**
 * TEAM PLANET with an end each of the DAY-CARE MAN's feed sack, and neither will let
 * go: the tenth mission. Everybody of theirs has seen the posters by now
 * (`base/wantedPosters.ts`), and whose job the player is is what they are arguing about.
 *
 * They look at nobody but each other. MEOWTH is the one with the poster, and it
 * looks from it to the player, and from the player to it, and jumps up and down,
 * and is not asked. So there are two ways to have the sack: speak to them, and
 * they fight for it as they do on the other missions (`planetStandoff.ts`); or
 * walk in between and pick it up. They go on pulling. They find they are pulling
 * nothing, and off they go, one each way, with half of what they always say each.
 *
 * Phaser-free: who is where, and when. `planetTugView.ts` draws it.
 */

/** The sack, as it is, heaved at, and stood open at home (`scripts/draw-planet-tug.mjs`, `FEED_SACK_FOOT`, `base/dayCarePen.ts`). */
export const PLANET_TUG_TEXTURE = 'planetTug';
export const PLANET_TUG_PATH = 'assets/planet-tug.png';
export const PLANET_TUG_CELL = 32;

/** The other way. */
export const BACK: Readonly<Record<Direction, Direction>> = { up: 'down', down: 'up', left: 'right', right: 'left' };
const step = (from: GridPosition, way: Direction): GridPosition => ({ x: from.x + DIRECTION_DELTAS[way].x, y: from.y + DIRECTION_DELTAS[way].y });

/**
 * Where they stand: either side of the thing `walk` ends at, she at the left of it
 * or over it, with the other two sides of it free to walk in by. Across the screen
 * is best, since a sack pulled up and down it is half behind whoever is nearer.
 */
export function tugSeat(walk: readonly GridPosition[], ground: StandoffGround): StandoffSeat | undefined {
  const thing = walk.at(-1);
  const before = walk.at(-2);
  if (!thing) {
    return undefined;
  }
  let best: StandoffSeat | undefined;
  let bestScore = -Infinity;
  for (const facing of ['right', 'down'] as const) {
    const [lead, alongside] = [step(thing, BACK[facing]), step(thing, facing)];
    const ways = facing === 'right' ? (['up', 'down'] as const) : (['left', 'right'] as const);
    const held = [lead, alongside];
    if (!held.every(ground.open) || !ways.some((way) => ground.walked(step(thing, way))) || !canBeWalkedRound(held, ground)) {
      continue;
    }
    const inTheWay = before !== undefined && held.some((tile) => tile.x === before.x && tile.y === before.y);
    const score = (facing === 'right' ? 3 : 0) - held.filter(ground.inGrass).length - (inTheWay ? 1 : 0);
    if (score > bestScore) {
      best = { lead, alongside, facing, alongsideFacing: BACK[facing] };
      bestScore = score;
    }
  }
  return best;
}

/**
 * Where MEOWTH stands with the poster: off to one side of them, in front if it can
 * be so nobody's hat is over it, and never where somebody would walk in for the sack.
 */
export function posterSeat(
  stands: readonly [GridPosition, GridPosition],
  thing: GridPosition,
  open: (tile: GridPosition) => boolean,
  inGrass: (tile: GridPosition) => boolean,
): GridPosition | undefined {
  const spots = ([[-2, 1], [2, 1], [-2, 0], [2, 0], [-1, 1], [1, 1], [-2, -1], [2, -1], [0, 2], [-2, 2], [2, 2]] as const)
    .map(([x, y]) => ({ x: thing.x + x, y: thing.y + y }))
    .filter((tile) => open(tile) && !stands.some((stand) => stand.x === tile.x && stand.y === tile.y));
  return spots.find((tile) => !inGrass(tile)) ?? spots[0];
}

/** One heave, and there are two each before it is the other one's go. */
export const HEAVE_MS = 380;
const HEAVES = [-3, -5, 3, 5] as const;
/** How quick a heave is, of the time there is for it. */
const HEAVED_MS = 90;

/** Where the sack has been heaved to `ms` in, in pixels towards him, and whose go it is: hers is the first two. */
export function heave(ms: number): { readonly by: number; readonly whose: 0 | 1; readonly heaving: boolean } {
  const at = Math.floor(ms / HEAVE_MS) % HEAVES.length;
  const into = ms % HEAVE_MS;
  const from = HEAVES[(at + HEAVES.length - 1) % HEAVES.length];
  return { by: Math.round(from + (HEAVES[at] - from) * Math.min(1, into / HEAVED_MS)), whose: at < 2 ? 0 : 1, heaving: into < HEAVED_MS * 2 };
}

/** What they are arguing about: whose job the player is, one and then the other, from when they are on the screen. */
export const TUG_SAYS = ['YOU get the kid!', 'After YOU!'] as const;
export const SAYS_FOR_MS = 1500;

/** Which side of MEOWTH the poster is held up on, left or right: away from them, unless something is stood there. */
export function posterSide(seat: GridPosition, thing: GridPosition, open: (tile: GridPosition) => boolean): -1 | 1 {
  const away = seat.x <= thing.x ? -1 : 1;
  return open({ x: seat.x + away, y: seat.y }) || !open({ x: seat.x - away, y: seat.y }) ? away : away === 1 ? -1 : 1;
}

/** MEOWTH is sure: at the poster, at the player, at the poster again, and then up and down with it. How high, in pixels. */
export function comparing(ms: number): { readonly at: 'poster' | 'player'; readonly jumped: number } {
  const now = ms % 3000;
  const jump = now >= 1800 ? ((now - 1800) % 400) / 400 : 0;
  return { at: now < 700 || (now >= 1200 && now < 1700) ? 'poster' : 'player', jumped: Math.round(6 * 4 * jump * (1 - jump)) };
}

/** From the sack not being there: they look at their hands, then at the player, and then it catches up with them. */
export const LOOK_AT_MS = 520;
export const LET_GO_AT_MS = 1000;
/** Hers, then his: the first word goes one way and the second the other. */
export const LET_GO_WORDS_AT_MS = [LET_GO_AT_MS + 320, LET_GO_AT_MS + 720] as const;
export const TUG_STAR_MS = 620;
/** MEOWTH after that: at where she went, at where he went, at the player, and off, with the poster on its back. */
export const CAT_SEES_HIM_AT_MS = LET_GO_AT_MS + 900;
export const CAT_SEES_YOU_AT_MS = LET_GO_AT_MS + 1700;
export const TUG_CAT_GOES_AT_MS = LET_GO_AT_MS + 2600;

/** How far off along the ground one of them is `ms` after they are let go, in pixels, and how far up: not far, and then very. */
export function flownOff(ms: number): { readonly along: number; readonly up: number; readonly turn: 0 | 1 | 2 | 3 } {
  const since = Math.max(0, ms);
  return {
    along: Math.round(since * 0.13 + (since * since) / 3400),
    up: Math.round(30 * Math.sin(Math.PI * Math.min(0.62, since / 1300))),
    turn: (Math.floor(since / 85) % 4) as 0 | 1 | 2 | 3,
  };
}

/** Whether something so many pixels from the edges of the screen has gone off it. */
export const offTheEdge = (x: number, y: number, view: { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }): boolean =>
  x < view.left + EDGE || x > view.right - EDGE || y < view.top + EDGE || y > view.bottom - EDGE;
/** A star's points stay on the screen. */
const EDGE = 14;

/** The middle of a tile, in the world's pixels, at the height of the middle of whoever stands on it. */
export const middleOf = ({ x, y }: GridPosition): { readonly x: number; readonly y: number } => ({ x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE - 4 });
