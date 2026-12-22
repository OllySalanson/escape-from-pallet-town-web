import { describe, expect, it } from 'vitest';
import { blocksFor, BASE_SECURE_GRID, gridCells, packGridFor, RAID_BAG_GRID, stackSizeOf } from '../items';
import { CHARIZARD, CHARMANDER, CHARMELEON, IVYSAUR, Pokemon, SPECIES_BY_ID, SQUIRTLE } from '../pokemon';
import { createStartingStash, Stash } from '../stash';
import { secureGrid } from '../objectives/contracts';
import { RETIRED_MAPS, retireMapsForTests } from '../world/mapRoster';
import { secureGrowthLeft } from './secureGrowth';
import { BASE_LOADOUT_CAPACITY, DeploymentFlow, MEDICINE_PREPACK_SHARE, BALLS_PREPACKED, faintedRefusal } from './deploymentFlow';

function seedFlow(): { flow: DeploymentFlow; stash: Stash } {
  const stash = createStartingStash();
  stash.addPokemon(new Pokemon(CHARMANDER, 7), 'charmander-1');
  return { flow: new DeploymentFlow(stash), stash };
}

/**
 * Takes out what the medicine default packed, for a test about packing from
 * an empty pack. The default is its own describe block below.
 */
function emptied(flow: DeploymentFlow): DeploymentFlow {
  for (const { itemId } of flow.items) {
    flow.setItemQuantity(itemId, 0);
  }
  return flow;
}

describe('the pack a raid is worn into', () => {
  /** A vault holding one of each pack, plus a Pokemon to deploy with. */
  function packedVault(): Stash {
    const { stash } = seedFlow();
    for (const itemId of ['satchel', 'ranger-pack', 'hauler-frame']) {
      stash.addItem(itemId, 1);
    }
    return stash;
  }

  it('comes back in the pack that was put on, and in the biggest once that one is gone', () => {
    const wornAgain = (stash: Stash, worn?: string) =>
      new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, [], {}, [], {}, worn);
    const stash = packedVault();
    const flow = wornAgain(stash);
    expect(flow.packWorn).toBeUndefined();
    expect(flow.wearPack('satchel')).toBe(true);
    expect(flow.packWorn).toBe('satchel');
    expect(wornAgain(stash, flow.packWorn).packItemId).toBe('satchel');
    stash.removeItem('satchel', stash.itemCount('satchel'));
    expect(wornAgain(stash, 'satchel').packItemId).toBe('hauler-frame');
    expect(wornAgain(stash, 'potion').packItemId).toBe('hauler-frame');
  });

  it('puts what a smaller pack has no squares for back, and keeps the rest', () => {
    const stash = packedVault();
    stash.addItem('potion', 40);
    const flow = new DeploymentFlow(stash);
    flow.setItemQuantity('potion', 30);
    const packed = flow.itemQuantity('potion');
    expect(packed).toBeGreaterThan(18);
    expect(flow.wearPack('satchel')).toBe(true);
    expect(flow.bagCells.used).toBeLessThanOrEqual(12);
    expect(flow.itemQuantity('potion')).toBeGreaterThan(0);
    expect(flow.wearPack('satchel')).toBe(false);
  });

  it('has it all back with the bigger pack on again, so trying one on costs nothing', () => {
    const stash = packedVault();
    stash.addItem('potion', 40);
    stash.addItem('great-ball', 2);
    const flow = new DeploymentFlow(stash);
    flow.setItemQuantity('great-ball', 2);
    flow.setItemQuantity('potion', 30);
    const before = flow.packToKeep;
    expect(flow.wearPack('satchel')).toBe(true);
    expect(flow.packToKeep).not.toEqual(before);
    expect(flow.wearPack('hauler-frame')).toBe(true);
    expect(flow.packToKeep).toEqual(before);
  });

  it('says where one more of a thing would lie, and puts it exactly there', () => {
    const stash = packedVault();
    stash.addItem('old-rod', 1);
    const flow = new DeploymentFlow(stash);
    const before = flow.bagLayout().placements;
    const seat = flow.wouldLand('old-rod', 1)?.seat;
    expect(seat).toMatchObject({ itemId: 'old-rod' });
    expect(flow.bagLayout().placements).toEqual(before);
    expect(flow.putInBag('old-rod', 1)).toBe(true);
    const after = flow.bagLayout().placements;
    expect(after).toContainEqual(expect.objectContaining({ itemId: 'old-rod', x: seat!.x, y: seat!.y }));
    for (const piece of before) {
      expect(after).toContainEqual(expect.objectContaining({ itemId: piece.itemId, x: piece.x, y: piece.y }));
    }
    // There is no second one.
    expect(flow.wouldLand('old-rod', 1)).toBeNull();
    expect(flow.putInBag('old-rod', 1)).toBe(false);
  });

  it('opens on the biggest pack at base, and packs against its squares', () => {
    const flow = new DeploymentFlow(packedVault());

    expect(flow.packItemId).toBe('hauler-frame');
    expect(flow.bagGrid).toEqual(packGridFor('hauler-frame'));
    expect(flow.bagCells.total).toBe(30);
    expect(flow.packName).toBe('Hauler Frame');
  });

  it('falls back to the starting squares for a vault that holds no pack at all', () => {
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 7), 'charmander-1');
    const flow = new DeploymentFlow(stash);

    expect(flow.packItemId).toBeUndefined();
    expect(flow.bagGrid).toEqual(RAID_BAG_GRID);
    expect(flow.packChoices).toEqual([]);
    expect(flow.deploy.bind(flow)).toThrow();
  });

  it('wears a different pack, and re-measures the loadout against it', () => {
    const stash = packedVault();
    stash.addItem('potion', 20);
    const flow = new DeploymentFlow(stash);

    expect(flow.choosePack('satchel')).toBeUndefined();
    expect(flow.bagCells.total).toBe(12);
    // Twelve squares, less the Poké Balls the default packs.
    expect(flow.packLimit('potion')).toBe(12 - BALLS_PREPACKED);

    expect(flow.choosePack('ranger-pack')).toBeUndefined();
    expect(flow.bagCells.total).toBe(24);
  });

  /**
   * A smaller pack is refused rather than spilling what is packed: the player
   * packed it, and this game never silently puts something of theirs down.
   */
  it('refuses a pack too small for what is already packed, and says what it holds', () => {
    const stash = packedVault();
    stash.addItem('potion', 20);
    const flow = new DeploymentFlow(stash);
    flow.setItemQuantity('poke-ball', 0);
    flow.setItemQuantity('potion', 20);

    expect(flow.bagCells.used).toBe(20);
    expect(flow.choosePack('satchel')).toMatch(/Satchel holds 12 squares and you have packed 20/);
    expect(flow.packItemId).toBe('hauler-frame');
    // The row is still listed, with the reason on it, because a control the
    // cursor cannot reach can never say why it would do nothing.
    const satchel = flow.packChoices.find((choice) => choice.itemId === 'satchel')!;
    expect(satchel.wouldNotHold).toMatch(/holds 12 squares/);
    expect(satchel.chosen).toBe(false);
  });

  /** A bigger pack put on took the three plain balls out, for the one GREAT BALL beside them. */
  it('takes nothing out for a bigger pack', () => {
    const stash = packedVault();
    stash.addItem('potion', 6);
    stash.addItem('super-potion', 3);
    stash.addItem('great-ball', 1);
    const flow = new DeploymentFlow(stash);
    flow.choosePack('raid-pack');
    flow.setItemQuantity('great-ball', 1);
    flow.setItemQuantity('super-potion', 3);
    const before = flow.packedContents;
    expect(before['poke-ball']).toBe(BALLS_PREPACKED);

    expect(flow.choosePack('hauler-frame')).toBeUndefined();
    for (const [itemId, quantity] of Object.entries(before)) {
      expect(flow.packedContents[itemId], itemId).toBeGreaterThanOrEqual(quantity);
    }
  });

  it('still has the plain balls beside a better one in a smaller pack with room for them', () => {
    const stash = packedVault();
    stash.addItem('great-ball', 1);
    const flow = new DeploymentFlow(stash);
    flow.setItemQuantity('great-ball', 1);

    expect(flow.choosePack('satchel')).toBeUndefined();
    expect(flow.itemQuantity('poke-ball')).toBe(BALLS_PREPACKED);
    expect(flow.isPrepacked('poke-ball')).toBe(true);
  });

  it('refuses a pack the vault does not hold', () => {
    const { flow } = seedFlow();
    expect(flow.choosePack('hauler-frame')).toMatch(/no Hauler Frame at base/);
    expect(flow.packItemId).toBe('raid-pack');
  });

  it('lists every pack at base, smallest first, with how many there are', () => {
    const stash = packedVault();
    stash.addItem('satchel', 2);
    const flow = new DeploymentFlow(stash);

    expect(flow.packChoices.map(({ itemId, squares, held, chosen }) => ({ itemId, squares, held, chosen }))).toEqual([
      { itemId: 'satchel', squares: 12, held: 3, chosen: false },
      { itemId: 'raid-pack', squares: 18, held: 1, chosen: false },
      { itemId: 'ranger-pack', squares: 24, held: 1, chosen: false },
      { itemId: 'hauler-frame', squares: 30, held: 1, chosen: true },
    ]);
  });

  it('names the pack on the deployment, because nothing else can', () => {
    const flow = new DeploymentFlow(packedVault());
    flow.togglePokemon('charmander-1');
    flow.choosePack('ranger-pack');
    flow.advance();
    flow.advance();

    const deployment = flow.deploy();
    expect(deployment.packItemId).toBe('ranger-pack');
    // It is never one of the packed supplies: it is not in the bag, it is the bag.
    expect(deployment.items.map(({ itemId }) => itemId)).not.toContain('ranger-pack');
  });

  it('never packs a spare pack into the pack you are wearing', () => {
    const flow = new DeploymentFlow(packedVault());

    expect(flow.setItemQuantity('satchel', 1)).toBeUndefined();
    expect(flow.itemQuantity('satchel')).toBe(0);
    expect(flow.packLimit('satchel')).toBe(0);
  });
});

describe('deployment flow', () => {
  it('starts preparation with no Pokemon selected, so no partner is chosen for the player', () => {
    const { flow } = seedFlow();

    expect(flow.step).toBe('loadout');
    expect(flow.party).toEqual([]);
    // Medicine and a few Poké Balls are packed for the player (see below); a
    // Pokemon and everything else is still theirs to choose.
    expect(flow.items).toEqual(
      expect.arrayContaining([
        { itemId: 'potion', quantity: 3 },
        { itemId: 'poke-ball', quantity: BALLS_PREPACKED },
      ]),
    );
    expect(flow.items).toHaveLength(2);
    expect(flow.isDeployable).toBe(false);
  });

  it('packs a vault\'s only Pokemon by default, and lets it be taken back out (playtest 47)', () => {
    // A new player was made to ADD their one Pokemon again on every raid,
    // under "0/6 POKEMON PACKED".
    const stash = createStartingStash();
    const [only] = stash.listPokemon();
    const flow = new DeploymentFlow(stash);

    expect(flow.party.map(({ id }) => id)).toEqual([only.id]);
    expect(flow.isDeployable).toBe(true);
    // A default, never a cage.
    flow.togglePokemon(only.id);
    expect(flow.party).toEqual([]);
  });

  /**
   * The overnight playtest of 20 Nov 2026 added three Poke Balls and the Old Rod
   * at the ARMOURY RACK, raided, and found them back on the shelf: the rack
   * packed only its default each time it was built.
   */
  describe('the pack as it was left', () => {
    const packOf = (stash: Stash, lastPack: Readonly<Record<string, number>>): DeploymentFlow =>
      new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, [], lastPack);

    it('packs again what the player laid out, with the default filling in around it', () => {
      const { stash } = seedFlow();
      stash.addItem('old-rod', 1);
      stash.addItem('poke-ball', 10);
      const flow = packOf(stash, { 'old-rod': 1, 'poke-ball': 6 });

      expect(flow.itemQuantity('old-rod')).toBe(1);
      expect(flow.itemQuantity('poke-ball')).toBe(6);
      expect(flow.isPrepacked('poke-ball')).toBe(false);
      // The medicine the default packs is still packed beside it.
      expect(flow.items.some(({ itemId }) => itemId === 'potion')).toBe(true);
    });

    it('packs only what the vault still holds of it', () => {
      const { stash } = seedFlow();
      const flow = packOf(stash, { 'old-rod': 1, 'card-key': 1 });

      expect(flow.itemQuantity('old-rod')).toBe(0);
      expect(flow.itemQuantity('card-key')).toBe(0);
    });

    /**
     * Playtests of 22 Nov 2026: every Potion and Poke Ball taken off THE
     * ARMOURY RACK, out to ARENA SQUARE and back in, and the rack had packed
     * three of each again - the default refilled what the player had emptied.
     */
    it('leaves out what the player took out, rather than packing the default over it', () => {
      const { stash } = seedFlow();
      const first = emptied(packOf(stash, {}));
      expect(first.packedContents).toEqual({});

      const again = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, [], first.packedContents, first.leftOut);

      expect(again.packedContents).toEqual({});
      expect(again.leftOut).toEqual(expect.arrayContaining(['potion', 'poke-ball']));
    });

    it('still packs the default of a kind the player never took out', () => {
      const { stash } = seedFlow();
      const flow = packOf(stash, {});
      flow.setItemQuantity('poke-ball', 0);

      const again = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, [], flow.packedContents, flow.leftOut);

      expect(again.itemQuantity('poke-ball')).toBe(0);
      expect(again.itemQuantity('potion')).toBeGreaterThan(0);
    });

    it('packs a kind again once the player puts it back', () => {
      const { stash } = seedFlow();
      const flow = emptied(packOf(stash, {}));
      flow.setItemQuantity('potion', 1);

      expect(flow.leftOut).not.toContain('potion');
      const again = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, [], flow.packedContents, flow.leftOut);
      expect(again.itemQuantity('potion')).toBe(1);
    });

    it('is the default exactly, for a save that never laid one out', () => {
      const { stash } = seedFlow();
      expect(packOf(stash, {}).packedContents).toEqual(new DeploymentFlow(stash).packedContents);
    });

    /**
     * The bug hunt of 12 Dec 2026 (F1): a newcomer came home from two lean
     * raids with one Poke Ball and one Potion, Oak handed over five more, and
     * the next pack still went down with one of each. The door had written the
     * default's capped counts as if the player had chosen them, and the default
     * never packs over a choice. Only what the player set is kept.
     */
    it('tops the default back up once the chest has more again', () => {
      const lean = createStartingStash();
      lean.addPokemon(new Pokemon(CHARMANDER, 7), 'charmander-1');
      lean.removeItem('poke-ball', lean.itemCount('poke-ball') - 1);
      lean.removeItem('potion', lean.itemCount('potion') - 1);
      const first = packOf(lean, {});
      expect(first.itemQuantity('poke-ball')).toBe(1);
      expect(first.itemQuantity('potion')).toBe(1);

      const full = createStartingStash();
      full.addPokemon(new Pokemon(CHARMANDER, 7), 'charmander-1');
      full.addItem('poke-ball', 6 - full.itemCount('poke-ball'));
      full.addItem('potion', 6 - full.itemCount('potion'));
      const again = new DeploymentFlow(full, undefined, undefined, undefined, undefined, null, [], first.packToKeep, first.leftOut);

      expect(again.packedContents).toEqual(packOf(full, {}).packedContents);
      expect(again.itemQuantity('poke-ball')).toBe(BALLS_PREPACKED);
      expect(again.itemQuantity('potion')).toBeGreaterThan(1);
    });

    /**
     * The new-phone testers of 22 Dec 2026: one GREAT BALL packed, THE CHEST
     * shut and opened again, and the POKé BALLS had left the pack. The default
     * fills in around what the player packed, so it packs less beside it.
     */
    describe('shut and opened again', () => {
      const opened = (stash: Stash, was: DeploymentFlow): DeploymentFlow =>
        new DeploymentFlow(stash, undefined, undefined, undefined, { bag: was.bagArrangement, secure: was.secureArrangement }, null, [], was.packToKeep, was.leftOut, was.packedForYou);

      it('still holds the plain balls once a better one is packed beside them', () => {
        const { stash } = seedFlow();
        stash.addItem('great-ball', 2);
        const flow = packOf(stash, {});
        flow.setItemQuantity('great-ball', 1);

        expect(opened(stash, flow).packedContents).toEqual(flow.packedContents);
        expect(opened(stash, flow).itemQuantity('poke-ball')).toBe(BALLS_PREPACKED);
      });

      it('still holds the Potions once a stronger medicine is packed beside them', () => {
        const { stash } = seedFlow();
        stash.addItem('potion', 6);
        stash.addItem('super-potion', 3);
        const flow = packOf(stash, {});
        expect(flow.itemQuantity('potion')).toBe(9);
        flow.setItemQuantity('super-potion', 3);

        expect(opened(stash, flow).itemQuantity('potion')).toBe(9);
      });

      /** The floor is no choice: a pack gone lean beside a GREAT BALL tops up as any other does. */
      it('still tops the default up once the chest has more, beside a choice', () => {
        const { stash } = seedFlow();
        stash.addItem('great-ball', 2);
        stash.addItem('super-potion', 1);
        stash.removeItem('potion', stash.itemCount('potion') - 1);
        const lean = packOf(stash, {});
        lean.setItemQuantity('super-potion', 1);
        lean.setItemQuantity('great-ball', 1);
        expect(lean.itemQuantity('potion')).toBe(1);

        stash.addItem('potion', 5);
        const again = opened(stash, lean);
        expect(again.itemQuantity('potion')).toBe(6);
        expect(again.isPrepacked('potion')).toBe(true);
        expect(again.isPrepacked('poke-ball')).toBe(true);
      });

      it('leaves room for finds in a smaller pack, when the bigger one was lost with a raid', () => {
        const { stash } = seedFlow();
        stash.addItem('potion', 20);
        const flow = packOf(stash, {});
        expect(flow.itemQuantity('potion')).toBe(9);

        stash.removeItem('raid-pack', stash.itemCount('raid-pack'));
        stash.addItem('satchel', 1);
        const again = opened(stash, flow);
        expect(again.packItemId).toBe('satchel');
        expect(again.itemQuantity('potion')).toBe(6);
        expect(again.itemQuantity('poke-ball')).toBe(BALLS_PREPACKED);
      });

      it('never holds less of anything, whatever was packed and whatever the chest holds', () => {
        const kinds = ['potion', 'super-potion', 'antidote', 'oran-berry', 'poke-ball', 'great-ball', 'old-rod', 'card-key', 'lockpick'] as const;
        let seed = 22;
        const upTo = (most: number): number => {
          seed = (seed * 1103515245 + 12345) % 2147483648;
          return Math.floor((seed / 2147483648) * most);
        };
        const gone: string[] = [];
        for (let pack = 0; pack < 400; pack += 1) {
          const { stash } = seedFlow();
          for (const itemId of kinds) {
            stash.addItem(itemId, 1 + upTo(8));
          }
          const flow = packOf(stash, {});
          for (let change = 0; change < 1 + upTo(4); change += 1) {
            const itemId = kinds[upTo(kinds.length)];
            flow.setItemQuantity(itemId, flow.itemQuantity(itemId) + upTo(6) - 2);
          }
          const again = opened(stash, flow);
          for (const [itemId, quantity] of Object.entries(flow.packedContents)) {
            if (again.itemQuantity(itemId as (typeof kinds)[number]) < quantity) {
              gone.push(`${itemId} from ${JSON.stringify(flow.packedContents)}`);
            }
          }
        }
        expect(gone).toEqual([]);
      });
    });

    it('keeps a count the player set, even one the default would also pack', () => {
      const { stash } = seedFlow();
      stash.addItem('poke-ball', 10);
      const flow = packOf(stash, {});
      flow.setItemQuantity('poke-ball', 1);

      expect(flow.packToKeep).toEqual({ 'poke-ball': 1 });
      const again = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, [], flow.packToKeep, flow.leftOut);
      expect(again.itemQuantity('poke-ball')).toBe(1);
    });
  });

  describe('the bench as it was left', () => {
    const benchOf = (stash: Stash, lastBench: readonly string[]): readonly string[] =>
      new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, lastBench).party.map(({ id }) => id);
    const teamOfThree = (): { stash: Stash; ids: readonly string[] } => {
      const stash = createStartingStash();
      stash.addPokemon(new Pokemon(SQUIRTLE, 5));
      stash.addPokemon(new Pokemon(IVYSAUR, 16));
      return { stash, ids: stash.listPokemon().map(({ id }) => id) };
    };

    it('puts a team back in the order it went down, so home, SPACE and ENTER is all going again asks', () => {
      const { stash, ids } = teamOfThree();
      expect(benchOf(stash, [ids[2], ids[0]])).toEqual([ids[2], ids[0]]);
    });

    it('fills the container from it, as a team put there by hand fills it', () => {
      const { stash, ids } = teamOfThree();
      const flow = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, ids);
      expect(flow.isDeployable).toBe(true);
      expect(flow.securedPokemon.length).toBeGreaterThan(0);
    });

    it('leaves out anybody lost or fainted: they are simply not there', () => {
      const { stash, ids } = teamOfThree();
      stash.listPokemon()[1].pokemon.currentHp = 0;
      expect(benchOf(stash, [ids[0], ids[1], 'gone-for-good'])).toEqual([ids[0]]);
    });

    it('leaves the bench empty when nobody who went down can go again', () => {
      const { stash, ids } = teamOfThree();
      stash.listPokemon()[0].pokemon.currentHp = 0;
      expect(benchOf(stash, [ids[0]])).toEqual([]);
    });

    it('fills an empty bench, on being asked at the hall, with the partner first and only one', () => {
      const { stash, ids } = teamOfThree();
      const flow = new DeploymentFlow(stash);
      flow.packSomebodyIfBenchEmpty();
      expect(flow.party.map(({ id }) => id)).toEqual([stash.partnerId()]);
      expect(flow.party.length).toBeLessThan(ids.length);
    });

    it('fills an empty bench with the strongest when the partner cannot fight, and leaves a bench with somebody on it', () => {
      const { stash, ids } = teamOfThree();
      stash.partner()!.pokemon.currentHp = 0;
      const flow = new DeploymentFlow(stash);
      flow.packSomebodyIfBenchEmpty();
      expect(flow.party.map(({ id }) => id)).toEqual([ids[2]]);
      const chosen = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, [ids[1]]);
      chosen.packSomebodyIfBenchEmpty();
      expect(chosen.party.map(({ id }) => id)).toEqual([ids[1]]);
    });

    it('shows the kit with one more along and leaves the flow as it was, stand-in and all', () => {
      const { stash, ids } = teamOfThree();
      const flow = new DeploymentFlow(stash);
      flow.packSomebodyIfBenchEmpty();
      const other = ids.find((id) => id !== stash.partnerId())!;
      const before = { party: flow.party, secured: flow.securedPokemon, items: flow.securedItems, risked: flow.riskedItems };
      const along = flow.withPokemonToggled(other, () => ({ party: flow.party.map(({ id }) => id), secured: flow.securedPokemon }));
      expect(along.party).toEqual([stash.partnerId(), other]);
      expect(flow.party).toEqual(before.party);
      expect(flow.securedPokemon).toEqual(before.secured);
      expect(flow.securedItems).toEqual(before.items);
      expect(flow.riskedItems).toEqual(before.risked);
      // Toggled on and off by hand, the bench would read as a team the player chose.
      expect(flow.benchIsStandIn).toBe(true);
    });

    it('asks nothing of a player who has never been down, and is a default, never a cage', () => {
      const { stash, ids } = teamOfThree();
      expect(benchOf(stash, [])).toEqual([]);
      const flow = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, ids);
      flow.togglePokemon(ids[0]);
      expect(flow.party.map(({ id }) => id)).toEqual(ids.slice(1));
    });
  });

  it('leaves a lone Pokemon that cannot fight out of the party', () => {
    const stash = createStartingStash();
    stash.listPokemon()[0].pokemon.currentHp = 0;

    expect(new DeploymentFlow(stash).party).toEqual([]);
  });

  it('packs a lone Pokemon revived while the loadout is open, which it left out for fainting', () => {
    const stash = createStartingStash();
    const [only] = stash.listPokemon();
    only.pokemon.currentHp = 0;
    const flow = new DeploymentFlow(stash);
    expect(flow.togglePokemon(only.id)).toMatch(/your only|revive it/);
    expect(flow.party).toEqual([]);

    expect(stash.recoverPokemon(only.id)).toBe(true);
    flow.packRevivedLonePokemon();
    expect(flow.party.map(({ id }) => id)).toEqual([only.id]);
  });

  it('deploys, and secures, a Pokemon kept last in THE CHEST exactly as one kept first', () => {
    const { flow } = seedFlow();

    expect(flow.togglePokemon('charmander-1')).toBeUndefined();
    flow.advance();
    flow.advance();

    expect(flow.deploy().party.map((stored) => stored.id)).toEqual(['charmander-1']);
    // Nobody pressed anything: the container fills itself with the party's
    // best, which is the whole point of it filling itself.
    expect(flow.securedPokemon.map((stored) => stored.id)).toEqual(['charmander-1']);
  });

  it('refuses to reach the raid without a deliberate loadout confirmation', () => {
    const { flow } = seedFlow();

    expect(() => flow.deploy()).toThrow(/confirmed loadout/);
    expect(flow.advance()).toMatch(/You haven't picked a team/);
    expect(flow.step).toBe('loadout');

    flow.togglePokemon('bulbasaur-1');
    expect(() => flow.deploy()).toThrow(/confirmed loadout/);

    expect(flow.advance()).toBeUndefined();
    expect(flow.step).toBe('confirm');
    expect(() => flow.deploy()).not.toThrow();
  });

  it('refuses a loadout of nothing but fainted Pokemon, which is a wipe with extra steps', () => {
    const { flow, stash } = seedFlow();
    const fainted = stash.listPokemon().find((stored) => stored.id === 'charmander-1')!.pokemon;
    fainted.takeDamage(fainted.maxHp);

    expect(flow.togglePokemon('charmander-1')).toMatch(/fainted/);
    expect(flow.party).toHaveLength(0);
    expect(flow.isDeployable).toBe(false);
    expect(flow.advance()).toMatch(/You haven't picked a team/);
    expect(flow.step).toBe('loadout');

    // A recovery at base is the way out, and reopens the same route.
    expect(stash.recoverPokemon('charmander-1')).toBe(true);
    expect(flow.togglePokemon('charmander-1')).toBeUndefined();
    expect(flow.isDeployable).toBe(true);
    expect(flow.advance()).toBeUndefined();
    expect(flow.step).toBe('confirm');

    // Picked, then fainted, with somebody fit still at base: the remedy is the bench or Joy.
    fainted.takeDamage(fainted.maxHp);
    expect(flow.notReady).toBe('Everyone you picked has fainted. Pick somebody who can fight at THE BENCH, or see Joy.');
  });

  it('says a fainted Pokemon stays home, and says it of the only one too', () => {
    expect(faintedRefusal('CHARMANDER')).toBe("CHARMANDER has fainted and can't fight. Joy can revive it.");
    expect(faintedRefusal('CHARMANDER', true)).toBe("CHARMANDER has fainted, and it's your only Pokémon. Joy can revive it.");
  });

  it('never packs a fainted Pokemon, which could only be lost, even beside one that can fight', () => {
    const { flow, stash } = seedFlow();
    const fainted = stash.listPokemon().find((stored) => stored.id === 'charmander-1')!.pokemon;
    fainted.takeDamage(fainted.maxHp);

    expect(flow.togglePokemon('charmander-1')).toBe(
      `${fainted.name.toUpperCase()} has fainted and can't fight. Joy can revive it.`,
    );
    expect(flow.togglePokemon('bulbasaur-1')).toBeUndefined();

    expect(flow.includesPokemon('charmander-1')).toBe(false);
    expect(flow.securesPokemon('charmander-1')).toBe(false);
    expect(flow.advance()).toBeUndefined();
    expect(flow.advance()).toBeUndefined();
    expect(flow.deploy().party.map((stored) => stored.id)).toEqual(['bulbasaur-1']);
  });

  it('deploys exactly the party, supplies, insertion and secure slot that were confirmed', () => {
    const { stash } = seedFlow();
    // A grown container, because a 2x2 one holds a first-stage Pokemon and
    // nothing else - which is its own test, below.
    const flow = new DeploymentFlow(stash, 'floodplain-relay', {
      pokemon: 1,
      secureGrowth: BASE_LOADOUT_CAPACITY.secureGrowth,
      secureGrid: { width: 3, height: 2 },
    });

    emptied(flow);
    flow.togglePokemon('charmander-1');
    flow.togglePokemon('bulbasaur-1');
    flow.adjustItem('potion', 2);
    flow.adjustItem('poke-ball', 1);
    flow.chooseInsertion('viridian-forest');
    flow.adjustSecureItem('potion', 2);
    // Out of the secure detour, on to the drop-in, then to the confirmation.
    flow.advance();
    flow.advance();
    flow.advance();

    const deployment = flow.deploy();

    expect(deployment.insertionId).toBe('viridian-forest');
    expect(deployment.party.map(({ id }) => id)).toEqual(['charmander-1', 'bulbasaur-1']);
    expect(deployment.party[0].pokemon).toBe(
      stash.listPokemon().find(({ id }) => id === 'charmander-1')?.pokemon,
    );
    expect(deployment.items).toEqual([
      { itemId: 'potion', quantity: 2 },
      { itemId: 'poke-ball', quantity: 1 },
    ]);
    // The starting Bulbasaur is the partner, so it has its own place and the
    // container leads with the Charmander.
    expect(deployment.secureSlot).toEqual({
      pokemon: [stash.listPokemon().find(({ id }) => id === 'charmander-1')?.pokemon],
      items: [{ itemId: 'potion', quantity: 2 }],
      partner: stash.listPokemon().find(({ id }) => id === 'bulbasaur-1')?.pokemon,
    });
    expect(deployment.stashSecureSlot).toEqual({
      pokemonIds: ['charmander-1'],
      items: [{ itemId: 'potion', quantity: 2 }],
    });
  });

  /**
   * The captain's addition of 2026-09-19: the container fills itself, Pokemon
   * first and by level, so nobody ever deploys with their best unprotected
   * because they did not open a screen.
   */
  /**
   * Playtest 13: a level-5 Caterpie caught on the way and a level-5 Charmander
   * tied, the alphabet gave the container to the Caterpie, and the wipe that
   * followed deleted the starter. A tie goes to the partner.
   */
  /**
   * Since 11 Nov 2026 (the captain's call, option B) the partner is never in
   * the container: it has a place of its own, so the container leads with
   * whoever else is going, by level - a higher catch first, as ever.
   */
  it('keeps the partner out of the container, in its own place, so a catch can have the container', () => {
    const placed = (caterpieLevel: number, marked: boolean) => {
      const stash = createStartingStash();
      stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
      stash.addPokemon(new Pokemon(SPECIES_BY_ID.caterpie, caterpieLevel), 'caterpie-1');
      stash.adoptPartner(marked ? 'charmander-1' : null);
      const flow = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, 'charmander');
      flow.togglePokemon('charmander-1');
      flow.togglePokemon('caterpie-1');
      return {
        partner: flow.partnerOnRaid?.id,
        secured: flow.securedPokemon.map(({ id }) => id),
        risked: flow.riskedPokemon.map(({ id }) => id),
      };
    };

    expect(placed(5, true)).toEqual({ partner: 'charmander-1', secured: ['caterpie-1'], risked: [] });
    expect(placed(30, true)).toEqual({ partner: 'charmander-1', secured: ['caterpie-1'], risked: [] });
    // A save whose partner was lost before the partner had a place: nobody is
    // marked, so the starter a wipe handed back leads the container instead.
    expect(placed(30, false)).toEqual({ partner: undefined, secured: ['charmander-1'], risked: ['caterpie-1'] });
  });

  it('knows the partner by its stash id, so a second of the starter\'s kind is just a catch', () => {
    const stash = createStartingStash();
    stash.addPokemon(new Pokemon(CHARMANDER, 5), 'charmander-1');
    stash.addPokemon(new Pokemon(CHARMANDER, 20), 'charmander-2');
    stash.adoptPartner('charmander-1');
    const flow = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, 'charmander');
    flow.togglePokemon('charmander-2');
    flow.togglePokemon('charmander-1');

    expect(flow.partnerOnRaid?.id).toBe('charmander-1');
    expect(flow.securedPokemon.map(({ id }) => id)).toEqual(['charmander-2']);
  });

  /**
   * The hunt of 11 Nov 2026, finding 1: a Charmeleon partner was six squares
   * against a 2x2 container, the container took a level-6 Rattata, and a wipe
   * deleted the partner. A Charizard is nine squares and no container is ever
   * three tall. The partner's place costs no squares at all.
   */
  it('protects an evolved partner, at every stage, with no locker built and none of the container used', () => {
    for (const species of [CHARMELEON, SPECIES_BY_ID.charizard]) {
      const stash = createStartingStash();
      stash.addPokemon(new Pokemon(species, 36), 'charmander-1');
      stash.addPokemon(new Pokemon(SPECIES_BY_ID.rattata, 6), 'rattata-1');
      stash.adoptPartner('charmander-1');
      const flow = new DeploymentFlow(stash, 'floodplain-relay', { ...BASE_LOADOUT_CAPACITY, secureGrid: BASE_SECURE_GRID });
      flow.togglePokemon('charmander-1');
      flow.togglePokemon('rattata-1');

      expect(flow.partnerOnRaid?.id).toBe('charmander-1');
      expect(flow.securedPokemon.map(({ id }) => id)).toEqual(['rattata-1']);
      expect(flow.riskedPokemon).toEqual([]);
      expect(flow.secureCells).toEqual({ used: 4, total: 4 });
      // Pressing the partner's row is an answer, never a refusal to obey.
      expect(flow.toggleSecurePokemon('charmander-1')).toMatch(/is your partner\.$/);
      expect(flow.securedPokemon.map(({ id }) => id)).toEqual(['rattata-1']);
      expect(flow.deploy.bind(flow)).toThrow();
      flow.advance();
      flow.advance();
      const deployment = flow.deploy();
      expect(deployment.secureSlot.partner).toBe(stash.partner()?.pokemon);
      expect(deployment.secureSlot.pokemon).toEqual([stash.listPokemon().find(({ id }) => id === 'rattata-1')?.pokemon]);
      expect(deployment.stashSecureSlot.pokemonIds).toEqual(['rattata-1']);
      // Pressing the partner is not touching the container: it still filled itself.
      expect(deployment.secureFilledForYou).toBe(true);
    }
  });

  it('knows the partner after it has evolved', () => {
    const stash = createStartingStash();
    stash.addPokemon(new Pokemon(CHARMELEON, 16), 'charmander-1');
    stash.addPokemon(new Pokemon(SPECIES_BY_ID.pidgeotto, 18), 'pidgeotto-1');
    stash.adoptPartner('charmander-1');
    const flow = new DeploymentFlow(
      stash,
      'floodplain-relay',
      { pokemon: 1, secureGrowth: BASE_LOADOUT_CAPACITY.secureGrowth, secureGrid: { width: 3, height: 2 } },
      undefined,
      undefined,
      'charmander',
    );
    flow.togglePokemon('pidgeotto-1');
    flow.togglePokemon('charmander-1');

    expect(flow.partnerOnRaid?.id).toBe('charmander-1');
    expect(flow.securedPokemon.map(({ id }) => id)).toEqual(['pidgeotto-1']);
  });

  it('fills itself with the partner, then the highest level, when the player never opens the secure slot', () => {
    const { flow } = seedFlow();

    flow.togglePokemon('bulbasaur-1');
    flow.togglePokemon('charmander-1');
    flow.advance();
    flow.advance();

    // The Bulbasaur is the partner, in its own place, so the container fills
    // itself with the Charmander, and its four squares fill the base container.
    expect(flow.deploy().stashSecureSlot).toEqual({
      pokemonIds: ['charmander-1'],
      items: [],
    });
    expect(flow.partnerOnRaid?.id).toBe('bulbasaur-1');
    expect(flow.secureCells).toEqual({ used: 4, total: 4 });
    expect(flow.securePreference).toEqual({ pokemon: true, items: [] });
    // And the raid is told the autofill chose, so a lost raid does not call
    // what it held the player's call (playtest 43 B6).
    expect(flow.deploy().secureFilledForYou).toBe(true);
  });

  it('tells the raid the container was the player\'s call once they touch it', () => {
    const { flow } = seedFlow();

    flow.togglePokemon('charmander-1');
    flow.toggleSecurePokemon('charmander-1');
    flow.toggleSecurePokemon('charmander-1');
    flow.advance();
    flow.advance();

    expect(flow.deploy().secureFilledForYou).toBe(false);
  });

  it('is a default and not a cage: letting the Pokemon go frees the container for gear', () => {
    const { flow } = seedFlow();

    flow.togglePokemon('charmander-1');
    flow.adjustItem('potion', 3);
    expect(flow.securesPokemon('charmander-1')).toBe(true);
    // Four squares of four: nothing else goes in, and the refusal says why.
    expect(flow.adjustSecureItem('potion', 1)).toMatch(/CHARMANDER/);

    expect(flow.toggleSecurePokemon('charmander-1')).toBeUndefined();
    expect(flow.adjustSecureItem('potion', 1)).toBeUndefined();
    // And the choice is what is remembered for next raid, not the default.
    expect(flow.securePreference).toEqual({
      pokemon: false,
      items: [{ itemId: 'potion', quantity: 1 }],
    });
  });

  it('says in squares why an evolved Pokemon will not go into a container that has not grown', () => {
    const stash = createStartingStash();
    stash.addPokemon(new Pokemon(IVYSAUR, 16), 'ivysaur-1');
    const flow = new DeploymentFlow(stash);

    flow.togglePokemon('ivysaur-1');
    // Six squares against four: the auto-fill leaves it out rather than
    // pretending, and pressing it says the number.
    expect(flow.securedPokemon).toEqual([]);
    expect(flow.toggleSecurePokemon('ivysaur-1')).toMatch(/IVYSAUR needs 6 squares/);

    const grown = new DeploymentFlow(stash, 'floodplain-relay', {
      pokemon: 1,
      secureGrowth: BASE_LOADOUT_CAPACITY.secureGrowth,
      secureGrid: { width: 3, height: 2 },
    });
    grown.togglePokemon('ivysaur-1');
    expect(grown.securedPokemon.map(({ id }) => id)).toEqual(['ivysaur-1']);
  });

  describe('never advises what the player cannot do (characters bug hunt, 11 Nov 2026)', () => {
    // Every rung built, the ledger banked and the berth paid: the biggest
    // container a save can have, 6x2, and still two squares tall.
    const everyRung = (pokemon = 2) => ({
      pokemon,
      secureGrowth: secureGrowthLeft(['cordon-ledger'], ['secure-locker-1', 'secure-locker-2'], true),
      secureGrid: secureGrid(['cordon-ledger'], ['secure-locker-1', 'secure-locker-2'], true),
    });

    it('tells a fully evolved Pokemon no container will ever hold it, even with every locker built and nothing in it', () => {
      const stash = createStartingStash();
      stash.addPokemon(new Pokemon(CHARIZARD, 36), 'charizard-1');
      const flow = emptied(new DeploymentFlow(stash, 'floodplain-relay', everyRung()));
      flow.togglePokemon('charizard-1');

      expect(flow.secureFit('charizard-1')).toBe('never');
      const refusal = flow.toggleSecurePokemon('charizard-1');
      expect(refusal).toMatch(/CHARIZARD is too big for RESCUE at any size/);
      expect(refusal).toMatch(/A wipe will take it/);
      expect(refusal).not.toMatch(/Take something out|grow RESCUE|Brock|berth/);
    });

    it('does not tell a third stage to take something out of a small container either', () => {
      const stash = createStartingStash();
      stash.addPokemon(new Pokemon(CHARIZARD, 36), 'charizard-1');
      const flow = new DeploymentFlow(stash);
      flow.togglePokemon('charizard-1');

      const refusal = flow.toggleSecurePokemon('charizard-1');
      expect(refusal).toMatch(/too big for RESCUE at any size/);
      expect(refusal).not.toMatch(/Take something out|grow RESCUE|Brock|berth/);
    });

    it('names the way to grow the container when growing it is what would seat the Pokemon', () => {
      const stash = createStartingStash();
      stash.addPokemon(new Pokemon(CHARMELEON, 16), 'charmeleon-1');
      const flow = emptied(
        new DeploymentFlow(stash, 'floodplain-relay', {
          pokemon: 1,
          secureGrowth: secureGrowthLeft([], [], false),
          secureGrid: BASE_SECURE_GRID,
        }),
      );
      flow.togglePokemon('charmeleon-1');

      expect(flow.secureFit('charmeleon-1')).toBe('grow');
      const refusal = flow.toggleSecurePokemon('charmeleon-1');
      expect(refusal).toMatch(/CHARMELEON needs 6 squares - RESCUE is only 2x2/);
      expect(refusal).toMatch(/build Rescue I at Brock's Workshop, or rent a rescue shelf from Bill/);
      // Emptying a 2x2 cannot seat a 3x2, so it is not offered.
      expect(refusal).not.toMatch(/Take something out/);
    });

    it('stops offering to grow a container that is as big as it can be', () => {
      const stash = createStartingStash();
      stash.addPokemon(new Pokemon(CHARMELEON, 16), 'charmeleon-1');
      stash.addItem('potion', 12);
      const flow = emptied(new DeploymentFlow(stash, 'floodplain-relay', everyRung(1)));
      flow.togglePokemon('charmeleon-1');
      // The autofill seats it; the player takes it out and fills every square
      // of the 6x2 with Potions instead.
      flow.toggleSecurePokemon('charmeleon-1');
      flow.setItemQuantity('potion', 12);
      flow.setSecureSquares('potion', 12);
      expect(flow.secureCells).toEqual({ used: 12, total: 12 });

      expect(flow.secureFit('charmeleon-1')).toBe('fits');
      const refusal = flow.toggleSecurePokemon('charmeleon-1');
      expect(refusal).toBe('CHARMELEON needs 6 squares - RESCUE is full. Take something out.');
    });

    it('lists only the routes still open: built rungs, a paid berth and retired contracts are gone', () => {
      expect(secureGrowthLeft(['cordon-ledger'], ['secure-locker-1', 'secure-locker-2'], true)).toEqual([]);
      expect(secureGrowthLeft([], ['secure-locker-1'], true)).toEqual([
        { kind: 'workshop', name: 'Rescue II' },
        { kind: 'contract', name: 'Cordon ledger' },
      ]);
      retireMapsForTests(RETIRED_MAPS);
      try {
        // The cordon ledger stands on Pallet Town, which is put away.
        expect(secureGrowthLeft([], ['secure-locker-1'], true)).toEqual([{ kind: 'workshop', name: 'Rescue II' }]);
      } finally {
        retireMapsForTests([]);
      }
    });
  });

  it('starts the next raid from what the container held last time', () => {
    const { stash } = seedFlow();
    const flow = new DeploymentFlow(
      stash,
      'floodplain-relay',
      { pokemon: 1, secureGrowth: BASE_LOADOUT_CAPACITY.secureGrowth, secureGrid: { width: 3, height: 2 } },
      { pokemon: true, items: [{ itemId: 'potion', quantity: 2 }] },
    );

    flow.togglePokemon('charmander-1');
    flow.adjustItem('potion', 3);

    // Pokemon first, then the remembered Potions in what is left.
    expect(flow.securedPokemon.map(({ id }) => id)).toEqual(['charmander-1']);
    expect(flow.securedItems).toEqual([{ itemId: 'potion', quantity: 2 }]);
  });

  it('secures the packed Potions when no Pokemon in the party fits the container', () => {
    // Playtest 32 #8: Pidgeotto and Ivysaur with 8 Potions read "COMES HOME
    // 0/4 SQUARES - Nothing is protected." A second stage is six squares.
    const stash = createStartingStash();
    stash.addPokemon(new Pokemon(IVYSAUR, 18), 'ivysaur-1');
    stash.addPokemon(new Pokemon(CHARMELEON, 17), 'charmeleon-1');
    stash.addItem('potion', 5);
    const flow = emptied(
      new DeploymentFlow(stash, 'floodplain-relay', { pokemon: 1, secureGrowth: BASE_LOADOUT_CAPACITY.secureGrowth, secureGrid: BASE_SECURE_GRID }),
    );
    flow.togglePokemon('ivysaur-1');
    flow.togglePokemon('charmeleon-1');
    flow.setItemQuantity('potion', 8);

    expect(flow.securedPokemon).toEqual([]);
    expect(flow.securedItems).toEqual([{ itemId: 'potion', quantity: 4 }]);
    expect(flow.secureCells).toEqual({ used: 4, total: 4 });
    // And the raid after it still leads with a Pokemon that fits: what the
    // autofill fell back on is not a choice the player made.
    expect(flow.securePreference).toEqual({ pokemon: true, items: [] });
  });

  it('never lets a remembered supply keep a Pokemon out', () => {
    const { flow, stash } = seedFlow();
    const remembered = new DeploymentFlow(
      stash,
      'floodplain-relay',
      { pokemon: 1, secureGrowth: BASE_LOADOUT_CAPACITY.secureGrowth, secureGrid: BASE_SECURE_GRID },
      { pokemon: true, items: [{ itemId: 'potion', quantity: 4 }] },
    );

    remembered.togglePokemon('charmander-1');
    remembered.adjustItem('potion', 3);

    expect(remembered.securedPokemon.map(({ id }) => id)).toEqual(['charmander-1']);
    expect(remembered.securedItems).toEqual([]);
    expect(flow.securedItems).toEqual([]);
  });

  it('fills the container with the packed medicine when the partner, in its own place, is the only one going', () => {
    const flow = new DeploymentFlow(createStartingStash());

    // A new save's lone partner is put on the bench and the medicine is packed for it.
    expect(flow.partnerOnRaid?.id).toBe('bulbasaur-1');
    expect(flow.securedPokemon).toEqual([]);
    expect(flow.securedItems.length).toBeGreaterThan(0);
    expect(flow.securedItems.every(({ itemId }) => flow.isPrepacked(itemId))).toBe(true);
    // And it is the default, not a remembered choice to carry no Pokemon.
    expect(flow.securePreference).toEqual({ pokemon: true, items: [] });
  });

  it('caps the party at six and the secure slot at one Pokemon and two stacks', () => {
    const stash = createStartingStash();
    const ids = ['bulbasaur-1'];
    for (let index = 0; index < 6; index += 1) {
      ids.push(stash.addPokemon(new Pokemon(SQUIRTLE, 5)));
    }
    // A container two columns grown, so one Pokemon and two stacks all fit and
    // the caps under test are the caps rather than the squares.
    const flow = new DeploymentFlow(stash, 'floodplain-relay', {
      pokemon: 1,
      secureGrowth: BASE_LOADOUT_CAPACITY.secureGrowth,
      secureGrid: { width: 4, height: 2 },
    });

    for (const id of ids.slice(0, 6)) {
      expect(flow.togglePokemon(id)).toBeUndefined();
    }
    expect(flow.togglePokemon(ids[6])).toMatch(/up to 6 Pokémon/);
    expect(flow.party).toHaveLength(6);

    flow.adjustItem('potion', 3);
    flow.adjustItem('poke-ball', 5);
    for (const stored of [...flow.securedPokemon]) {
      flow.toggleSecurePokemon(stored.id);
    }
    // The partner is never one of the container's Pokemon, so it takes no slot.
    expect(flow.toggleSecurePokemon(ids[0])).toMatch(/your partner/);
    flow.toggleSecurePokemon(ids[1]);
    flow.toggleSecurePokemon(ids[2]);
    expect(flow.securedPokemon.map(({ id }) => id)).toEqual([ids[2]]);
    expect(flow.adjustSecureItem('potion', 1)).toBeUndefined();
    expect(flow.adjustSecureItem('poke-ball', 1)).toBeUndefined();
    expect(flow.securedItems).toHaveLength(2);
  });

  it('drops protection when the protected Pokemon or supplies leave the loadout', () => {
    const { stash } = seedFlow();
    const flow = new DeploymentFlow(stash, 'floodplain-relay', {
      pokemon: 1,
      secureGrowth: BASE_LOADOUT_CAPACITY.secureGrowth,
      secureGrid: { width: 3, height: 2 },
    });

    emptied(flow);
    flow.togglePokemon('charmander-1');
    flow.adjustItem('potion', 2);
    flow.adjustSecureItem('potion', 1);
    flow.advance();

    flow.togglePokemon('charmander-1');
    flow.adjustItem('potion', -2);

    expect(flow.securedPokemon).toEqual([]);
    expect(flow.securedItems).toEqual([]);
    expect(flow.isDeployable).toBe(false);
  });

  it('never carries a confirmation back to the base screen', () => {
    const { flow } = seedFlow();

    flow.togglePokemon('bulbasaur-1');
    flow.advance();
    flow.advance();
    expect(flow.step).toBe('confirm');

    flow.restart();

    expect(flow.step).toBe('loadout');
    expect(() => flow.deploy()).toThrow(/confirmed loadout/);
    expect(flow.party.map(({ id }) => id)).toEqual(['bulbasaur-1']);
  });

  it('carries what has been chosen over to the vault as storage now has it', () => {
    const { flow } = seedFlow();
    flow.togglePokemon('bulbasaur-1');
    flow.setItemQuantity('potion', 2);
    const later = createStartingStash();
    later.removeItem('potion', later.itemCount('potion') - 1);

    flow.rebase(later);

    expect(flow.party.map(({ id }) => id)).toEqual(['bulbasaur-1']);
    expect(flow.itemQuantity('potion')).toBe(1);
  });

  it('packs no more than the pack worn now can hold when the worn one is gone from under it', () => {
    // A Hauler frame packed full, then a wipe in another tab takes it: the
    // Satchel that is left holds twelve squares, and the rack listed every
    // Potion as going while the pack's squares held only twelve of them.
    const stash = new Stash();
    stash.addItem('hauler-frame', 1);
    stash.addItem('satchel', 1);
    stash.addItem('potion', 20);
    const flow = new DeploymentFlow(stash);
    flow.setItemQuantity('potion', 20);
    expect(flow.itemQuantity('potion')).toBe(20);
    const later = new Stash();
    later.addItem('satchel', 1);
    later.addItem('potion', 20);

    flow.rebase(later);

    expect(flow.packItemId).toBe('satchel');
    const layout = flow.bagLayout();
    expect(layout.overflow).toEqual([]);
    const seated = layout.placements.filter((placement) => placement.itemId === 'potion').reduce((total, placement) => total + placement.quantity, 0);
    expect(flow.itemQuantity('potion')).toBe(seated);
    expect(flow.items).toEqual([{ itemId: 'potion', quantity: seated }]);
    expect(seated).toBe(gridCells(packGridFor('satchel')) * stackSizeOf('potion'));
  });

  it('says why nobody can go, in the words a player can act on', () => {
    const { flow } = seedFlow();
    expect(flow.notReady).toMatch(/You haven't picked a team/);
    flow.togglePokemon('bulbasaur-1');
    expect(flow.notReady).toBeUndefined();
  });

  it('caps supplies at the quantity held in the stash', () => {
    const { flow } = seedFlow();

    flow.adjustItem('potion', 9);
    expect(flow.itemQuantity('potion')).toBe(3);
    flow.adjustItem('potion', -9);
    expect(flow.itemQuantity('potion')).toBe(0);
    expect(flow.items).toEqual([{ itemId: 'poke-ball', quantity: BALLS_PREPACKED }]);
  });

  it('moves a single protected slot, and holds two once the second locker is built', () => {
    const { flow: single, stash: singleStash } = seedFlow();
    singleStash.addPokemon(new Pokemon(SQUIRTLE, 6), 'squirtle-1');
    for (const id of ['bulbasaur-1', 'charmander-1', 'squirtle-1']) {
      single.togglePokemon(id);
    }
    for (const stored of [...single.securedPokemon]) {
      single.toggleSecurePokemon(stored.id);
    }
    single.toggleSecurePokemon('charmander-1');
    single.toggleSecurePokemon('squirtle-1');
    expect(single.securedPokemon.map(({ id }) => id)).toEqual(['squirtle-1']);

    const stash = createStartingStash();
    stash.addPokemon(new Pokemon(CHARMANDER, 7), 'charmander-1');
    stash.addPokemon(new Pokemon(SQUIRTLE, 6), 'squirtle-1');
    stash.addPokemon(new Pokemon(SPECIES_BY_ID.pidgey, 6), 'pidgey-1');
    // Two Pokemon are eight squares, so the two-slot locker needs the columns
    // to go with it: 4x2 is the smallest container that can use both.
    const flow = new DeploymentFlow(stash, 'floodplain-relay', { pokemon: 2, secureGrowth: BASE_LOADOUT_CAPACITY.secureGrowth, secureGrid: { width: 4, height: 2 } });
    for (const id of ['bulbasaur-1', 'pidgey-1', 'charmander-1', 'squirtle-1']) {
      flow.togglePokemon(id);
    }
    // The container filled itself; this test is about the slot moving under
    // the player's own presses, so it starts from an empty one.
    for (const stored of [...flow.securedPokemon]) {
      flow.toggleSecurePokemon(stored.id);
    }
    for (const id of ['pidgey-1', 'charmander-1', 'squirtle-1']) {
      flow.toggleSecurePokemon(id);
    }
    // A third pick lets go of the first rather than refusing the click.
    expect(flow.securedPokemon.map(({ id }) => id)).toEqual(['charmander-1', 'squirtle-1']);
    // And the partner is in its own place throughout, taking no slot of the two.
    expect(flow.partnerOnRaid?.id).toBe('bulbasaur-1');

    flow.advance();
    flow.advance();
    const deployment = flow.deploy();
    expect(deployment.stashSecureSlot.pokemonIds).toEqual(['charmander-1', 'squirtle-1']);
    expect(deployment.secureSlot.pokemon).toHaveLength(2);

    // A secured Pokemon that leaves the party stops holding a slot.
    flow.togglePokemon('squirtle-1');
    expect(flow.securedPokemon.map(({ id }) => id)).toEqual(['charmander-1']);
  });

  it('never packs a material, and asks nothing about one: an empty square keeps the first find that fits', () => {
    const { flow: seeded, stash } = seedFlow();
    const flow = emptied(seeded);
    stash.addItem('radio-valve', 2);
    flow.togglePokemon('bulbasaur-1');
    flow.toggleSecurePokemon('bulbasaur-1');

    flow.adjustItem('radio-valve', 1);
    expect(flow.items).toEqual([]);
    expect(flow.adjustSecureItem('radio-valve', 1)).toMatch(/Pack some of this first/);
    expect(flow.securedItems).toEqual([]);
  });

  it('caps the pack by its squares, not by the vault', () => {
    const { flow: seeded, stash } = seedFlow();
    const flow = emptied(seeded);
    stash.addItem('potion', 40);
    flow.togglePokemon('bulbasaur-1');
    // Eighteen squares, one apiece: the nineteenth Potion is refused, and the
    // refusal is a sentence rather than a disabled button.
    for (let index = 0; index < 18; index += 1) {
      expect(flow.adjustItem('potion', 1)).toBeUndefined();
    }
    expect(flow.itemQuantity('potion')).toBe(18);
    expect(flow.bagCells).toEqual({ used: 18, total: 18 });
    expect(flow.adjustItem('potion', 1)).toMatch(/No room/);
    expect(flow.packHasRoomFor('potion')).toBe(false);
    expect(flow.itemQuantity('potion')).toBe(18);
  });

  /**
   * A Super Potion is one square wide and two tall, and the pack is three rows
   * deep - so six of them stand a column apiece and the bottom row is left.
   * That row used to be the end of it: only one-square things could use it, and
   * the seventh Super Potion was refused with six squares free. It can lie down
   * now, so the pack fills exactly, which is what twice the heal for twice the
   * room ought to have meant all along.
   */
  it('measures a Super Potion at two squares, and lets it lie down to use the last row', () => {
    const { flow: seeded, stash } = seedFlow();
    const flow = emptied(seeded);
    stash.addItem('super-potion', 20);
    stash.addItem('potion', 20);
    for (let index = 0; index < 6; index += 1) {
      expect(flow.adjustItem('super-potion', 1)).toBeUndefined();
    }
    expect(flow.bagCells).toEqual({ used: 12, total: 18 });

    // Three more lie flat across the bottom row, and the tenth has nowhere.
    for (let index = 0; index < 3; index += 1) {
      expect(flow.adjustItem('super-potion', 1)).toBeUndefined();
    }
    expect(flow.bagCells).toEqual({ used: 18, total: 18 });
    expect(flow.adjustItem('super-potion', 1)).toMatch(/No room/);
    expect(flow.adjustItem('potion', 1)).toMatch(/No room/);
  });

  describe('counts', () => {
    it('packs a whole number at once, and stops at what the pack will hold', () => {
      const { flow, stash } = seedFlow();
      stash.addItem('potion', 60);
      const limit = flow.packLimit('potion');

      expect(limit).toBeGreaterThan(0);
      expect(limit).toBeLessThan(stash.itemCount('potion'));
      expect(flow.setItemQuantity('potion', 3)).toBeUndefined();
      expect(flow.itemQuantity('potion')).toBe(3);
      // Asking for more than fits is met as far as it can be, never refused
      // outright, and never past the number the selector showed.
      expect(flow.setItemQuantity('potion', 999)).toBeUndefined();
      expect(flow.itemQuantity('potion')).toBe(limit);
      expect(flow.adjustItem('potion', 1)).toMatch(/No room in the pack/);
      expect(flow.setItemQuantity('potion', 0)).toBeUndefined();
      expect(flow.itemQuantity('potion')).toBe(0);
    });

    it('cuts a supply\'s limit by what else is packed, and never above what the base holds', () => {
      const { flow, stash } = seedFlow();
      const held = stash.itemCount('poke-ball');
      expect(flow.packLimit('poke-ball')).toBeLessThanOrEqual(held);
      stash.addItem('potion', 60);
      const alone = flow.packLimit('potion');
      flow.setItemQuantity('poke-ball', held);
      expect(flow.packLimit('potion')).toBeLessThanOrEqual(alone);
    });

    it('seats a number of squares in the container, or as many as fit', () => {
      const { flow, stash } = seedFlow();
      stash.addItem('potion', 60);
      flow.setItemQuantity('potion', flow.packLimit('potion'));
      const limit = flow.secureLimit('potion');

      expect(limit).toBeLessThanOrEqual(gridCells(flow.secureGrid));
      expect(flow.setSecureSquares('potion', 999)).toBeUndefined();
      expect(blocksFor('potion', flow.secureQuantity('potion'))).toBe(limit);
      expect(flow.setSecureSquares('potion', 0)).toBeUndefined();
      expect(flow.secureQuantity('potion')).toBe(0);
    });

    it('will not secure what was never packed, and says why', () => {
      const flow = emptied(seedFlow().flow);
      expect(flow.secureLimit('potion')).toBe(0);
      expect(flow.setSecureSquares('potion', 2)).toMatch(/Pack some of this first/);
    });
  });
});

/**
 * The captain, 2026-09-23, on a playtest that lost its first fight with an
 * empty bag: "put the stash's medicine in the pack by default". A default and
 * never a cage, like the pack worn and the secure container filling itself.
 */
describe('room for a catch', () => {
  it('is there in the default pack, and gone once the pack is filled to the brim', () => {
    const { flow, stash } = seedFlow();
    stash.addItem('poke-ball', 40);
    expect(flow.packHasRoomForACatch).toBe(true);

    expect(flow.setItemQuantity('poke-ball', flow.packLimit('poke-ball'))).toBeUndefined();
    expect(flow.packHasRoomForACatch).toBe(false);
  });
});

describe('medicine packed by default', () => {
  it('packs a fresh save\'s Potions, so a first raid is not deployed with an empty bag', () => {
    const { flow } = seedFlow();

    expect(flow.itemQuantity('potion')).toBe(3);
    expect(flow.isPrepacked('potion')).toBe(true);
  });

  // What the first two raids' prize is for (`world/raidStake.ts` `OPENING_STAKE`).
  it('packs a Potion a raid brought home with the rest of them, where another ball stays on the shelf', () => {
    const { stash } = seedFlow();
    stash.addItem('potion', 1);
    stash.addItem('poke-ball', 1);
    const next = new DeploymentFlow(stash);
    expect(next.itemQuantity('potion')).toBe(4);
    expect(next.itemQuantity('poke-ball')).toBe(BALLS_PREPACKED);
  });

  it('packs a few Poké Balls beside it, so a first raid can catch something, and they are the player\'s to take out', () => {
    const { flow } = seedFlow();

    expect(flow.itemQuantity('poke-ball')).toBe(BALLS_PREPACKED);
    expect(flow.isPrepacked('poke-ball')).toBe(true);
    expect(flow.packsABall).toBe(true);
    expect(flow.setItemQuantity('poke-ball', 0)).toBeUndefined();
    expect(flow.itemQuantity('poke-ball')).toBe(0);
    expect(flow.isPrepacked('poke-ball')).toBe(false);
  });

  /** A kind used up and bought again is the last the vault lists, and the default took the first. */
  it('packs the plainest ball there is, whatever order the vault lists them in', () => {
    const { stash } = seedFlow();
    stash.addItem('great-ball', 4);
    stash.removeItem('poke-ball', stash.itemCount('poke-ball'));
    expect(new DeploymentFlow(stash).itemQuantity('great-ball')).toBe(BALLS_PREPACKED);

    stash.addItem('poke-ball', 5);
    const flow = new DeploymentFlow(stash);
    expect(flow.itemQuantity('poke-ball')).toBe(BALLS_PREPACKED);
    expect(flow.itemQuantity('great-ball')).toBe(0);
  });

  it('packs no more than half the pack, so a full vault still leaves room for a find', () => {
    const { stash } = seedFlow();
    stash.addItem('potion', 40);
    stash.addItem('super-potion', 10);
    const flow = new DeploymentFlow(stash);

    expect(flow.bagCells.used).toBeLessThanOrEqual(gridCells(flow.bagGrid) * MEDICINE_PREPACK_SHARE + BALLS_PREPACKED);
    expect(flow.bagCells.used).toBeGreaterThan(0);
  });

  it('is the player\'s to change: taking it out keeps it out, and the row stops saying it was packed for them', () => {
    const { flow } = seedFlow();

    expect(flow.setItemQuantity('potion', 1)).toBeUndefined();
    expect(flow.isPrepacked('potion')).toBe(false);
    expect(flow.setItemQuantity('potion', 0)).toBeUndefined();
    expect(flow.items).toEqual([{ itemId: 'poke-ball', quantity: BALLS_PREPACKED }]);
  });

  /**
   * The trap the default could have set: a player who never chose those
   * Potions being told the Satchel "holds 12 squares - take something out
   * first". What the default packed is packed again for the new pack instead.
   */
  it('packs again for a smaller pack rather than standing in the way of it', () => {
    const { stash } = seedFlow();
    stash.addItem('hauler-frame', 1);
    stash.addItem('satchel', 1);
    stash.addItem('potion', 30);
    const flow = new DeploymentFlow(stash);
    expect(flow.packItemId).toBe('hauler-frame');
    expect(flow.itemQuantity('potion')).toBe(15);

    expect(flow.packChoices.find((choice) => choice.itemId === 'satchel')?.wouldNotHold).toBeUndefined();
    expect(flow.choosePack('satchel')).toBeUndefined();
    expect(flow.itemQuantity('potion')).toBe(6);
    expect(flow.isPrepacked('potion')).toBe(true);
    expect(flow.choosePack('hauler-frame')).toBeUndefined();
    expect(flow.itemQuantity('potion')).toBe(15);
  });

  it('brings back the medicine a smaller pack had no room for when a bigger one is worn again', () => {
    const { stash } = seedFlow();
    stash.addItem('hauler-frame', 1);
    stash.addItem('raid-pack', 1);
    stash.addItem('potion', 9);
    stash.addItem('super-potion', 5);
    stash.addItem('antidote', 3);
    const flow = new DeploymentFlow(stash);
    const opened = { ...flow.packedContents };
    expect(opened['super-potion']).toBe(1);
    expect(opened.antidote).toBe(1);

    expect(flow.choosePack('raid-pack')).toBeUndefined();
    expect(flow.itemQuantity('super-potion')).toBe(0);
    expect(flow.choosePack('hauler-frame')).toBeUndefined();

    expect(flow.packedContents).toEqual(opened);
    expect(flow.isPrepacked('super-potion')).toBe(true);
  });

  it('leaves out for good a kind the player took out themselves', () => {
    const { stash } = seedFlow();
    stash.addItem('hauler-frame', 1);
    stash.addItem('raid-pack', 1);
    stash.addItem('potion', 9);
    stash.addItem('antidote', 3);
    const flow = new DeploymentFlow(stash);
    flow.setItemQuantity('antidote', 0);

    expect(flow.choosePack('raid-pack')).toBeUndefined();
    expect(flow.choosePack('hauler-frame')).toBeUndefined();

    expect(flow.itemQuantity('antidote')).toBe(0);
  });

  it('never re-packs over a count the player chose', () => {
    const { stash } = seedFlow();
    stash.addItem('hauler-frame', 1);
    stash.addItem('satchel', 1);
    stash.addItem('potion', 30);
    const flow = new DeploymentFlow(stash);
    flow.setItemQuantity('potion', 14);

    expect(flow.choosePack('satchel')).toMatch(/Satchel holds 12 squares/);
    flow.setItemQuantity('potion', 2);
    expect(flow.choosePack('satchel')).toBeUndefined();
    expect(flow.itemQuantity('potion')).toBe(2);
  });
});

/**
 * YOUR TEAM's L: one of the team put in front, without taking everybody off and
 * putting them back in order (the 20 Nov AI playtest, #25, #136).
 */
describe('choosing who leads', () => {
  const vault = (): Stash => {
    const stash = new Stash();
    stash.addPokemon(new Pokemon(CHARMANDER, 10), 'charmander-1');
    stash.addPokemon(new Pokemon(SQUIRTLE, 9), 'squirtle-1');
    stash.addPokemon(new Pokemon(IVYSAUR, 18), 'ivysaur-1');
    return stash;
  };

  it('puts one of the team in front and keeps everybody else in order', () => {
    const flow = new DeploymentFlow(vault());
    for (const id of ['charmander-1', 'squirtle-1', 'ivysaur-1']) flow.togglePokemon(id);
    expect(flow.leadWith('ivysaur-1')).toBeUndefined();
    expect(flow.party.map((stored) => stored.id)).toEqual(['ivysaur-1', 'charmander-1', 'squirtle-1']);
    // Already in front: nothing moves.
    expect(flow.leadWith('ivysaur-1')).toBeUndefined();
    expect(flow.party[0].id).toBe('ivysaur-1');
  });

  it('refuses one that is not on the team', () => {
    const flow = new DeploymentFlow(vault());
    flow.togglePokemon('charmander-1');
    expect(flow.leadWith('squirtle-1')).toBe('Take it on the team first.');
    expect(flow.party.map((stored) => stored.id)).toEqual(['charmander-1']);
  });

  it('stands one of the team at any place, the others moved along in their order', () => {
    const flow = new DeploymentFlow(vault());
    for (const id of ['charmander-1', 'squirtle-1', 'ivysaur-1']) flow.togglePokemon(id);
    const order = () => flow.party.map((stored) => stored.id);
    expect(flow.placeAt('ivysaur-1', 1)).toBeUndefined();
    expect(order()).toEqual(['charmander-1', 'ivysaur-1', 'squirtle-1']);
    // The lead down the line: the next one leads.
    expect(flow.placeAt('charmander-1', 2)).toBeUndefined();
    expect(order()).toEqual(['ivysaur-1', 'squirtle-1', 'charmander-1']);
    // Past the end is the end, before the start the front.
    expect(flow.placeAt('ivysaur-1', 9)).toBeUndefined();
    expect(order()).toEqual(['squirtle-1', 'charmander-1', 'ivysaur-1']);
    expect(flow.placeAt('ivysaur-1', -3)).toBeUndefined();
    expect(order()).toEqual(['ivysaur-1', 'squirtle-1', 'charmander-1']);
    expect(flow.placeAt('pikachu-1', 0)).toBe('Take it on the team first.');
  });

  it('swaps one from the chest in for one of a full team, in its place (the captain, 1 Dec 2026)', () => {
    const stash = vault();
    const species = ['pidgey', 'rattata', 'zubat', 'koffing'] as const;
    species.forEach((id) => stash.addPokemon(new Pokemon(SPECIES_BY_ID[id], 7), `${id}-1`));
    const team = ['charmander-1', 'squirtle-1', 'ivysaur-1', 'pidgey-1', 'rattata-1', 'zubat-1'];
    const flow = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, team);
    const order = () => flow.party.map((stored) => stored.id);
    expect(order()).toEqual(team);
    expect(flow.togglePokemon('koffing-1')).toMatch(/up to 6/);
    // Into the fourth place: the fourth stays home, everybody else where they were.
    expect(flow.swapPokemon('koffing-1', 'pidgey-1')).toBeUndefined();
    expect(order()).toEqual(['charmander-1', 'squirtle-1', 'ivysaur-1', 'koffing-1', 'rattata-1', 'zubat-1']);
    // Into the lead's place: it leads.
    expect(flow.swapPokemon('pidgey-1', 'charmander-1')).toBeUndefined();
    expect(order()[0]).toBe('pidgey-1');
    expect(order()).not.toContain('charmander-1');
    // The one gone home is no longer protected by the container.
    expect(flow.securedPokemon.map((stored) => stored.id)).not.toContain('charmander-1');
  });

  it('never swaps in a fainted one, nor out one not on the team', () => {
    const stash = vault();
    stash.addPokemon(new Pokemon(SPECIES_BY_ID.pidgey, 7), 'pidgey-1');
    stash.listPokemon().find((stored) => stored.id === 'pidgey-1')!.pokemon.currentHp = 0;
    const flow = new DeploymentFlow(stash, undefined, undefined, undefined, undefined, null, ['charmander-1', 'squirtle-1']);
    expect(flow.swapPokemon('pidgey-1', 'charmander-1')).toMatch(/fainted/);
    expect(flow.swapPokemon('ivysaur-1', 'pidgey-1')).toBe('Take it on the team first.');
    expect(flow.party.map((stored) => stored.id)).toEqual(['charmander-1', 'squirtle-1']);
    // One already on the team simply stands in the other's place.
    expect(flow.swapPokemon('squirtle-1', 'charmander-1')).toBeUndefined();
    expect(flow.party.map((stored) => stored.id)).toEqual(['squirtle-1', 'charmander-1']);
  });

  it('comes back in front from the bench it was saved as', () => {
    // `lastBench` is the order `SaveManager.chooseBench` writes, the lead first.
    const flow = new DeploymentFlow(vault(), undefined, undefined, undefined, undefined, null, ['ivysaur-1', 'charmander-1']);
    expect(flow.party.map((stored) => stored.id)).toEqual(['ivysaur-1', 'charmander-1']);
  });
});
