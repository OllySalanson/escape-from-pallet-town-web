import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Scale: { Events: { RESIZE: 'resize' } },
  },
}));

import { audioManager } from '../audio/AudioManager';
import { FILM_ARMING_MS } from '../film/film';
import { SHIP_REEL } from '../film/shipReel';
import { FilmScene } from './FilmScene';

type Listener = (event?: unknown) => void;

/** The player, stood up on a stage of this size with a sheet for every picture. */
function showing(width = 320, height = 240) {
  const heard = new Map<string, Listener>();
  const ear = { on: (event: string, listener: Listener) => heard.set(event, listener), off: (event: string) => heard.delete(event) };
  const then = vi.fn();
  const stop = vi.fn();
  const image = { setOrigin: () => image, destroy: vi.fn() };
  const made: { width: number; height: number }[] = [];
  const textures = {
    exists: () => true,
    remove: vi.fn(),
    get: () => ({ getSourceImage: () => ({ width: 16, height: 16 }) }),
    createCanvas: (_key: string, w: number, h: number) => {
      made.push({ width: w, height: h });
      return { context: { putImageData: vi.fn() }, refresh: vi.fn() };
    },
  };
  const scale = { width, height, on: ear.on, off: ear.off };
  const scene = new FilmScene();
  const loop = { rawDelta: 0 };
  /** One frame, `ms` after the last. */
  const frame = (ms: number) => {
    loop.rawDelta = ms;
    scene.update();
  };
  Object.assign(scene, {
    game: { loop },
    cameras: { main: { setBackgroundColor: () => undefined } },
    input: { ...ear, keyboard: ear },
    events: { once: ear.on },
    scale,
    textures,
    add: { image: () => image },
    scene: { isActive: () => true, stop },
  });
  scene.init({ film: 'ship', then });
  scene.create();
  return { scene, frame, then, stop, heard, made, scale, press: (key: string, repeat = false) => heard.get('keydown')!({ key, repeat }) };
}

describe('the film player', () => {
  const sounded: string[] = [];

  beforeEach(() => {
    sounded.length = 0;
    vi.stubGlobal('ImageData', class {});
    vi.stubGlobal('document', {
      createElement: () => ({ width: 0, height: 0, getContext: () => ({ drawImage: () => undefined, getImageData: (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) }),
    });
    vi.spyOn(audioManager, 'play').mockImplementation(((name: string) => {
      sounded.push(name);
    }) as never);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('plays a film to its end, sounds and all, and goes on once', () => {
    const { frame, then, stop } = showing();
    for (let ms = 0; ms <= SHIP_REEL.lengthMs + 200; ms += 100) {
      frame(100);
    }
    expect(sounded).toEqual(SHIP_REEL.sounds.map(({ effect }) => effect));
    expect(then).toHaveBeenCalledTimes(1);
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('goes on the moment any key is pressed, and not for the press that started it, a held key, F or N', () => {
    const mute = vi.spyOn(audioManager, 'toggleMute').mockImplementation((() => undefined) as never);
    const { frame, then, press } = showing();
    press('Enter');
    frame(FILM_ARMING_MS - 10);
    frame(20);
    press('Enter', true);
    press('f');
    press('n');
    expect(then).not.toHaveBeenCalled();
    expect(mute, 'N is the sound on every screen').toHaveBeenCalledTimes(1);
    press('q');
    press('q');
    frame(16);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('goes on at a tap', () => {
    const { frame, then, heard } = showing();
    frame(FILM_ARMING_MS - 10);
    frame(20);
    heard.get('pointerdown')!();
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('is got ready again for a stage that changes size, and carries on from where it was', () => {
    const { scene, frame, heard, made, scale } = showing();
    // A tab left for a minute is one long frame: the film goes on from where it was.
    frame(60_000);
    Object.assign(scale, { width: 360, height: 464 });
    heard.get('resize')!();
    frame(100);
    expect(made).toEqual([{ width: 320, height: 240 }, { width: 360, height: 464 }]);
    expect(scene.describeForTest()).toMatchObject({ busy: 'film', film: 'ship', ms: 350 });
  });
});
