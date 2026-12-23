import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn(), isMuted: false, toggleMute: vi.fn() } }));

const { openControlsScreen } = await import('./ControlsScene');

describe('HELP and SETTINGS', () => {
  afterEach(() => void vi.unstubAllGlobals());

  /** The game with these scenes in it, as opening a screen over it sees it. */
  const gameOf = (scenes: readonly { readonly key: string; readonly how: 'active' | 'paused' | 'asleep'; readonly hereWithYou?: () => object; readonly touchShortcuts?: () => object[] }[]) => {
    const run = vi.fn();
    const made = scenes.map(({ key, how, hereWithYou, touchShortcuts }) => ({ sys: { settings: { key }, isActive: () => how === 'active', isPaused: () => how === 'paused' }, ...(hereWithYou ? { hereWithYou } : {}), ...(touchShortcuts ? { touchShortcuts } : {}) }));
    const manager = {
      isActive: (key: string) => scenes.some((scene) => scene.key === key && scene.how === 'active'),
      isPaused: () => false,
      getScene: () => ({}),
      getScenes: (active: boolean) => (active ? made.filter((scene) => scene.sys.isActive()) : made),
      pause: vi.fn(),
      resume: vi.fn(),
      run,
    };
    return { game: { scene: manager } as unknown as Parameters<typeof openControlsScreen>[0], run };
  };

  it('are stood where the player is, though the pack is open over them, with whoever is there', () => {
    vi.stubGlobal('document', { activeElement: null });
    const place = { player: 'character', partner: 'partner-charmander' };
    const { game, run } = gameOf([{ key: 'base', how: 'asleep', hereWithYou: () => ({ player: 'nobody' }) }, { key: 'world', how: 'paused', hereWithYou: () => place }, { key: 'bag', how: 'active' }]);
    openControlsScreen(game, 'settings');
    expect(run).toHaveBeenCalledWith('controls', expect.objectContaining({ view: 'settings', place }));
  });

  it('open where the player is nowhere', () => {
    vi.stubGlobal('document', { activeElement: null });
    const { game, run } = gameOf([{ key: 'mapmaker', how: 'active' }]);
    openControlsScreen(game, 'settings');
    expect(run).toHaveBeenLastCalledWith('controls', expect.objectContaining({ place: {}, keys: [] }));
  });

  it('are told the keys of the screen they are opened over, and none of what is under a shop', () => {
    vi.stubGlobal('document', { activeElement: null });
    const keys = [{ code: 'KeyB', label: 'BAG' }];
    const yard = gameOf([{ key: 'base', how: 'active', touchShortcuts: () => keys }]);
    openControlsScreen(yard.game, 'help');
    expect(yard.run).toHaveBeenLastCalledWith('controls', expect.objectContaining({ view: 'help', keys }));
    const shop = gameOf([{ key: 'base', how: 'active', touchShortcuts: () => keys }, { key: 'trader', how: 'active' }]);
    openControlsScreen(shop.game, 'help');
    expect(shop.run).toHaveBeenLastCalledWith('controls', expect.objectContaining({ keys: [] }));
  });
});
