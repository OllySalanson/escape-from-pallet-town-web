import type { Direction, GridPosition } from '../movement/gridMovement';

/**
 * "TEAM PLANET's MEOWTH robbed your house!" was said by a POLICEMAN stood in the
 * fog, to four people who did not move. It was the first anybody heard of a house
 * of their own, and there was nothing to be cross with.
 *
 * Now MEOWTH comes out of the cloud as he says it, from where the house is, with
 * your key held up over its head. It goes by behind the lot of you, skids to a stop
 * by the avenue, turns round, waves the key and laughs. Then he says where it is
 * off to, and it is off: up the red runner to the pit, where you are going next.
 *
 * It takes no time of its own: it is there beside his words, it is in nobody's
 * way, and read past it only runs the faster. With less motion asked for it is not
 * there. Pure: `base/meowthHasYourKeyView.ts` draws it. `MEOWTH_HAS_YOUR_KEY` false
 * is the words alone.
 */
export const MEOWTH_HAS_YOUR_KEY: boolean = true;

/** His first word is out before anything moves. */
export const COMES_AT_MS = 240;
/** A tile, coming and going: quicker than anybody there can run. */
const RUNS_TILE_MS = 78;
const LEGS_IT_TILE_MS = 66;
/** It slides on its heels, and then it turns round to them. */
const SKIDS_MS = 150;
/** It is stood there before it laughs, and then at it again for as long as he is talking. */
const LAUGHS_AFTER_MS = 330;
const LAUGH = { hops: 3, hopMs: 170, high: 4 } as const;
const LAUGHS_EVERY_MS = 1500;
/** Crouched to go. */
const SETS_OFF_MS = 110;
const STRIDE_MS = 60;
/** How many tiles the far side of the keeper it comes from, under the cloud. */
const FROM_TILES = 6;
/** Up the runner as far as this, well out of the top of the view. */
const OFF_TILES = 15;

/** Its way in, ending where it stops, and its way off from there. */
export interface ThiefsWay {
  readonly comes: readonly GridPosition[];
  readonly goes: readonly GridPosition[];
}

/** Which way the runner goes from the avenue's foot, and which column of it. */
interface Runner {
  readonly x: number;
  readonly to: number;
}

/**
 * Along the row behind the keeper and whoever they are talking to, to the near side
 * of the avenue, and up it. Null where any of that is not clear: nobody is run through.
 */
export function thiefsWay(keeper: GridPosition, runner: Runner, clear: (tile: GridPosition) => boolean): ThiefsWay | null {
  const y = keeper.y - 1;
  const stop = { x: runner.x + 2, y };
  const comes = Array.from({ length: keeper.x + FROM_TILES - stop.x + 1 }, (_, step) => ({ x: keeper.x + FROM_TILES - step, y }));
  const up = Array.from({ length: OFF_TILES }, (_, step) => ({ x: runner.x + 1, y: y - step }));
  const goes = [stop, ...up];
  return comes.length > FROM_TILES && [...comes.filter(({ x }) => x <= keeper.x), ...goes].every(clear) ? { comes, goes } : null;
}

export interface MeowthNow {
  /** In tiles, part way between two of them as it runs. */
  readonly x: number;
  readonly y: number;
  readonly facing: Direction;
  readonly pose: 0 | 1;
  /** Off the ground, in whole pixels. */
  readonly lift: number;
  /** How far the key over its head has swung to one side, in whole pixels. */
  readonly swings: number;
  /** Stood there, turned round to them. */
  readonly stopped: boolean;
}

const whole = (value: number): number => Math.round(value) + 0;

const wayFrom = (from: GridPosition, to: GridPosition): Direction => (to.x < from.x ? 'left' : to.x > from.x ? 'right' : to.y < from.y ? 'up' : 'down');

/** `tiles` along a way, a fraction of one included, and never past its end. */
function along(way: readonly GridPosition[], tiles: number): { readonly x: number; readonly y: number; readonly facing: Direction } {
  const at = Math.min(way.length - 2, Math.floor(tiles));
  const share = Math.min(1, tiles - at);
  const [from, to] = [way[at], way[at + 1]];
  return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, facing: wayFrom(from, to) };
}

const comesFor = ({ comes }: ThiefsWay): number => (comes.length - 1) * RUNS_TILE_MS;

/** When it has stopped, and when it first laughs, `ms` as `meowthAt` has it. */
export const stopsAtMs = (way: ThiefsWay): number => COMES_AT_MS + comesFor(way);
export const laughsAtMs = (way: ThiefsWay): number => stopsAtMs(way) + LAUGHS_AFTER_MS;

/**
 * Where it is `ms` after he began to say so, and `goneMs` after he said where it is
 * going, or null for not yet. Null while it is not to be seen: still to come, or gone.
 */
export function meowthAt(way: ThiefsWay, ms: number, goneMs: number | null): MeowthNow | null {
  const { comes, goes } = way;
  // How far in it was when it was told on.
  const inBy = Math.min(comes.length - 1, Math.max(0, ms - (goneMs ?? 0) - COMES_AT_MS) / RUNS_TILE_MS);
  const pose = Math.floor(ms / STRIDE_MS) % 2 === 0 ? 1 : 0;
  const bobs = pose === 1 ? 1 : 0;
  if (goneMs !== null) {
    const was = inBy === comes.length - 1;
    const running = goneMs - (was ? SETS_OFF_MS : 0);
    const rest = [...comes, ...goes.slice(1)];
    if (running < 0) {
      return { ...comes[comes.length - 1], facing: 'up', pose: 0, lift: 0, swings: 0, stopped: true };
    }
    const far = inBy + running / LEGS_IT_TILE_MS;
    return far >= rest.length - 1 ? null : { ...along(rest, far), pose, lift: bobs, swings: 0, stopped: false };
  }
  if (ms < COMES_AT_MS) {
    return null;
  }
  if (inBy < comes.length - 1) {
    return { ...along(comes, inBy), pose, lift: bobs, swings: 0, stopped: false };
  }
  const stood = ms - stopsAtMs(way);
  const end = comes[comes.length - 1];
  if (stood < SKIDS_MS) {
    return { ...end, facing: wayFrom(comes[comes.length - 2], end), pose: 1, lift: 0, swings: 0, stopped: true };
  }
  const laughing = stood < LAUGHS_AFTER_MS ? -1 : (stood - LAUGHS_AFTER_MS) % LAUGHS_EVERY_MS;
  const hop = laughing / LAUGH.hopMs;
  const laughs = laughing >= 0 && hop < LAUGH.hops;
  return {
    ...end,
    facing: 'down',
    pose: laughs && Math.floor(hop) % 2 === 0 ? 1 : 0,
    lift: laughs ? whole(LAUGH.high * Math.sin(Math.PI * (hop % 1))) : 0,
    swings: laughs ? whole(3 * Math.sin((Math.PI * laughing) / LAUGH.hopMs)) : 0,
    stopped: true,
  };
}
