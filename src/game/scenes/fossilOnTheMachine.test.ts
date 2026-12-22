import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; }, Linear: (from: number, to: number, t: number) => from + (to - from) * t },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));
const opened = vi.hoisted(() => ({ is: true, view: undefined as unknown, done: undefined as (() => void) | undefined }));
vi.mock('../ui/FossilMoment', () => ({
  openFossilMoment: (_scene: unknown, view: unknown, _still: boolean, onDone: () => void) => {
    Object.assign(opened, { view, done: onDone });
    return opened.is ? {} : null;
  },
}));

import { audioManager } from '../audio/AudioManager';
import { revivedPokemon } from '../hub/fossils';
import { BaseScene } from './BaseScene';

/** Facing OAK's machine with a fossil on it that has woken, and the way back into the lab kept to be read. */
function atTheMachine() {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const raidProgress = { fossil: { itemId: 'dome-fossil', raidsAt: 0 }, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } } };
  const [goTo, takeRevivedFossil] = [vi.fn(), vi.fn(() => revivedPokemon('dome-fossil'))];
  const game = { raidProgress, stash: { itemCount: () => 0 } };
  Object.assign(scene as object, { savedGame: game, freshGame: () => game, saveManager: { takeRevivedFossil, load: () => null }, currentTile: { x: 3, y: 4 }, facing: 'left', still: false, favoursScreen: null, input: {}, goTo });
  (scene as unknown as { workFossilMachine(about: readonly unknown[]): void }).workFossilMachine([]);
  return { scene: scene as unknown as { favoursScreen: unknown }, goTo, takeRevivedFossil };
}

const said = (goTo: ReturnType<typeof vi.fn>): unknown => (goTo.mock.calls[0]?.[0] as { said?: unknown } | undefined)?.said;

describe("a fossil that has woken on OAK's machine", () => {
  beforeEach(() => {
    vi.spyOn(audioManager, 'play').mockImplementation(() => true);
  });

  it('is seen to wake with the lab held still under it, and is in THE CHEST before any of it is shown', () => {
    opened.is = true;
    const { scene, goTo, takeRevivedFossil } = atTheMachine();
    expect(takeRevivedFossil).toHaveBeenCalledOnce();
    expect(opened.view).toMatchObject({ wakes: { id: 'kabuto' }, isAmber: false });
    expect(scene.favoursScreen).not.toBeNull();
    expect(goTo).not.toHaveBeenCalled();
    opened.done?.();
    expect(scene.favoursScreen).toBeNull();
    expect(goTo).toHaveBeenCalledOnce();
    // What was said over the picture is not said again.
    expect(said(goTo)).toEqual(['KABUTO went home to THE CHEST.']);
  });

  it('is told in the box where it cannot be shown', () => {
    opened.is = false;
    const { goTo } = atTheMachine();
    expect(said(goTo)).toEqual([expect.stringContaining('moving inside it'), 'KABUTO woke up!', 'KABUTO went home to THE CHEST.']);
  });
});
