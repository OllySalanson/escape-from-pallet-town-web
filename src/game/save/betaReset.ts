/**
 * Every game saved before the guided missions starts again from the very
 * beginning, once (decided 5 Dec 2026, as the mission ladder shipped, so the
 * whole of it can be played from the start). The beta's saves were made by a
 * game whose harbour opened by turning up, not by missions brought home, and
 * no migration could say which missions such a save had done.
 *
 * Run once as the page opens, before anything reads the save (`main.ts`): it
 * takes away the game and everything that belongs to it - a raid's resume
 * record and its heartbeats, the explorer run, and the note that the house was
 * published, so the new game's house is published afresh - and writes a mark
 * so it never runs again on this device. What is the player's own rather than
 * the game's stays: their name, their settings, the maps they made.
 *
 * Kept free of the modules that own these keys so the title's half of the
 * script does not grow; `betaReset.test.ts` holds each key to its owner's.
 */

/** Written once the reset has run on this device. A new one would be a new key. */
export const BETA_RESET_MARK = 'escape-from-pallet-town.reset.guided-missions';

/**
 * Written beside the mark when the reset took a game, and taken away once the
 * device has a game again: while it stands, the title says the game started
 * over (`owesResetNotice`). A friend who played the beta otherwise opened the
 * game on NEW GAME alone, their team gone and nothing saying why (playtest,
 * 10 Dec 2026). Kept in storage rather than handed to the title, so a player
 * who closes the tab before reading it is told next time.
 */
export const BETA_RESET_NOTICE = 'escape-from-pallet-town.reset.guided-missions.notice';

/** The game, and every key that starts with it: the raid's resume record and its plan. */
export const BETA_SAVE_PREFIX = 'escape-from-pallet-town.save.v1';

/** The rest of what belongs to a saved game rather than to the player. */
export const BETA_GAME_KEYS: readonly string[] = [
  // The explorer run, a second game (`dev/playtestMode.ts`).
  'escape-from-pallet-town.save.try-it.v1',
  // A raid's and a bout's heartbeats (`run/raidInFlight.ts`).
  'escape-from-pallet-town.raid-pulse',
  'escape-from-pallet-town.bout-pulse',
  // Which house the shared harbour has been told of (`harbour/harbour.ts`).
  'escape-from-pallet-town.harbour.house.v3',
];

/** The part of `Storage` the reset uses. */
export interface ResetStorage {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Starts this device's game again, unless it has been already. True when a
 * game was taken away; false when there was none, it had been reset before, or
 * storage could not be read - in which case it is asked again next time.
 */
export function resetBetaSaves(storage: ResetStorage | undefined): boolean {
  if (!storage) {
    return false;
  }
  try {
    if (storage.getItem(BETA_RESET_MARK) !== null) {
      return false;
    }
    const keys: string[] = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key !== null && (key.startsWith(BETA_SAVE_PREFIX) || BETA_GAME_KEYS.includes(key))) {
        keys.push(key);
      }
    }
    const hadGame = storage.getItem(BETA_SAVE_PREFIX) !== null;
    for (const key of keys) {
      storage.removeItem(key);
    }
    storage.setItem(BETA_RESET_MARK, new Date().toISOString());
    if (hadGame) {
      storage.setItem(BETA_RESET_NOTICE, '1');
    }
    return hadGame;
  } catch {
    return false;
  }
}

/**
 * Whether the title still owes this device word that its game was taken. Paid
 * once there is a game again: asked with one, it forgets the note for good.
 */
export function owesResetNotice(hasGame: boolean, storage: ResetStorage | undefined = pageStorage()): boolean {
  if (!storage) {
    return false;
  }
  try {
    if (storage.getItem(BETA_RESET_NOTICE) === null) {
      return false;
    }
    if (hasGame) {
      storage.removeItem(BETA_RESET_NOTICE);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/** The page's `localStorage`, or nothing where reading it throws. */
function pageStorage(): ResetStorage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}
