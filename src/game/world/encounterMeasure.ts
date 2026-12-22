import { Pokemon } from '../pokemon';
import { createBattleState, resolveTurn } from '../pokemon/battle/battleEngine';
import { bestDamagingMove } from './bestPlay';
import type { WildEncounterTable } from '../pokemon/encounters';
import { getSpeciesById } from '../pokemon/species';
import { createSeededRng } from '../run/rng';
import type { WeatherId } from '../pokemon/battle/weather';

/**
 * What a table costs, measured over the real engine rather than argued.
 *
 * A wild fight is played out with the partner always using its best damaging
 * move, which is generous to the player (no item, no switch, no flee) and so
 * a floor on how hard a place is, not a ceiling. `tools/encounters/report.mts`
 * prints these per place and `districtEncounters.test.ts` holds them.
 */
export interface TableMeasure {
  /** Encounter-weighted mean level of what is met. */
  readonly meanLevel: number;
  /** Share of encounters strictly above the partner's own level. */
  readonly aboveShare: number;
  /** Chance the partner wins a single encounter, weighted by the table. */
  readonly winRate: number;
  /** The single worst encounter for the partner and its chance of winning it. */
  readonly worst: { readonly speciesId: string; readonly level: number; readonly winRate: number };
}


/** One fight against a wild `speciesId`, the partner throwing its best damaging move every turn. */
function fightAgainst(
  partnerSpeciesId: string,
  partnerLevel: number,
  speciesId: string,
  level: number,
  weather: WeatherId | null,
  random: () => number,
): { readonly won: boolean; readonly turns: number } {
  let state = createBattleState(
    new Pokemon(getSpeciesById(partnerSpeciesId)!, partnerLevel),
    new Pokemon(getSpeciesById(speciesId)!, level),
    weather,
  );
  let turns = 0;
  for (; turns < 60 && state.outcome === 'active'; turns += 1) {
    state = resolveTurn(state, bestDamagingMove(state), random).state;
  }
  return { won: state.outcome === 'victory', turns };
}

/** The chance `partner` at `partnerLevel` beats one wild `speciesId` at `level`. */
export function winRateAgainst(
  partnerSpeciesId: string,
  partnerLevel: number,
  speciesId: string,
  level: number,
  trials = 200,
  seed = 0x5eed,
  /** The weather of the place this fight is in, as a raid would supply it. */
  weather: WeatherId | null = null,
): number {
  const rng = createSeededRng(seed);
  const random = (): number => rng.next();
  let wins = 0;
  for (let trial = 0; trial < trials; trial += 1) {
    if (fightAgainst(partnerSpeciesId, partnerLevel, speciesId, level, weather, random).won) {
      wins += 1;
    }
  }
  return wins / trials;
}

/** How many turns each of `trials` such fights lasts, shortest first. */
export function turnsAgainst(
  partnerSpeciesId: string,
  partnerLevel: number,
  speciesId: string,
  level: number,
  trials = 200,
  seed = 0x5eed,
): readonly number[] {
  const rng = createSeededRng(seed);
  const random = (): number => rng.next();
  return Array.from({ length: trials }, () => fightAgainst(partnerSpeciesId, partnerLevel, speciesId, level, null, random).turns).sort((a, b) => a - b);
}

export function measureTable(
  table: WildEncounterTable,
  partnerSpeciesId: string,
  partnerLevel: number,
  trials = 200,
  weather: WeatherId | null = null,
): TableMeasure {
  const total = table.entries.reduce((sum, entry) => sum + entry.weight, 0);
  let meanLevel = 0;
  let above = 0;
  let winRate = 0;
  let worst: TableMeasure['worst'] = { speciesId: '', level: 0, winRate: 2 };
  for (const entry of table.entries) {
    const share = entry.weight / total;
    const levels = entry.maxLevel - entry.minLevel + 1;
    for (let level = entry.minLevel; level <= entry.maxLevel; level += 1) {
      const each = share / levels;
      const rate = winRateAgainst(
        partnerSpeciesId,
        partnerLevel,
        entry.speciesId,
        level,
        trials,
        0x5eed,
        weather,
      );
      meanLevel += level * each;
      winRate += rate * each;
      if (level > partnerLevel) {
        above += each;
      }
      if (rate < worst.winRate) {
        worst = { speciesId: entry.speciesId, level, winRate: rate };
      }
    }
  }
  return { meanLevel, aboveShare: above, winRate, worst };
}
