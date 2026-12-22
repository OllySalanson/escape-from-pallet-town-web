import { describe, expect, it } from 'vitest';
import { PLAYTEST_SAVE_KEY, TRY_IT_SAVE_KEY } from '../dev/playtestMode';
import { HOUSE_WRITTEN_KEY } from '../harbour/harbour';
import { BOUT_PULSE_KEY, RAID_PULSE_KEY } from '../run/raidInFlight';
import { RAID_RESUME_PLAN_SUFFIX, RAID_RESUME_SUFFIX, SAVE_KEY } from './SaveManager';
import {
  BETA_EXPLORER_RESET_MARK,
  BETA_GAME_KEYS,
  BETA_RESET_MARK,
  BETA_RESET_NOTICE,
  BETA_SAVE_PREFIX,
  owesResetNotice,
  resetBetaSaves,
  type ResetStorage,
} from './betaReset';

/** A `localStorage` in a map. */
function storageWith(entries: Record<string, string>): ResetStorage & { readonly entries: Map<string, string> } {
  const map = new Map(Object.entries(entries));
  return {
    entries: map,
    get length() {
      return map.size;
    },
    key: (index) => [...map.keys()][index] ?? null,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

describe('the one-time reset of the beta’s saves', () => {
  it('names the keys their owners write the game under', () => {
    expect(BETA_SAVE_PREFIX).toBe(SAVE_KEY);
    expect(`${SAVE_KEY}${RAID_RESUME_SUFFIX}${RAID_RESUME_PLAN_SUFFIX}`.startsWith(BETA_SAVE_PREFIX)).toBe(true);
    expect([...BETA_GAME_KEYS].sort()).toEqual([PLAYTEST_SAVE_KEY, TRY_IT_SAVE_KEY, RAID_PULSE_KEY, BOUT_PULSE_KEY, HOUSE_WRITTEN_KEY].sort());
  });

  it('takes the game and everything that belongs to it, and keeps what is the player’s own', () => {
    const resume = `${SAVE_KEY}${RAID_RESUME_SUFFIX}`;
    const storage = storageWith({
      [SAVE_KEY]: '{"version":7}',
      [resume]: 'record',
      [`${resume}${RAID_RESUME_PLAN_SUFFIX}`]: 'plan',
      [PLAYTEST_SAVE_KEY]: '{"version":7}',
      [TRY_IT_SAVE_KEY]: '{}',
      [RAID_PULSE_KEY]: '1',
      [BOUT_PULSE_KEY]: '1',
      [HOUSE_WRITTEN_KEY]: 'player:SAM',
      'escape-from-pallet-town.player.name': 'SAM',
      'escape-from-pallet-town.maker.v1': '{"maps":[]}',
      'escape-from-pallet-town.muted': 'true',
    });
    expect(resetBetaSaves(storage)).toBe(true);
    expect([...storage.entries.keys()].sort()).toEqual(
      [
        BETA_RESET_MARK,
        BETA_EXPLORER_RESET_MARK,
        BETA_RESET_NOTICE,
        'escape-from-pallet-town.player.name',
        'escape-from-pallet-town.maker.v1',
        'escape-from-pallet-town.muted',
      ].sort(),
    );
  });

  it('takes the explorer run with the game, so EXPLORE has no beta run to carry on (the old-saves hunt, 15 Dec 2026, F2)', () => {
    const storage = storageWith({ [SAVE_KEY]: '{"version":7}', [PLAYTEST_SAVE_KEY]: '{"version":7}' });
    expect(resetBetaSaves(storage)).toBe(true);
    expect(storage.getItem(PLAYTEST_SAVE_KEY)).toBeNull();
  });

  it('never takes an explorer run begun after it', () => {
    const storage = storageWith({ [SAVE_KEY]: 'old' });
    expect(resetBetaSaves(storage)).toBe(true);
    // Explored before a new game is begun, so the title still owes its word.
    storage.setItem(PLAYTEST_SAVE_KEY, 'new');
    expect(resetBetaSaves(storage)).toBe(false);
    expect(storage.getItem(PLAYTEST_SAVE_KEY)).toBe('new');
  });

  it('runs once: a game begun after it is never taken', () => {
    const storage = storageWith({ [SAVE_KEY]: 'old' });
    expect(resetBetaSaves(storage)).toBe(true);
    storage.setItem(SAVE_KEY, 'new');
    expect(resetBetaSaves(storage)).toBe(false);
    expect(storage.getItem(SAVE_KEY)).toBe('new');
  });

  it('marks a device with no game too, so its first game is never taken', () => {
    const storage = storageWith({});
    expect(resetBetaSaves(storage)).toBe(false);
    expect(storage.getItem(BETA_RESET_MARK)).not.toBeNull();
    // ...and owes it no word, since nothing was taken.
    expect(owesResetNotice(false, storage)).toBe(false);
  });

  it('owes word of a game it took until there is a game again, and then forgets it for good', () => {
    const storage = storageWith({ [SAVE_KEY]: 'old' });
    expect(resetBetaSaves(storage)).toBe(true);
    // Asked again on every visit to the title, so a tab closed unread is told next time.
    expect(owesResetNotice(false, storage)).toBe(true);
    expect(owesResetNotice(false, storage)).toBe(true);
    expect(owesResetNotice(true, storage)).toBe(false);
    expect(storage.getItem(BETA_RESET_NOTICE)).toBeNull();
    expect(owesResetNotice(false, storage)).toBe(false);
  });

  describe('on a device the first reset ran on, which left the explorer run behind', () => {
    /** As the reset that shipped on 5 Dec left a device: the mark written, the explorer run still there. */
    const resetBefore = (entries: Record<string, string>) =>
      storageWith({ [BETA_RESET_MARK]: '2026-12-06T09:00:00.000Z', [PLAYTEST_SAVE_KEY]: '{"version":7}', ...entries });

    it('takes the explorer run while the title still says the game started over, and nothing else', () => {
      const storage = resetBefore({
        [BETA_RESET_NOTICE]: '1',
        'escape-from-pallet-town.player.name': 'SAM',
        'escape-from-pallet-town.maker.v1': '{"maps":[]}',
        'escape-from-pallet-town.muted': 'true',
      });
      expect(resetBetaSaves(storage)).toBe(false);
      expect([...storage.entries.keys()].sort()).toEqual(
        [
          BETA_RESET_MARK,
          BETA_EXPLORER_RESET_MARK,
          BETA_RESET_NOTICE,
          'escape-from-pallet-town.player.name',
          'escape-from-pallet-town.maker.v1',
          'escape-from-pallet-town.muted',
        ].sort(),
      );
      expect(storage.getItem(BETA_RESET_MARK)).toBe('2026-12-06T09:00:00.000Z');
      expect(owesResetNotice(false, storage)).toBe(true);
    });

    it('also when a new game was begun but the title has not been seen since', () => {
      const storage = resetBefore({ [BETA_RESET_NOTICE]: '1', [SAVE_KEY]: 'new' });
      expect(resetBetaSaves(storage)).toBe(false);
      expect(storage.getItem(PLAYTEST_SAVE_KEY)).toBeNull();
      expect(storage.getItem(SAVE_KEY)).toBe('new');
    });

    it('keeps the explorer run of a device that has seen the title with a game again', () => {
      const storage = resetBefore({ [SAVE_KEY]: 'new' });
      expect(resetBetaSaves(storage)).toBe(false);
      expect(storage.getItem(PLAYTEST_SAVE_KEY)).toBe('{"version":7}');
      expect(storage.getItem(SAVE_KEY)).toBe('new');
      expect(storage.getItem(BETA_EXPLORER_RESET_MARK)).not.toBeNull();
    });

    it('keeps the explorer run of a device whose reset took no game', () => {
      const storage = resetBefore({});
      expect(resetBetaSaves(storage)).toBe(false);
      expect(storage.getItem(PLAYTEST_SAVE_KEY)).toBe('{"version":7}');
    });

    it('puts it right once: an explorer run begun after is never taken', () => {
      const storage = resetBefore({ [BETA_RESET_NOTICE]: '1' });
      expect(resetBetaSaves(storage)).toBe(false);
      expect(storage.getItem(PLAYTEST_SAVE_KEY)).toBeNull();
      storage.setItem(PLAYTEST_SAVE_KEY, 'new');
      expect(resetBetaSaves(storage)).toBe(false);
      expect(storage.getItem(PLAYTEST_SAVE_KEY)).toBe('new');
    });
  });

  it('leaves storage it cannot read alone, to ask again next time', () => {
    expect(resetBetaSaves(undefined)).toBe(false);
    const broken = storageWith({ [SAVE_KEY]: 'old' });
    const refusing: ResetStorage = {
      ...broken,
      length: 1,
      key: (index) => broken.key(index),
      getItem: () => {
        throw new Error('denied');
      },
    };
    expect(resetBetaSaves(refusing)).toBe(false);
    expect(broken.getItem(SAVE_KEY)).toBe('old');
    expect(owesResetNotice(false, refusing)).toBe(false);
  });
});
