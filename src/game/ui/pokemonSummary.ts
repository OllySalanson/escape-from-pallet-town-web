import { experienceForLevel } from '../pokemon';
import type { GrowthRate } from '../pokemon/generated/speciesCatalogue';

/**
 * How far a Pokémon is from its next level, worked out once.
 *
 * Level is a function of experience through `experienceForLevel`, so this
 * derives it rather than storing anything, and is Phaser-free so the wording is
 * held in `pokemonSummary.test.ts` instead of being eyeballed on a screen.
 */

export interface ExperienceProgress {
  readonly level: number;
  /** Experience earned since this level began. */
  readonly intoLevel: number;
  /** What this level costs from its own start to the next one. */
  readonly levelSpan: number;
  /** What is still to earn. Zero at the top of the curve. */
  readonly toNextLevel: number;
  /** How far along the level the Pokemon is, 0 to 1. */
  readonly fraction: number;
  /** True where there is no next level to walk towards. */
  readonly atTopOfCurve: boolean;
}

/**
 * `experienceForLevel` clamps at the top of the curve, so a level whose next
 * level costs no more than it does is the last one. Nothing here needs to know
 * what that level is, which keeps the cap a fact of the curve rather than a
 * second copy of it.
 */
export function experienceProgress(pokemon: {
  readonly level: number;
  readonly experience: number;
  /** The species' growth rate, which is the curve it levels on. */
  readonly base?: { readonly growthRate: GrowthRate };
}): ExperienceProgress {
  const start = experienceForLevel(pokemon.level, pokemon.base?.growthRate);
  const next = experienceForLevel(pokemon.level + 1, pokemon.base?.growthRate);
  const levelSpan = Math.max(0, next - start);
  if (levelSpan === 0) {
    return {
      level: pokemon.level,
      intoLevel: 0,
      levelSpan: 0,
      toNextLevel: 0,
      fraction: 1,
      atTopOfCurve: true,
    };
  }
  const intoLevel = Math.max(0, Math.min(levelSpan, pokemon.experience - start));
  return {
    level: pokemon.level,
    intoLevel,
    levelSpan,
    toNextLevel: levelSpan - intoLevel,
    fraction: intoLevel / levelSpan,
    atTopOfCurve: false,
  };
}

/** Thousands separated, because five-figure experience totals start at level 22. */
export const formatExperience = (value: number): string =>
  Math.round(value).toLocaleString('en-GB');

/** What is left of this level, in the words the screen says it in. */
export function experienceLine(progress: ExperienceProgress): string {
  if (progress.atTopOfCurve) {
    return 'Fully grown.';
  }
  return `${formatExperience(progress.toNextLevel)} XP to Lv ${progress.level + 1}`;
}
