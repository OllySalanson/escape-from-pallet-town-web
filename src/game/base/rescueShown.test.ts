import { describe, expect, it } from 'vitest';
import { fitsOnTheCap } from '../hub/capRider';
import { DeploymentFlow } from '../hub/deploymentFlow';
import { CHARMANDER, Pokemon } from '../pokemon';
import { getSpeciesById } from '../pokemon/species';
import type { Stash } from '../stash';
import { createStartingStash } from '../stash';
import { inTheArch, kitRoom, paintKitRoom } from './kitRoomArt';
import { HOP_MS, SAGS_MS, THE_BAG, acrossRescue, bouncedBy, hopAt, opensOn, rescueShown, rescueSpots, rescueWords } from './rescueShown';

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

/** The screens it is played on: a window's, a tall one's and a short phone's, with the bands each keeps clear. */
const SCREENS = [
  { width: 400, height: 240, over: 28, under: 26 },
  { width: 320, height: 240, over: 28, under: 26 },
  { width: 400, height: 480, over: 50, under: 48 },
  { width: 374, height: 283, over: 50, under: 48 },
] as const;

describe('RESCUE, where a friend goes up on the cap', () => {
  it('opens on whoever is up there already, and says so in the words the jump uses', () => {
    const shown = rescueShown(flowWith(PAIR));

    expect(opensOn(shown)).toBe('pidgey-1');
    expect(rescueWords(shown, 'pidgey-1', fitsOnTheCap)).toEqual({ name: 'PIDGEY  Lv 6', fate: 'SAFE', press: 'HOP DOWN', not: null });
    expect(rescueWords(shown, 'meowth-1', fitsOnTheCap)).toMatchObject({ fate: 'AT RISK', press: 'HOP UP' });
  });

  it('keeps the partner safe on the floor, with nothing to press', () => {
    const shown = rescueShown(flowWith(PAIR));
    const [partner] = shown.friends;

    expect(partner).toMatchObject({ partner: true, safe: true, rides: false });
    expect(rescueWords(shown, partner.id, fitsOnTheCap)).toMatchObject({ fate: 'SAFE', press: null, not: null });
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
    expect(rescueShown(flow).bag.safe).toEqual([{ icon: 'potion', quantity: 4 }]);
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
    expect(rescueWords(before, 'onix-1', fitsOnTheCap)).toMatchObject({ press: null, not: 'TOO BIG' });
    expect(flow.rescueFriend('onix-1')).toBe('too-big');
    expect(rescueShown(flow)).toEqual(before);
  });

  it('keeps one too big for the cap safe beside the player once there is the room', () => {
    const flow = flowWith([...PAIR, ['pidgeotto-1', 'pidgeotto', 20]], {}, { pokemon: 1, secureGrid: { width: 4, height: 2 }, secureGrowth: [] });

    flow.rescueFriend('meowth-1');
    expect(flow.rescueFriend('pidgeotto-1')).toBe('up');
    const shown = rescueShown(flow);
    expect(shown.friends.find(({ id }) => id === 'pidgeotto-1')).toMatchObject({ safe: true, rides: false });
    expect(rescueWords(shown, 'pidgeotto-1', fitsOnTheCap).press).toBe('LET GO');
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
    const spots = rescueSpots(shown, kitRoom(400, 240, 28, 26));

    expect(shown.bag.offered).toBe(false);
    expect(acrossRescue(shown, spots, 200)).toEqual([shown.friends[0].id, THE_BAG]);
  });
});

describe('where everybody stands at RESCUE', () => {
  const SIX = [['a', 'pidgey', 6], ['b', 'meowth', 5], ['c', 'geodude', 9], ['d', 'oddish', 4], ['e', 'abra', 8]] as const;

  it.each(SCREENS)('a fingertip apart and on the screen at $width by $height, with six of them', ({ width, height, over, under }) => {
    const room = kitRoom(width, height, over, under);
    const shown = rescueShown(flowWith(SIX));
    const across = rescueSpots(shown, room).map(({ x }) => x).sort((one, other) => one - other);

    expect(across).toHaveLength(6);
    // The narrowest window is a mouse's and never a phone's.
    const least = width < 370 ? 40 : 44;
    for (const [index, x] of across.slice(1).entries()) {
      expect(x - across[index]).toBeGreaterThanOrEqual(least);
    }
    expect(across[0]).toBeGreaterThanOrEqual(22);
    expect(across.at(-1)!).toBeLessThanOrEqual(width - 22);
    for (const { y } of rescueSpots(shown, room)) {
      expect(y).toBeLessThanOrEqual(height - under);
    }
  });

  it('and nobody else moves when somebody hops up', () => {
    const flow = flowWith(SIX);
    const room = kitRoom(400, 240, 28, 26);
    const before = rescueSpots(rescueShown(flow), room);

    flow.rescueFriend('b');
    expect(rescueSpots(rescueShown(flow), room)).toEqual(before);
  });

  it('a hop leaves one place and lands on the other, and is over both on the way', () => {
    const floor = { y: 200 };
    const cap = { y: 130 };

    expect(hopAt(0, floor, cap)).toEqual({ share: 0, over: 0 });
    expect(hopAt(HOP_MS, floor, cap)).toEqual({ share: 1, over: 0 });
    expect(hopAt(HOP_MS / 2, floor, cap).over).toBeGreaterThan(26);
  });

  it('one too big bounces whoever is up there, and they are down again after it', () => {
    expect(bouncedBy(HOP_MS)).toBe(0);
    expect(bouncedBy(HOP_MS + SAGS_MS / 2)).toBe(30);
    expect(bouncedBy(HOP_MS * 2 + SAGS_MS)).toBe(0);
  });
});

describe('the kit room from close to', () => {
  it.each(SCREENS)('fills $width by $height, all but the arch the vale shows through', ({ width, height, over, under }) => {
    const room = kitRoom(width, height, over, under);
    const pixels = new Uint8ClampedArray(width * height * 4);
    paintKitRoom(pixels, room);

    let wrong = 0;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if ((pixels[(y * width + x) * 4 + 3] === 255) === inTheArch(room, x, y)) {
          wrong += 1;
        }
      }
    }
    expect(wrong).toBe(0);
    expect(room.arch.top).toBeGreaterThan(0);
    expect(room.stood).toBeGreaterThan(room.wallFoot);
    expect(room.front).toBeLessThan(height - under);
  });
});
