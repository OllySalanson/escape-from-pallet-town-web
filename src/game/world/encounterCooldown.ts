import { rollEncounter, type EncounterRng, type WildEncounter, type WildEncounterTable } from './wildEncounters';

/**
 * FireRed's breather between wild fights, for every step that rolls.
 *
 * A step on tall grass, a cave floor or anything else that rolls
 * (`localEncounters.ts`'s `stepRolls`) used to roll its table's rate and
 * nothing else, so a fight could follow a fight on the very next step: in a
 * cave at 5% a step, nearly one fight in four came within five steps of the
 * last, and a player running through one was stopped over and over (the
 * captain, 16 Dec 2026). FireRed keeps the same average and almost never does
 * that, by two rules in pret/pokefirered's `src/wild_encounter.c`, ported here
 * as they stand:
 *
 * - **The cooldown** (`HandleWildEncounterCooldown`, `GetMapBaseEncounterCooldown`):
 *   after a fight, a step rolls only once `stepsSince` has reached the place's
 *   cooldown - 8 steps where the rate is under 10, 8 less a step per 10 of rate
 *   above that, none from 80 - or on the 5% chance that lets one through early.
 * - **The rate buff** (`AddToWildEncounterRateBuff`): every roll that finds
 *   nothing adds the place's rate to a buff, and the buff adds `buff * 16 / 200`
 *   to the next roll's chance out of 1600, so a long quiet walk grows likelier
 *   to end. A Repel working clears it, as FireRed's does.
 *
 * A table's `stepEncounterRate` is FireRed's `encounterRate` over 100 (its roll
 * is `encounterRate * 16` out of 1600), so the place's rate in FireRed's units
 * is the table's rate times 100. Both counters go back to nothing on the fight
 * a step starts, and only on that: a trainer, the hunter or a line in the water
 * leaves them where they were, as FireRed's do.
 *
 * Measured over two million steps (`encounterCooldown.test.ts`): at the cave's
 * 5% a step, fights within five steps of the last went from 23% of them to
 * under 2%, as FireRed's Mt. Moon has them, and the average gap from 20 steps
 * to 26.
 *
 * **On a raid out for a mission a fight leaves the grass quiet for
 * `MISSION_QUIET_STEPS` steps that roll, and none comes through early**,
 * whoever the fight was with. PINE HOLLOW, on mission 6, was METAPOD, BLUE and
 * CATERPIE inside two minutes, one button all the way, and it is where a new
 * phone player put the phone down (22 Dec 2026). The first fight still comes
 * as it always did, and a raid out for a job or for nothing keeps FireRed's
 * own breather, so the grass is as full as ever for whoever goes to it.
 */
export interface EncounterCooldownState {
  /** Steps that rolled since the last wild fight a step started (`stepsSinceLastEncounter`). */
  readonly stepsSince: number;
  /** FireRed's `encounterRateBuff`: the rates of the rolls that found nothing since. */
  readonly rateBuff: number;
  /** Steps that roll before any does again, whatever the place's own cooldown: a mission's (`MISSION_BREATHER`). */
  readonly quiet?: number;
}

/** FireRed's `MAX_ENCOUNTER_RATE`: a step's roll is out of this. */
const MAX_ENCOUNTER_RATE = 1600;

/** The chance, in 100, of a step under the cooldown rolling anyway (`encRate = 5 * 256`). */
const EARLY_ROLL_PERCENT = 5;

/** A table's rate in FireRed's own units (`landMonsInfo->encounterRate`). */
export function fireRedRate(table: WildEncounterTable): number {
  return table.stepEncounterRate * 100;
}

/** `GetMapBaseEncounterCooldown`: the steps after a fight before every step rolls again. */
export function cooldownSteps(rate: number): number {
  if (rate >= 80) {
    return 0;
  }
  if (rate < 10) {
    return 8;
  }
  return 8 - Math.floor(rate / 10);
}

/** What a step that rolls answers: the Pokemon met, if one is, and the counters after it. */
export interface StepEncounter {
  readonly wild: WildEncounter | null;
  readonly cooldown: EncounterCooldownState;
}

/** A step's counters at the start of a raid, and after a fight a step started. */
export const FRESH_COOLDOWN: EncounterCooldownState = { stepsSince: 0, rateBuff: 0 };

/** How many steps that roll a fight leaves quiet on a raid out for a mission. */
export const MISSION_QUIET_STEPS = 30;

/** A step's counters after any fight on a raid out for a mission. */
export const MISSION_BREATHER: EncounterCooldownState = { ...FRESH_COOLDOWN, quiet: MISSION_QUIET_STEPS };

/**
 * One step on ground that rolls, by FireRed's `TryStandardWildEncounter`: the
 * cooldown, then the table's rate with the buff on it. `repelWorking` clears
 * the buff on a roll that finds nothing, as a Repel's step count does in
 * FireRed; whether a Pokemon found is turned back by it is the caller's
 * question (`repel.ts`), and one turned back leaves the counters as they are.
 */
export function rollStepEncounter(
  table: WildEncounterTable,
  cooldown: EncounterCooldownState | undefined,
  repelWorking: boolean,
  rng: EncounterRng = Math.random,
): StepEncounter {
  const rate = fireRedRate(table);
  if (rate <= 0) {
    return { wild: null, cooldown: cooldown ?? FRESH_COOLDOWN };
  }
  const { rateBuff, quiet } = cooldown ?? FRESH_COOLDOWN;
  let { stepsSince } = cooldown ?? FRESH_COOLDOWN;
  if (quiet !== undefined && stepsSince < quiet) {
    return { wild: null, cooldown: { stepsSince: stepsSince + 1, rateBuff, quiet } };
  }
  if (stepsSince < cooldownSteps(rate)) {
    stepsSince += 1;
    if (rng() * 100 >= EARLY_ROLL_PERCENT) {
      return { wild: null, cooldown: { stepsSince, rateBuff } };
    }
  }
  const chance = Math.min(MAX_ENCOUNTER_RATE, rate * 16 + Math.floor((rateBuff * 16) / 200)) / MAX_ENCOUNTER_RATE;
  const wild = rollEncounter({ ...table, stepEncounterRate: chance }, rng);
  if (wild) {
    return { wild, cooldown: { stepsSince, rateBuff } };
  }
  return { wild: null, cooldown: { stepsSince, rateBuff: repelWorking ? 0 : rateBuff + rate } };
}
