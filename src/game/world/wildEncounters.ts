import type { WildEncounterTable } from '../pokemon/encounters';

export type { WildEncounterEntry, WildEncounterTable } from '../pokemon/encounters';

export interface WildEncounter {
  speciesId: string;
  level: number;
  /**
   * Whether this one is shiny (`pokemon/shiny.ts`). Absent until the world
   * hands the encounter to a fight, which is where it is rolled - once, for
   * every wild Pokemon met, whatever produced it.
   */
  shiny?: boolean;
  /**
   * A legend (`legends.ts`): no ball while it can still fight, and one throw
   * once it is beaten.
   */
  legendary?: boolean;
  /**
   * How many times this legend has got away from the throw before
   * (`raidProgress.legendMisses`, `legends.ts`'s `legendWear`), read by the
   * world as the fight is queued. Absent on anything that is not a legend.
   */
  legendMisses?: number;
  /**
   * The vale's secret this one is, by its reward key (`secrets.ts`): what the
   * fight tags it with (`Pokemon.fromSecret`), so that banking it is what
   * finds the secret.
   */
  secret?: string;
  /**
   * The lesson this fight teaches: `'catch'` is the first raid's Pidgey on
   * Mill Square (`world/firstCatch.ts`), whose fight says how a catch is made
   * and says "throw a BALL now" the moment it is weak enough to hold.
   */
  lesson?: 'catch';
  /**
   * It hangs on at one hit point whatever hits it: MISSION 1's PIDGEY, once one
   * has been knocked out (`WorldScene.meetPokemon`), so a player who only ever
   * presses FIGHT still has something to throw a BALL at.
   */
  hangsOn?: true;
  /**
   * The guard this is (`guards.ts`), by its entity id: beaten or caught, the
   * fight records it met (`ActiveRunSession.pokemonMet`) and it is gone for
   * the raid; fled from, it stands where it stood.
   */
  guard?: string;
  /**
   * Whose Pokemon it is, when it is somebody's and no trainer stands by it:
   * mission 2's MEOWTH works for TEAM PLANET, as the POLICEMAN has just said,
   * and it opened "Wild MEOWTH appeared!" (a veteran, 22 Dec 2026).
   */
  whose?: string;
  /**
   * The standing Pokemon this is, by its entity id, when it is neither a
   * guard, a legend, a secret nor the first raid's catch: beaten or caught,
   * the fight records it met and it is gone for the raid; run from, it stays
   * and follows the player a little way (`fledPursuit.ts`).
   */
  standing?: string;
}

export type EncounterRng = () => number;

export function rollEncounter(
  table: WildEncounterTable,
  rng: EncounterRng = Math.random,
): WildEncounter | null {
  if (table.stepEncounterRate <= 0 || rng() >= table.stepEncounterRate) {
    return null;
  }

  const entries = table.entries.filter(
    (entry) => entry.weight > 0 && entry.maxLevel >= entry.minLevel,
  );
  const totalWeight = entries.reduce((total, entry) => total + entry.weight, 0);
  if (totalWeight <= 0) {
    return null;
  }

  let selection = rng() * totalWeight;
  const selected = entries.find((entry) => {
    selection -= entry.weight;
    return selection < 0;
  }) ?? entries[entries.length - 1];
  const levelRange = selected.maxLevel - selected.minLevel + 1;

  return {
    speciesId: selected.speciesId,
    level: selected.minLevel + Math.floor(rng() * levelRange),
  };
}
