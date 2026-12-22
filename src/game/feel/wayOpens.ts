/**
 * A road that has been won is seen to open. The sandbags of a beaten leader's
 * two roads were gone the moment the fight was, a map away from anybody: the
 * prize for the biggest fight in a raid was a line about a place. They stand
 * now until the player comes in sight of them, and then they go: each shivers,
 * is thrown up and out to its own side, and leaves a puff of dust. And the small
 * tree CUT takes is cut: a stroke through it, the top slides off, and the leaves
 * come down.
 *
 * The road is open from the win, and nothing here stands in anybody's way: only
 * the picture waits to be seen.
 */
export const WAY_OPENS: boolean = true;

/** How near the player is when it goes, in tiles either way: a phone's narrowest view shows seven. */
export const SEEN_WITHIN = 5;
/** One bag after another. */
export const NEXT_BAG_MS = 110;
const SHIVERS_MS = 150;
const FLIES_MS = 460;
/** How far out to its side one is thrown, how high, and how far under where it stood it comes down. */
const THROWN_OUT = 26;
const THROWN_UP = 20;
const COMES_DOWN = 8;
/** When the bag leaves the ground, for its dust. */
export const LEAVES_GROUND_MS = SHIVERS_MS;

export interface Pose {
  /** From where it stood, in whole pixels. */
  readonly x: number;
  readonly y: number;
  readonly turned: boolean;
}

/** One bag of `count` this long after they began to go. Null once it is gone. */
export function bagAt(ms: number, index: number, count: number): Pose | null {
  const own = ms - index * NEXT_BAG_MS;
  if (own < 0) {
    return { x: 0, y: 0, turned: false };
  }
  if (own < SHIVERS_MS) {
    return { x: Math.floor(own / 30) % 2 === 0 ? 1 : -1, y: 0, turned: false };
  }
  const along = (own - SHIVERS_MS) / FLIES_MS;
  if (along >= 1) {
    return null;
  }
  // The first half of them to the left and the rest to the right, so they part.
  const side = index < count / 2 ? -1 : 1;
  const lift = 4 * along * (1 - along);
  return { x: side * Math.round(along * THROWN_OUT), y: Math.round(along * along * COMES_DOWN - lift * THROWN_UP), turned: Math.floor(along * 5) % 2 === 1 };
}

/** When the last of `count` is gone. */
export const bagsGoneMs = (count: number): number => (count - 1) * NEXT_BAG_MS + SHIVERS_MS + FLIES_MS;

export const STROKE_MS = 110;
const SLIDES_MS = 300;
export const TREE_CUT_MS = STROKE_MS + SLIDES_MS;
/** The row of its picture it is cut through at. */
export const CUT_AT = 9;

export interface TreeCut {
  /** How much of the stroke is drawn, 0 to 1, or null once it is through. */
  readonly stroke: number | null;
  /** The top half, off where it stood. */
  readonly top: { readonly x: number; readonly y: number };
  /** Since it was cut through, for its leaves; under nothing while it stands. */
  readonly leavesMs: number;
}

/** The small tree, this long after the word. Null once it is down. */
export function treeAt(ms: number): TreeCut | null {
  if (ms < STROKE_MS) {
    return { stroke: Math.max(0, ms) / STROKE_MS, top: { x: 0, y: 0 }, leavesMs: -1 };
  }
  const along = (ms - STROKE_MS) / SLIDES_MS;
  return along >= 1 ? null : { stroke: null, top: { x: Math.round(along * 9), y: Math.round(along * along * 9) }, leavesMs: ms - STROKE_MS };
}
