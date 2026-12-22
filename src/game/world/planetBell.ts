import { TILE_SIZE } from '../worldMap';
import { AWAY_MS, BEHIND_MS, LAUNCHED_MS, LETS_GO_AT_MS, WORDS_AT_MS, type Spot } from './planetLaunch';
import { NET_LIFTS_AT_MS } from './planetNet';

/**
 * The one time TEAM PLANET nearly get away with it: the S.S. ANNE's bell, the
 * eleventh mission, and only once they have been beaten for it.
 *
 * They go into orbit as they always do (`planetLaunch.ts`), and the net that was on
 * them (`planetNet.ts`) comes off over the bell, with PLUTO still holding the rope.
 * So it goes too. There are three stars, she says so, and there is nothing on the
 * ground but MEOWTH, looking for it. Then PLUTO says sorry, and to say it he lets
 * go, as he did of the edge of the hole on the sixth. It lands where it was.
 *
 * Nobody can lose anything by it: it is the raid's own bell the whole time, not to
 * be picked up while it is in the air (`WorldScene.upInTheAir`), and a player who is
 * stood where it lands has caught it.
 *
 * What is where when is here, in whole pixels; `planetBellView.ts` draws it.
 */
/** With less than this on the clock, their net misses. */
export const BELL_NEEDS_MS = 30_000;
/**
 * Whether there is time for them to nearly win. Out of time, or with a hunter after
 * them, a player cannot stand and wait for a bell to come down: AGATHA is there as
 * it lands. So the net comes away empty, and the bell never leaves the ground.
 */
export const timeToNearlyWin = (remainingMs: number, hunted: boolean): boolean => !hunted && remainingMs >= BELL_NEEDS_MS;

/** Never right before, and they have told everybody they were leaving orbit until now. */
export const BELL_SAYS = 'WE GOT ONE!';
export const BELL_SAYS_FOR_MS = 1100;
export const BELL_SORRY = 'Sorry!';
export const BELL_SORRY_FOR_MS = 1300;

/** The net is off them and over the bell. */
export const HOOKED_AT_MS = NET_LIFTS_AT_MS + 420;
/** The rope is tight a beat after he is let go of. */
export const BELL_GOES_AT_MS = LETS_GO_AT_MS + BEHIND_MS + 110;
export const SORRY_AT_MS = WORDS_AT_MS + BELL_SAYS_FOR_MS + 100;
export const BELL_FALLS_AT_MS = SORRY_AT_MS + 350;
export const BELL_LANDS_AT_MS = BELL_FALLS_AT_MS + 660;
export const BELL_RINGS_FOR_MS = 620;
/** MEOWTH goes to look at where it was, and is off there again only just in time: it has had things land on it before. */
export const CAT_LOOKS_FOR_IT_AT_MS = LAUNCHED_MS - 150;
export const CAT_GETS_OFF_AT_MS = BELL_LANDS_AT_MS - 330;
export const BELL_CAT_GOES_AT_MS = BELL_LANDS_AT_MS + 950;

/** The bell in the net, and the bell further and further off (`scripts/draw-planet-net.mjs`). */
export const BELL_FRAMES = { bagged: 7, small: 8, tiny: 9 } as const;
export type BellSize = keyof typeof BELL_FRAMES | 'bell';

export interface BellAt extends Spot {
  readonly as: BellSize;
  readonly turn: 0 | 1 | 2 | 3;
}

/** The middle of what lies on a tile. */
export const middleOf = (tile: Spot): Spot => ({ x: (tile.x + 0.5) * TILE_SIZE, y: (tile.y + 0.5) * TILE_SIZE });
const between = (from: Spot, to: Spot, share: number): Spot => ({ x: Math.round(from.x + (to.x - from.x) * share), y: Math.round(from.y + (to.y - from.y) * share) });

const HOOK_HIGH = 34;
/** The net on its way from over them to over the bell, `ms` after they were beaten; undefined before and after. */
export function netHops(ms: number, from: Spot, to: Spot): Spot | undefined {
  const share = (ms - NET_LIFTS_AT_MS) / (HOOKED_AT_MS - NET_LIFTS_AT_MS);
  if (share < 0 || share >= 1) {
    return undefined;
  }
  const at = between(from, to, share);
  return { x: at.x, y: at.y - Math.round(HOOK_HIGH * Math.sin(Math.PI * share)) };
}

/** The bell in the net and then after them, from `ground` to `star`; undefined before the net is on it, and once it is a star. */
export function bellGoing(ms: number, ground: Spot, star: Spot): BellAt | undefined {
  const share = (ms - BELL_GOES_AT_MS) / AWAY_MS;
  if (ms < HOOKED_AT_MS || share >= 1) {
    return undefined;
  }
  if (share < 0) {
    return { ...ground, as: 'bagged', turn: 0 };
  }
  // As they go: off fast, and slower the further away it is.
  return { ...between(ground, star, 1 - (1 - share) ** 2.6), as: share < 0.24 ? 'bagged' : share < 0.55 ? 'small' : 'tiny', turn: (Math.floor((share * AWAY_MS) / 110) % 4) as 0 | 1 | 2 | 3 };
}

/** How long the bell has been a star. */
export const bellStarFor = (ms: number): number => ms - BELL_GOES_AT_MS - AWAY_MS;

/** And back, let go of: from the star to the ground, faster and faster. Undefined before and after. */
export function bellFalling(ms: number, star: Spot, ground: Spot): BellAt | undefined {
  const share = (ms - BELL_FALLS_AT_MS) / (BELL_LANDS_AT_MS - BELL_FALLS_AT_MS);
  if (share < 0 || share >= 1) {
    return undefined;
  }
  return { ...between(star, ground, share ** 1.9), as: share < 0.4 ? 'tiny' : share < 0.7 ? 'small' : 'bell', turn: 0 };
}

/** How wide its shadow is where it is coming down; 0 for none. */
export function bellShadow(ms: number): number {
  const share = (ms - BELL_FALLS_AT_MS) / (BELL_LANDS_AT_MS - BELL_FALLS_AT_MS);
  return share < 0.15 || share >= 1 ? 0 : Math.round(4 + share * 5) * 2;
}

/** Ringing: which way it has swung, in pixels, and how far out from the middle of it the sound is drawn. Undefined once it is still. */
export function ringing(ms: number): { readonly swung: -1 | 0 | 1; readonly out: number } | undefined {
  const since = ms - BELL_LANDS_AT_MS;
  if (since < 0 || since >= BELL_RINGS_FOR_MS) {
    return undefined;
  }
  return { swung: since > 420 ? 0 : Math.floor(since / 60) % 2 === 0 ? 1 : -1, out: 10 + Math.floor(since / 100) * 2 };
}

const ROPE_EVERY = 3;
/** The rope from his hands to the net, a piece at a time: hanging, and tight once the bell is on its way. */
export function ropeFrom(hands: Spot, net: Spot, tight: boolean): readonly Spot[] {
  const long = Math.hypot(net.x - hands.x, net.y - hands.y);
  const pieces = Math.max(1, Math.round(long / ROPE_EVERY));
  const sag = tight ? 0 : Math.min(14, long / 4);
  return Array.from({ length: pieces + 1 }, (_each, at) => {
    const share = at / pieces;
    const on = between(hands, net, share);
    return { x: on.x, y: on.y + Math.round(sag * 4 * share * (1 - share)) };
  });
}
