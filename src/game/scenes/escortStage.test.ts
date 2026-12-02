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

import { BaseScene } from './BaseScene';

const onTheStage = BaseScene.prototype as unknown as { onTheEscortsStage: (this: unknown, tile: { x: number; y: number }) => boolean };

/**
 * The harbour's regulars keep a clock of their own, so one can walk into Oak's
 * walk to Joy and her healing: a regular's Venusaur stood on the line before
 * her for the whole of it (fresh-player playtest, 2 Dec 2026). While it plays,
 * nobody is drawn within two steps of the people in it.
 */
describe("Joy's healing keeps the harbour's regulars out of the picture", () => {
  const shore = { x: 26, y: 35 };
  const scene = (escorting: boolean) => ({
    currentTile: { x: 26, y: 37 },
    escort: escorting ? { mission: { shore }, oak: { tile: { x: 28, y: 37 } }, joy: null } : null,
  });

  it('leaves out a figure within two steps of the player, Oak or Joy while it plays', () => {
    for (const tile of [shore, { x: 27, y: 36 }, { x: 24, y: 37 }, { x: 30, y: 39 }, { x: 26, y: 33 }]) {
      expect(onTheStage.onTheEscortsStage.call(scene(true), tile), JSON.stringify(tile)).toBe(true);
    }
  });

  it('draws everybody further off, and everybody at all once it is over', () => {
    for (const tile of [{ x: 31, y: 37 }, { x: 26, y: 32 }, { x: 20, y: 35 }]) {
      expect(onTheStage.onTheEscortsStage.call(scene(true), tile), JSON.stringify(tile)).toBe(false);
    }
    expect(onTheStage.onTheEscortsStage.call(scene(false), shore)).toBe(false);
  });
});
