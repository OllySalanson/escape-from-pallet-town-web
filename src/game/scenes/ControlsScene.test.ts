import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Scene: class {}, Scenes: { Events: {} } } }));
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn(), isMuted: false, toggleMute: vi.fn() } }));

const { helpBody, openControlsScreen } = await import('./ControlsScene');
const { KEY_GUIDE } = await import('../input/keyGuide');
const { RAID_KEY_LETTERS, POKEDEX_KEY, MUTE_KEY, FEEDBACK_KEY } = await import('../input/keyBindings');

describe('HELP', () => {
  it('is one pane that is read on with the arrows where a window is too short for every card', () => {
    // 800x600: four cards cut through their rows, the last keys of each out of reach.
    const body = helpBody();
    expect(body).toMatch(/^<main class="px-body cs-help-layout"><div class="px-scroll cs-help" data-reads>/);
    expect(body.match(/class="px-window cs-group"/g)?.length).toBeGreaterThanOrEqual(4);
  });

  it('shows every key the game answers, a card for each place it works', () => {
    const body = helpBody();
    for (const group of KEY_GUIDE) {
      expect(body).toContain(group.title);
      for (const key of group.keys) {
        expect(body).toContain(key.does);
      }
    }
  });

  it('teaches the keys the game binds, read from the tables it binds them from', () => {
    const keys = KEY_GUIDE.flatMap((group) => group.keys.map((key) => key.keys));
    for (const letter of [...Object.values(RAID_KEY_LETTERS), POKEDEX_KEY, MUTE_KEY, FEEDBACK_KEY]) {
      expect(keys).toContain(letter);
    }
  });
});

describe('SETTINGS', () => {
  afterEach(() => void vi.unstubAllGlobals());

  /** The game with these scenes in it, as opening a screen over it sees it. */
  const gameOf = (scenes: readonly { readonly key: string; readonly how: 'active' | 'paused' | 'asleep'; readonly hereWithYou?: () => object }[]) => {
    const run = vi.fn();
    const made = scenes.map(({ key, how, hereWithYou }) => ({ sys: { settings: { key }, isActive: () => how === 'active', isPaused: () => how === 'paused' }, ...(hereWithYou ? { hereWithYou } : {}) }));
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

  it('is stood where the player is, though the pack is open over them, with whoever is there', () => {
    vi.stubGlobal('document', { activeElement: null });
    const place = { player: 'character', partner: 'partner-charmander' };
    const { game, run } = gameOf([{ key: 'base', how: 'asleep', hereWithYou: () => ({ player: 'nobody' }) }, { key: 'world', how: 'paused', hereWithYou: () => place }, { key: 'bag', how: 'active' }]);
    openControlsScreen(game, 'settings');
    expect(run).toHaveBeenCalledWith('controls', expect.objectContaining({ view: 'settings', place }));
  });

  it('opens where the player is nowhere, and HELP asks nobody', () => {
    vi.stubGlobal('document', { activeElement: null });
    const { game, run } = gameOf([{ key: 'mapmaker', how: 'active' }]);
    openControlsScreen(game, 'settings');
    expect(run).toHaveBeenLastCalledWith('controls', expect.objectContaining({ place: {} }));
    const asked = vi.fn(() => ({}));
    const other = gameOf([{ key: 'base', how: 'active', hereWithYou: asked }]);
    openControlsScreen(other.game, 'help');
    expect(asked).not.toHaveBeenCalled();
  });
});
