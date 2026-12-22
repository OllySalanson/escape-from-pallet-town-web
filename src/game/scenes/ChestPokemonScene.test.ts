import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('requestAnimationFrame', () => 0);
vi.stubGlobal('CSS', { escape: (value: string) => value });

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: () => vi.fn() }),
}));

import { Bag } from '../items';
import { getSpeciesById, Pokemon, PokemonParty } from '../pokemon';
import { createRaidInFlight } from '../run/raidInFlight';
import { SaveManager } from '../save/SaveManager';
import { Stash } from '../stash';
import { ChestPokemonScene } from './ChestPokemonScene';

class MemoryStorage {
  private readonly values = new Map<string, string>();
  public getItem = (key: string): string | null => this.values.get(key) ?? null;
  public setItem = (key: string, value: string): void => void this.values.set(key, value);
  public removeItem = (key: string): void => void this.values.delete(key);
}

interface ChestInternals {
  readonly saveManager: SaveManager;
  toggleTeam(id: string): void;
  overlay: { root: { innerHTML: string } };
  reload(): void;
  render(): void;
  arm(itemId: string, cursorOn?: string): void;
  disarm(): void;
}

/** The POKÉMON tab over a save holding a Squirtle and JOY's LEFTOVERS. */
function chestWithLeftovers(): ChestInternals {
  const stash = new Stash();
  stash.addPokemon(new Pokemon(getSpeciesById('squirtle')!, 5), 'home-1');
  stash.addItem('leftovers', 1);
  const saveManager = new SaveManager(new MemoryStorage());
  saveManager.save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 }, items: [], bag: new Bag({}), stash });
  const scene = Object.create(ChestPokemonScene.prototype) as ChestInternals;
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  Object.assign(scene as unknown as Record<string, unknown>, {
    saveManager,
    title: 'Your things',
    armed: null,
    asking: null,
    moment: undefined,
    mouseDeed: false,
    places: 12,
    overlay: {
      root,
      redraw: (html: string) => void (root.innerHTML = html),
      focus: vi.fn(),
      refocus: vi.fn(),
      forgetLook: vi.fn(),
    },
  });
  scene.reload();
  return scene;
}

// The tutorial pass, 6 Dec 2026: U GIVE on JOY's LEFTOVERS at 800x600 opened
// this tab with them in hand, and the redraw for the places that fit wiped
// "LEFTOVERS: to which POKÉMON?", leaving SQUIRTLE's own line in its place.
describe('a thing in hand on the POKÉMON tab', () => {
  it('asks which Pokémon it is for on every drawing until it is given or put back', () => {
    const scene = chestWithLeftovers();
    scene.arm('leftovers', '[data-mon="home-1"]');
    expect(scene.overlay.root.innerHTML).toContain('LEFTOVERS: to which POKÉMON?');
    // Drawn again, as the measure of the places that fit draws it.
    scene.render();
    expect(scene.overlay.root.innerHTML).toContain('LEFTOVERS: to which POKÉMON?');
    scene.disarm();
    expect(scene.overlay.root.innerHTML).not.toContain('to which POKÉMON?');
  });
});

// Two windows on one game, 22 Dec 2026: this tab left open while the other one
// went out with the partner. The raid was safe, but ENTER on the partner said
// "Somebody has to go, so it stays.", which is not why it would not move.
describe('the POKÉMON tab left open while another window goes on a raid', () => {
  it('says the partner is out on it, and leaves the raid in the save', () => {
    const scene = chestWithLeftovers();
    expect(scene.saveManager.recordRaidInFlight(createRaidInFlight('greystone-vale', [], [], undefined, ['home-1']))).toBe(true);
    const raid = scene.saveManager.raidInFlightId();
    scene.toggleTeam('home-1');
    expect(scene.overlay.root.innerHTML).toContain('SQUIRTLE is out on a raid in your other window. Finish it there first.');
    expect(scene.saveManager.raidInFlightId()).toBe(raid);
  });
});
