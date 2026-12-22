import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
  },
}));

import { Bag } from '../items';
import { PIDGEY, Pokemon, PokemonParty } from '../pokemon';
import { PartyScene } from './PartyScene';

interface PartyInternals {
  init(data: { party: PokemonParty; bag: Bag }): void;
  takeGear(index: number): void;
  giveGear(itemId: string, index: number): void;
  menuOverlay: { root: { innerHTML: string; querySelectorAll(): never[] }; refocus(): void };
}

/** The raid party screen over a pack, wired to a stand-in for the DOM. */
function partyScreen(holder: Pokemon, bag: Bag): PartyInternals & { markup(): string } {
  const scene = Object.create(PartyScene.prototype) as PartyInternals;
  scene.init({ party: new PokemonParty([holder]), bag });
  scene.menuOverlay = { root: { innerHTML: '', querySelectorAll: () => [] }, refocus: () => undefined };
  return Object.assign(scene, { markup: () => scene.menuOverlay.root.innerHTML });
}

/** Fills every square of a pack, so nothing more goes in however it is laid out. */
function fullPack(): Bag {
  const bag = new Bag();
  while (bag.add('parts-crate', 1));
  while (bag.add('potion', 1));
  expect(bag.takeFind('leftovers', 1)).toBe('refused');
  return bag;
}

describe('gear on the raid party screen', () => {
  it('leaves gear on its holder when the pack has no room to take it back', () => {
    // Playtests 25 G1 and 29 B3: TAKE into a full pack destroyed the gear.
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.giveHeldItem('leftovers');
    const bag = fullPack();
    const before = bag.toJSON();
    const scene = partyScreen(pidgey, bag);

    scene.takeGear(0);

    expect(pidgey.heldItemId).toBe('leftovers');
    expect(bag.toJSON()).toEqual(before);
    expect(scene.markup()).toContain('No room in the pack for Leftovers. Pidgey keeps holding it');
  });

  it('takes gear back into a pack with room', () => {
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.giveHeldItem('leftovers');
    const bag = new Bag();
    partyScreen(pidgey, bag).takeGear(0);

    expect(pidgey.heldItemId).toBeNull();
    expect(bag.count('leftovers')).toBe(1);
  });

  it('swaps gear in a full pack without losing the piece that comes off', () => {
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.giveHeldItem('leftovers');
    const bag = fullPack();
    bag.remove('potion', 1);
    expect(bag.add('quick-claw', 1)).toBe(true);

    partyScreen(pidgey, bag).giveGear('quick-claw', 0);

    expect(pidgey.heldItemId).toBe('quick-claw');
    expect(bag.count('quick-claw')).toBe(0);
    expect(bag.count('leftovers')).toBe(1);
  });
});

describe('the order of the raid party', () => {
  it('trades two places, by ENTER and by the mouse alike, and moves nobody else', () => {
    for (const put of ['pressMember', 'drag'] as const) {
      const [first, second, third] = [new Pokemon(PIDGEY, 5), new Pokemon(PIDGEY, 6), new Pokemon(PIDGEY, 7)];
      const party = new PokemonParty([first, second, third]);
      const scene = Object.create(PartyScene.prototype) as PartyInternals & {
        pressMember(index: number): void;
        swap(from: number, to: number, cursor: readonly string[]): void;
      };
      scene.init({ party, bag: new Bag() });
      scene.menuOverlay = { root: { innerHTML: '', querySelectorAll: () => [] }, refocus: () => undefined };
      if (put === 'drag') {
        scene.swap(0, 2, []);
      } else {
        scene.pressMember(0);
        scene.pressMember(2);
      }
      expect(party.pokemon, put).toEqual([third, second, first]);
    }
  });

  it('is titled YOUR TEAM, as the P key that opens it says TEAM', () => {
    const scene = partyScreen(new Pokemon(PIDGEY, 5), new Bag()) as PartyInternals & {
      markup(): string;
      render(): void;
    };
    scene.render();

    expect(scene.markup()).toMatch(/<h1>[^]*Your team<\/h1>/);
    expect(scene.markup()).not.toMatch(/<h1>[^]*Party<\/h1>/);
  });

  it('says a Pokemon holds nothing once, and under GEAR only that the pack has none', () => {
    const scene = partyScreen(new Pokemon(PIDGEY, 5), new Bag()) as PartyInternals & {
      markup(): string;
      render(): void;
    };
    scene.render();

    expect(scene.markup().match(/Holding nothing/g)).toHaveLength(1);
    expect(scene.markup()).toContain('No gear in the pack.');
    expect(scene.markup()).not.toContain('Nothing held');
  });

  it('does not offer to pick up a lone Pokemon it would refuse to move', () => {
    const scene = partyScreen(new Pokemon(PIDGEY, 5), new Bag()) as PartyInternals & {
      markup(): string;
      render(): void;
    };
    scene.render();

    expect(scene.markup()).not.toContain('ENTER pick up');
    expect(scene.markup()).not.toContain('Pick Pidgey up to move it');
    expect(scene.markup()).toContain('Pidgey is the only one with you, so it goes out first.');
  });

  it('offers to pick a Pokemon up when there is someone to swap with', () => {
    const scene = Object.create(PartyScene.prototype) as PartyInternals & { render(): void };
    scene.init({ party: new PokemonParty([new Pokemon(PIDGEY, 5), new Pokemon(PIDGEY, 6)]), bag: new Bag() });
    scene.menuOverlay = { root: { innerHTML: '', querySelectorAll: () => [] }, refocus: () => undefined };
    scene.render();

    expect(scene.menuOverlay.root.innerHTML).toContain('ENTER pick up');
    expect(scene.menuOverlay.root.innerHTML).toContain('Pidgey goes out first. ENTER picks it up to move it.');
    expect(scene.menuOverlay.root.innerHTML).toContain('ENTER picks Pidgey up to move it.');
  });

  it('draws FireRed’s six slots: the lead in gold, the rest empty Poké Balls', () => {
    const scene = Object.create(PartyScene.prototype) as PartyInternals & { render(): void };
    const lead = new Pokemon(PIDGEY, 5);
    lead.heldItemId = 'quick-claw';
    scene.init({ party: new PokemonParty([lead, new Pokemon(PIDGEY, 6)]), bag: new Bag() });
    scene.menuOverlay = { root: { innerHTML: '', querySelectorAll: () => [] }, refocus: () => undefined };
    scene.render();

    const html = scene.menuOverlay.root.innerHTML;
    expect(html.match(/class="px-party-slot[" ]/g)).toHaveLength(6);
    expect(html.match(/px-party-slot is-empty/g)).toHaveLength(4);
    expect(html).toMatch(/class="px-party-slot is-lead" data-member="0"/);
    // What it holds is on the icon's corner, so who carries gear is seen.
    expect(html).toMatch(/data-member="0".*?px-slot-gear.*?holding Quick Claw/);
  });
});
