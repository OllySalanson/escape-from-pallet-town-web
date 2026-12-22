import type { Direction, GridPosition } from '../movement/gridMovement';
import { SEND_OUT_OPEN_MS } from '../base/partnerSendOut';

/**
 * BILL gives you his EEVEE, and it was a line of words: "You received an EEVEE."
 * Nobody saw one. It was in THE BOLTHOLE's boxes, for whoever thought to look.
 *
 * Now he tosses its ball down and out it comes at his feet, and looks up at him,
 * hopping. "Look after my EEVEE!" And it turns round, and looks at you. On the
 * line that says it is yours it jumps, and you have it, held up over your head in
 * the light with its legs going. It looks back at him once. Then it is in its
 * ball, and the ball is yours.
 *
 * It takes no time of its own: it is there beside the words, and wherever it has
 * got to it jumps when its line comes. With less motion asked for it stands by
 * him, and then it is held up. Pure: `ui/NewFriend.ts` draws the first half and
 * `ui/HandedOver.ts` the second. `NEW_FRIEND` false is the words alone.
 */
export const NEW_FRIEND: boolean = true;

const WHITE_MS = 110;
/** It has looked at them for as long as their line takes to say, and turns round. */
export const TURNS_ROUND_MS = SEND_OUT_OPEN_MS + 1_050;
const HOPS_AFTER_MS = 200;
const HOP_MS = 210;
const HOP_PX = 4;
/** Up there, when it looks back at who it came from, and until when. */
export const LOOKS_BACK_MS = 850;
export const LOOKED_BACK_MS = 1_500;
/** Held this much higher than a thing is, so its feet are over the player's own arrow. */
export const HELD_HIGHER = 5;

export interface Standing {
  readonly facing: Direction;
  readonly pose: 0 | 1;
  /** Off the ground, in whole pixels. */
  readonly up: number;
  /** Still the white of the ball. */
  readonly white: boolean;
}

const poseAt = (ms: number, every: number): 0 | 1 => (Math.floor(ms / every) % 2 === 0 ? 0 : 1);

/** How it stands beside `them`, `ms` after its ball left their hands, or null for one still in it. */
export function besideThem(ms: number, them: Direction, you: Direction): Standing | null {
  const out = ms - SEND_OUT_OPEN_MS;
  if (out < 0) {
    return null;
  }
  const round = ms >= TURNS_ROUND_MS;
  // Twice for them, who it knows, and once for you.
  const hopping = round ? ms - TURNS_ROUND_MS : out - HOPS_AFTER_MS;
  const hop = hopping >= 0 && hopping < HOP_MS * (round ? 1 : 2) ? Math.sin((Math.PI * (hopping % HOP_MS)) / HOP_MS) : 0;
  return { facing: round ? you : them, pose: poseAt(out, 150), up: Math.round(hop * HOP_PX), white: out < WHITE_MS };
}

/** How it is held, `up` since it was caught: less than nothing on its way there. */
export function heldUp(up: number, them: Direction, you: Direction): Pick<Standing, 'facing' | 'pose'> {
  if (up < 0) {
    return { facing: you, pose: 1 };
  }
  const back = up >= LOOKS_BACK_MS && up < LOOKED_BACK_MS;
  // Its legs go like anything, and then it finds it likes it up there.
  return { facing: back ? them : 'down', pose: poseAt(up, up < LOOKS_BACK_MS ? 80 : 260) };
}

/** Where it comes out: on the open ground beside `them` that is best seen, or null where there is none. */
export function comesOutAt(them: GridPosition, you: GridPosition, isOpen: (tile: GridPosition) => boolean): GridPosition | null {
  return (
    [[0, 1], [-1, 0], [1, 0], [0, -1]]
      .map(([x, y]) => ({ x: them.x + x, y: them.y + y }))
      .find((tile) => !(tile.x === you.x && tile.y === you.y) && isOpen(tile)) ?? null
  );
}

/** Which way it turns to look at `you` from `them`: out of the picture when you stand behind them, or it would not be seen to turn. */
export function turnsTo(from: GridPosition, them: GridPosition, you: GridPosition): Direction {
  const way = looksAt(from, you);
  return way === looksAt(from, them) ? 'down' : way;
}

/** Which way one looks at another, across the screen first. */
export function looksAt(from: GridPosition, to: GridPosition): Direction {
  const [x, y] = [to.x - from.x, to.y - from.y];
  return x === 0 ? (y < 0 ? 'up' : 'down') : x < 0 ? 'left' : 'right';
}
