import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update', RESUME: 'resume' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));
vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn() } }));
vi.mock('../look/lookTexture', async (original) => ({ ...(await original<object>()), lookTexture: () => 'them' }));

import { STANDS_BY_ITSELF_MS } from '../base/fixturePlacing';
import { BROCK_HOME } from '../base/oakEscort';
import { roomNamed } from '../base/rooms';
import { Stash } from '../stash';
import { BaseScene } from './BaseScene';
import type { WorkshopSceneData } from './WorkshopScene';

/** Stood in BROCK's room, with his workshop opened over it. */
function inHisRoom(build?: string, { built = ['beacon'], shown = true, crate = false }: { readonly built?: readonly string[]; readonly shown?: boolean; readonly crate?: boolean } = {}) {
  const game = { stash: new Stash(), raidProgress: { workshopUpgrades: built } };
  const resumed: (() => void)[] = [];
  const launched: { readonly key: string; readonly data: WorkshopSceneData }[] = [];
  const [pause, goTo, favour, openHub] = [vi.fn(), vi.fn(), vi.fn(), vi.fn()];
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    leaving: false,
    savedGame: game,
    saveManager: { workshopHasBeenShown: () => !shown, openBrocksCrate: () => crate, load: () => game },
    place: { room: { room: roomNamed(BROCK_HOME) } },
    player: { stop: vi.fn() },
    showHint: vi.fn(),
    wornHonours: () => [],
    events: { once: (_event: string, then: () => void) => resumed.push(then) },
    input: { keyboard: { resetKeys: vi.fn() } },
    spentPresses: { spendHeld: vi.fn() },
    directionKeys: () => [],
    scene: { pause, launch: (key: string, data: WorkshopSceneData) => launched.push({ key, data }) },
    goTo,
    openHub,
    favourOwedIn: () => favour,
  });
  (scene.openWorkshop as (build?: string) => void).call(scene, build);
  return { data: launched[0].data, key: launched[0].key, pause, goTo, favour, openHub, closes: () => resumed.splice(0).forEach((then) => then()), scene };
}

describe("BROCK'S WORKSHOP, over his room", () => {
  it('waits under it, and is told what has been built already', () => {
    const { key, data, pause, openHub } = inHisRoom('radio-mast');
    expect(key).toBe('workshop');
    expect(pause).toHaveBeenCalledOnce();
    expect(openHub).not.toHaveBeenCalled();
    expect(data).toMatchObject({ pausedBase: true, build: 'radio-mast', you: 'them' });
    expect(data.game().built).toEqual(['beacon']);
  });

  it('knows the first time anybody sees it, unless something of his stands already', () => {
    expect(inHisRoom('secure-locker-1', { built: [], shown: false }).data.firstTime).toBe(true);
    expect(inHisRoom('secure-locker-1', { built: [], shown: true }).data.firstTime).toBeUndefined();
    expect(inHisRoom('radio-mast', { built: ['beacon'], shown: false }).data.firstTime).toBeUndefined();
  });

  it('closed, lets him say what he has to, and nobody is moved', () => {
    const { closes, favour, goTo } = inHisRoom();
    expect(favour).not.toHaveBeenCalled();
    closes();
    expect(favour).toHaveBeenCalledOnce();
    expect(goTo).not.toHaveBeenCalled();
  });

  it('closed by BUILD, goes out into the yard with the machine', () => {
    const { data, closes, favour, goTo } = inHisRoom();
    data.places({ upgradeId: 'radio-mast', mode: 'build' });
    closes();
    expect(goTo).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ placing: { upgradeId: 'radio-mast', mode: 'build' } }), 'interiorLeave');
    expect(favour).not.toHaveBeenCalled();
  });

  it('is come back to from the yard without putting it down, on the same machine', () => {
    const { scene, goTo } = inHisRoom();
    Object.assign(scene, { placing: { upgradeId: 'radio-mast' } });
    (scene.leavePlacing as () => void).call(scene);
    expect(goTo).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ room: BROCK_HOME, build: 'radio-mast' }), 'interiorEnter');
  });

  it('opens on the machine in his crate when it is this that opens it', () => {
    expect(inHisRoom('radio-mast', { built: [], shown: false, crate: true }).data.build).toBe('secure-locker-1');
  });

  it('closed by BUILD on the first of all, takes it out to go in by itself: one press built it', () => {
    const { data, closes, goTo } = inHisRoom('secure-locker-1', { built: [] });
    data.places({ upgradeId: 'secure-locker-1', mode: 'build' });
    closes();
    expect(goTo).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ placing: { upgradeId: 'secure-locker-1', mode: 'build', byItself: true } }), 'interiorLeave');

    const later = inHisRoom('secure-locker-1', { built: ['beacon'] });
    later.data.places({ upgradeId: 'secure-locker-1', mode: 'build' });
    later.closes();
    expect(later.goTo).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ placing: { upgradeId: 'secure-locker-1', mode: 'build' } }), 'interiorLeave');
  });
});

describe('the first machine, going in by itself', () => {
  /** Out in the yard with RESCUE I to go in by itself, and nothing pressed until `presses` says so. */
  const inTheYard = () => {
    const [buildWorkshopUpgrade, goTo, listens, hints] = [vi.fn(() => ({ ok: true, saved: true })), vi.fn(), vi.fn(), vi.fn()];
    const game = { raidProgress: { workshopUpgrades: [], defeatedBosses: [] } };
    const later: { readonly ms: number; readonly then: () => void }[] = [];
    let press: 'ok' | 'back' | null = null;
    const back = {};
    const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
    Object.assign(scene, {
      leaving: false,
      placing: null,
      savedGame: game,
      saveManager: { buildWorkshopUpgrade, load: () => game },
      player: { stop: vi.fn() },
      cameras: { main: { stopFollow: vi.fn() } },
      time: { delayedCall: (ms: number, then: () => void) => later.push({ ms, then }) },
      controls: { back },
      keyPresses: { justPressed: (key: unknown) => press === 'back' && key === back },
      isInteractionPressed: () => press === 'ok',
      showPlacing: vi.fn(),
      showHint: hints,
      listenToPlacingPointer: listens,
      goTo: (data: unknown, sound: string) => {
        scene.leaving = true;
        goTo(data, sound);
      },
    });
    (scene.beginPlacing as (ask: unknown) => void).call(scene, { upgradeId: 'secure-locker-1', mode: 'build', byItself: true });
    return {
      buildWorkshopUpgrade,
      goTo,
      listens,
      presses: (key: 'ok' | 'back') => {
        press = key;
        (scene.handlePlacingInput as () => void).call(scene);
        press = null;
      },
      waits: () => later.filter(({ ms }) => ms === STANDS_BY_ITSELF_MS).forEach(({ then }) => then()),
    };
  };
  const stands = expect.objectContaining({ said: [expect.stringContaining('RESCUE I stands')], putDown: true }) as unknown;

  it('is seen where it will stand, and then stands there with nothing more pressed', () => {
    const { buildWorkshopUpgrade, goTo, listens, waits } = inTheYard();
    expect(listens, 'nothing to drag').not.toHaveBeenCalled();
    expect(buildWorkshopUpgrade).not.toHaveBeenCalled();
    waits();
    expect(buildWorkshopUpgrade).toHaveBeenCalledExactlyOnceWith('secure-locker-1', 0);
    expect(goTo).toHaveBeenCalledExactlyOnceWith(stands, 'confirm');
  });

  it('is there at once for an OK, and only once', () => {
    const { buildWorkshopUpgrade, goTo, presses, waits } = inTheYard();
    presses('ok');
    waits();
    expect(buildWorkshopUpgrade).toHaveBeenCalledOnce();
    expect(goTo).toHaveBeenCalledExactlyOnceWith(stands, 'confirm');
  });

  it('is taken back in by BACK, with its parts', () => {
    const { buildWorkshopUpgrade, goTo, presses, waits } = inTheYard();
    presses('back');
    waits();
    expect(buildWorkshopUpgrade).not.toHaveBeenCalled();
    expect(goTo).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ room: BROCK_HOME, build: 'secure-locker-1' }), 'interiorEnter');
  });
});
