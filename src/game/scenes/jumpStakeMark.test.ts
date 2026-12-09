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

import { breathMs, wordsUpAt } from '../base/heldBreath';
import { BaseScene } from './BaseScene';

/**
 * The real breath on the rail on a stand-in of a scene, a frame at a time:
 * after each frame, how many of the stake card's lines are up and whether the
 * portal's and the hall's mark round the way in are stepped back.
 */
function breathe(words: number, frameMs: number): { readonly up: number; readonly portal: boolean; readonly hall: boolean }[] {
  let portal = false;
  let hall = false;
  let up = 0;
  const jump = {
    breath: { elapsedMs: 0, ms: breathMs(words), words, cut: false },
    dive: {
      stakesUp: (count: number) => {
        up = count;
      },
      stakesGone: () => {
        up = 0;
      },
    },
  };
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    portal: { stillToGo: { x: 0, y: 0 }, stakeShown: (shown: boolean) => (portal = shown) },
    arena: { holdBreath: () => undefined, stakeShown: (shown: boolean) => (hall = shown) },
    anyKeyPressed: () => false,
    spentPresses: { spendHeld: () => undefined },
    directionKeys: () => [],
  });
  const frames: { up: number; portal: boolean; hall: boolean }[] = [];
  while (jump.breath) {
    (scene as unknown as { holdTheBreath(at: typeof jump, deltaMs: number): void }).holdTheBreath(jump, frameMs);
    frames.push({ up, portal, hall });
    if (jump.breath === null) {
      break;
    }
  }
  return frames;
}

describe("the mark round the way in while the jump's stake card is up (the first session's look, 9 Dec 2026)", () => {
  // Left among AT RISK and SAFE, the mark stood beside SAFE and read as its picture.
  it('steps back with the first line of the card, stays back while any is up, and comes back as the card goes', () => {
    for (const frameMs of [16, 100]) {
      const frames = breathe(4, frameMs);
      expect(wordsUpAt(0, 4).count).toBe(0);
      for (const { up, portal, hall } of frames.slice(0, -1)) {
        expect([frameMs, up, portal, hall]).toEqual([frameMs, up, up > 0, up > 0]);
      }
      expect(frames.some((frame) => frame.portal)).toBe(true);
      expect(frames.at(-1)).toEqual({ up: 0, portal: false, hall: false });
    }
  });
});
