import { describe, expect, it } from 'vitest';
import { Bag, RAID_BAG_GRID } from '../items';
import { Pokemon } from '../pokemon';
import { BULBASAUR, IVYSAUR, PIDGEY, getSpeciesById } from '../pokemon/species';
import { pokemonCargo } from '../pokemon/pokemonCargo';
import { RunManager } from './RunManager';
import {
  clearPackRoomForPokemon,
  packCouldEverHoldPokemon,
  packFullForPokemonLine,
  packHasRoomForPokemon,
  packHasRoomOnceThrown,
  packNeverFitsPokemonLine,
  packRoomChoices,
  packRoomOpening,
  raidPackCargo,
  syncPackCargo,
} from './raidCargo';

function startedRaid(): { manager: RunManager; bag: Bag } {
  const manager = new RunManager();
  manager.startRun(
    { party: [new Pokemon(BULBASAUR, 5)], items: [{ itemId: 'potion', quantity: 2 }] },
    { mapId: 'route-1', durationMs: 60_000 },
  );
  return { manager, bag: new Bag({ potion: 2 }, RAID_BAG_GRID) };
}

describe('what a raid is carrying home', () => {
  /**
   * The deployed party walks beside the player and costs nothing: six at four
   * squares each would be 24 against an 18-square pack, and deployment would be
   * impossible. What costs squares is what is being brought back.
   */
  it('charges for catches and gifts, and never for the deployed party', () => {
    const { manager, bag } = startedRaid();
    syncPackCargo(bag, manager.snapshot());
    expect(bag.cargo).toEqual([]);
    expect(bag.room('potion')).toBe(16);

    manager.registerCaughtPokemon(new Pokemon(PIDGEY, 4));
    manager.registerGiftedPokemon('reedbeds-pikachu', new Pokemon(BULBASAUR, 4));
    syncPackCargo(bag, manager.snapshot());

    expect(bag.cargo.map(({ name }) => name)).toEqual(['Pidgey', 'Bulbasaur']);
    expect(bag.layout().cellsUsed).toBe(10);
    expect(bag.room('potion')).toBe(8);
  });

  it("charges nothing for a save's first catch when it walks out, and for the next as ever", () => {
    const { manager, bag } = startedRaid();
    manager.registerCaughtPokemon(new Pokemon(PIDGEY, 2), true);
    manager.registerCaughtPokemon(new Pokemon(BULBASAUR, 4));
    syncPackCargo(bag, manager.snapshot());

    expect(manager.snapshot().caughtPokemon).toHaveLength(2);
    expect(bag.cargo.map(({ name }) => name)).toEqual(['Bulbasaur']);
  });

  it('is re-derived rather than counted up, so a battle cannot charge twice', () => {
    const { manager, bag } = startedRaid();
    manager.registerCaughtPokemon(new Pokemon(PIDGEY, 4));

    // The world is rebuilt after every fight and hands the same pack back.
    syncPackCargo(bag, manager.snapshot());
    syncPackCargo(bag, manager.snapshot());
    syncPackCargo(bag, manager.snapshot());

    expect(bag.cargo).toHaveLength(1);
    expect(bag.layout().cellsUsed).toBe(6);
  });

  it('refuses one more catch when the pack is full, by name and by price', () => {
    const { manager, bag } = startedRaid();
    for (let index = 0; index < 3; index += 1) {
      manager.registerCaughtPokemon(new Pokemon(PIDGEY, 4));
    }
    syncPackCargo(bag, manager.snapshot());

    // Three catches is twelve squares; the Potions take two more, and the
    // fourth Pidgey has nowhere to stand.
    expect(bag.layout().cargo).toHaveLength(3);
    expect(bag.layout().cargoOverflow).toEqual([]);
    expect(packHasRoomForPokemon(bag, new Pokemon(PIDGEY, 4))).toBe(false);
    expect(packFullForPokemonLine(new Pokemon(PIDGEY, 4))).toBe(
      'No room in the pack! PIDGEY needs 4 squares.',
    );
    expect(packFullForPokemonLine(new Pokemon(IVYSAUR, 16))).toContain('6 squares');
    // In a fight it says how many squares are free beside what the catch needs.
    // Four squares are free here, scattered: enough of them, not in a Pidgey's shape.
    const { cellsUsed, cellsTotal } = bag.layout();
    expect(cellsTotal - cellsUsed).toBe(4);
    expect(packFullForPokemonLine(new Pokemon(PIDGEY, 4), bag)).toBe(
      'No room in the pack! PIDGEY needs 4 squares, and 4 are free, but not in its shape.',
    );
    expect(packFullForPokemonLine(new Pokemon(IVYSAUR, 16), bag)).toBe(
      'No room in the pack! IVYSAUR needs 6 squares, and 4 are free.',
    );
  });

  it('names every carried Pokemon separately, so two of a species are two pieces', () => {
    const cargo = raidPackCargo([new Pokemon(PIDGEY, 4), new Pokemon(PIDGEY, 5)]);
    expect(new Set(cargo.map(({ cargoId }) => cargoId)).size).toBe(2);
  });
});

/**
 * The other half of a refusal: what the player could put down to answer it.
 * A refusal that names a price and offers no way to pay it is the trap the
 * captain walked into on 2026-09-20 - see `scenes/BattleScene.test.ts`.
 */
describe('what the pack could put down to make room', () => {
  const full = () => new Bag({ potion: 17, 'poke-ball': 1 }, RAID_BAG_GRID);

  it('prices every kind in squares and says which one is enough on its own', () => {
    // A Pidgey needs four squares *together*: four Potions, or one parts
    // crate, which is the same 2x2 shape. The one ball is not enough.
    const bag = new Bag({ potion: 13, 'parts-crate': 1, 'poke-ball': 1 }, RAID_BAG_GRID);
    const choices = packRoomChoices(bag, new Pokemon(PIDGEY, 4));

    expect(choices.map(({ displayName, squares, drops, frees, freesEnough }) => [displayName, squares, drops, frees, freesEnough]))
      .toEqual([
        ['Potion', 1, 4, 4, true],
        ['Poké Ball', 1, 1, 1, false],
        ['Parts Crate', 4, 1, 4, true],
      ]);
  });

  it('never offers the last of the ball the throw is waiting on', () => {
    const bag = full();

    expect(packRoomChoices(bag, new Pokemon(PIDGEY, 4), 'poke-ball').map(({ itemId }) => itemId))
      .toEqual(['potion']);
    // Two of a kind is a real choice: one goes down, one is still thrown.
    const spare = new Bag({ potion: 16, 'poke-ball': 2 }, RAID_BAG_GRID);
    expect(packRoomChoices(spare, new Pokemon(PIDGEY, 4), 'poke-ball').map(({ itemId }) => itemId))
      .toEqual(['potion', 'poke-ball']);
  });

  /**
   * Playtest 29 B6 and T5: two hundred and fifty Pokedollars share a square, so
   * putting one down frees nothing - yet the row said "Frees 1 square" and every
   * press put down a single ₽1. One press puts down what stands on one square.
   */
  it('puts down a whole square of a stacked find, and frees the square it says', () => {
    const bag = new Bag({ potion: 16, money: 300 }, RAID_BAG_GRID);
    const money = packRoomChoices(bag, new Pokemon(PIDGEY, 4)).find(({ itemId }) => itemId === 'money')!;

    // Both squares of it are not the four a Pidgey needs, so it goes one square at a time.
    expect(money.freesEnough).toBe(false);
    expect(money.drops).toBe(50);
    expect(money.squares).toBe(1);
    const before = bag.layout().cellsUsed;
    expect(bag.remove(money.itemId, money.drops)).toBe(true);
    expect(bag.layout().cellsUsed).toBe(before - money.squares);
  });

  it('is empty when every square is already a Pokemon being carried home', () => {
    const bag = new Bag({ 'poke-ball': 1 }, RAID_BAG_GRID);
    bag.setCargo(raidPackCargo([0, 1, 2, 3].map(() => new Pokemon(PIDGEY, 4))));

    expect(packHasRoomForPokemon(bag, new Pokemon(PIDGEY, 4))).toBe(false);
    expect(packRoomChoices(bag, new Pokemon(PIDGEY, 4), 'poke-ball')).toEqual([]);
  });
});

/**
 * A twelve-year-old's first PIDGEY, on a small phone (22 Dec 2026): the list
 * opened on a Potion that freed one of the three squares needed, so pressing on
 * threw three of four away, one after another and unnoticed.
 */
describe('one press is all it takes', () => {
  const pidgey = () => new Pokemon(PIDGEY, 4);
  const opensOn = (contents: Record<string, number>, ball = 'poke-ball') => {
    const choices = packRoomChoices(new Bag(contents, RAID_BAG_GRID), pidgey(), ball);
    return choices[packRoomOpening(choices)];
  };

  it('makes the room that first PIDGEY needed, where nothing in the pack was three squares by itself', () => {
    const pack = { potion: 4, 'super-potion': 1, 'medicine-bag': 1, 'poke-ball': 10 };
    expect(opensOn(pack)).toMatchObject({ itemId: 'potion', drops: 3, frees: 3, freesEnough: true });
    const rest = packRoomChoices(new Bag(pack, RAID_BAG_GRID), pidgey(), 'poke-ball').filter(({ itemId }) => ['super-potion', 'medicine-bag'].includes(itemId));
    expect(rest.map(({ freesEnough }) => freesEnough)).toEqual([false, false]);
  });

  it("never offers somebody's thing, however little room it would leave", () => {
    const kinds = (keeps?: (itemId: string) => boolean) =>
      packRoomChoices(new Bag({ potion: 4, 'medicine-bag': 1, 'poke-ball': 1 }, RAID_BAG_GRID), pidgey(), 'poke-ball', keeps).map(({ itemId }) => itemId);
    expect(kinds()).toContain('medicine-bag');
    expect(kinds((itemId) => itemId === 'medicine-bag')).toEqual(['potion']);
  });

  it('puts down as many of a kind as make the room, and no more', () => {
    // Two squares free and the ball's own, so the fourth is one Potion away; one fewer free, two.
    expect(opensOn({ potion: 15, 'poke-ball': 1 })).toMatchObject({ itemId: 'potion', drops: 1, freesEnough: true });
    expect(opensOn({ potion: 16, 'poke-ball': 1 })).toMatchObject({ itemId: 'potion', drops: 2, frees: 2, freesEnough: true });

    for (const potions of [15, 16, 17]) {
      const bag = new Bag({ potion: potions, 'poke-ball': 1 }, RAID_BAG_GRID);
      const [choice] = packRoomChoices(bag, pidgey(), 'poke-ball');
      bag.remove('potion', choice.drops - 1);
      expect(packHasRoomOnceThrown(bag, pidgey(), 'poke-ball'), `${potions}, one short of it`).toBe(false);
      bag.remove('potion', 1);
      expect(packHasRoomOnceThrown(bag, pidgey(), 'poke-ball'), `${potions}, as the row says`).toBe(true);
    }
  });

  it('opens on what would be missed least: found parts, then the cheaper of money and medicine, and balls last', () => {
    expect(opensOn({ potion: 12, 'super-potion': 1, 'lamp-oil': 1, 'poke-ball': 1 }).itemId).toBe('lamp-oil');
    expect(opensOn({ potion: 14, money: 60, 'poke-ball': 1 }).itemId).toBe('money');
    expect(opensOn({ potion: 14, money: 240, 'poke-ball': 1 }).itemId).toBe('potion');
    expect(opensOn({ potion: 2, 'oran-berry': 4, 'great-ball': 9, 'poke-ball': 1 }).itemId).toBe('oran-berry');
  });

  it("never opens on somebody's lost thing, a key or a disc, even where one of them is enough", () => {
    for (const kept of ['medicine-bag', 'weir-key', 'tm28-dig', 'moon-stone', 'pickaxe']) {
      expect(opensOn({ potion: 13, [kept]: 1, 'poke-ball': 3 }).itemId, kept).not.toBe(kept);
    }
  });

  it('opens on the least missed where no one kind is enough', () => {
    const choice = opensOn({ potion: 1, antidote: 1, 'oran-berry': 1, 'medicine-bag': 1, 'weir-key': 1, 'poke-ball': 1, 'great-ball': 1, 'thunder-stone': 1, 'fire-stone': 1, 'water-stone': 1, 'leaf-stone': 1, 'moon-stone': 1, 'tm28-dig': 1, 'tm13-ice-beam': 1, 'hm01-cut': 1, lockpick: 1, repel: 1 });
    expect(choice).toMatchObject({ itemId: 'oran-berry', drops: 1, freesEnough: false });
  });
});

describe('a catch no amount of putting down would make room for', () => {
  /**
   * Veteran playtest (20 Nov 2026): a 12-square Satchel carrying a 6-square
   * Ivysaur, and an Alakazam that needs 9. The make-room panel let four items
   * be put down one at a time without ever reaching 9.
   */
  const satchel = (): Bag => {
    const bag = new Bag({ potion: 2, 'poke-ball': 2 }, { width: 4, height: 3 });
    bag.setCargo([pokemonCargo('ivysaur-1', new Pokemon(IVYSAUR, 28))]);
    return bag;
  };

  it('is known before anything is put down', () => {
    const alakazam = new Pokemon(getSpeciesById('alakazam')!, 22);
    expect(packHasRoomForPokemon(satchel(), alakazam)).toBe(false);
    expect(packCouldEverHoldPokemon(satchel(), alakazam)).toBe(false);
    expect(packNeverFitsPokemonLine(alakazam)).toBe(
      `${packFullForPokemonLine(alakazam)} Even with everything else put down, this pack cannot hold it.`,
    );
  });

  it('still offers the panel where putting things down would make room', () => {
    expect(packCouldEverHoldPokemon(satchel(), new Pokemon(PIDGEY, 4))).toBe(true);
  });

  it("counts somebody's thing as staying, so nothing is put down for a catch it leaves no room for", () => {
    // Four squares, and a PIDGEY needs them all: both Potions could go, and JOY's bag could not.
    const bag = new Bag({ potion: 2, 'medicine-bag': 1 }, { width: 2, height: 2 });
    const pidgey = new Pokemon(PIDGEY, 4);
    expect(packCouldEverHoldPokemon(bag, pidgey)).toBe(true);
    expect(packCouldEverHoldPokemon(bag, pidgey, (itemId) => itemId === 'medicine-bag')).toBe(false);
  });
});

/**
 * AI playtests of 22 Nov 2026: 'PIDGEY needs 4 squares, and 3 are free' made
 * the player put a Pecha Berry down, when the Poke Ball being thrown was itself
 * one of the fifteen squares in use; and an Alakazam needing 9 beside 8 free
 * took two Potions where one was enough. The ball has left the pack by the
 * time anything is caught, so it is room.
 */
describe('the ball being thrown', () => {
  it('is room for the catch, so a catch that fits once it is thrown asks nothing', () => {
    const bag = new Bag({ potion: 14, 'poke-ball': 1 }, RAID_BAG_GRID);
    const pidgey = new Pokemon(PIDGEY, 4);

    expect(packHasRoomForPokemon(bag, pidgey)).toBe(false);
    expect(packHasRoomOnceThrown(bag, pidgey, 'poke-ball')).toBe(true);
    expect(packHasRoomOnceThrown(bag, pidgey)).toBe(false);
    // And thrown, the Pidgey really is seated.
    bag.remove('poke-ball', 1);
    expect(clearPackRoomForPokemon(bag, pidgey).fits).toBe(true);
  });

  it('counts towards what putting one thing down would free', () => {
    const bag = new Bag({ potion: 9, 'poke-ball': 2 }, RAID_BAG_GRID);
    const alakazam = new Pokemon(getSpeciesById('alakazam')!, 22);

    expect(packHasRoomOnceThrown(bag, alakazam, 'poke-ball')).toBe(false);
    const potion = packRoomChoices(bag, alakazam, 'poke-ball').find(({ itemId }) => itemId === 'potion')!;
    expect(potion.freesEnough).toBe(true);
  });
});
