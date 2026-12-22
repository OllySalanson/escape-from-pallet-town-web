import { describe, expect, it, vi } from 'vitest';

const { Rect } = vi.hoisted(() => {
  class Rect {
    public x: number;
    public y: number;
    public width: number;
    public height: number;
    public constructor(x = 0, y = 0, width = 0, height = 0) {
      this.x = x;
      this.y = y;
      this.width = width;
      this.height = height;
    }
    public static Contains = () => true;
  }
  return { Rect };
});

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: {
      Rectangle: Rect,
      Intersects: {
        RectangleToRectangle: (a: InstanceType<typeof Rect>, b: InstanceType<typeof Rect>) =>
          a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height,
      },
    },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { BANK_MISSIONS } from '../base/bankMissions';
import { BaseScene } from './BaseScene';

/** A thought bubble as the scene draws one: where it stands, and how see-through it is. */
function aThought(x: number, y: number) {
  const thought = { x, y, alpha: 1, setAlpha: (alpha: number) => ((thought.alpha = alpha), thought) };
  return thought;
}

const TILE = 16;
const dockWorker = BANK_MISSIONS.find((mission) => mission.bank === 'long-pier')!;

/**
 * The missions 8-14 phone run, 10 Dec 2026: before the DOCK WORKER and the
 * ATTENDANT, spoken to from the tile above them, the floor arrow stood wholly
 * under their thought bubble, and the spot to stand on could not be seen.
 */
describe('a thought bubble over the floor arrow', () => {
  function harbour(spot: { x: number; y: number } | null) {
    const shore = dockWorker.shore;
    // Seated over the keeper's head, as `seatThought` seats it: over the tile above them.
    const keepers = aThought(shore.x * TILE + 3, shore.y * TILE - 20);
    const elsewhere = aThought(4 * TILE, 4 * TILE);
    const scene = Object.create(BaseScene.prototype) as BaseScene;
    Object.assign(scene as object, {
      player: { active: true, getBounds: () => new Rect(0, 30 * TILE, TILE, TILE) },
      yardWayMark: spot ? { spot } : null,
      thoughts: new Map([['somebody', elsewhere]]),
      shoreKeeper: { mission: dockWorker, bubble: keepers },
    });
    (scene as unknown as { clearThoughtsOffThePlayer(): void }).clearThoughtsOffThePlayer();
    return { keepers, elsewhere };
  }

  it('fades while the arrow is on the tile under it, so the spot to stand on shows', () => {
    const { keepers, elsewhere } = harbour({ x: dockWorker.shore.x, y: dockWorker.shore.y - 1 });
    expect(keepers.alpha).toBe(0);
    expect(elsewhere.alpha).toBe(1);
  });

  it('shows with the arrow anywhere else, or no arrow up', () => {
    expect(harbour({ x: dockWorker.shore.x + 4, y: dockWorker.shore.y + 3 }).keepers.alpha).toBe(1);
    expect(harbour(null).keepers.alpha).toBe(1);
  });
});
