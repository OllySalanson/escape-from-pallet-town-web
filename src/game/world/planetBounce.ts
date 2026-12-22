import type { GridPosition } from '../movement/gridMovement';
import type { WorldMapId } from '../worldMap';
import { seatBesideTheWalk, tilesFrom } from './planetHole';
import { AWAY_MS } from './planetLaunch';
import type { StandoffGround } from './planetStandoff';

/**
 * TEAM PLANET's plan for the Game Corner's coin case, the thirteenth mission and the
 * last before the end of it: not to be there. They have pegged their net out beside
 * THE HONESTY BOX and are practising. She is up when he is down.
 *
 * Somebody comes. She comes down harder than she ever has, and he, who was stood
 * there, is gone: leaving orbit, and nobody laid a finger on him. That leaves her,
 * bouncing less and less, on her own, with the player looking at her. She has a go.
 * She has another. MEOWTH gets up, and gets on the other end.
 *
 * Nobody is fought. MEOWTH has done the fighting since the fourth mission, had a
 * dress come down on it and stepped out from under a net, and it is MEOWTH who sends
 * her off, takes a bow, and goes. The case was never opened. PLUTO paid for the apples.
 *
 * Where it is and who is how high when is here; `planetBounceView.ts` draws it.
 */
export const PLANET_BOUNCE_ERRAND = 'coin-case';
/** The tiles the net is pegged out on, side by side, which nobody walks over. */
export const BOUNCE_WIDE = 2;

export interface PlanetBounce {
  readonly mapId: WorldMapId;
  /** The left of its two tiles. */
  readonly position: GridPosition;
  /** Where MEOWTH sits, at the end of it. */
  readonly cat: GridPosition;
}

/** Whose end is whose: MEOWTH is sat at his, which is the end it gets on. */
export const bounceEnds = ({ position, cat }: Pick<PlanetBounce, 'position' | 'cat'>): readonly [her: GridPosition, him: GridPosition] => {
  const [left, right] = bounceTiles(position);
  return cat.x < position.x ? [right, left] : [left, right];
};
export const bounceTiles = (at: GridPosition): GridPosition[] => tilesFrom(at, BOUNCE_WIDE, 1);
export const bounceSeat = (walk: readonly GridPosition[], ground: StandoffGround): Pick<PlanetBounce, 'position' | 'cat'> | undefined => seatBesideTheWalk(walk, ground, BOUNCE_WIDE, 1);

/** Asked, while there is anybody to ask; and what there is to see of them after. */
export const BOUNCE_SAYS = ['VENUS: "Can\'t! Stop! Busy!"', 'PLUTO: "Sorry! Hello! Sorry!"'] as const;
export const ALONE_SAYS = ['VENUS: "What are YOU looking at?"'] as const;
export const BOUNCE_AFTER = ['It is a very good net. Somebody has sewn PLUTO in the corner.'] as const;
/** Read off the honesty box once they have been: who had the apples. */
export const HONESTY_BOX = 'HONESTY BOX';
export const HONESTY_NOTE = 'There is a gold button in it, and a note. "2 apples. Sorry. P."';

/** One bounce of practising: she is off the net as he lands on it. */
export const BOUNCE_MS = 720;
const BOUNCE_HIGH = 13;

/** One go off the net: when they leave it, how long until they are back on it, and how high they get. */
interface Go {
  readonly at: number;
  readonly takes: number;
  readonly high: number;
}
/**
 * From her landing the first time after they have seen the player. She goes higher
 * and higher and comes down for good at `HE_GOES_AT_MS`, on the other end from him.
 */
export const HE_GOES_AT_MS = 1340;
const HERS: readonly Go[] = [
  { at: 0, takes: 560, high: 26 },
  { at: 560, takes: 780, high: 52 },
  // Without him it is not the same.
  { at: HE_GOES_AT_MS, takes: 460, high: 13 },
  { at: HE_GOES_AT_MS + 460, takes: 320, high: 6 },
  { at: HE_GOES_AT_MS + 780, takes: 200, high: 2 },
];
const HIS: readonly Go[] = [
  { at: BOUNCE_MS / 2, takes: 400, high: 8 },
  { at: BOUNCE_MS / 2 + 400, takes: 240, high: 3 },
];
/** Heard from the star he is by then. */
export const SHOUTS_AT_MS = HE_GOES_AT_MS + AWAY_MS;
/** On her own she looks at where he went, and at the player, and has a go, and another. */
export const SHE_LOOKS_UP_AT_MS = HE_GOES_AT_MS + 980;
export const SHE_LOOKS_AT_YOU_AT_MS = SHE_LOOKS_UP_AT_MS + 720;
const HER_GOES: readonly Go[] = [
  { at: SHE_LOOKS_AT_YOU_AT_MS + 700, takes: 300, high: 7 },
  { at: SHE_LOOKS_AT_YOU_AT_MS + 1060, takes: 300, high: 7 },
];
/** And at MEOWTH, which gets up. */
export const SHE_LOOKS_AT_IT_AT_MS = SHE_LOOKS_AT_YOU_AT_MS + 1600;
export const CAT_GETS_UP_AT_MS = SHE_LOOKS_AT_IT_AT_MS + 420;
export const CAT_HOP_ON_MS = 420;
const CAT_HOPS_HIGH = 18;
/** MEOWTH is down on the net, and she is not. */
export const SHE_GOES_AT_MS = CAT_GETS_UP_AT_MS + CAT_HOP_ON_MS;
/** It watches her out of sight, looks at the player, and is off after them. */
export const CAT_LOOKS_DOWN_AT_MS = SHE_GOES_AT_MS + AWAY_MS + 520;
export const CAT_GETS_DOWN_AT_MS = CAT_LOOKS_DOWN_AT_MS + 900;

const goneFrom = (goes: readonly Go[], ms: number): number => {
  const go = goes.find((each) => ms >= each.at && ms < each.at + each.takes);
  return go ? arc((ms - go.at) / go.takes, go.high) : 0;
};
const arc = (share: number, high: number): number => Math.round(high * 4 * share * (1 - share));

/** How high one of them is while they practise, she 0 and he 1, `ms` into it: she leaves the net as it begins. */
export const practising = (ms: number, who: 0 | 1): number => arc(((ms + (who * BOUNCE_MS) / 2) % BOUNCE_MS) / BOUNCE_MS, BOUNCE_HIGH);
/** How long after `ms` of practising she is next down, which is when it begins. */
export const untilSheLands = (ms: number): number => (BOUNCE_MS - (ms % BOUNCE_MS)) % BOUNCE_MS;

/** How high one of them is, `ms` after that, or undefined once they are on their way. */
export function bouncing(ms: number, who: 0 | 1): number | undefined {
  if (who === 1) {
    // He was at the top of his last one when she landed.
    return ms >= HE_GOES_AT_MS ? undefined : ms < BOUNCE_MS / 2 ? practising(ms, 1) : goneFrom(HIS, ms);
  }
  return ms >= SHE_GOES_AT_MS ? undefined : goneFrom(ms < SHE_LOOKS_AT_YOU_AT_MS ? HERS : HER_GOES, ms);
}
/** When one of them leaves for good. */
export const leavesAt = (who: 0 | 1): number => (who === 0 ? SHE_GOES_AT_MS : HE_GOES_AT_MS);

/** Whether somebody is on the net hard enough to bend it. */
const BENDS_MS = 90;
export const bent = (ms: number): boolean =>
  [...HERS, ...HIS, ...HER_GOES].some(({ at, takes, high }) => high > 5 && ((ms >= at && ms < at + BENDS_MS / 2) || (ms >= at + takes - 30 && ms < at + takes + BENDS_MS))) || (ms >= SHE_GOES_AT_MS && ms < SHE_GOES_AT_MS + BENDS_MS * 2);
export const bentPractising = (ms: number): boolean => ([0, 1] as const).some((who) => practising(ms, who) < 4);

/** MEOWTH getting on: how much of the way there, and how high. */
export function catGetsOn(ms: number): { readonly share: number; readonly up: number } {
  const share = Math.min(1, Math.max(0, (ms - CAT_GETS_UP_AT_MS) / CAT_HOP_ON_MS));
  const after = ms - SHE_GOES_AT_MS;
  // It gives a little under it, as she goes.
  return { share, up: share < 1 ? arc(share, CAT_HOPS_HIGH) : after < 300 ? arc(after / 300, 5) : 0 };
}
