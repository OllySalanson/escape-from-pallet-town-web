import { describe, expect, it } from 'vitest';
import { Pokemon } from '../pokemon';
import { CHARMANDER, CHARMELEON, PIDGEY, PIKACHU } from '../pokemon/species';
import { Stash } from '../stash/Stash';
import { RunManager, type ItemStack, type RunConfig, type SecureSlot } from './RunManager';

const caught = (): Pokemon => new Pokemon(PIDGEY, 4);

/** A raid out with its partner and the pack, THE LOCKER filled as told. */
function raidWith(items: readonly ItemStack[], locker: Omit<SecureSlot, 'partner'>, config: Partial<RunConfig> = {}, friend?: Pokemon) {
  const partner = new Pokemon(CHARMANDER, 6);
  const manager = new RunManager();
  manager.startRun(
    { party: friend ? [partner, friend] : [partner], items },
    { mapId: 'greystone-vale', durationMs: 60_000, ...config },
    { partner, ...locker },
  );
  return { manager, partner };
}

const THREE_POTIONS = [{ itemId: 'potion', quantity: 3 }] as const;

describe('a catch is kept safe before medicine is', () => {
  // Tilly, the usability test of 15 Dec 2026: a first PIDGEY lost, three Potions kept.
  it('brings a first catch home from a lost raid, in the Potions’ place', () => {
    const { manager, partner } = raidWith(THREE_POTIONS, { items: THREE_POTIONS });
    const pidgey = caught();
    manager.registerCaughtPokemon(pidgey);
    expect(manager.snapshot().secureSlot).toEqual({ partner, pokemon: [pidgey], items: [] });
    const lost = manager.resolveWipe();
    expect(lost.bankedPokemon).toEqual([partner, pidgey]);
    expect(lost.lostPokemon).toEqual([]);
    expect(lost.lostItems).toEqual(THREE_POTIONS);
  });

  it('takes out only as much medicine as the catch needs, the last kind first', () => {
    // Three columns by two: the catch needs four squares of the six, so two of the four Potions' squares stay.
    const packed = [{ itemId: 'potion', quantity: 2 }, { itemId: 'antidote', quantity: 2 }] as const;
    const { manager } = raidWith(packed, { items: packed }, { secureGrid: { width: 3, height: 2 } });
    manager.registerCaughtPokemon(caught());
    expect(manager.snapshot().secureSlot.items).toEqual([{ itemId: 'potion', quantity: 2 }]);
    expect(manager.snapshot().secureSlot.pokemon).toHaveLength(1);
  });

  it('never takes out a thing that is not medicine', () => {
    const packed = [{ itemId: 'poke-ball', quantity: 1 }, { itemId: 'potion', quantity: 3 }] as const;
    const { manager } = raidWith(packed, { items: packed });
    manager.registerCaughtPokemon(caught());
    // The ball leaves three squares and the PIDGEY needs four: it cannot go in, so nothing is moved for it.
    expect(manager.snapshot().secureSlot).toMatchObject({ items: packed });
    expect(manager.snapshot().secureSlot.pokemon).toBeUndefined();
  });

  it('never puts out a Pokemon already in it, nor keeps more than it has places for', () => {
    const friend = new Pokemon(PIKACHU, 5);
    const guarded = raidWith([], { pokemon: [friend] }, {}, friend).manager;
    guarded.registerCaughtPokemon(caught());
    expect(guarded.snapshot().secureSlot.pokemon).toEqual([friend]);

    const { manager } = raidWith(THREE_POTIONS, { items: THREE_POTIONS });
    const [first, second] = [caught(), caught()];
    manager.registerCaughtPokemon(first);
    manager.registerCaughtPokemon(second);
    expect(manager.snapshot().secureSlot.pokemon).toEqual([first]);

    const two = raidWith(THREE_POTIONS, { items: THREE_POTIONS }, { securePokemonLimit: 2, secureGrid: { width: 4, height: 2 } }).manager;
    two.registerCaughtPokemon(first);
    two.registerCaughtPokemon(second);
    expect(two.snapshot().secureSlot).toMatchObject({ pokemon: [first, second], items: [] });
  });

  it('leaves the medicine where a catch is too big for the container with it all out', () => {
    const { manager } = raidWith(THREE_POTIONS, { items: THREE_POTIONS });
    manager.registerCaughtPokemon(new Pokemon(CHARMELEON, 16));
    expect(manager.snapshot().secureSlot).toMatchObject({ items: THREE_POTIONS });
  });

  it('keeps one won back from where the last raid fell, and never a gift, which its giver has again', () => {
    const back = raidWith(THREE_POTIONS, { items: THREE_POTIONS }).manager;
    back.registerReturnedPokemon(caught());
    expect(back.snapshot().secureSlot.pokemon).toHaveLength(1);

    const given = raidWith(THREE_POTIONS, { items: THREE_POTIONS }).manager;
    given.registerGiftedPokemon('gift-1', caught());
    expect(given.snapshot().secureSlot).toMatchObject({ items: THREE_POTIONS });
  });

  it('is the next raid’s to fill again: nothing of it outlives the raid', () => {
    const { manager, partner } = raidWith(THREE_POTIONS, { items: THREE_POTIONS });
    manager.registerCaughtPokemon(caught());
    manager.resolveWipe();
    manager.startRun({ party: [partner], items: THREE_POTIONS }, { mapId: 'greystone-vale', durationMs: 60_000 }, { partner, items: THREE_POTIONS });
    expect(manager.snapshot().secureSlot).toEqual({ partner, items: THREE_POTIONS });
  });
});

describe('the stash after a lost raid that kept a catch', () => {
  it('has the catch, and no more of them than there are places', () => {
    const stash = new Stash();
    stash.adoptPartner(stash.addPokemon(new Pokemon(CHARMANDER, 6), 'charmander-1'));
    const [first, second] = [caught(), caught()];
    stash.applyWipeLoss(['charmander-1'], [], { caught: [first, second] });
    expect(stash.listPokemon().map(({ pokemon }) => pokemon)).toEqual([stash.partner()!.pokemon, first]);
  });
});
