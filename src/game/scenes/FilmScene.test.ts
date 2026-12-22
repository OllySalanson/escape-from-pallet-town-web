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
import { ROBBERY } from '../film/robbery';
import { FilmScene } from './FilmScene';

type Listener = (event?: unknown) => void;

/** The player, stood up on a stage of this size with a sheet for every picture. */
function showing(width = 320, height = 240, arrived = true) {
  const heard = new Map<string, Listener>();
  const ear = { on: (event: string, listener: Listener) => heard.set(event, listener), off: (event: string) => heard.delete(event) };
  const then = vi.fn();
  const image = { setOrigin: () => image, destroy: vi.fn() };
  const made: { width: number; height: number }[] = [];
  const textures = {
    exists: () => arrived,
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
  });
  scene.init({ film: 'robbery', then });
  scene.create();
  /** So much of the film gone by, a frame at a time. */
  const run = (ms: number) => {
    for (let left = ms; left > 0; left -= 20) {
      frame(Math.min(20, left));
    }
  };
  return { scene, frame, run, then, heard, made, scale, press: (key: string, repeat = false) => heard.get('keydown')!({ key, repeat }) };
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
    const { scene, frame, then } = showing();
    for (let ms = 0; ms <= ROBBERY.lengthMs + 200; ms += 100) {
      frame(100);
    }
    expect(sounded).toEqual(ROBBERY.sounds.map(({ effect }) => effect));
    expect(then).toHaveBeenCalledTimes(1);
    expect(then, 'handed the scene, to go on from').toHaveBeenCalledWith(scene);
  });

  // One that opens on a blow had the blow go by unseen on a phone, behind the half second it took to get ready.
  it('starts from its first moment, however long it took to get ready', () => {
    const { scene, frame } = showing();
    frame(700);
    frame(700);
    expect(scene.describeForTest().ms).toBeLessThanOrEqual(40);
    frame(200);
    expect(scene.describeForTest().ms, 'and by the clock from then on').toBeGreaterThanOrEqual(200);
  });

  it('is left out, and the game goes on at once, when a picture it needs has not come', () => {
    const { frame, then } = showing(320, 240, false);
    expect(then).toHaveBeenCalledTimes(1);
    frame(100);
    expect(then).toHaveBeenCalledTimes(1);
    expect(sounded).toEqual([]);
  });

  it('goes on the moment any key is pressed, and not for the press that started it, a held key, F or N', () => {
    const mute = vi.spyOn(audioManager, 'toggleMute').mockImplementation((() => undefined) as never);
    const { frame, run, then, press } = showing();
    press('Enter');
    run(FILM_ARMING_MS);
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
    const { run, then, heard } = showing();
    run(FILM_ARMING_MS);
    heard.get('pointerdown')!();
    expect(then).toHaveBeenCalledTimes(1);
  });

  // A double click on NEW GAME lost the robbery for good (22 Dec 2026). The
  // first press is the title's, and lands here too when the film is quick to
  // open. A mouse and a finger are both a pointer going down; the real ones are
  // `tools/film/doublePress.mjs`'s.
  it.each([80, 200, 500].flatMap((gap) => (['a mouse or a finger', 'SPACE'] as const).map((by) => [by, gap] as const)))(
    'is still showing after %s pressed twice, %ims apart, and one press at two seconds skips it',
    (by, gap) => {
      const { run, then, heard, press } = showing();
      const down = () => (by === 'SPACE' ? press(' ') : heard.get('pointerdown')!());
      down();
      run(gap);
      down();
      run(1_900 - gap);
      expect(then).not.toHaveBeenCalled();
      run(100);
      down();
      expect(then).toHaveBeenCalledTimes(1);
    },
  );

  it('says SKIP from the moment a press will skip it, and not before', () => {
    const { scene, run } = showing();
    const drawn = vi.spyOn(scene as unknown as { drawSkip(): void }, 'drawSkip');
    run(FILM_ARMING_MS - 20);
    expect(drawn).not.toHaveBeenCalled();
    expect(scene.describeForTest()).toMatchObject({ skippable: false });
    run(20);
    expect(drawn).toHaveBeenCalledTimes(1);
    expect(scene.describeForTest()).toMatchObject({ skippable: true });
  });

  it('is got ready again for a stage that changes size, and carries on from where it was', () => {
    const { scene, frame, run, heard, made, scale } = showing();
    run(40);
    // A tab left for a minute is one long frame: the film goes on from where it was.
    frame(60_000);
    Object.assign(scale, { width: 360, height: 464 });
    heard.get('resize')!();
    frame(100);
    expect(made).toEqual([{ width: 320, height: 240 }, { width: 360, height: 464 }]);
    expect(scene.describeForTest()).toMatchObject({ busy: 'film', film: 'robbery', ms: 390 });
  });
});
