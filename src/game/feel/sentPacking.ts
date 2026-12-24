/**
 * Beaten, whatever was sat on the thing is seen to go. The MEOWTH that robbed
 * your house was fought for your key, and you came back to a box that said "The
 * MEOWTH's gone!" and an empty tile. So it was with every guard there is
 * (`world/guards.ts`): the ONIX off its MOON STONE, the DODUO out of the cart.
 *
 * Now it is flat on its back with its legs in the air, seeing stars. It bounces
 * up, sees who that is, its legs go round and round and it gets nowhere, and
 * then it is off, as fast as it can, out of sight.
 *
 * It takes no time of its own. It is there beside the words and in nobody's
 * way, and read about early it is off there and then. One caught has gone
 * nowhere, and is not here. With less motion asked for there are only the
 * words. Pure: `world/sentPackingView.ts` draws it. `SENT_PACKING` false is the
 * empty tile.
 */
export const SENT_PACKING: boolean = true;

/** The first of it is under the last of the fade back to the map. Each part has time to be got: at two thirds of these, the joke was lost. */
export const FLAT_MS = 830;
export const UP_MS = 270;
export const SEES_MS = 350;
export const WHIRS_MS = 420;
/** When it is off, left to itself: by then "gone!" has been read. */
export const OFF_AT_MS = FLAT_MS + UP_MS + SEES_MS + WHIRS_MS;
/** A tile of the way out: more than two to the player's one. */
export const PACKING_TILE_MS = 60;
/** Gone with nowhere to run to, it goes where it stands. */
export const NOWHERE_MS = 160;
const BOUNCES_PIXELS = 9;
const KICKS_MS = 110;
const WHIR_MS = 40;

export interface PackingNow {
  readonly doing: 'flat' | 'up' | 'sees' | 'whirs' | 'runs';
  readonly pose: 0 | 1;
  /** How far off the ground it is, in whole pixels. */
  readonly lift: number;
  /** Still on its back: until it is half way up. */
  readonly onItsBack: boolean;
  /** How far along the way out it is, in tiles. */
  readonly steps: number;
}

const flips = (ms: number, every: number): 0 | 1 => (Math.floor(ms / every) % 2 === 0 ? 0 : 1);

/** What it is doing `ms` after the player came back; `readAt` is when its line was read, if it has been. */
export function packingAt(ms: number, readAt: number | null): PackingNow {
  const offAt = Math.min(OFF_AT_MS, readAt ?? OFF_AT_MS);
  const stood = { pose: 0, lift: 0, onItsBack: false, steps: 0 } as const;
  if (ms >= offAt) {
    const steps = (ms - offAt) / PACKING_TILE_MS;
    return { ...stood, doing: 'runs', pose: flips(steps, 0.5), steps };
  }
  if (ms < FLAT_MS) {
    return { ...stood, doing: 'flat', pose: flips(ms, KICKS_MS), onItsBack: true };
  }
  if (ms < FLAT_MS + UP_MS) {
    const share = (ms - FLAT_MS) / UP_MS;
    return { ...stood, doing: 'up', lift: Math.round(BOUNCES_PIXELS * 4 * share * (1 - share)), onItsBack: share < 0.5 };
  }
  if (ms < FLAT_MS + UP_MS + SEES_MS) {
    return { ...stood, doing: 'sees' };
  }
  return { ...stood, doing: 'whirs', pose: flips(ms, WHIR_MS) };
}
