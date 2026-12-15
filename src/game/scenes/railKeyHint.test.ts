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
import { BaseScene, RAIL_HINT, RAIL_HINT_DRAWN_THROUGH_RAIDS } from './BaseScene';

/**
 * The fresh-player playtest of 2 Dec 2026: a player whose first jump Oak had
 * taken them over stood at the rail of their second raid, and nothing anywhere
 * said SPACE looks down into the pit - the harbour names no key on screen, and
 * the controls bar leaves SPACE to the touch pad's OK button.
 */
function momentAtTheRail(keysLearned: readonly string[], deployed = 0, said: string = RAIL_HINT): { readonly said: string; readonly drawn: string } {
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  const showHint = vi.fn();
  Object.assign(scene, {
    choosing: false,
    place: {},
    savedGame: { raidProgress: { keysLearned, raidRecord: { 'greystone-vale': { deployed } } } },
    hintHere: () => said,
    showHint,
  });
  (scene as unknown as { showMoment(): void }).showMoment();
  const [shown, drawn] = showHint.mock.lastCall as [string, boolean | string];
  return { said: shown, drawn: drawn === true ? shown : drawn || '' };
}

describe("SPACE at THE RAID ARENA's rail", () => {
  it('is drawn on screen until the save has looked down once', () => {
    expect(momentAtTheRail([])).toEqual({ said: RAIL_HINT, drawn: RAIL_HINT });
  });

  // Drawn only until the first press, it had gone by the second rail: Mo pressed
  // SPACE there from memory, and Bev said a newcomer who forgot would be stuck
  // (usability retest, 15 Dec 2026).
  it('is still drawn at the rail of the second raid, though it was pressed for the first', () => {
    expect(RAIL_HINT_DRAWN_THROUGH_RAIDS).toBe(2);
    expect(momentAtTheRail(['walk', 'rail'], 1)).toEqual({ said: RAIL_HINT, drawn: RAIL_HINT });
  });

  it('is left to the controls bar from the third, as every other SPACE in the harbour is', () => {
    expect(momentAtTheRail(['walk', 'rail'], 2)).toEqual({ said: RAIL_HINT, drawn: '' });
  });

  it("draws only its own key when a coin's is offered beside it, which is found rather than advertised", () => {
    const withCoin = `${RAIL_HINT}   [C] TOSS A COIN`;
    expect(momentAtTheRail(['walk', 'rail'], 1, withCoin)).toEqual({ said: withCoin, drawn: RAIL_HINT });
    expect(momentAtTheRail(['walk', 'rail'], 2, withCoin)).toEqual({ said: withCoin, drawn: '' });
  });

  it('is a key a save can keep', () => {
    expect(isLearnableKey('rail')).toBe(true);
  });
});
