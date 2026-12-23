/**
 * A Pokemon out of its ball in the world, as a pure function of the time since
 * it was thrown: the ball is tossed to the tile it will stand on, turning over as
 * it goes, lands with a little hop, and opens in a ring of sparks. JOY's PIDGEY
 * and a new friend come out so (`base/pidgeyFigure.ts`, `ui/NewFriend.ts`), and
 * the three partners at the rail open in its sparks (`ui/PartnersAtTheRail.ts`).
 *
 * Everything is in whole pixels and steps, as FireRed's own send-out is: the
 * ball turns a quarter at a time, and the burst is eight sparks that shrink a
 * pixel at a time rather than fading. They start at the edge of the Pokemon's
 * white picture rather than inside it, where two of them read as eyes.
 */

/** The ball rests in the hand for a beat, so it is seen before anything moves. */
export const SEND_OUT_LEAD_MS = 100;
/** Its flight to the tile it opens on. */
export const SEND_OUT_FLIGHT_MS = 300;
/** The hop it takes on landing. */
export const SEND_OUT_BOUNCE_MS = 140;
/** When it opens. */
export const SEND_OUT_OPEN_MS = SEND_OUT_LEAD_MS + SEND_OUT_FLIGHT_MS + SEND_OUT_BOUNCE_MS;
/** How long the sparks it opens in last. */
export const SEND_OUT_BURST_MS = 280;
/** When it is over. */
export const SEND_OUT_MS = SEND_OUT_OPEN_MS + SEND_OUT_BURST_MS + 160;

/** How high over the straight line between the two the toss goes, in pixels. */
const ARC_HEIGHT = 18;
/** How high the hop on landing goes. */
const BOUNCE_HEIGHT = 4;
/** One quarter turn this often while it flies: once round on the way down. */
const QUARTER_TURN_MS = SEND_OUT_FLIGHT_MS / 4;
/** The sparks: how many, where they start from the ball's middle and how far they get. */
const SPARKS = 8;
const SPARK_FROM = 10;
const SPARK_TO = 22;

export interface Point {
  readonly x: number;
  readonly y: number;
}

export interface Spark {
  /** From the ball's middle, in whole pixels. */
  readonly x: number;
  readonly y: number;
  /** A square this many pixels across: it thins as it goes rather than fading. */
  readonly size: number;
  /** Every other one is the paler of the two. */
  readonly light: boolean;
}

export interface SendOutPose {
  /** The ball's top-left, in whole pixels, and how many quarter turns it is round; null once it has opened. */
  readonly ball: { readonly x: number; readonly y: number; readonly quarterTurns: number } | null;
  /** The middle of the ball, where it opens: the sparks are drawn from here. */
  readonly middle: Point;
  readonly sparks: readonly Spark[];
  /** Whether it has opened: the Pokemon is out. */
  readonly opened: boolean;
  /** Whether it is all over. */
  readonly done: boolean;
}

/** The middle of a ball drawn with its top-left at `at`: the art sits a pixel low in its square. */
export function ballMiddle(at: Point): Point {
  return { x: at.x + 8, y: at.y + 9 };
}

/**
 * Where everything is `elapsedMs` after it was thrown, for a ball tossed from
 * `from` (its top-left in the hand) to `to` (its top-left on the tile the Pokemon
 * will stand on).
 */
export function sendOutPose(elapsedMs: number, from: Point, to: Point): SendOutPose {
  const done = elapsedMs >= SEND_OUT_MS;
  const middle = ballMiddle(to);
  if (elapsedMs < SEND_OUT_LEAD_MS) {
    return { ball: { x: from.x, y: from.y, quarterTurns: 0 }, middle, sparks: [], opened: false, done };
  }
  const flying = elapsedMs - SEND_OUT_LEAD_MS;
  if (flying < SEND_OUT_FLIGHT_MS) {
    const share = flying / SEND_OUT_FLIGHT_MS;
    return {
      ball: {
        x: Math.round(from.x + (to.x - from.x) * share),
        y: Math.round(from.y + (to.y - from.y) * share - ARC_HEIGHT * 4 * share * (1 - share)),
        quarterTurns: Math.floor(flying / QUARTER_TURN_MS) % 4,
      },
      middle,
      sparks: [],
      opened: false,
      done,
    };
  }
  const hopping = flying - SEND_OUT_FLIGHT_MS;
  if (hopping < SEND_OUT_BOUNCE_MS) {
    return {
      ball: { x: to.x, y: to.y - Math.round(Math.sin((hopping / SEND_OUT_BOUNCE_MS) * Math.PI) * BOUNCE_HEIGHT), quarterTurns: 0 },
      middle,
      sparks: [],
      opened: false,
      done,
    };
  }
  const bursting = elapsedMs - SEND_OUT_OPEN_MS;
  return { ball: null, middle, sparks: sparksAt(bursting), opened: true, done };
}

/** What the paler of the sparks are drawn in, and the others. */
export const SPARK_INKS = { light: 0xf8f8f8, deep: 0xf8e070 } as const;

/** The ring of sparks a ball opens in. */
export function sparksAt(sinceOpen: number): readonly Spark[] {
  if (sinceOpen < 0 || sinceOpen >= SEND_OUT_BURST_MS) {
    return [];
  }
  const share = sinceOpen / SEND_OUT_BURST_MS;
  const out = 1 - (1 - share) * (1 - share);
  const reach = SPARK_FROM + (SPARK_TO - SPARK_FROM) * out;
  const size = share < 0.45 ? 2 : 1;
  return Array.from({ length: SPARKS }, (_each, index) => {
    const angle = (index / SPARKS) * Math.PI * 2;
    // The diagonals a little shorter, so the burst is a star and not a box.
    const along = index % 2 === 0 ? reach : reach * 0.75;
    return {
      x: Math.round(Math.cos(angle) * along),
      // Flattened by the view's slant, as the landing's dust is.
      y: Math.round(Math.sin(angle) * along * 0.7),
      size,
      light: index % 2 === 0,
    };
  });
}
