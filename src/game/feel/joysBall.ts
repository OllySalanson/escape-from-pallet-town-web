import { MACHINE_CHIME_MS, MACHINE_CHIMES, MACHINE_SLOTS } from '../base/joysCounter';
import { SEND_OUT_BURST_MS, sparksAt, type Point, type Spark } from '../base/partnerSendOut';
import type { MoveBit } from './moveMotion';

/**
 * Your partner is seen to go on JOY's machine and to come back off it. She said
 * she would take it; it faded out, five pixels of ball turned up on the machine,
 * and when the chimes were done it faded back in.
 *
 * Now it goes white and into its ball where it stood, the ball goes over the
 * counter and on to the machine, each chime sends green glints up as health
 * coming back does in a fight, and the ball comes back over the counter as she
 * says it is better, and opens, and out it jumps.
 *
 * All of it is in the time the machine took already: the first ball was set down
 * and waited its beat, and she speaks as the ball leaves her. With less motion
 * asked for there is none. Pure: `ui/JoysBall.ts` draws it. `JOYS_BALL`
 * false is the fade.
 */
export const JOYS_BALL: boolean = true;

const WHITE_MS = 60;
/** Gone into its ball, which is then off. */
export const IN_ITS_BALL_MS = 150;
/** On the machine: before the beat the first ball waits is up, so nothing waits for it. */
export const ON_THE_MACHINE_MS = 400;
/** Back over the counter, and open. */
export const OPENS_MS = 260;
const ARC_IN = 20;
const ARC_OUT = 24;
/** Near the machine it is the machine's own little ball. */
const SMALL_FOR = 0.35;
const QUARTER_TURN_MS = 60;
const SHRINKS = [0.75, 0.5, 0.25];

export interface BallNow {
  /** Its middle, in whole pixels, how many quarter turns round it is, and whether it is the machine's little one. */
  readonly ball: (Point & { readonly quarterTurns: number; readonly small: boolean }) | null;
  /** The partner, white, as a share of its size. */
  readonly partner: number | null;
  readonly sparks: readonly Spark[];
}

function flight(from: Point, to: Point, share: number, arc: number, ms: number, small: boolean): NonNullable<BallNow['ball']> {
  return {
    x: Math.round(from.x + (to.x - from.x) * share),
    y: Math.round(from.y + (to.y - from.y) * share - arc * 4 * share * (1 - share)),
    quarterTurns: Math.floor(ms / QUARTER_TURN_MS) % 4,
    small,
  };
}

/** `ms` after she says she will take it, from where it stands to its place on the machine. Null once it is there. */
export function goingOn(ms: number, from: Point, to: Point): BallNow | null {
  if (ms >= ON_THE_MACHINE_MS) {
    return null;
  }
  if (ms < IN_ITS_BALL_MS) {
    const step = Math.floor(((ms - WHITE_MS) / (IN_ITS_BALL_MS - WHITE_MS)) * SHRINKS.length);
    return { partner: ms < WHITE_MS ? 1 : SHRINKS[step], ball: ms < WHITE_MS ? null : { ...from, quarterTurns: 0, small: false }, sparks: [] };
  }
  const flying = ms - IN_ITS_BALL_MS;
  const share = flying / (ON_THE_MACHINE_MS - IN_ITS_BALL_MS);
  return { partner: null, ball: flight(from, to, share, ARC_IN, flying, share > 1 - SMALL_FOR), sparks: [] };
}

/** `ms` after the last chime, from the machine to where the partner is to stand. Null once it is out and the sparks are. */
export function comingOff(ms: number, from: Point, to: Point): BallNow | null {
  if (ms >= OPENS_MS + SEND_OUT_BURST_MS) {
    return null;
  }
  if (ms >= OPENS_MS) {
    return { partner: null, ball: null, sparks: sparksAt(ms - OPENS_MS) };
  }
  const share = ms / OPENS_MS;
  return { partner: null, ball: flight(from, to, share, ARC_OUT, ms, share < SMALL_FOR), sparks: [] };
}

const GLINTS = 4;
const GLINT_LIFE_MS = 420;
/** Between one chime's glints and each other, so they go up as a handful and not a row. */
const GLINT_GAP_MS = 45;
export const CHIMES_MS = (MACHINE_CHIMES - 1) * MACHINE_CHIME_MS + (GLINTS - 1) * GLINT_GAP_MS + GLINT_LIFE_MS;
/** The middle of the machine's six lights. */
export const MACHINE_MIDDLE: Point = {
  x: Math.round((MACHINE_SLOTS[0].x + MACHINE_SLOTS[1].x + 5) / 2),
  y: Math.round((MACHINE_SLOTS[0].y + MACHINE_SLOTS[MACHINE_SLOTS.length - 1].y + 5) / 2),
};

/** What goes up from the machine, `ms` into the chimes, from its middle. */
export function chimeBits(ms: number): readonly MoveBit[] {
  const bits: MoveBit[] = [];
  for (let chime = 0; chime < MACHINE_CHIMES; chime += 1) {
    for (let index = 0; index < GLINTS; index += 1) {
      const share = (ms - chime * MACHINE_CHIME_MS - index * GLINT_GAP_MS) / GLINT_LIFE_MS;
      if (share >= 0 && share < 1) {
        const side = (index + chime) % 2 ? 1 : -1;
        bits.push({
          art: share < 0.2 || share > 0.75 ? 'mendSmall' : 'mend',
          frame: 0,
          x: side * (4 + ((index * 5 + chime * 3) % 9)),
          y: Math.round(4 - (index % 2) * 5 - share * 24),
        });
      }
    }
  }
  return bits;
}
