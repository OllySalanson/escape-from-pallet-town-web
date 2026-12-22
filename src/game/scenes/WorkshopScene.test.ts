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
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn() } }));

import { Stash } from '../stash';
import { WorkshopScene, type WorkshopSceneData } from './WorkshopScene';

interface WorkshopInternals {
  chosen: string;
  init(data: WorkshopSceneData): void;
  render(): void;
  onKey(event: Partial<KeyboardEvent>): void;
  readonly scene: { readonly stop: ReturnType<typeof vi.fn>; readonly resume: ReturnType<typeof vi.fn> };
}

/** His workshop open on a save with these parts to spare, and these machines standing. */
function workshopWith(stock: Readonly<Record<string, number>> = {}, built: readonly string[] = [], build?: string) {
  const stash = new Stash();
  Object.entries(stock).forEach(([itemId, count]) => stash.addItem(itemId, count));
  const places = vi.fn();
  const scene = Object.create(WorkshopScene.prototype) as WorkshopInternals;
  const root = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  Object.assign(scene as unknown as Record<string, unknown>, {
    events: { on: vi.fn(), once: vi.fn(), off: vi.fn() },
    textures: { exists: () => false },
    scene: { stop: vi.fn(), resume: vi.fn(), isPaused: () => true },
  });
  scene.init({ pausedBase: true, game: () => ({ stash, built }), you: 'you', places, ...(build === undefined ? {} : { build }) });
  Object.assign(scene as unknown as Record<string, unknown>, {
    overlay: { root, redraw: (html: string) => void (root.innerHTML = html), refocus: vi.fn(), moveCursor: () => false },
  });
  scene.render();
  return { scene, stash, places };
}
const press = (scene: WorkshopInternals, key: string): void => scene.onKey({ key, preventDefault: vi.fn() });

describe("BROCK'S WORKSHOP", () => {
  it('opens on the machine it was asked for, else on the next he would build', () => {
    expect(workshopWith({ 'radio-valve': 2 }).scene.chosen).toBe('radio-mast');
    expect(workshopWith({ 'radio-valve': 2 }, [], 'quarantine-ward').scene.chosen).toBe('quarantine-ward');
    expect(workshopWith({}, [], 'a machine there is not').scene.chosen).toBe('secure-locker-1');
  });

  it('goes out into the yard with one there are the parts for, and spends nothing itself', () => {
    const { scene, stash, places } = workshopWith({ 'parts-crate': 4 });
    press(scene, 'Enter');
    expect(places).toHaveBeenCalledExactlyOnceWith({ upgradeId: 'secure-locker-1', mode: 'build' });
    expect(stash.itemCount('parts-crate')).toBe(4);
    expect(scene.scene.stop).toHaveBeenCalledOnce();
    expect(scene.scene.resume).toHaveBeenCalledWith('base');
  });

  it('moves one that stands', () => {
    const { scene, places } = workshopWith({}, ['beacon'], 'beacon');
    press(scene, ' ');
    expect(places).toHaveBeenCalledExactlyOnceWith({ upgradeId: 'beacon', mode: 'move' });
  });

  it('goes nowhere with one short of a part, one that waits on another, or one with nowhere else to stand', () => {
    for (const [stock, built, build] of [[{ 'parts-crate': 3 }, [], 'secure-locker-1'], [{ 'parts-crate': 9, 'mooring-rope': 9 }, [], 'secure-locker-2'], [{}, ['quarantine-ward'], 'quarantine-ward']] as const) {
      const { scene, places } = workshopWith(stock, built, build);
      press(scene, 'Enter');
      expect(places, build).not.toHaveBeenCalled();
      expect(scene.scene.stop, build).not.toHaveBeenCalled();
    }
  });

  it('asks the save again at the press: parts another window has spent since are not there to build with', () => {
    const { scene, stash, places } = workshopWith({ 'parts-crate': 4 });
    stash.removeItem('parts-crate', 4);
    press(scene, 'Enter');
    expect(places).not.toHaveBeenCalled();
  });

  it('closes on ESC, back into his room', () => {
    const { scene, places } = workshopWith({ 'parts-crate': 4 });
    press(scene, 'Escape');
    expect(places).not.toHaveBeenCalled();
    expect(scene.scene.resume).toHaveBeenCalledWith('base');
  });
});
