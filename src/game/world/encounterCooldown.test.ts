import { describe, expect, it } from 'vitest';
import { PALLET_DELVE_WILDLIFE, PALLET_TALL_GRASS } from '../pokemon/encounters';
import { cooldownSteps, FRESH_COOLDOWN, MISSION_BREATHER, MISSION_QUIET_STEPS, rollStepEncounter, type EncounterCooldownState } from './encounterCooldown';
import { rollEncounter, type WildEncounterTable } from './wildEncounters';

/** A seeded stream, so the measurement is the same on every run. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Gaps {
  readonly mean: number;
  /** The share of fights that came within five steps of the one before. */
  readonly withinFive: number;
}

function measure(step: (rng: () => number) => boolean, steps = 400_000): Gaps {
  const rng = seeded(16_12_2026);
  const gaps: number[] = [];
  let last = 0;
  for (let at = 1; at <= steps; at += 1) {
    if (step(rng)) {
      gaps.push(at - last);
      last = at;
    }
  }
  return { mean: steps / gaps.length, withinFive: gaps.filter((gap) => gap <= 5).length / gaps.length };
}

/** Every step rolled the table's rate and nothing else: the game before this change. */
const flat = (table: WildEncounterTable): Gaps => measure((rng) => rollEncounter(table, rng) !== null);

/** Every step through the cooldown, a fight resetting it, as `WorldScene` does. */
function cooled(table: WildEncounterTable): Gaps {
  let cooldown: EncounterCooldownState = FRESH_COOLDOWN;
  return measure((rng) => {
    const step = rollStepEncounter(table, cooldown, false, rng);
    cooldown = step.wild ? FRESH_COOLDOWN : step.cooldown;
    return step.wild !== null;
  });
}

describe('FireRed\'s breather between wild fights', () => {
  it('stops a cave throwing fight after fight, as FireRed\'s Mt. Moon never does', () => {
    // The captain, 16 Dec 2026: running through the cave and stopped over and
    // over. At the cave's 5% a step, nearly a quarter of fights came within
    // five steps of the last.
    const before = flat(PALLET_DELVE_WILDLIFE);
    expect(before.withinFive).toBeGreaterThan(0.2);
    // Simulating pret/pokefirered's own code at Mt. Moon's rate of 7 puts it
    // under 2%.
    const after = cooled(PALLET_DELVE_WILDLIFE);
    expect(after.withinFive).toBeLessThan(0.02);
    // The cave still stops you: a fight every twenty-odd steps, not never.
    expect(before.mean).toBeGreaterThan(18);
    expect(before.mean).toBeLessThan(22);
    expect(after.mean).toBeGreaterThan(23);
    expect(after.mean).toBeLessThan(29);
  });

  it('holds the grass to the same rule', () => {
    const after = cooled(PALLET_TALL_GRASS);
    expect(flat(PALLET_TALL_GRASS).withinFive).toBeGreaterThan(0.3);
    expect(after.withinFive).toBeLessThan(0.03);
  });

  it('is FireRed\'s cooldown by rate: 8 steps under 10, a step less a ten above, none from 80', () => {
    expect([5, 7, 9.9, 10, 21, 35, 79, 80, 100].map(cooldownSteps)).toEqual([8, 8, 8, 7, 6, 5, 1, 0, 0]);
  });

  it('counts the steps that roll and builds the buff on a roll that finds nothing', () => {
    // A stream that never lets an early roll through and never finds anything.
    const never = () => 0.99;
    let cooldown: EncounterCooldownState = FRESH_COOLDOWN;
    for (let step = 0; step < 8; step += 1) {
      cooldown = rollStepEncounter(PALLET_DELVE_WILDLIFE, cooldown, false, never).cooldown;
    }
    expect(cooldown).toEqual({ stepsSince: 8, rateBuff: 0 });
    cooldown = rollStepEncounter(PALLET_DELVE_WILDLIFE, cooldown, false, never).cooldown;
    expect(cooldown).toEqual({ stepsSince: 8, rateBuff: 5 });
    // A Repel working clears the buff, as FireRed's step count does.
    expect(rollStepEncounter(PALLET_DELVE_WILDLIFE, cooldown, true, never).cooldown.rateBuff).toBe(0);
  });

  it('lets nothing out of a table that rolls nothing', () => {
    const silent = { ...PALLET_DELVE_WILDLIFE, stepEncounterRate: 0 };
    expect(rollStepEncounter(silent, { stepsSince: 30, rateBuff: 400 }, false, () => 0).wild).toBeNull();
  });

  it('leaves the grass quiet for thirty steps after a fight on a mission, and then as likely as ever', () => {
    // Every roll there is comes up a fight, and none of the thirty is rolled.
    let cooldown: EncounterCooldownState = MISSION_BREATHER;
    for (let step = 1; step <= MISSION_QUIET_STEPS; step += 1) {
      const quiet = rollStepEncounter(PALLET_TALL_GRASS, cooldown, false, () => 0);
      expect(quiet.wild, `step ${step}`).toBeNull();
      cooldown = quiet.cooldown;
    }
    expect(rollStepEncounter(PALLET_TALL_GRASS, cooldown, false, () => 0).wild).not.toBeNull();
    // Elsewhere FireRed's own breather lets one in twenty through at once.
    expect(rollStepEncounter(PALLET_TALL_GRASS, FRESH_COOLDOWN, false, () => 0).wild).not.toBeNull();
  });
});
