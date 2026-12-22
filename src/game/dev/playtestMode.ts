/**
 * The explorer run: a second, separate game the captain plays to *look* at the
 * maps rather than to survive them.
 *
 * Four maps have just grown to roughly four times the ground they shipped in,
 * and the way to judge new country is to walk it - unhurried, with nothing to
 * lose and every door already open. A raid is the opposite of that by
 * construction: five minutes, a hunter, and a party that can be deleted.
 *
 * So this is a *mode*, not a difficulty. What it changes is stated once here
 * and read wherever it belongs:
 *
 * - it is **its own save** (`PLAYTEST_SAVE_KEY`), so the ordinary game is never
 *   read, written or erased by any of it - `SaveManager` resolves its key
 *   through `activeSaveSlot()`, so nothing else had to learn there are two;
 * - the player's side **cannot be knocked out** (`battleEngine.ts` floors their
 *   HP at one), so no fight, hunter or wild roll can end the run;
 * - the raid clock is `PLAYTEST_RAID_DURATION_MS`, long enough that it is never
 *   what ends a wander, while the hunter still arrives on its ordinary
 *   schedule - the escalation is measured from the raid's start, not from its
 *   length, so the mode keeps the thing worth testing and drops only the
 *   deadline;
 * - every extraction is open from the first second, and every gate with it
 *   (`playtestSave.ts`);
 * - and walking is three times faster while a shift key is held, because a
 *   64x72 map is 150ms a tile from one corner to the other.
 *
 * The flag is a module variable rather than anything stored: a reload lands on
 * the title screen, which sets it - to `normal` on every ordinary path and to
 * `playtest` on the one row that asks for it. That is what makes "no way to
 * reach it by accident" true by construction rather than by care.
 *
 * Nothing here imports anything, so the battle engine can read it without
 * pulling a save, a scene or a catalogue in behind it.
 */

/** Where an explorer run is kept. Never the key the ordinary game is kept under. */
export const PLAYTEST_SAVE_KEY = 'escape-from-pallet-town.save.playtest.v1';

/**
 * Where a map maker's TRY IT is kept: a raid on a draft is a real raid, and it
 * banks, records and surveys like one, so it needs a save to write into - and
 * it must never be either of the other two. Dealt fresh for every try.
 */
export const TRY_IT_SAVE_KEY = 'escape-from-pallet-town.save.try-it.v1';

export type SaveSlot = 'normal' | 'playtest' | 'try-it';

let slot: SaveSlot = 'normal';
/** Whether a TRY IT is walked under the explorer run's rules or raided under the game's. */
let tryWalks = false;

export function activeSaveSlot(): SaveSlot {
  return slot;
}

/** Set by `TitleScene` on every way into the game, and by nothing else in play. */
export function setActiveSaveSlot(next: SaveSlot): void {
  slot = next;
}

/**
 * Whether the game running right now is played under the explorer run's
 * rules: the explorer run itself, and a map maker's TRY IT that asked to walk
 * the draft rather than raid it.
 */
export function isPlaytestRun(): boolean {
  return slot === 'playtest' || (slot === 'try-it' && tryWalks);
}

/**
 * Whether the fight on now is a bout for show - a practice with a leader, a
 * bout in THE BATTLE ARENA - which writes nothing and so has nothing to keep
 * the explorer run from losing. Set by `BattleScene` for each fight.
 */
let fightForShow = false;

export function setFightForShow(on: boolean): void {
  fightForShow = on;
}

let fightKeptUp = false;
let foeKeptUp = false;

/**
 * Who hangs on at one hit point in the fight on now: the player's side on a raid
 * that cannot be lost (`RunPlan.pidgeyMission`), and the wild one that is there to
 * be caught (`WildEncounter.hangsOn`).
 */
export function setFightKeptUp(yours: boolean, theirs = false): void {
  fightKeptUp = yours;
  foeKeptUp = theirs;
}

/** Whether the other side cannot be knocked out: only MISSION 1's PIDGEY, after one has been. */
export function foeCannotFaint(): boolean {
  return foeKeptUp;
}

/**
 * Whether the player's side cannot be knocked out: the explorer run's rule, and
 * the raid for a first PIDGEY's (`setFightKeptUp`),
 * except in a bout for show, where losing is the thing a playtest has to be
 * able to see (playtest wave 3, finding 6: the explorer run could never lose a
 * practice, so "what beat you" could not be read from it).
 */
export function playerCannotFaint(): boolean {
  return (isPlaytestRun() || fightKeptUp) && !fightForShow;
}

/**
 * Whether a hunter comes for this raid. Every raid but one: a map maker's WALK
 * IT is the calm walk its help line promises - the maker is there to look at
 * their own map, and a fight that cannot be lost is only an interruption of
 * that. RAID IT keeps the hunter, and so does the explorer run, which is
 * judging the shipped maps as raids are played on them.
 */
export function hunterComes(): boolean {
  return !(slot === 'try-it' && tryWalks);
}

/** Set by the map maker as it starts a TRY IT, beside the slot. */
export function setTryItRules(walk: boolean): void {
  tryWalks = walk;
}

/**
 * The explorer run's clock. Eight hours rather than no clock at all: the hunter
 * arrives, the tiers escalate and every timed thing in a raid still happens on
 * its own schedule, which is what keeps the mode a game rather than a viewer.
 * What it can no longer do is end a wander.
 */
export const PLAYTEST_RAID_DURATION_MS = 8 * 60 * 60 * 1000;

/** What the raid clock chip says instead of counting eight hours down. */
export const PLAYTEST_CLOCK_LABEL = 'EXPLORER';

/** How much faster a held shift walks. A tile is 150ms, so this is 50ms. */
export const PLAYTEST_RUN_DIVISOR = 3;

/** Said wherever a screen has to make clear which of the two games this is. */
export const PLAYTEST_PLACE_LABEL = 'Explorer run';

/**
 * A spending screen's place in its title bar: where it is, or in the explorer
 * run the label that says which game this is, as every view of Bill's counter
 * does (`HubScene`). THE HARBOUR BOUTIQUE said THE DOCKS and the PRIZE
 * WINDOW said GAME CORNER while Bill's said EXPLORER RUN, three shops on one
 * pretend purse (the newcomer bug hunt, 6 Dec 2026).
 */
export function spendingPlace(place: string): string {
  return isPlaytestRun() ? PLAYTEST_PLACE_LABEL : place;
}

/**
 * Whether the address asks to go straight into the explorer run (`?playtest`),
 * so a playtester - or a playtest driver - is in the harbour with the kit in
 * one load rather than through the title's menu. The run it opens is the one
 * the title's PLAYTEST row would resume, or a fresh one if there is none.
 */
export function isPlaytestRequest(search: string = typeof window === 'undefined' ? '' : window.location.search): boolean {
  return new URLSearchParams(search).has('playtest');
}

/** Takes `?playtest` off the address, so leaving to the title does not come straight back in. */
export function forgetPlaytestRequest(): void {
  if (typeof window === 'undefined') {
    return;
  }
  const url = new URL(window.location.href);
  url.searchParams.delete('playtest');
  window.history.replaceState(null, '', url.toString());
}
