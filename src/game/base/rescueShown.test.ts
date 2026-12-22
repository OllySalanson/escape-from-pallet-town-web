import { describe, expect, it } from 'vitest';
import { fitsOnTheCap } from '../hub/capRider';
import { DeploymentFlow } from '../hub/deploymentFlow';
import type { LearnableKeyId } from '../input/keyBindings';
import { CHARMANDER, Pokemon } from '../pokemon';
import { getSpeciesById } from '../pokemon/species';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import type { Stash } from '../stash';
import { createStartingStash } from '../stash';
import { THE_BAG, hopsUp, opensOn, rescueBoard, rescueShown, rescueWords } from './rescueShown';

/** A loadout as the hall opens it, on a save whose partner is a Charmander, with these others going. */
function flowWith(others: readonly (readonly [string, string, number])[], items: Readonly<Record<string, number>> = { potion: 3 }, capacity?: ConstructorParameters<typeof DeploymentFlow>[2]): DeploymentFlow {
  const stash: Stash = createStartingStash(CHARMANDER);
  for (const [itemId, quantity] of Object.entries(items)) {
    stash.addItem(itemId, quantity);
  }
  for (const [id, species, level] of others) {
    stash.addPokemon(new Pokemon(getSpeciesById(species)!, level), id);
  }
  const flow = capacity ? new DeploymentFlow(stash, undefined, capacity) : new DeploymentFlow(stash);
  for (const { id } of stash.listPokemon()) {
    if (!flow.includesPokemon(id)) {
      flow.togglePokemon(id);
    }
  }
  return flow;
}

const PAIR = [['pidgey-1', 'pidgey', 6], ['meowth-1', 'meowth', 5]] as const;
const ridesIn = (flow: DeploymentFlow): readonly string[] => rescueShown(flow).friends.filter(({ rides }) => rides).map(({ id }) => id);

describe("RESCUE's board on BAG and TEAM", () => {
  const boardWith = (others: number, keysLearned: readonly LearnableKeyId[] = []) => {
    const stash = createStartingStash(CHARMANDER);
    for (let each = 0; each < others; each += 1) {
      stash.addPokemon(new Pokemon(getSpeciesById('pidgey')!, 5), `pidgey-${each}`);
    }
    return rescueBoard({ stash, raidProgress: { ...DEFAULT_RAID_PROGRESS, keysLearned } });
  };

  it('is away while there is only a partner, who always comes home', () => {
    expect(boardWith(0)).toBe('away');
    expect(boardWith(0, ['bag', 'team'])).toBe('away');
  });

  it('arrives with the second of them, and is there from then on, whoever is lost', () => {
    expect(boardWith(1)).toBe('arrives');
    expect(boardWith(1, ['rescue'])).toBe('hung');
    expect(boardWith(0, ['rescue'])).toBe('hung');
  });
});

describe('RESCUE, where a friend goes up on the cap', () => {
  it('opens on whoever is up there already, and says so in the words the jump uses', () => {
    const shown = rescueShown(flowWith(PAIR));

    expect(opensOn(shown)).toBe('pidgey-1');
    expect(rescueWords(shown, 'pidgey-1', fitsOnTheCap)).toEqual({ fate: 'Safe', press: 'Hop down', off: false });
    expect(rescueWords(shown, 'meowth-1', fitsOnTheCap)).toEqual({ fate: 'At risk', press: 'Hop up', off: false });
    expect(hopsUp(shown, 'meowth-1', fitsOnTheCap)).toBe(true);
    expect(hopsUp(shown, 'pidgey-1', fitsOnTheCap)).toBe(false);
  });

  it('keeps the partner safe on the floor, with nothing to press', () => {
    const shown = rescueShown(flowWith(PAIR));
    const [partner] = shown.friends;

    expect(partner).toMatchObject({ partner: true, safe: true, rides: false });
    expect(rescueWords(shown, partner.id, fitsOnTheCap)).toEqual({ fate: 'Safe', press: 'Always safe', off: true });
  });

  it('puts another friend up in one press, in place of the one who was there', () => {
    const flow = flowWith(PAIR);

    expect(flow.rescueFriend('meowth-1')).toBe('up');
    expect(ridesIn(flow)).toEqual(['meowth-1']);
    expect(flow.securePreference).toMatchObject({ pokemon: true, pokemonIds: ['meowth-1'] });
  });

  it('keeps what heals when nobody is up there, and gives its room back to a friend', () => {
    const flow = flowWith(PAIR);

    expect(flow.rescueFriend('pidgey-1')).toBe('down');
    expect(ridesIn(flow)).toEqual([]);
    expect(rescueShown(flow).bag.safe).toEqual([{ itemId: 'potion', quantity: 4 }]);
    expect(flow.rescueFriend('pidgey-1')).toBe('up');
    expect(rescueShown(flow).bag.safe).toEqual([]);
  });

  it('brings everybody down for the bag', () => {
    const flow = flowWith(PAIR);

    expect(rescueShown(flow).bag.offered).toBe(true);
    expect(flow.rescueBag()).toBe('up');
    expect(ridesIn(flow)).toEqual([]);
    expect(rescueShown(flow).bag.safe).not.toEqual([]);
    expect(flow.rescueBag()).toBe('no');
  });

  it('gives back a thing the player kept once the friend who took its room hops down', () => {
    const flow = flowWith(PAIR, { 'poke-ball': 4 });
    flow.rescueFriend('pidgey-1');
    flow.setItemQuantity('poke-ball', 4);
    flow.setSecureSquares('poke-ball', 2);
    const kept = flow.secureQuantity('poke-ball');

    flow.rescueFriend('meowth-1');
    expect(flow.secureQuantity('poke-ball')).toBe(0);
    flow.rescueFriend('meowth-1');
    expect(kept).toBeGreaterThan(0);
    expect(flow.secureQuantity('poke-ball')).toBe(kept);
  });

  it('will not take one that is too big, and changes nothing for being asked', () => {
    const flow = flowWith([...PAIR, ['onix-1', 'pidgeotto', 20]]);
    const before = rescueShown(flow);

    expect(before.friends.find(({ id }) => id === 'onix-1')).toMatchObject({ tooBig: true, safe: false });
    expect(rescueWords(before, 'onix-1', fitsOnTheCap)).toEqual({ fate: 'At risk', press: 'Too big', off: true });
    expect(hopsUp(before, 'onix-1', fitsOnTheCap)).toBe(false);
    expect(flow.rescueFriend('onix-1')).toBe('too-big');
    expect(rescueShown(flow)).toEqual(before);
  });

  it('keeps one too big for the cap safe beside the player once there is the room', () => {
    const flow = flowWith([...PAIR, ['pidgeotto-1', 'pidgeotto', 20]], {}, { pokemon: 1, secureGrid: { width: 4, height: 2 }, secureGrowth: [] });

    flow.rescueFriend('meowth-1');
    expect(flow.rescueFriend('pidgeotto-1')).toBe('up');
    const shown = rescueShown(flow);
    expect(shown.friends.find(({ id }) => id === 'pidgeotto-1')).toMatchObject({ safe: true, rides: false });
    expect(rescueWords(shown, 'pidgeotto-1', fitsOnTheCap).press).toBe('Let go');
  });

  it('never touches the partner, nor anybody who is not going', () => {
    const flow = flowWith(PAIR);
    const partner = flow.partnerOnRaid!.id;

    expect(flow.rescueFriend(partner)).toBe('no');
    expect(flow.rescueFriend('nobody')).toBe('no');
    expect(ridesIn(flow)).toEqual(['pidgey-1']);
  });

  it('has the partner and the bag for a player with nobody else', () => {
    const shown = rescueShown(flowWith([]));

    expect(shown.friends).toHaveLength(1);
    expect(opensOn(shown)).toBe(shown.friends[0].id);
    expect(shown.bag.offered).toBe(false);
    expect(rescueWords(shown, THE_BAG, fitsOnTheCap)).toEqual({ fate: 'Safe', press: 'Kept safe', off: true });
  });
});
