import { describe, expect, it, vi } from 'vitest';

vi.stubGlobal('requestAnimationFrame', () => 0);
vi.stubGlobal('CSS', { escape: (value: string) => value });
vi.stubGlobal('HTMLElement', class {});

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy', PAUSE: 'pause', RESUME: 'resume' } },
    BlendModes: {},
    Math: {},
  },
}));

vi.mock('../base/arenaView', () => ({ FLAME_TEXTURE: 'arena-flame', FLAME_FRAME_COUNT: 6 }));
vi.mock('../audio/AudioManager', () => ({
  audioManager: { play: vi.fn(), loadCries: () => Promise.resolve() },
}));

import { rescueShown, THE_BAG } from '../base/rescueShown';
import { DeploymentFlow } from '../hub/deploymentFlow';
import { getSpeciesById, Pokemon } from '../pokemon';
import { Stash } from '../stash';
import { KitRoomStage } from '../ui/kitRoomStage';
import { RescueScene } from './RescueScene';

interface RescueInternals {
  chosen: string;
  onKey(event: Partial<KeyboardEvent>): void;
  render(): void;
  dropAnswer(source: { kind: string; id: string }, target: { kind: string; id: string }): { ok: boolean } | null;
  readonly scene: { readonly stop: ReturnType<typeof vi.fn>; readonly resume: ReturnType<typeof vi.fn> };
}

/** RESCUE with these going, the first of them the partner. */
function rescueOf(...team: readonly string[]): { scene: RescueInternals; flow: DeploymentFlow; keeps: ReturnType<typeof vi.fn>; openTeam: ReturnType<typeof vi.fn>; openBag: ReturnType<typeof vi.fn> } {
  const stash = new Stash();
  team.forEach((species, index) => stash.addPokemon(new Pokemon(getSpeciesById(species)!, species === 'pidgeotto' ? 20 : 9 - index), species));
  stash.adoptPartner(team[0]);
  stash.addItem('potion', 3);
  const flow = new DeploymentFlow(stash);
  team.filter((id) => !flow.includesPokemon(id)).forEach((id) => flow.togglePokemon(id));
  const scene = Object.create(RescueScene.prototype) as RescueInternals;
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  const [keeps, openTeam, openBag] = [vi.fn(), vi.fn(), vi.fn()];
  Object.assign(scene as unknown as Record<string, unknown>, {
    asked: { pausedBase: true, flow, you: { texture: 'you', headTop: 5 }, floor: () => null, sky: 'day', keeps, openTeam, openBag },
    pausedBase: true,
    stage: new KitRoomStage(),
    roomFor: '',
    chosen: '',
    landing: new Set(),
    textures: { exists: () => false },
    scene: { stop: vi.fn(), resume: vi.fn(), isPaused: () => true },
    overlay: { root, redraw: (html: string) => void (root.innerHTML = html), focus: vi.fn(), refocus: vi.fn(), moveCursor: () => false },
  });
  scene.render();
  return { scene, flow, keeps, openTeam, openBag };
}

const press = (scene: RescueInternals, key: string, on?: string): void => {
  if (on !== undefined) {
    scene.chosen = on;
  }
  scene.onKey({ key, preventDefault: vi.fn() });
};
const riding = (flow: DeploymentFlow): string | undefined => rescueShown(flow).friends.find(({ rides }) => rides)?.id;

describe('one press on RESCUE', () => {
  it('puts a friend up in place of whoever was there, and has it written down', () => {
    const { scene, flow, keeps } = rescueOf('squirtle', 'pidgey', 'meowth');
    expect(riding(flow)).toBe('pidgey');
    press(scene, 'Enter', 'meowth');
    expect(riding(flow)).toBe('meowth');
    expect(keeps).toHaveBeenCalledOnce();
    expect(scene.chosen).toBe('meowth');
  });

  it('brings them down again, and keeps what heals in the bag instead', () => {
    const { scene, flow } = rescueOf('squirtle', 'pidgey');
    press(scene, ' ', 'pidgey');
    expect(riding(flow)).toBeUndefined();
    expect(rescueShown(flow).bag.safe).not.toEqual([]);
    press(scene, ' ', 'pidgey');
    press(scene, 'Enter', THE_BAG);
    expect(riding(flow)).toBeUndefined();
  });

  it('changes and writes nothing for the partner, or somebody too big', () => {
    const { scene, flow, keeps } = rescueOf('squirtle', 'pidgey', 'pidgeotto');
    press(scene, 'Enter', 'squirtle');
    press(scene, 'Enter', 'pidgeotto');
    expect(riding(flow)).toBe('pidgey');
    expect(keeps).not.toHaveBeenCalled();
  });
});

describe('carried by a mouse at RESCUE', () => {
  it('goes up on to the cap and down on to the floor, and the partner is not carried', () => {
    const { scene } = rescueOf('squirtle', 'pidgey', 'meowth');
    const cap = { kind: 'cap', id: 'all' };
    const floor = { kind: 'floor', id: 'all' };
    expect(scene.dropAnswer({ kind: 'one', id: 'meowth' }, cap)).toEqual({ ok: true });
    expect(scene.dropAnswer({ kind: 'one', id: 'meowth' }, floor)).toBeNull();
    expect(scene.dropAnswer({ kind: 'one', id: 'pidgey' }, floor)).toEqual({ ok: true });
    expect(scene.dropAnswer({ kind: 'one', id: 'pidgey' }, cap)).toBeNull();
    expect(scene.dropAnswer({ kind: 'one', id: 'squirtle' }, cap)).toBeNull();
  });
});

describe('the way out of RESCUE', () => {
  it('is ESC or the key its board has, back to the hall', () => {
    for (const key of ['Escape', 'h']) {
      const { scene } = rescueOf('squirtle', 'pidgey');
      press(scene, key);
      expect(scene.scene.stop, key).toHaveBeenCalledOnce();
      expect(scene.scene.resume, key).toHaveBeenCalledWith('base');
    }
  });

  it('is P for TEAM and B for BAG', () => {
    const { scene, openTeam, openBag } = rescueOf('squirtle', 'pidgey');
    press(scene, 'p');
    expect(openTeam).toHaveBeenCalledOnce();
    press(scene, 'b');
    expect(openBag).toHaveBeenCalledOnce();
  });
});
