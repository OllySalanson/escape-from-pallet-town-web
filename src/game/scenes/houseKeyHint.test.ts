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

import { houseKeyHintLine } from '../input/keyBindings';
import { setTouchPlay } from '../input/touchPlay';
import { BaseScene } from './BaseScene';

/**
 * The usability test of 12 Dec 2026: three of five fresh players loved THE
 * BOLTHOLE, walked round it and left, and none of them found decorating -
 * the house named H only on the controls bar beside the game.
 */
function scene(keysLearned: readonly string[], options: { readonly visit?: boolean; readonly home?: boolean } = {}) {
  const it = Object.create(BaseScene.prototype) as Record<string, unknown>;
  const showHint = vi.fn();
  const learnKey = vi.fn();
  const goTo = vi.fn();
  Object.assign(it, {
    choosing: false,
    visit: options.visit ? { id: 'friend' } : undefined,
    place: { room: { home: options.home === false ? undefined : {}, room: { id: 'bolthole' } } },
    savedGame: { raidProgress: { keysLearned } },
    showHint,
    learnKey,
    goTo,
  });
  return { scene: it as unknown as { showMoment(): void; leaveRoom(room: unknown): void; hintHere: () => string }, showHint, learnKey };
}

function moment(keysLearned: readonly string[], line: string, options?: { readonly visit?: boolean; readonly home?: boolean }) {
  const { scene: base, showHint } = scene(keysLearned, options);
  base.hintHere = () => line;
  base.showMoment();
  const [said, drawn] = showHint.mock.lastCall as [string, boolean];
  return { said, drawn };
}

describe("THE BOLTHOLE's one key", () => {
  const decorate = houseKeyHintLine();

  it('is drawn on screen on the first visit, alone, wherever the line names it', () => {
    expect(moment(['walk'], decorate)).toEqual({ said: decorate, drawn: decorate });
    // The whole line stays on the controls bar; only the house's key is drawn.
    expect(moment(['walk'], `${decorate}   [DOWN] OUT`)).toEqual({ said: `${decorate}   [DOWN] OUT`, drawn: decorate });
    expect(moment(['walk'], `[SPACE] CALENDAR   ${decorate}`).drawn).toBe(decorate);
  });

  it('is left to the controls bar once the house has been decorated or walked out of', () => {
    expect(moment(['walk', 'decorate'], decorate)).toEqual({ said: decorate, drawn: false });
  });

  it("is left to the touch pad's own DECORATE key on a phone", () => {
    setTouchPlay(true);
    try {
      expect(moment(['walk'], decorate).drawn).toBe(false);
    } finally {
      setTouchPlay(false);
    }
  });

  it('is never drawn in somebody else\'s house, nor for a line without it', () => {
    expect(moment([], '[SPACE] KIRA', { visit: true }).drawn).toBe(false);
    expect(moment([], '[SPACE] EEVEE').drawn).toBe(false);
  });

  it('counts as shown once the player walks out of their own house', () => {
    const own = scene(['walk']);
    own.scene.leaveRoom({ id: 'bolthole' });
    expect(own.learnKey).toHaveBeenCalledWith('decorate');
    const visiting = scene(['walk'], { visit: true });
    visiting.scene.leaveRoom({ id: 'bolthole' });
    expect(visiting.learnKey).not.toHaveBeenCalled();
    const elsewhere = scene(['walk'], { home: false });
    elsewhere.scene.leaveRoom({ id: 'pokecenter' });
    expect(elsewhere.learnKey).not.toHaveBeenCalled();
  });
});
