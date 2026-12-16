/**
 * The last stand: whether a raid still out when the enrage's fifteen seconds
 * run out ends in a fight with the hunter after the player (won, they are out
 * by the nearest open exit; lost or fled, the raid is lost to the clock) -
 * `WorldScene.makeLastStand`, `ActiveRunSession.lastStand`.
 *
 * Off at launch. The captain came back to a raid left standing at 0:00, beat
 * the hunter it ended in, and was told YOU GOT OUT without reaching an exit,
 * and decided (16 Dec 2026): "I think I just want to fade to black if you
 * don't make it for now. We'll just keep it simple for now. And you die if you
 * don't make it but keep this last stand mechanic in the code so we can swap
 * to it after launch as a new feature if people want it." So with it off the
 * world fades to black and the raid is lost to the clock
 * (`WorldScene.resolveExpiredRun`); turning it back on is this one line.
 */
export const LAST_STAND_AT_TIME_UP = false;

let lastStandOn = LAST_STAND_AT_TIME_UP;

/** Whether the raid ends in the last stand's fight when the enrage's fifteen seconds run out. */
export function isLastStandOn(): boolean {
  return lastStandOn;
}

/** Turns the last stand on or off for a test; a test that turns it puts `LAST_STAND_AT_TIME_UP` back after. */
export function setLastStandForTests(on: boolean): void {
  lastStandOn = on;
}
