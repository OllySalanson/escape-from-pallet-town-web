import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { isLearnableKey } from '../input/keyBindings';
import { BaseScene, RAIL_HINT } from './BaseScene';

/**
 * The fresh-player playtest of 2 Dec 2026: a player whose first jump Oak had
 * taken them over stood at the rail of their second raid, and nothing anywhere
 * said SPACE looks down into the pit - the harbour names no key on screen, and
 * the controls bar leaves SPACE to the touch pad's OK button.
 */
function momentAtTheRail(keysLearned: readonly string[]): { readonly said: string; readonly drawn: boolean } {
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  const showHint = vi.fn();
  Object.assign(scene, {
    choosing: false,
    place: {},
    savedGame: { raidProgress: { keysLearned } },
    hintHere: () => RAIL_HINT,
    showHint,
  });
  (scene as unknown as { showMoment(): void }).showMoment();
  const [said, drawn] = showHint.mock.lastCall as [string, boolean];
  return { said, drawn };
}

describe("SPACE at THE RAID ARENA's rail", () => {
  it('is drawn on screen until the save has looked down once', () => {
    expect(momentAtTheRail([])).toEqual({ said: RAIL_HINT, drawn: true });
  });

  it('is left to the controls bar once it has, as every other SPACE in the harbour is', () => {
    expect(momentAtTheRail(['walk', 'rail'])).toEqual({ said: RAIL_HINT, drawn: false });
  });

  it('is a key a save can keep', () => {
    expect(isLearnableKey('rail')).toBe(true);
  });
});
