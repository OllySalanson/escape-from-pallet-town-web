import { describe, expect, it } from 'vitest';
import { BALL_POPS_MS, chestAt, CHEST_BEATS, DUCKS_MS, FRONT_HIGH, HIDDEN, IT_HIGH, LANDS_MS, LID_MS, LID_OPEN_MS, LOCK_DROPS_MS, LOOT_EVERY_MS, PEEKS_EVERY_MS, RATTLES_MS, STRAW_HIGH, type ChestBeat, type ChestNow } from './chestOpens';

const film = (beat: ChestBeat, until: number): readonly ChestNow[] => Array.from({ length: until + 1 }, (_each, ms) => chestAt(beat, ms, 3));

describe('the sea chest', () => {
  it('is locked till the lock is off it, and opens a notch at a time with more light at each', () => {
    const all = film('lid', LID_OPEN_MS);
    expect(all.slice(0, LID_MS[0]).every(({ lid, lit }) => lid === 0 && lit === 0)).toBe(true);
    expect(all.slice(0, LOCK_DROPS_MS).every(({ lock }) => lock === 0)).toBe(true);
    expect(RATTLES_MS.every((at) => all[at].knock !== 0)).toBe(true);
    const lids = all.map(({ lid }) => lid);
    expect([...new Set(lids)]).toEqual([0, 1, 2, 3]);
    expect(new Set(LID_MS.map((at) => all[at].lit)).size).toBe(LID_MS.length);
    expect(all[LID_OPEN_MS]).toMatchObject({ lid: 3, lit: 1, lock: null, knock: 0 });
  });

  it('has each thing in it up to be seen in its turn, and sitting in the straw after', () => {
    const all = film('loot', 2_000);
    const seen = [0, 1, 2].map((index) => all.findIndex(({ loot }) => loot[index] !== null));
    expect(seen[1] - seen[0]).toBe(LOOT_EVERY_MS);
    expect(seen[2] - seen[1]).toBe(LOOT_EVERY_MS);
    expect(new Set(all[2_000].loot).size).toBe(1);
    expect(all[2_000].loot[0]).toBeLessThan(0);
  });

  it('is ears first, then eyes, and then a duck, for as long as nobody presses', () => {
    const all = film('ball', BALL_POPS_MS + PEEKS_EVERY_MS * 2);
    expect(all.slice(0, BALL_POPS_MS + 1).every(({ it: them }) => them === null)).toBe(true);
    const shown = (since: number): number => IT_HIGH - (all[BALL_POPS_MS + since].it?.feet ?? IT_HIGH);
    // Its eyes are the fifteenth to the twentieth row of it, down from the tips of its ears.
    expect(shown(300)).toBeGreaterThan(STRAW_HIGH + 6);
    expect(shown(300)).toBeLessThan(15);
    expect(shown(1_000)).toBeGreaterThanOrEqual(STRAW_HIGH + 20);
    expect(all[BALL_POPS_MS + DUCKS_MS + 200].it).toBeNull();
    expect(shown(1_000 + PEEKS_EVERY_MS)).toBe(shown(1_000));
    // Never over the edge without being asked.
    expect(all.every(({ it: them }) => !them?.isOut)).toBe(true);
  });

  it('comes over the edge at a press, and is on its feet in front of it', () => {
    const all = film('out', 4_000);
    const over = all.findIndex(({ it: them }) => them?.isOut);
    // It is clear of the rim before it is in front of it.
    expect(all[over].it?.feet).toBeLessThan(0);
    expect(all[LANDS_MS].it).toMatchObject({ feet: FRONT_HIGH, isOut: true });
    expect(all[4_000].it).toEqual({ feet: FRONT_HIGH, wide: 1, isOut: true });
    // From out of sight, and in no jump but its own.
    const feet = all.map(({ it: them }) => them?.feet ?? IT_HIGH);
    expect(feet.slice(1).every((at, ms) => Math.abs(at - feet[ms]) <= 1)).toBe(true);
  });

  it('is one still picture to a line with less motion asked for, each with what the line says in it', () => {
    for (const beat of CHEST_BEATS) {
      expect(chestAt(beat, 0, 3, true)).toEqual(chestAt(beat, 5_000, 3, true));
      expect(chestAt(beat, 0, 3, true)).toMatchObject({ lid: 3, lit: 1, dark: 1, lock: null });
    }
    expect(chestAt('loot', 0, 3, true).loot.every((at) => at !== null && at < HIDDEN)).toBe(true);
    expect(chestAt('ball', 0, 3, true).ball).not.toBeNull();
    expect(chestAt('out', 0, 3, true).it).toEqual({ feet: FRONT_HIGH, wide: 1, isOut: true });
  });
});
