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
const drawn = vi.hoisted((): { shown?: unknown; lands: number; up: number } => ({ lands: 0, up: 0 }));
vi.mock('../ui/CameBack', () => ({
  CameBack: class {
    public constructor(_scene: unknown, shown: unknown) {
      drawn.shown = shown;
    }
    public lands(): void {
      drawn.lands += 1;
    }
    public letsYouUp(): void {
      drawn.up += 1;
    }
  },
}));

import { DAY_CARE_KEEPER, PEN_HOME } from '../base/dayCarePen';
import { BaseScene } from './BaseScene';

const LINES = ['Thank you! Here’s your Pokémon.', 'You got SNORLAX back from the DAY-CARE MAN.', 'SNORLAX is Lv 31 now.'];

/** What he says at his fence once it has been asked for, with the box's own two calls kept to be made by hand. */
function atHisFence(speciesId: string, still = false) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const then = vi.fn();
  const box: { shown?: (index: number) => void; read?: () => void } = {};
  Object.assign(scene as object, {
    still,
    currentTile: { x: DAY_CARE_KEEPER.position.x - 1, y: DAY_CARE_KEEPER.position.y },
    textures: { exists: () => true },
    isBlocked: () => false,
    someoneElseOn: () => false,
    say: (_lines: readonly string[], _about: unknown, read: () => void, shown: (index: number) => void) => Object.assign(box, { read, shown }),
  });
  (scene as unknown as { sayCameBack(said: readonly string[], him: unknown, back: unknown, then: () => void): void }).sayCameBack(LINES, DAY_CARE_KEEPER.position, { speciesId, isShiny: false }, then);
  return { then, box };
}

describe('one taken back from THE DAY-CARE', () => {
  beforeEach(() => {
    Object.assign(drawn, { shown: undefined, lands: 0, up: 0 });
  });

  it('comes from where it stood in the pen, is on you by his second line, and lets you up when it is all read', () => {
    const { then, box } = atHisFence('snorlax');
    const ground = (tile: { x: number; y: number }) => ({ x: tile.x * 16 + 8, y: tile.y * 16 + 16 });
    expect(drawn.shown).toMatchObject({ who: { species: 'snorlax' }, seat: { from: ground(PEN_HOME), head: -1 } });
    box.shown!(0);
    expect(drawn.lands).toBe(0);
    box.shown!(1);
    expect(drawn.lands).toBe(1);
    expect(drawn.up).toBe(0);
    box.read!();
    expect(drawn.up).toBe(1);
    expect(then).toHaveBeenCalledOnce();
  });

  it('is beside you and never in the pen with less motion asked for', () => {
    atHisFence('snorlax', true);
    const { from, you } = (drawn.shown as { seat: { from: { x: number; y: number }; you: { x: number; y: number } } }).seat;
    expect(Math.abs(from.x - you.x) + Math.abs(from.y - you.y)).toBe(16);
  });

  it('is his words alone for a kind nobody has drawn walking', () => {
    const { then, box } = atHisFence('nobody-at-all');
    expect(drawn.shown).toBeUndefined();
    box.read!();
    expect(then).toHaveBeenCalledOnce();
  });
});
