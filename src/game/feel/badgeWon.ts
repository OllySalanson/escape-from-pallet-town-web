/**
 * A gym leader is beaten, and the player holds the badge up. The biggest win a
 * raid has was followed by nothing at all: back on the gym's floor, nobody
 * said a word until the result screen, and the two roads it opened were never
 * named. The badge comes up over their head in gold, named as anybody in the
 * world speaks, and then the roads are.
 *
 * It goes with them: nothing is read through, no key is waited for, and the
 * raid's clock is theirs.
 */
export const BADGE_WON: boolean = true;

/** After the fight's cut has cleared. */
export const BADGE_COMES_MS = 260;
const NAMED_MS = 1900;
const ROADS_MS = 2600;

export const badgeUpMs = (roads: readonly string[]): number => NAMED_MS + (roads.length > 0 ? ROADS_MS : 0);

/** What is said over it this long after it came up. */
export function badgeWords(ms: number, name: string, roads: readonly string[]): string {
  if (ms < NAMED_MS || roads.length === 0) {
    return `${name}!`;
  }
  const listed = roads.length === 1 ? roads[0] : `${roads.slice(0, -1).join(', ')} AND ${roads[roads.length - 1]}`;
  return `${listed} OPEN!`;
}
