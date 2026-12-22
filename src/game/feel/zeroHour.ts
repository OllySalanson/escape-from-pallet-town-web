import { LAST_SECONDS } from './lastSeconds';

/**
 * 0:00 in a raid where BLUE said he would come. Everything stops: what is left of the
 * colour closes in on the player and goes, there is half a second of nothing at all,
 * and then he is there, with who he said he would bring, in his own big shot
 * (`WorldScene.lookThroughTheirEyes`). It was the smallest arrival in the game: a
 * yellow head by the bridge, with the raid still going on round it (the first ten
 * minutes watched as one film, 22 Dec 2026).
 *
 * Nothing is charged for it. The raid waits, the hunters' fifteen seconds with it, so
 * nobody loses for watching.
 *
 * Pure: `WorldScene` holds the raid by it and draws it. `ZERO_HOUR` false is a 0:00
 * that comes and goes as it did.
 */
export const ZERO_HOUR = true;

/** How long the last of the colour takes to go. */
export const COLOUR_GOES_MS = 900;
/** And then nothing. */
export const NOTHING_MS = 500;
/** What is left round the player at the end of it, of the ground that kept its colour: the two of them, and none of the valley. */
export const ONLY_YOU = 0.36;

export interface LastOfTheColour {
  /** How near the end it looks, as `lastSeconds` says it. */
  readonly share: number;
  /** How much of the ground round the player that kept its colour still does. */
  readonly round: number;
}

/** What this far into it looks like, from however grey the clock had it, or null once it is over. */
export function zeroHour(ms: number, from: number): LastOfTheColour | null {
  if (!ZERO_HOUR || !LAST_SECONDS || ms >= COLOUR_GOES_MS + NOTHING_MS) {
    return null;
  }
  const gone = Math.min(1, Math.max(0, ms) / COLOUR_GOES_MS);
  // Slow to begin with, and then all at once.
  const goes = gone * gone;
  return { share: from + (1 - from) * goes, round: 1 - (1 - ONLY_YOU) * goes };
}
