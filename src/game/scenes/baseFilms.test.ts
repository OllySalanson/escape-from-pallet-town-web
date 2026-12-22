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

import { BaseScene } from './BaseScene';
import type { FilmSceneData } from './FilmScene';

/** The harbour stood still, with a save that has brought these home and seen no film. */
function harbour(broughtHome: readonly string[], pictures = true) {
  const seen: string[] = [];
  const launched: FilmSceneData[] = [];
  let resumed: () => void = () => undefined;
  const savedGame = { raidProgress: { errands: broughtHome.map((id) => ({ id, status: 'completed' })) } };
  const paused = vi.fn();
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    leaving: false,
    textures: { exists: () => pictures },
    savedGame,
    saveManager: { load: () => savedGame, watchFilm: (id: string) => !seen.includes(id) && seen.push(id) > 0 },
    player: { stop: () => undefined, setFrame: () => undefined },
    showHint: () => undefined,
    input: { keyboard: { resetKeys: () => undefined } },
    spentPresses: { spendHeld: () => undefined },
    directionKeys: () => [],
    cameras: { main: { fadeIn: () => undefined } },
    events: { once: (_event: string, listener: () => void) => { resumed = listener; } },
    scene: { pause: paused, resume: () => resumed(), launch: (_key: string, data: FilmSceneData) => launched.push(data) },
  });
  return { scene, resume: () => resumed(), show: (scene as unknown as { showTheBoss(id: string, then: () => void): void }).showTheBoss.bind(scene), launched, paused, seen };
}

describe('the boss, seen once', () => {
  it("is cut to when OAK'S PARCEL is home, with what is home gone off his ring, and the harbour goes on when it is over", () => {
    const { show, launched, paused } = harbour(['medicine-bag', 'oaks-parcel']);
    const then = vi.fn();
    show('oaks-parcel', then);
    expect(paused).toHaveBeenCalledTimes(1);
    expect(launched).toHaveLength(1);
    expect(launched[0]).toMatchObject({ film: 'boss' });
    const { stillTaken } = launched[0].told as { stillTaken: readonly string[] };
    expect(stillTaken).toContain('brocks-crate');
    expect(stillTaken).not.toContain('oaks-parcel');
    expect(then, 'not while it plays').not.toHaveBeenCalled();
    const stop = vi.fn();
    launched[0].then({ scene: { stop } } as never);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(then).toHaveBeenCalledTimes(1);

    show('oaks-parcel', then);
    expect(launched, 'once a save').toHaveLength(1);
    expect(then).toHaveBeenCalledTimes(2);
  });

  it('is kept for next time when its pictures have not come, and holds nobody up for them', () => {
    const { show, launched, seen } = harbour(['oaks-parcel'], false);
    const then = vi.fn();
    show('oaks-parcel', then);
    expect(launched).toHaveLength(0);
    expect(seen).toEqual([]);
    expect(then).toHaveBeenCalledTimes(1);
  });

  it('is nothing to do with anything else brought home', () => {
    const { show, launched } = harbour(['medicine-bag']);
    const then = vi.fn();
    show('medicine-bag', then);
    expect(launched).toHaveLength(0);
    expect(then).toHaveBeenCalledTimes(1);
  });
});
