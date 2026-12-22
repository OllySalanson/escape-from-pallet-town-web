/**
 * A gym leader is beaten, and the player holds the badge up. The biggest win a
 * raid has was followed by nothing at all: back on the gym's floor, nobody
 * said a word until the result screen, and the two roads it opened were never
 * named. The badge comes up over their head in gold, named as anybody in the
 * world speaks, and then the roads are, one at a time: two in a line were cut
 * off at both ends in a gym on a phone.
 *
 * It goes with them: nothing is read through, no key is waited for, and the
 * raid's clock is theirs.
 */
export const BADGE_WON: boolean = true;

/** After the fight's cut has cleared. */
export const BADGE_COMES_MS = 260;
const NAMED_MS = 1900;
const ROAD_MS = 1300;

export const badgeUpMs = (roads: readonly string[]): number => NAMED_MS + roads.length * ROAD_MS;

/** What is said over it this long after it came up. */
export function badgeWords(ms: number, name: string, roads: readonly string[]): string {
  const road = roads[Math.min(roads.length - 1, Math.floor((ms - NAMED_MS) / ROAD_MS))];
  return ms < NAMED_MS || road === undefined ? `${name}!` : `${road} OPEN!`;
}
