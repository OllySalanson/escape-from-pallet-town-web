import type { BattleEvent } from '../pokemon/battle/battleEngine';

/**
 * Going down: a fainted Pokemon drops behind the ground it stood on, whole and
 * quicker as it goes, and the ground puffs up where it went - FireRed's own
 * fall, where this game's used to fade away as it slid. And the blow that wins
 * the fight is seen slowly: once the picture lets go of it (`hitStop.ts`) the
 * throw runs at a crawl, and is back to its own speed inside half a second.
 *
 * A press ends the slowness at once and counts as the press it was, a fall
 * takes no longer than the fade did, and a fight costs the raid's clock nothing.
 *
 * Pure: `BattleScene` draws what these say. `LAST_FALL` false is every one as it was.
 */
export const LAST_FALL = true;

/** A fall's length, the old fade's own. */
export const FALL_MS = 500;
/** How long it stands first. */
const STANDS_MS = 110;

/** How much of a picture `rows` tall has gone behind the ground, in its own whole rows, `ms` into the fall. */
export function sunk(ms: number, rows: number): number {
  const going = Math.min(1, Math.max(0, (ms - STANDS_MS) / (FALL_MS - STANDS_MS)));
  return Math.round(rows * going * going);
}

/** How much slower the winning blow's throw is at first. */
export const SLOWEST = 0.16;
/** From letting go to being back at its own speed, on the player's clock. */
export const SLOW_MS = 460;

/** How fast the fight's own clocks run, `ms` after the picture lets go of the winning blow. */
export function slowness(ms: number): number {
  const through = Math.min(1, Math.max(0, ms / SLOW_MS));
  return SLOWEST + (1 - SLOWEST) * through ** 3;
}

/**
 * Whether a blow wins the fight, from the lines still to be read after it: it
 * knocks its target out, and nobody is sent in and nothing strikes again.
 */
export function winsIt(blow: { readonly target: 'player' | 'enemy'; readonly targetSlot: number }, after: readonly (BattleEvent | undefined)[]): boolean {
  return (
    blow.target === 'enemy' &&
    after.some((event) => event?.type === 'fainted' && event.user === 'enemy' && (event.slot ?? 0) === blow.targetSlot) &&
    !after.some((event) => event?.type === 'enemy-sent-out' || event?.type === 'used-move' || event?.type === 'spread-damage')
  );
}

/** One square of the dust a fall throws up, from the middle of where it went down, in the pixels the Pokemon are drawn in. */
export interface Dust {
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly ink: number;
}

/** The dust's colours, lit from above. */
const DUST_INKS = [0xf8f0d8, 0xe0d0a8, 0xb8a070] as const;
/** Each puff: how far out it goes, how high, how big, and how long after the first it starts. */
const PUFFS = [
  [-20, 5, 5, 0], [20, 6, 5, 20], [-13, 9, 6, 40], [14, 10, 6, 30], [-26, 3, 4, 60], [27, 3, 4, 70], [-5, 11, 5, 90], [6, 8, 4, 80],
] as const;
const PUFF_MS = 300;
/** The dust starts as most of it has gone. */
const DUST_FROM_MS = 330;
/** When there is no more of it. */
export const DUST_OVER_MS = DUST_FROM_MS + 90 + PUFF_MS;

/** The dust `ms` into a fall: out and up at once, then hanging as it thins. */
export function fallDust(ms: number): readonly Dust[] {
  return PUFFS.flatMap(([out, high, big, late], index) => {
    const through = (ms - DUST_FROM_MS - late) / PUFF_MS;
    if (through <= 0 || through >= 1) {
      return [];
    }
    const gone = 1 - (1 - through) ** 3;
    const size = Math.max(1, Math.round(big * (through < 0.35 ? 1 : 1 - (through - 0.35) / 0.65)));
    return [{ x: Math.round(out * (0.35 + 0.65 * gone)), y: -Math.round(high * gone), size, ink: DUST_INKS[index % DUST_INKS.length] }];
  });
}
