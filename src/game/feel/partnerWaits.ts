import type { StarterSpeciesId } from '../stash';
import type { MoveBit, Spot } from './moveMotion';
import { arrivalScale } from './partnerArrives';

/**
 * Choosing a partner by who you like. Walk up to a ball on THE RAID ARENA's
 * rail and it opens, and that one is standing there looking at you; walk on and
 * it is back in its ball and the next one is out. What a ball held used to be a
 * white card of four small lines, and the first thing anybody did in the game
 * was read it.
 *
 * Each does one small thing of its own for as long as it is looked at, and none
 * of them is ever a word:
 * - CHARMANDER's tail is alight, and it cannot keep still: two hops, and embers
 *   off its tail as it lands.
 * - SQUIRTLE blows a bubble, watches it go up, and is gone into its shell when
 *   it bursts.
 * - BULBASAUR sways, a leaf comes down on its forehead, and it sneezes it off.
 *
 * Nothing waits for any of it: the question can be asked the moment a ball is
 * looked at. With less motion asked for they stand there, still, and are there
 * and gone at once. Pure: `ui/PartnersAtTheRail.ts` draws it.
 */

/**
 * How many times its own size each stands, in a space this big: whole, and one
 * short of what it will leap up at the player at, where there is room for that. A
 * laptop's and a small phone's is two, which fills the gate between its torches;
 * a tall phone's hall is twice as high, and there it is three.
 */
export const standsAt = (width: number, height: number): number => Math.max(2, arrivalScale(width, height) - 1);
/** Out of its ball and up to its own size, white and then its own colours. */
export const OPENS_MS = 200;
/** Back into it, as the player walks on: over before the next step ends. */
export const GOES_IN_MS = 120;

/** The row of each one's picture its feet end on, and the middle of its picture. */
const FEET_ROW: Readonly<Record<StarterSpeciesId, number>> = { bulbasaur: 48, charmander: 51, squirtle: 52 };
const PICTURE_MIDDLE = 32;

/** How far under the middle of its picture its feet are, in its own pixels. */
export const feetBelow = (who: StarterSpeciesId): number => FEET_ROW[who] - PICTURE_MIDDLE;

/** One ball on the rail: how far out of it its Pokemon is, 0 to 1, and for how long it has been coming or standing. */
export interface BallOnTheRail {
  readonly out: number;
  readonly ms: number;
}

export const SHUT: BallOnTheRail = { out: 0, ms: 0 };

/** The same ball `deltaMs` later, `looked` at or not. */
export function ballLater(ball: BallOnTheRail, looked: boolean, deltaMs: number, still = false): BallOnTheRail {
  if (still) {
    return looked ? { out: 1, ms: 0 } : SHUT;
  }
  if (looked) {
    return { out: Math.min(1, ball.out + deltaMs / OPENS_MS), ms: ball.ms + deltaMs };
  }
  const out = Math.max(0, ball.out - deltaMs / GOES_IN_MS);
  return out > 0 ? { out, ms: ball.ms } : SHUT;
}

/** How it stands: everything is in its own pixels, or a share of its own size. */
export interface WaitingNow {
  readonly size: number;
  readonly wide: number;
  readonly tall: number;
  readonly x: number;
  readonly up: number;
  readonly lit: boolean;
  /** Its own kind's pictures, from the middle of its picture in its own pixels. */
  readonly bits: readonly MoveBit[];
}

type Habit = (ms: number) => { readonly x?: number; readonly up?: number; readonly flat?: number; readonly bits: readonly MoveBit[] };

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const between = (ms: number, from: number, to: number): number => clamp01((ms - from) / (to - from));
const mix = (from: number, to: number, share: number): number => Math.round(from + (to - from) * share);
const hop = (ms: number, from: number, long: number, high: number): number =>
  ms > from && ms < from + long ? Math.round(high * Math.sin((Math.PI * (ms - from)) / long)) : 0;
/** Down to `deep` at once and back over the rest of it: a landing, a flinch. */
const squash = (ms: number, from: number, long: number, deep: number): number => (ms >= from && ms < from + long ? deep * (1 - (ms - from) / long) : 0);

/** Where on each picture its habit is: the flame on the tail, the mouth, the forehead. */
const TAIL: Spot = { x: 13, y: -8 };
const MOUTH: Spot = { x: -8, y: -1 };
const FOREHEAD: Spot = { x: -11, y: -8 };

/** How long each one's own small thing takes, before it does it again. */
export const HABIT_MS: Readonly<Record<StarterSpeciesId, number>> = { charmander: 2400, squirtle: 3300, bulbasaur: 3400 };

const HABITS: Readonly<Record<StarterSpeciesId, Habit>> = {
  charmander: (ms) => {
    const up = hop(ms, 260, 180, 6) + hop(ms, 460, 160, 5);
    const bits: MoveBit[] = [{ art: 'flame', frame: Math.floor(ms / 120) % 2, x: TAIL.x, y: TAIL.y - up }];
    for (const [index, across] of [-3, 5, 11].entries()) {
      const flown = between(ms, 620 + index * 40, 1080 + index * 60);
      if (flown > 0 && flown < 1) {
        bits.push({ art: 'ember', frame: 0, x: mix(TAIL.x, TAIL.x + across, flown), y: Math.round(TAIL.y - 4 - Math.sin(Math.PI * flown * 0.8) * (12 + index * 3)) });
      }
    }
    return { up, flat: squash(ms, 620, 130, 0.1), bits };
  },
  squirtle: (ms) => {
    const [blown, bursts] = [1150, 1900];
    const bits: MoveBit[] = [];
    if (ms >= 200 && ms < blown) {
      const full = between(ms, 200, blown);
      bits.push({ art: full < 0.3 ? 'bubbleSmall' : full < 0.7 ? 'bubble' : 'bubbleBig', frame: 0, x: mix(MOUTH.x, MOUTH.x - 6, full), y: MOUTH.y });
    } else if (ms >= blown && ms < bursts + 130) {
      const rises = between(ms, blown, bursts);
      const at = { x: MOUTH.x - 6 - Math.round(Math.sin(rises * Math.PI * 2) * 2), y: mix(MOUTH.y, MOUTH.y - 21, rises) };
      bits.push({ art: ms < bursts ? 'bubbleBig' : 'pop', frame: 0, ...at });
    }
    // Into its shell at the bang, a moment to be sure, and up again.
    const hides = ms >= bursts && ms < bursts + 330 ? 0.2 : squash(ms, bursts + 330, 110, 0.2);
    return { up: hop(ms, bursts + 440, 170, 4), flat: hides, bits };
  },
  bulbasaur: (ms) => {
    const [lands, sneezes, gone] = [1350, 2050, 2750];
    const bits: MoveBit[] = [];
    if (ms >= 100 && ms < lands) {
      const falls = between(ms, 100, lands);
      bits.push({
        art: Math.floor(falls * 6) % 2 ? 'leafFlat' : 'leaf',
        frame: 0,
        x: FOREHEAD.x + Math.round(Math.sin((1 - falls) * Math.PI * 3) * 8 * (1 - falls)),
        y: mix(FOREHEAD.y - 34, FOREHEAD.y, falls),
        flipX: Math.sin((1 - falls) * Math.PI * 3) > 0,
      });
    } else if (ms >= lands && ms < sneezes) {
      bits.push({ art: 'leafFlat', frame: 0, ...FOREHEAD });
    } else if (ms >= sneezes && ms < gone) {
      const off = between(ms, sneezes, gone);
      bits.push({ art: Math.floor(off * 7) % 2 ? 'leafFlat' : 'leaf', frame: 0, x: mix(FOREHEAD.x, FOREHEAD.x - 24, 1 - (1 - off) ** 2), y: Math.round(FOREHEAD.y - Math.sin(Math.PI * off * 0.75) * 18) });
    }
    const sways = ms < lands ? Math.round(1.4 * Math.sin((ms / lands) * Math.PI * 4)) : 0;
    // It draws itself up to sneeze, and down it comes.
    const flat = ms >= sneezes - 260 && ms < sneezes ? -0.08 * between(ms, sneezes - 260, sneezes - 60) : squash(ms, sneezes, 220, 0.16);
    return { x: sways, flat, bits };
  },
};

/** How `who` stands on the rail, its ball as it is now. Null in its ball. */
export function waitingAt(who: StarterSpeciesId, { out, ms }: BallOnTheRail, looked: boolean, still = false): WaitingNow | null {
  if (out <= 0) {
    return null;
  }
  if (out < 1 || still) {
    const size = 0.15 + 0.85 * (1 - (1 - out) ** 2);
    return { size, wide: 1, tall: 1, x: 0, up: 0, lit: out < (looked ? 0.6 : 1), bits: [] };
  }
  const { x = 0, up = 0, flat = 0, bits } = HABITS[who]((ms - OPENS_MS) % HABIT_MS[who]);
  return { size: 1, wide: 1 + flat, tall: 1 - flat, x, up, lit: false, bits: looked ? bits : [] };
}
