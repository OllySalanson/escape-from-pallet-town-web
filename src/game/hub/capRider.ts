import type { StashedPokemon } from '../stash';
import { evolutionStage } from '../pokemon/pokemonCargo';

/**
 * Who rides on the trainer's cap into a raid (Olly, 22 Dec 2026: "do it on the
 * cap"): the friend whose place in the locker is safe. A trainer always gets
 * home, faint or no time left, so whoever is on the cap does too. One that has
 * evolved is too big to sit there, and stands beside the player instead, as
 * safe as ever.
 *
 * It is the one rule for it, wherever somebody riding on the cap is drawn.
 */
export function capRider<T extends Pick<StashedPokemon, 'pokemon'>>(secured: readonly T[]): T | undefined {
  return secured.find(({ pokemon }) => fitsOnTheCap(pokemon.base.id));
}

/** Whether a species is small enough to ride there: one that has not evolved. */
export function fitsOnTheCap(speciesId: string): boolean {
  return evolutionStage(speciesId) === 1;
}
