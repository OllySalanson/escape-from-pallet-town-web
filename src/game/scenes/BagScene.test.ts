import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('requestAnimationFrame', () => 0);
vi.stubGlobal('HTMLElement', class {});

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy', PAUSE: 'pause', RESUME: 'resume' } },
  },
}));

const played: string[] = [];
vi.mock('../audio/AudioManager', () => ({
  audioManager: { play: (name: string) => played.push(name), loadCries: () => Promise.resolve() },
}));

import { Bag, type ItemId } from '../items';
import { getSpeciesById, Pokemon } from '../pokemon';
import { PrimaryStatus } from '../pokemon/battle/status';
import { lying, openPack } from './raidPack.testkit';

const mon = (species: string, level: number, hp?: number): Pokemon => {
  const pokemon = new Pokemon(getSpeciesById(species)!, level);
  if (hp !== undefined) {
    pokemon.currentHp = hp;
  }
  return pokemon;
};

beforeEach(() => {
  played.length = 0;
});

/**
 * Firstmate's bar for it (22 Dec 2026): "the screen people open most and in the
 * most danger, so it has to be as quick as the list was: the same number of
 * presses to use a potion". B, ENTER, ENTER; on a phone PACK, tap, tap.
 */
describe('a POTION in a hurry', () => {
  it('is ENTER twice once the bag is down, in whoever is hurt', () => {
    const hurt = mon('pidgey', 9, 4);
    const pack = openPack(new Bag({ 'poke-ball': 3, potion: 2 }), [mon('charmander', 9), hurt]);
    expect(pack.cursor()).toBe('item:potion');
    pack.press('Enter');
    expect(pack.cursor()).toBe('member:1');
    expect(pack.scope()).toBe('[data-target]');
    pack.press('Enter');
    expect(hurt.currentHp).toBeGreaterThan(4);
    expect(played).toEqual(['select', 'heal']);
    expect(pack.used).toHaveBeenCalled();
    // The next one, for whoever is next.
    expect(pack.cursor()).toBe('item:potion');
  });

  it('is two taps by finger', () => {
    const hurt = mon('pidgey', 9, 4);
    const pack = openPack(new Bag({ potion: 1 }), [mon('charmander', 9), hurt]);
    pack.tap('[data-item="potion"]');
    pack.tap('[data-member="1"]');
    expect(hurt.currentHp).toBeGreaterThan(4);
  });

  it('looks before it uses, where a finger taps a thing the cursor is not on', () => {
    const pack = openPack(new Bag({ potion: 1, antidote: 1 }), [mon('pidgey', 9, 4)]);
    pack.tap('[data-item="antidote"]');
    expect(pack.foot()).toContain('ANTIDOTE');
    expect(pack.scene.usingItemId).toBeUndefined();
    pack.tap('[data-item="potion"]');
    pack.tap('[data-item="potion"]');
    expect(pack.scene.usingItemId).toBe('potion');
  });

  it('is one press each from a screen reader, which has no finger to look with first', () => {
    const bag = new Bag({ potion: 1, 'poke-ball': 2 });
    const pidgey = mon('pidgey', 10, 3);
    const pack = openPack(bag, [pidgey]);
    pack.goTo('[data-item="poke-ball"]');
    pack.tap('[data-item="potion"]', 600, 0);
    pack.tap('[data-target="0"]', 600, 0);
    expect(bag.count('potion')).toBe(0);
    expect(pidgey.currentHp).toBeGreaterThan(3);
  });

  it('is put down again by ESC, and stays with the thing that was held up', () => {
    const pack = openPack(new Bag({ potion: 1 }), [mon('pidgey', 9, 4)]);
    pack.press('Enter');
    pack.press('Escape');
    expect(pack.scene.usingItemId).toBeUndefined();
    expect(pack.cursor()).toBe('item:potion');
    expect(pack.scene.close).not.toHaveBeenCalled();
    pack.press('Escape');
    expect(pack.scene.close).toHaveBeenCalledOnce();
  });

  it('is refused at once where nobody is hurt, and spends nothing', () => {
    const bag = new Bag({ potion: 1 });
    const pack = openPack(bag, [mon('pidgey', 9)]);
    expect(pack.foot()).toContain('Not needed');
    pack.press('Enter');
    expect(pack.scene.usingItemId).toBeUndefined();
    expect(played).toEqual(['denied']);
    expect(bag.count('potion')).toBe(1);
  });

  it('stays held up when it is offered to somebody it is no use to', () => {
    const [well, hurt] = [mon('charmander', 9), mon('pidgey', 9, 4)];
    const bag = new Bag({ potion: 1 });
    const pack = openPack(bag, [well, hurt]);
    pack.press('Enter');
    pack.goTo('[data-target="0"]');
    expect(pack.foot()).toContain('Full HP');
    pack.press('Enter');
    expect(bag.count('potion')).toBe(1);
    expect(pack.scene.usingItemId).toBe('potion');
  });
});

/**
 * The overnight tests found two quick presses giving away what one had only
 * asked about, once to a Pokémon on a list nobody saw. The second press of a
 * double-tap gives nothing to anybody.
 */
describe('the second press of a double-tap', () => {
  it('evolves nobody', () => {
    const [eevee, pikachu] = [mon('eevee', 20), mon('pikachu', 20)];
    const bag = new Bag({ 'thunder-stone': 1 });
    const pack = openPack(bag, [eevee, pikachu]);
    pack.press('Enter');
    pack.press('Enter', 80);
    expect(eevee.base.id).toBe('eevee');
    expect(bag.count('thunder-stone')).toBe(1);
    pack.goTo('[data-target="1"]');
    pack.press('Enter');
    expect(pikachu.base.id).toBe('raichu');
    expect(bag.count('thunder-stone')).toBe(0);
  });

  it('reads no disc on the press straight after the pupil was chosen', () => {
    const bag = new Bag({ 'tm23-iron-tail': 1 });
    const pack = openPack(bag, [mon('pikachu', 5)]);
    pack.press('Enter');
    // Out of the bag and into the menus' own screen, which has its own cursor.
    expect(pack.scope()).toBeNull();
    pack.scene.time.now += 600;
    pack.root.querySelector('[data-pupil="0"]')!.onclick!();
    pack.scene.time.now += 80;
    pack.root.querySelector('[data-teach]')!.onclick!();
    expect(bag.count('tm23-iron-tail')).toBe(1);
    pack.scene.time.now += 600;
    pack.root.querySelector('[data-teach]')!.onclick!();
    expect(bag.count('tm23-iron-tail')).toBe(0);
  });
});

/** A stone's evolution was a line the next press wiped (the characters bug hunt, 11 Nov 2026). */
describe('a stone', () => {
  it('holds the evolution on screen through the presses straight after it', () => {
    const pikachu = mon('pikachu', 12);
    const pack = openPack(new Bag({ 'thunder-stone': 1 }), [pikachu]);
    pack.press('Enter');
    pack.press('Enter');
    expect(pikachu.base.id).toBe('raichu');
    expect(pack.root.innerHTML).toContain('data-evolve-moment');
    expect(pack.root.innerHTML).toContain('Congratulations! Your Pikachu evolved into Raichu!');
    pack.press('Enter', 10);
    expect(pack.root.innerHTML).toContain('data-evolve-moment');
  });
});

/** Done there and then, with nobody to choose, and the raid says whether it took (`world/repel.ts`). */
describe('a REPEL', () => {
  it('is sprayed by its own press, spends one, and says so', () => {
    const spray = vi.fn(() => ({ used: true, message: 'Used the Repel.' }));
    const bag = new Bag({ repel: 2 });
    const pack = openPack(bag, [mon('pikachu', 12)], { repel: { spray } });
    pack.press('Enter');
    expect(spray).toHaveBeenCalledWith(expect.objectContaining({ id: 'repel' }));
    expect(bag.count('repel')).toBe(1);
    expect(pack.foot()).toContain('Used the Repel.');
  });

  it('keeps the can when the raid refuses it', () => {
    const bag = new Bag({ repel: 2 });
    const pack = openPack(bag, [mon('pikachu', 12)], { repel: { spray: () => ({ used: false, message: 'But the effects of a Repel lingered from earlier.' }) } });
    pack.press('Enter');
    expect(bag.count('repel')).toBe(2);
    expect(pack.foot()).toContain('But the effects of a Repel lingered from earlier.');
  });
});

describe('a thing that is spent somewhere else', () => {
  it.each([
    ['old-rod', 'Face open water'],
    ['pickaxe', 'Face the rubble'],
    ['ranger-pack', 'worn from base'],
    ['lockpick', 'locked crate'],
    ['card-key', 'locked gate'],
    ['oaks-parcel', 'Carry it home'],
    ['pika-cushion', 'THE BOLTHOLE'],
    ['poke-ball', 'Thrown in a fight'],
  ] as const)('%s says where along the foot, offers no press for it, and shakes its head at ENTER', (itemId, where) => {
    const pack = openPack(new Bag({ [itemId]: 1 }), [mon('rattata', 10, 3)]);
    expect(pack.foot()).toContain(where);
    expect(pack.foot()).not.toContain('ENTER');
    pack.press('Enter');
    expect(pack.scene.usingItemId).toBeUndefined();
    expect(played).toEqual(['denied']);
  });
});

/** The two halves are one place, and each key shuts what it opened. */
describe('B and P', () => {
  it('open it on the things and on the team, and shut it again', () => {
    for (const [at, key, first] of [['bag', 'b', 'item:antidote'], ['team', 'p', 'member:0']] as const) {
      const pack = openPack(new Bag({ antidote: 1 }), [mon('pidgey', 9)], { at });
      expect(pack.cursor()).toBe(first);
      pack.press(key);
      expect(pack.scene.close).toHaveBeenCalledOnce();
    }
  });

  it('go over to the other half rather than out', () => {
    const pack = openPack(new Bag({ antidote: 1 }), [mon('pidgey', 9)], { at: 'bag' });
    pack.press('p');
    expect(pack.scene.close).not.toHaveBeenCalled();
    expect(pack.cursor()).toBe('member:0');
    pack.press('p');
    expect(pack.scene.close).toHaveBeenCalledOnce();
  });

  it('do nothing while the key that opened it is still held', () => {
    const pack = openPack(new Bag({ antidote: 1 }), [mon('pidgey', 9)]);
    pack.scene.handleKey({ key: 'b', repeat: true, preventDefault: vi.fn() });
    expect(pack.scene.close).not.toHaveBeenCalled();
  });

  it('have somebody to stand on with an empty bag', () => {
    expect(openPack(new Bag(), [mon('pidgey', 9)]).cursor()).toBe('member:0');
  });
});

describe('who goes first', () => {
  const three = (): readonly Pokemon[] => [mon('pidgey', 5), mon('rattata', 6), mon('oddish', 7)];

  it('is whoever is pressed: they trade places with the one who was, and nobody else moves', () => {
    for (const how of ['key', 'finger', 'mouse'] as const) {
      const team = three();
      const pack = openPack(new Bag(), team, { at: 'team' });
      if (how === 'key') {
        pack.goTo('[data-member="2"]');
        pack.press('Enter');
      } else if (how === 'finger') {
        pack.tap('[data-member="2"]');
        pack.tap('[data-member="2"]');
      } else {
        // A mouse has looked at them by resting there.
        pack.root.querySelector('[data-member="2"]')!.onclick!();
      }
      expect((pack.scene as unknown as { party: { pokemon: Pokemon[] } }).party.pokemon, how).toEqual([team[2], team[1], team[0]]);
      expect(pack.cursor()).toBe('member:0');
      expect(pack.used).toHaveBeenCalled();
    }
  });

  it('is nobody who has fainted', () => {
    const team = [mon('pidgey', 5), mon('rattata', 6, 0)];
    const pack = openPack(new Bag(), team, { at: 'team' });
    pack.goTo('[data-member="1"]');
    expect(pack.foot()).toContain('Fainted');
    pack.press('Enter');
    expect((pack.scene as unknown as { party: { pokemon: Pokemon[] } }).party.pokemon).toEqual(team);
    expect(pack.scene.dropAnswer({ kind: 'member', id: '1' }, { kind: 'member', id: '0' })).toEqual({ ok: false });
    expect(pack.scene.dropAnswer({ kind: 'member', id: '0' }, { kind: 'member', id: '1' })).toEqual({ ok: false });
  });

  it('looks closer at the one who is first already, and at anybody by E', () => {
    const pack = openPack(new Bag(), three(), { at: 'team' });
    pack.press('Enter');
    expect(pack.root.querySelector('[data-look]')).not.toBeNull();
    pack.press('ArrowRight');
    expect(pack.cursor()).toBe('member:1');
    expect(pack.scene.looking).toBe(true);
    pack.press('Escape');
    expect(pack.root.querySelector('[data-look]')).toBeNull();
    expect(pack.scene.close).not.toHaveBeenCalled();
    pack.press('e');
    expect(pack.scene.looking).toBe(true);
  });
});

/** Fills every square of a pack, so nothing more goes in however it is laid out. */
function fullPack(): Bag {
  const bag = new Bag();
  while (bag.add('parts-crate', 1));
  while (bag.add('potion', 1));
  expect(bag.takeFind('leftovers', 1)).toBe('refused');
  return bag;
}

describe('a piece of gear', () => {
  it('is given from the bag, to whoever has nothing to hold first', () => {
    const [holding, free] = [mon('pidgey', 5), mon('rattata', 5)];
    holding.giveHeldItem('quick-claw');
    const bag = new Bag({ leftovers: 1 });
    const pack = openPack(bag, [holding, free]);
    pack.press('Enter');
    expect(pack.cursor()).toBe('member:1');
    pack.press('Enter');
    expect(free.heldItemId).toBe('leftovers');
    expect(bag.count('leftovers')).toBe(0);
  });

  // On the raid's old team screen a berry could be handed over to hold, and the
  // bag that took its place only ever fed one to somebody hurt.
  it('is a berry too, for somebody with no need of it, and one press still feeds it to whoever has', () => {
    const [hurt, well] = [mon('pidgey', 5, 3), mon('rattata', 5)];
    const bag = new Bag({ 'oran-berry': 2 });
    const pack = openPack(bag, [hurt, well]);
    pack.press('Enter');
    expect(pack.cursor()).toBe('member:0');
    pack.goTo('[data-member="1"]');
    expect(pack.foot()).toContain('Hold');
    pack.press('Enter');
    expect([well.heldItemId, bag.count('oran-berry')]).toEqual(['oran-berry', 1]);

    pack.goTo('[data-item="oran-berry"]');
    pack.press('Enter');
    expect(pack.cursor()).toBe('member:0');
    pack.press('Enter');
    expect([hurt.heldItemId, hurt.currentHp > 3, bag.count('oran-berry')]).toEqual([null, true, 0]);
  });

  it('is taken back by T, up close', () => {
    const pidgey = mon('pidgey', 5);
    pidgey.giveHeldItem('leftovers');
    const bag = new Bag();
    const pack = openPack(bag, [pidgey], { at: 'team' });
    pack.press('Enter');
    pack.press('t');
    expect(pidgey.heldItemId).toBeNull();
    expect(bag.count('leftovers')).toBe(1);
  });

  it('stays on its holder when the bag has no room to take it back', () => {
    // Playtests 25 G1 and 29 B3: TAKE into a full pack destroyed the gear.
    const pidgey = mon('pidgey', 5);
    pidgey.giveHeldItem('leftovers');
    const bag = fullPack();
    const before = bag.toJSON();
    const pack = openPack(bag, [pidgey], { at: 'team' });
    pack.press('Enter');
    pack.press('t');
    expect(pidgey.heldItemId).toBe('leftovers');
    expect(bag.toJSON()).toEqual(before);
    expect(pack.foot()).toContain('No room in the bag for the LEFTOVERS.');
  });

  it('swaps in a full bag without losing the piece that comes off', () => {
    const pidgey = mon('pidgey', 5);
    pidgey.giveHeldItem('leftovers');
    const bag = fullPack();
    bag.remove('potion', 1);
    expect(bag.add('quick-claw', 1)).toBe(true);
    const pack = openPack(bag, [pidgey]);
    pack.goTo('[data-item="quick-claw"]');
    pack.press('Enter');
    pack.press('Enter');
    expect(pidgey.heldItemId).toBe('quick-claw');
    expect(bag.count('quick-claw')).toBe(0);
    expect(bag.count('leftovers')).toBe(1);
  });
});

describe('putting a thing down', () => {
  it('is X, one at a time, and the raid is told', () => {
    const bag = new Bag({ potion: 3 });
    const pack = openPack(bag, [mon('rattata', 10)]);
    pack.press('x');
    pack.press('x');
    expect(bag.count('potion')).toBe(1);
    expect(pack.dropped.mock.calls).toEqual([['potion', 1], ['potion', 1]]);
  });

  it('is the bundle that frees a square for money, and the foot says how much', () => {
    const bag = new Bag({ money: 300, potion: 1 });
    const pack = openPack(bag, [mon('rattata', 10)]);
    pack.goTo('[data-item="money"]');
    expect(pack.foot()).toContain('Drop ₽50');
    pack.press('x');
    expect(bag.count('money')).toBe(250);
    expect(pack.dropped).toHaveBeenCalledWith('money', 50);
  });

  it('does nothing more once the last of a thing has gone, until the cursor is moved', () => {
    // The overnight retest's key masher (23 Nov 2026): the cursor landed on the money, and the next X put down every Pokédollar.
    const bag = new Bag({ potion: 1, money: 35 });
    const pack = openPack(bag, [mon('rattata', 10, 3)]);
    pack.press('x');
    expect(bag.count('potion')).toBe(0);
    pack.goTo('[data-item="money"]');
    pack.press('x');
    expect(bag.count('money')).toBe(35);
    expect(pack.foot()).toContain('That was the last POTION.');
    // Pointed at by a finger, it goes.
    pack.tap('[data-item="money"]');
    pack.press('x');
    expect(bag.count('money')).toBe(0);
  });

  it('is letting go of it over the ground, for a mouse: as many as were carried', () => {
    const bag = new Bag({ money: 300 });
    const pack = openPack(bag, [mon('rattata', 10)]);
    const ground = pack.root.querySelector('[data-pack-ground]')!;
    expect(pack.scene.letGoOver({ kind: 'item', itemId: 'money', index: 0 }, ground)).toBe(true);
    expect(pack.dropped).toHaveBeenCalledWith('money', 250);
  });
});

/** One press of X put the BOLTHOLE KEY down, and the bike took the player home without it (a tester, 22 Dec 2026). */
describe("somebody's thing, still to be carried home to them", () => {
  it('has no DROP: X shakes it, and it is not let go on the ground by hand', () => {
    const bag = new Bag({ 'bolthole-key': 1, potion: 1 });
    const pack = openPack(bag, [mon('rattata', 10)], { keeps: (itemId) => itemId === 'bolthole-key' });
    pack.goTo('[data-item="bolthole-key"]');
    expect(pack.foot()).toContain('BOLTHOLE KEY');
    expect(pack.foot()).not.toContain('Drop');
    played.length = 0;
    pack.press('x');
    expect(played).toEqual(['denied']);
    expect(pack.scene.letGoOver({ kind: 'item', itemId: 'bolthole-key', index: 0 }, pack.root.querySelector('[data-pack-ground]')!)).toBe(false);
    expect(bag.count('bolthole-key')).toBe(1);
    expect(pack.dropped).not.toHaveBeenCalled();
    pack.goTo('[data-item="potion"]');
    expect(pack.foot()).toContain('Drop');
  });
});

describe('a mouse letting a thing go over somebody', () => {
  it('gives it, or says why not and keeps it', () => {
    const [well, hurt] = [mon('charmander', 9), mon('pidgey', 9, 4)];
    const bag = new Bag({ potion: 2 });
    const pack = openPack(bag, [well, hurt]);
    pack.scene.letGoOver({ kind: 'item', itemId: 'potion', index: 0 }, pack.root.querySelector('[data-member="0"]')!);
    expect(bag.count('potion')).toBe(2);
    expect(pack.foot()).toContain("It won't have any effect.");
    pack.scene.letGoOver({ kind: 'item', itemId: 'potion', index: 0 }, pack.root.querySelector('[data-member="1"]')!);
    expect(bag.count('potion')).toBe(1);
    expect(hurt.currentHp).toBeGreaterThan(4);
  });

  it('only asks, with a disc: reading one cannot be undone', () => {
    const bag = new Bag({ 'tm23-iron-tail': 1 });
    const pack = openPack(bag, [mon('pikachu', 5)]);
    pack.scene.letGoOver({ kind: 'item', itemId: 'tm23-iron-tail', index: 0 }, pack.root.querySelector('[data-member="0"]')!);
    expect(pack.root.querySelector('[data-teach]')).not.toBeNull();
    expect(bag.count('tm23-iron-tail')).toBe(1);
  });

  it('leaves a ball where it was', () => {
    const pack = openPack(new Bag({ 'poke-ball': 1 }), [mon('pikachu', 5)]);
    expect(pack.scene.letGoOver({ kind: 'item', itemId: 'poke-ball', index: 0 }, pack.root.querySelector('[data-member="0"]')!)).toBe(false);
  });
});

/**
 * The pack is opened over a cache or a pile to make room for something in it,
 * and its panel stood over the list of what that was: "The pack opens on top of
 * the list you are making room for" (a player of many hours, 22 Dec 2026).
 */
describe('what lies in front of the bag', () => {
  it('is dark until it would go in, and lights as room is made', () => {
    // A pack of two squares, and both of them full.
    const pack = openPack(new Bag({ antidote: 2 }, { width: 2, height: 1 }), [mon('squirtle', 8)], { finds: lying([{ row: 2, itemId: 'poke-ball', quantity: 3 }]) });
    const ball = (): string => pack.root.querySelector('[data-take="2"]')?.attributes.get('class') ?? '';
    expect(ball()).toContain('no-room');
    expect(pack.root.innerHTML).toContain('<b>3</b>');
    expect(pack.scene.dropAnswer({ kind: 'find', id: '2' }, { kind: 'pack', id: 'squares' })).toEqual({ ok: false });
    pack.press('x');
    expect(ball()).not.toContain('no-room');
    expect(pack.scene.dropAnswer({ kind: 'find', id: '2' }, { kind: 'pack', id: 'squares' })).toEqual({ ok: true });
  });

  it('goes in at one press, and the bag stays open', () => {
    const things = [{ row: 2, itemId: 'potion' as ItemId, quantity: 1 }];
    const pack = openPack(new Bag(), [mon('squirtle', 8)], {
      finds: { title: 'ON THE GROUND', left: () => things, take: () => { things.pop(); return 'taken'; } },
    });
    pack.tap('[data-take="2"]');
    expect(pack.root.querySelector('[data-take]')).toBeNull();
    expect(pack.scene.close).not.toHaveBeenCalled();
  });

  it('is had by a mouse while a thing is held up, and then nothing is held up any more', () => {
    const pack = openPack(new Bag({ potion: 1 }), [mon('squirtle', 8, 3), mon('pidgey', 5)], { finds: lying([{ row: 2, itemId: 'poke-ball', quantity: 1 }], () => 'taken') });
    pack.press('Enter');
    expect(pack.root.querySelector('[data-member="1"].is-no')).not.toBeNull();
    pack.tap('[data-take="2"]');
    expect(pack.root.querySelector('[data-member="1"].is-no')).toBeNull();
    expect(pack.root.querySelector('[data-target]')).toBeNull();
  });

  it('says so when it will not go in, and shuts when the world has the last word', () => {
    let answer: 'refused' | 'over' = 'refused';
    const pack = openPack(new Bag(), [mon('squirtle', 8)], { finds: lying([{ row: 2, itemId: 'potion', quantity: 1 }], () => answer) });
    pack.goTo('[data-take="2"]');
    pack.press('Enter');
    expect(pack.foot()).toContain('No room for the POTION yet.');
    expect(pack.scene.close).not.toHaveBeenCalled();
    answer = 'over';
    pack.press('Enter');
    expect(pack.scene.close).toHaveBeenCalledOnce();
  });
});

describe('what is on the ground', () => {
  it('shows whoever is hurt, poisoned, holding something and coming home, on them', () => {
    const [partner, hurt] = [mon('squirtle', 8), mon('pidgey', 5, 3)];
    hurt.primaryStatus = PrimaryStatus.Poison;
    hurt.giveHeldItem('leftovers');
    const { root } = openPack(new Bag({ potion: 1 }), [partner, hurt], { partner, clock: '4:10' });
    const on = (index: number): string => new RegExp(`data-member="${index}".*?</button>`, 's').exec(root.innerHTML)?.[0] ?? '';
    expect(on(0)).toContain('kit-house');
    expect(on(0)).not.toContain('px-hp');
    expect(on(1)).toContain('px-hp');
    expect(on(1)).toContain('pack-status');
    expect(on(1)).toContain('team-holds');
    expect(root.querySelector('[role="timer"]')?.attributes.get('aria-label')).toBe('Raid clock stopped at 4:10');
  });

  it('is one stop for the cursor a kind, however many squares it has', () => {
    const { root } = openPack(new Bag({ potion: 3, antidote: 1 }), [mon('squirtle', 8)]);
    expect(root.querySelectorAll('[data-item="potion"]')).toHaveLength(1);
    expect(root.querySelectorAll('[data-grid-piece]')).toHaveLength(4);
  });
});
