import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('requestAnimationFrame', () => 0);
vi.stubGlobal('CSS', { escape: (value: string) => value });
vi.stubGlobal('HTMLElement', class {});

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy', PAUSE: 'pause', RESUME: 'resume' } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: { play: vi.fn(), loadCries: () => Promise.resolve() },
}));

import { Bag } from '../items';
import { getSpeciesById, Pokemon, PokemonParty } from '../pokemon';
import { createRaidInFlight } from '../run/raidInFlight';
import { SaveManager } from '../save/SaveManager';
import { Stash } from '../stash';
import { KitRoomStage } from '../ui/kitRoomStage';
import type { InHand } from '../ui/teamView';
import { TeamScene } from './TeamScene';

class MemoryStorage {
  private readonly values = new Map<string, string>();
  public getItem = (key: string): string | null => this.values.get(key) ?? null;
  public setItem = (key: string, value: string): void => void this.values.set(key, value);
  public removeItem = (key: string): void => void this.values.delete(key);
}

interface TeamInternals {
  readonly saveManager: SaveManager;
  readonly teamIds: readonly string[];
  readonly gardenIds: readonly string[];
  readonly lawn: readonly (string | null)[];
  chosen: string | undefined;
  hand: InHand | undefined;
  overlay: { root: { innerHTML: string } };
  said: { readonly id: string; readonly line: string } | undefined;
  looking: boolean;
  onKey(event: Partial<KeyboardEvent>): void;
  render(): void;
  takeBack(id: string): void;
  dropOn(source: { kind: string; id: string }, target: { kind: string; id: string }): void;
  dropAnswer(source: { kind: string; id: string }, target: { kind: string; id: string }): { ok: boolean; why?: string } | null;
}

/** TEAM over a save of these, by species, the first of them the partner, with `bench` going. */
function teamOf(members: readonly string[], bench: readonly string[], more: Record<string, unknown> = {}): TeamInternals {
  const stash = new Stash();
  members.forEach((species, index) => stash.addPokemon(new Pokemon(getSpeciesById(species)!, 30 - index), species));
  stash.adoptPartner(members[0]);
  stash.addItem('leftovers', 1);
  const saveManager = new SaveManager(new MemoryStorage());
  saveManager.save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 }, items: [], bag: new Bag({}), stash });
  saveManager.chooseBench(bench);
  const scene = Object.create(TeamScene.prototype) as TeamInternals;
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [], insertAdjacentHTML: () => undefined };
  Object.assign(scene as unknown as Record<string, unknown>, {
    // What the class's own fields start as: `Object.create` runs none of them.
    saveManager,
    stage: new KitRoomStage(),
    roomFor: '',
    lawn: [],
    page: 0,
    lawnFor: 0,
    wentFrom: new Map(),
    landing: new Set(),
    looking: false,
    atHome: false,
    scene: { stop: vi.fn(), resume: vi.fn(), isPaused: () => false },
    overlay: {
      root,
      redraw: (html: string) => void (root.innerHTML = html),
      focus: vi.fn(),
      refocus: vi.fn(),
      moveCursor: () => false,
    },
    ...more,
  });
  (scene as unknown as { reload(): void }).reload();
  scene.chosen = scene.teamIds[0];
  scene.render();
  return scene;
}

const press = (scene: TeamInternals, key: string, on?: string): void => {
  if (on !== undefined) {
    scene.chosen = on;
  }
  scene.onKey({ key, preventDefault: vi.fn() });
};
const written = (scene: TeamInternals): readonly string[] => scene.saveManager.load()!.raidProgress.lastBench ?? [];
const SIX = ['squirtle', 'pidgey', 'rattata', 'oddish', 'mankey', 'krabby'];

describe('one press on TEAM', () => {
  it('brings somebody along, writes it down, and sends them home to the place they left', () => {
    const scene = teamOf(['squirtle', 'pidgey', 'rattata', 'oddish'], ['squirtle']);
    const stood = scene.lawn;
    press(scene, 'Enter', 'rattata');
    expect(scene.teamIds).toEqual(['squirtle', 'rattata']);
    expect(written(scene)).toEqual(['squirtle', 'rattata']);
    // Their place is empty, and nobody has moved up into it.
    expect(scene.lawn).toEqual(stood.map((id) => (id === 'rattata' ? null : id)));
    press(scene, 'Enter', 'rattata');
    expect(scene.teamIds).toEqual(['squirtle']);
    expect(scene.lawn).toEqual(stood);
    expect(scene.chosen).toBe('rattata');
  });

  it('moves nobody on the lawn as one after another goes home to it, not even for another row', () => {
    const many = [...SIX, 'gastly', 'abra', 'machop', 'geodude', 'ponyta', 'slowpoke', 'doduo', 'seel', 'grimer', 'shellder', 'onix', 'drowzee'];
    const scene = teamOf(many, SIX);
    Object.assign(scene.overlay.root, { clientWidth: 640, clientHeight: 1600 });
    scene.render();
    const rows = new Set([scene.lawn.length]);
    for (const id of SIX.slice(1)) {
      const stood = scene.lawn;
      press(scene, 'Enter', id);
      expect(scene.teamIds).not.toContain(id);
      expect(scene.lawn.slice(0, stood.length).map((one) => (one === id ? null : one)), id).toEqual(stood);
      rows.add(scene.lawn.length);
    }
    expect(rows.size).toBeGreaterThan(1);
  });

  it('goes on to the next of them, so one press after another fills the bench, and never to somebody fainted', () => {
    const scene = teamOf([...SIX, 'gastly'], ['squirtle']);
    const game = scene.saveManager.load()!;
    game.stash.listPokemon().find(({ id }) => id === 'rattata')!.pokemon.currentHp = 0;
    scene.saveManager.save(game);
    (scene as unknown as { reload(): void }).reload();
    scene.chosen = undefined;
    scene.render();
    for (let presses = 0; presses < 5; presses += 1) {
      expect(scene.teamIds).not.toContain(scene.chosen);
      press(scene, 'Enter');
    }
    expect(scene.teamIds).toHaveLength(6);
    expect(scene.teamIds).not.toContain('rattata');
    // The bench is full: the cursor is on the last of them to come.
    expect(scene.chosen).toBe(scene.teamIds[5]);
  });

  it('keeps somebody going, whatever is pressed', () => {
    const scene = teamOf(['squirtle', 'pidgey'], ['squirtle']);
    press(scene, 'Enter', 'squirtle');
    expect(scene.teamIds).toEqual(['squirtle']);
    expect(scene.said?.line).toBe('Somebody has to go.');
  });

  it('puts one of them first on L', () => {
    const scene = teamOf(['squirtle', 'pidgey', 'rattata'], ['squirtle', 'pidgey', 'rattata']);
    press(scene, 'l', 'rattata');
    expect(written(scene)).toEqual(['rattata', 'squirtle', 'pidgey']);
  });

  it('will not take somebody who has fainted, and says who can help', () => {
    const scene = teamOf(['squirtle', 'pidgey'], ['squirtle']);
    const game = scene.saveManager.load()!;
    game.stash.listPokemon().find(({ id }) => id === 'pidgey')!.pokemon.currentHp = 0;
    scene.saveManager.save(game);
    (scene as unknown as { reload(): void }).reload();
    press(scene, 'Enter', 'pidgey');
    expect(scene.teamIds).toEqual(['squirtle']);
    expect(scene.said?.line).toContain('JOY can revive it');
  });

  it('has the cursor on whoever would not come, so what was said of them stays said', () => {
    const scene = teamOf(['squirtle', 'pidgey'], ['squirtle']);
    const { overlay } = scene as unknown as { readonly overlay: { readonly focus: ReturnType<typeof vi.fn> } };
    (scene as unknown as { dropOn(source: object, target: object): void }).dropOn({ kind: 'one', id: 'squirtle' }, { kind: 'lawn', id: 'home' });
    expect(scene.said?.id).toBe('squirtle');
    expect(overlay.focus).toHaveBeenLastCalledWith(expect.stringContaining('squirtle'));
  });
});

describe('a full bench', () => {
  const full = (): TeamInternals => teamOf([...SIX, 'gastly'], SIX);

  it('has them held up over the last of it, and one press more swaps the two', () => {
    const scene = full();
    press(scene, 'Enter', 'gastly');
    expect(scene.hand).toEqual({ kind: 'one', id: 'gastly' });
    expect(scene.chosen).toBe('krabby');
    expect(scene.teamIds).toEqual(SIX);
    press(scene, 'Enter');
    expect(written(scene)).toEqual([...SIX.slice(0, 5), 'gastly']);
    expect(scene.lawn).toContain('krabby');
  });

  it('puts them down again on ESC, and stays open', () => {
    const scene = full();
    press(scene, 'Enter', 'gastly');
    press(scene, 'Escape');
    expect(scene.hand).toBeUndefined();
    expect(scene.chosen).toBe('gastly');
    expect(scene.teamIds).toEqual(SIX);
  });

  it('swaps in whoever a mouse lets go over one of them', () => {
    const scene = full();
    expect(scene.dropAnswer({ kind: 'one', id: 'gastly' }, { kind: 'seat', id: '1' })).toEqual({ ok: true });
    scene.dropOn({ kind: 'one', id: 'gastly' }, { kind: 'seat', id: '1' });
    expect(written(scene)).toEqual(['squirtle', 'gastly', 'rattata', 'oddish', 'mankey', 'krabby']);
  });
});

describe('carried by a mouse', () => {
  it('stands them where they are let go, the others moved along', () => {
    const scene = teamOf(['squirtle', 'pidgey', 'rattata', 'oddish'], ['squirtle', 'pidgey', 'rattata']);
    scene.dropOn({ kind: 'one', id: 'rattata' }, { kind: 'seat', id: '0' });
    expect(written(scene)).toEqual(['rattata', 'squirtle', 'pidgey']);
    scene.dropOn({ kind: 'one', id: 'oddish' }, { kind: 'seat', id: '1' });
    expect(written(scene)).toEqual(['rattata', 'oddish', 'squirtle', 'pidgey']);
    scene.dropOn({ kind: 'one', id: 'squirtle' }, { kind: 'lawn', id: 'all' });
    expect(written(scene)).toEqual(['rattata', 'oddish', 'pidgey']);
  });

  it('does nothing on their own place, or from the lawn to the lawn', () => {
    const scene = teamOf(['squirtle', 'pidgey', 'rattata'], ['squirtle', 'pidgey']);
    expect(scene.dropAnswer({ kind: 'one', id: 'squirtle' }, { kind: 'seat', id: '0' })).toBeNull();
    expect(scene.dropAnswer({ kind: 'one', id: 'rattata' }, { kind: 'lawn', id: 'all' })).toBeNull();
  });
});

// Two windows on one game, 22 Dec 2026: this screen left open while the other
// one went out with the partner. The raid was safe, but ENTER on the partner
// said "Somebody has to go", which is not why it would not move.
describe('TEAM left open while another window goes on a raid', () => {
  it('says the partner is out on it, and leaves the raid in the save', () => {
    // As much when nobody else was coming, who could not have stayed home either.
    const lone = teamOf(['squirtle', 'pidgey'], ['squirtle']);
    lone.saveManager.recordRaidInFlight(createRaidInFlight('greystone-vale', [], [], undefined, ['squirtle']));
    press(lone, 'Enter', 'squirtle');
    expect(lone.said?.line).toContain('out on a raid');

    const scene = teamOf(['squirtle', 'pidgey'], ['squirtle', 'pidgey']);
    expect(scene.saveManager.recordRaidInFlight(createRaidInFlight('greystone-vale', [], [], undefined, ['squirtle']))).toBe(true);
    const raid = scene.saveManager.raidInFlightId();
    press(scene, 'Enter', 'squirtle');
    expect(scene.said?.line).toBe('SQUIRTLE is out on a raid in your other window. Finish it there first.');
    expect(scene.saveManager.raidInFlightId()).toBe(raid);
  });
});

describe('something out of the bag to give', () => {
  it('goes to whoever is pressed, and comes back to the chest', () => {
    const scene = teamOf(['squirtle', 'pidgey'], ['squirtle'], { hand: { kind: 'gift', itemId: 'leftovers' } });
    press(scene, 'Enter', 'pidgey');
    expect(scene.hand).toBeUndefined();
    const held = (): string | null => scene.saveManager.load()!.stash.listPokemon().find(({ id }) => id === 'pidgey')!.pokemon.heldItemId;
    expect(held()).toBe('leftovers');
    scene.takeBack('pidgey');
    expect(held()).toBeNull();
    expect(scene.said?.line).toBe('LEFTOVERS is back in the chest.');
  });

  it('goes back to BAG on ESC', () => {
    const toBag = vi.fn();
    const scene = teamOf(['squirtle'], ['squirtle'], { hand: { kind: 'gift', itemId: 'leftovers' }, toBag });
    press(scene, 'Escape');
    expect(toBag).toHaveBeenCalledOnce();
  });
});

describe('the way on from TEAM', () => {
  it('is B for BAG and H for RESCUE, and H is nothing where RESCUE cannot be gone to', () => {
    const [toBag, toRescue] = [vi.fn(), vi.fn()];
    const scene = teamOf(['squirtle'], ['squirtle'], { toBag, toRescue });
    press(scene, 'h');
    expect(toRescue).toHaveBeenCalledOnce();
    press(scene, 'b');
    expect(toBag).toHaveBeenCalledOnce();
    const yard = teamOf(['squirtle'], ['squirtle'], { toBag });
    press(yard, 'h');
    expect((yard as unknown as { scene: { stop: ReturnType<typeof vi.fn> } }).scene.stop).not.toHaveBeenCalled();
  });
});

describe('the garden', () => {
  it('is chosen only at THE CHEST at home', () => {
    const away = teamOf(['squirtle', 'pidgey'], ['squirtle']);
    const was = away.gardenIds;
    press(away, 'g', 'pidgey');
    expect(away.gardenIds).toEqual(was);
    const home = teamOf(['squirtle', 'pidgey'], ['squirtle'], { atHome: true });
    press(home, 'g', 'pidgey');
    expect(home.gardenIds.includes('pidgey')).toBe(!was.includes('pidgey'));
  });
});

describe('a closer look', () => {
  it('is E, turns along everybody with the arrows, and is left before the screen is', () => {
    const scene = teamOf(['squirtle', 'pidgey', 'rattata'], ['squirtle', 'pidgey'], {});
    Object.assign(scene.overlay.root, { querySelector: (selector: string) => (selector === '.kit-room' ? { insertAdjacentHTML: () => undefined } : null) });
    press(scene, 'e', 'squirtle');
    expect(scene.looking).toBe(true);
    press(scene, 'ArrowRight');
    expect(scene.chosen).toBe('pidgey');
    press(scene, 'Escape');
    expect(scene.looking).toBe(false);
    expect((scene as unknown as { scene: { stop: ReturnType<typeof vi.fn> } }).scene.stop).not.toHaveBeenCalled();
  });
});
