import type { Pokemon } from './Pokemon';

/** How many Pokemon walk with the player; a catch or a gift past it rides in the pack. */
export const PARTY_LIMIT = 6;

export class PokemonParty {
  private readonly members: Pokemon[];

  public constructor(initialPokemon: readonly Pokemon[] = []) {
    this.members = [...initialPokemon];
  }

  public get pokemon(): readonly Pokemon[] {
    return this.members;
  }

  public addPokemon(pokemon: Pokemon): void {
    this.members.push(pokemon);
  }

  public removePokemon(pokemon: Pokemon): boolean {
    const index = this.members.indexOf(pokemon);
    if (index < 0) {
      return false;
    }

    this.members.splice(index, 1);
    return true;
  }

  /**
   * Two of the team trade places and nobody else moves, as FireRed's SWITCH
   * does. It took one out and moved the rest along: CHARMANDER put on POLIWAG,
   * two rows down, sent a sleeping PIDGEY to the front instead (the new-phone
   * testers, 22 Dec 2026).
   */
  public swapPokemon(index: number, withIndex: number): boolean {
    const one = this.members[index];
    const other = this.members[withIndex];
    if (!one || !other || one === other) {
      return false;
    }

    this.members[index] = other;
    this.members[withIndex] = one;
    return true;
  }

  public getHealthyPokemon(): Pokemon | null {
    return this.members.find((pokemon) => !pokemon.isFainted) ?? null;
  }

  public isAllFainted(): boolean {
    return this.members.length > 0 && this.members.every((pokemon) => pokemon.isFainted);
  }
}
