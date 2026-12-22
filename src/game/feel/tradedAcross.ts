import { ballMiddle, sparksAt, type Point, type Spark } from '../base/partnerSendOut';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { looksAt } from './newFriend';

/**
 * THE TRADER takes your POLIWHIRL, and it was a line of words: "POLIWHIRL went
 * to the TRADER. ZYNX came back!" Neither of them was ever seen, not the one you
 * brought up from a level 5 and not the one you gave it for.
 *
 * Now yours stands there beside you. It looks at him, and then it looks back at
 * you, and it is in its ball; and his ball and yours are in the air at once and
 * pass each other. Yours is his. His opens at your feet, and out comes ZYNX, who
 * looks at him, and round at you. On the next line it is held up over your head.
 *
 * One sent over and back goes across alone, and comes straight back. The ball
 * opens on a white shape that cannot make up its mind: it is a KADABRA, and an
 * ALAKAZAM, and a KADABRA, and an ALAKAZAM.
 *
 * It takes no time of its own: it is there beside the words, and wherever it has
 * got to it is over when the next line comes. With less motion asked for, the one
 * you were given is simply there. Pure: `ui/TradedAcross.ts` draws it.
 * `TRADED_ACROSS` false is the words alone.
 */
export const TRADED_ACROSS: boolean = true;

/** It looks at him until now, and then back at you. */
export const LOOKS_BACK_MS = 420;
/** It goes white, and is in its ball. */
export const GOES_IN_MS = 980;
const WHITENS_MS = 120;
/** Off it goes. */
export const THROWN_MS = GOES_IN_MS + WHITENS_MS + 90;
/** Across, one way. */
export const ACROSS_MS = 460;
/** In his hands, before he sends it back. */
export const HAS_IT_MS = 260;
const BOUNCE_MS = 130;
const BOUNCE_PX = 4;
/** Yours goes over the top, and his comes under it. */
const HIGH_PX = 25;
const LOW_PX = 8;
const QUARTER_TURN_MS = 75;
/** Where they pass, there is a glint. */
const PASSING_MS = 170;
/** The white of the ball, and how often a shape changes that is not decided yet. */
const WHITE_MS = 110;
const SHAPE_MS = 85;
const SHAPES = 6;
/** How long whoever came looks at him before it turns round to you. */
const LOOKS_AT_HIM_MS = 620;
const HOP_MS = 210;
const HOP_PX = 4;

/** The one that went, or the one that came. */
export type Which = 'gave' | 'got';

export interface TradeStanding {
  readonly who: Which;
  readonly facing: Direction;
  readonly pose: 0 | 1;
  /** Off the ground, in whole pixels. */
  readonly up: number;
  readonly white: boolean;
}

export interface TradeNow {
  /** Whoever is on the ground beside you. */
  readonly standing: TradeStanding | null;
  /** Yours, and his: the top-left of each. */
  readonly balls: readonly { readonly x: number; readonly y: number; readonly quarterTurns: number }[];
  readonly sparks: readonly Spark[];
  /** Where two of them pass, and how big the glint is there. */
  readonly passing: (Point & { readonly size: number }) | null;
}

export interface TradeSeat {
  /** The top-left of the tile beside you, and of a ball in his hands. */
  readonly ground: Point;
  readonly hands: Point;
  /** From the tile beside you, which way he is, and which way you are. */
  readonly him: Direction;
  readonly you: Direction;
  /** Sent over and back, rather than swapped. */
  readonly comesBack: boolean;
}

/** When the ball that comes to you opens. */
export function opensAt(comesBack: boolean): number {
  return THROWN_MS + ACROSS_MS + (comesBack ? HAS_IT_MS + ACROSS_MS : 0) + BOUNCE_MS;
}

const poseAt = (ms: number, every: number): 0 | 1 => (Math.floor(ms / every) % 2 === 0 ? 0 : 1);

/** A hop of a whole pixel at a time, for the `HOP_MS` after `since` is nothing. */
const hopAt = (since: number): number => (since > 0 && since < HOP_MS ? Math.round(HOP_PX * Math.sin((Math.PI * since) / HOP_MS)) : 0);

const thrown = (from: Point, to: Point, since: number, over: number): TradeNow['balls'][number] => {
  const share = Math.min(1, since / ACROSS_MS);
  return {
    x: Math.round(from.x + (to.x - from.x) * share),
    y: Math.round(from.y + (to.y - from.y) * share - over * 4 * share * (1 - share)),
    quarterTurns: Math.floor(since / QUARTER_TURN_MS) % 4,
  };
};

const NOTHING = { standing: null, balls: [], sparks: [], passing: null } as const;

/** Everything about it, `ms` after the first word. */
export function tradedAt(ms: number, { ground, hands, him, you, comesBack }: TradeSeat): TradeNow {
  if (ms < GOES_IN_MS + WHITENS_MS) {
    const back = ms >= LOOKS_BACK_MS;
    return {
      ...NOTHING,
      standing: { who: 'gave', facing: back ? you : him, pose: poseAt(ms, 190), up: hopAt(ms - LOOKS_BACK_MS - 60), white: ms >= GOES_IN_MS },
    };
  }
  const going = ms - THROWN_MS;
  if (going < 0) {
    return { ...NOTHING, balls: [{ ...ground, quarterTurns: 0 }], sparks: sparksAt(ms - GOES_IN_MS - WHITENS_MS) };
  }
  if (going < ACROSS_MS) {
    const yours = thrown(ground, hands, going, HIGH_PX);
    if (comesBack) {
      return { ...NOTHING, balls: [yours] };
    }
    const his = thrown(hands, ground, going, LOW_PX);
    const since = going - ACROSS_MS / 2 + PASSING_MS / 2;
    const [mine, theirs] = [ballMiddle(yours), ballMiddle(his)];
    return {
      ...NOTHING,
      balls: [yours, his],
      passing:
        since >= 0 && since < PASSING_MS
          ? { x: Math.round((mine.x + theirs.x) / 2), y: Math.round((mine.y + theirs.y) / 2), size: Math.round(5 * Math.sin((Math.PI * since) / PASSING_MS)) }
          : null,
    };
  }
  const landed = opensAt(comesBack) - BOUNCE_MS;
  if (ms < landed) {
    const home = ms - (landed - ACROSS_MS);
    // In his hands it is on the point of going again.
    return { ...NOTHING, balls: [home < 0 ? { ...hands, y: hands.y - poseAt(home + HAS_IT_MS, 65), quarterTurns: 0 } : thrown(hands, ground, home, HIGH_PX)] };
  }
  const out = ms - opensAt(comesBack);
  if (out < 0) {
    return { ...NOTHING, balls: [{ x: ground.x, y: ground.y - Math.round(BOUNCE_PX * Math.sin((Math.PI * (ms - landed)) / BOUNCE_MS)), quarterTurns: 0 }] };
  }
  const shaping = comesBack ? SHAPE_MS * SHAPES : 0;
  const itself = out - shaping;
  return {
    ...NOTHING,
    standing: {
      who: itself < 0 && poseAt(out, SHAPE_MS) === 0 ? 'gave' : 'got',
      facing: !comesBack && itself < LOOKS_AT_HIM_MS ? him : you,
      pose: poseAt(Math.max(0, itself), 170),
      up: hopAt(itself - (comesBack ? 0 : LOOKS_AT_HIM_MS)),
      white: itself < (comesBack ? 0 : WHITE_MS),
    },
    sparks: sparksAt(comesBack ? itself : out),
  };
}

/** Where yours stands: at your side for choice, where both of you are seen, or null where there is no room at all. */
export function standsBeside(you: GridPosition, him: GridPosition, isOpen: (tile: GridPosition) => boolean): GridPosition | null {
  return (
    [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([x, y]) => ({ x: you.x + x, y: you.y + y }))
      .find((tile) => !(tile.x === him.x && tile.y === him.y) && isOpen(tile)) ?? null
  );
}

/** The top-left of a ball he has: held out at his side, on the side it goes to, and not in front of his face. */
export function handsOut(him: GridPosition, tile: GridPosition, tileSize: number): Point {
  return { x: him.x * tileSize + (tile.x < him.x ? -9 : 9), y: him.y * tileSize + 1 };
}

/** Which way it looks from its tile to find each of them; out at everybody if that is one and the same way. */
export function looksBetween(tile: GridPosition, him: GridPosition, you: GridPosition): { readonly him: Direction; readonly you: Direction } {
  const [first, second] = [looksAt(tile, him), looksAt(tile, you)];
  // He is up and across from beside you, and you are across: it looks up at him.
  const up = first === second && him.y !== tile.y ? (him.y < tile.y ? 'up' : 'down') : first;
  return { him: up, you: up === second ? 'down' : second };
}
