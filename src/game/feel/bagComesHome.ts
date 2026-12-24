import type { Direction } from '../movement/gridMovement';

/**
 * JOY gets her MEDICINE BAG back, and you can see it. She said "Oh, thank you -
 * my MEDICINE BAG!" to four people standing still, with no bag anywhere: the
 * end of the first mission anybody ever finishes.
 *
 * Now you whip it up over your head as she says so (`feel/handedOver.ts`), and
 * she jumps for joy: up, up again right round in the air with hearts coming off
 * her, and once more. Your partner is as glad as she is. It is still under your
 * arm when she has done, for it is her counter it is carried to
 * (`BaseScene.handJoyHerBag`).
 *
 * It takes no time of its own: it is there beside her words, and read about
 * early she is back on her feet at once. With less motion asked for the bag is
 * over your head and nobody jumps. Pure: `base/bagComesHomeView.ts` draws it.
 * `BAG_COMES_HOME` false is her one small hop, and no bag.
 */
export const BAG_COMES_HOME: boolean = true;

interface Jump {
  readonly at: number;
  readonly ms: number;
  readonly high: number;
  /** Right round in the air, a quarter at a time. */
  readonly spins?: true;
}

/** She sees it up over your head before she jumps, and lands from each before the next. Any quicker and nobody saw her go round. */
export const HER_JUMPS: readonly Jump[] = [
  { at: 400, ms: 390, high: 6 },
  { at: 870, ms: 670, high: 13, spins: true },
  { at: 1_610, ms: 370, high: 5 },
];
const SPIN = HER_JUMPS[1];
const QUARTERS: readonly Direction[] = ['up', 'right', 'down', 'left'];
/** Off her as she comes to the top of the big one. */
export const HEARTS_AT_MS = SPIN.at + SPIN.ms * 0.4;
const HEART_MS = 900;
/** How much of the way out they are to begin with: from the one spot they were a pink lump on her back. */
const STARTS_APART = 0.55;
/** Which way each goes, from the middle of her: out to the side, and up. The biggest first. */
const HEARTS = [
  { across: -15, up: 15, big: true },
  { across: 16, up: 18, big: true },
  { across: -22, up: 4, big: false },
  { across: 23, up: 6, big: false },
  { across: 9, up: 27, big: false },
] as const;
/** Gone once every heart of it is. */
export const GLAD_MS = HEARTS_AT_MS + HEART_MS;
/** Back down on her feet, read about in the middle of a jump. */
export const DOWN_MS = 90;

export interface HeartNow {
  readonly across: number;
  readonly up: number;
  readonly big: boolean;
}

export interface GladNow {
  /** How far off the ground she is, in whole pixels. */
  readonly lift: number;
  readonly facing: Direction;
  readonly hearts: readonly HeartNow[];
}

/** What she is doing `ms` after she began to say it, facing `them`. */
export function gladAt(ms: number, them: Direction): GladNow {
  const jump = HER_JUMPS.find(({ at, ms: long }) => ms >= at && ms < at + long);
  if (!jump) {
    return { lift: 0, facing: them, hearts: heartsAt(ms) };
  }
  const share = (ms - jump.at) / jump.ms;
  const from = QUARTERS.indexOf(them);
  return {
    lift: Math.round(jump.high * 4 * share * (1 - share)),
    facing: jump.spins ? QUARTERS[(from + Math.floor(share * 5)) % 4] : them,
    hearts: heartsAt(ms),
  };
}

/** Apart from the first, out quickly and then hanging there, each a little way up as it goes; and gone all at once, as a pixel heart is. */
function heartsAt(ms: number): readonly HeartNow[] {
  const share = (ms - HEARTS_AT_MS) / HEART_MS;
  if (share < 0 || share >= 1) {
    return [];
  }
  const out = STARTS_APART + (1 - STARTS_APART) * (1 - (1 - share) ** 3);
  return HEARTS.map(({ across, up, big }) => ({ across: Math.round(across * out), up: Math.round(up * out + 5 * share), big })).filter((_heart, index) => share < 1 - 0.07 * index);
}
