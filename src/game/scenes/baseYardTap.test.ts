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

import type { GridPosition } from '../movement/gridMovement';
import { BaseScene } from './BaseScene';

// A local stood at (40,40) on open ground; the player four tiles below them.
const LOCAL = { x: 40, y: 40 };

interface YardStandIn {
  walkPlan: { steps: string[]; then: () => void } | null;
  facing: string;
  currentTile: GridPosition;
  pointInYard(tile: GridPosition): void;
  tryInteract: () => void;
}

function yard(): YardStandIn & { talked: number } {
  const scene = Object.create(BaseScene.prototype) as YardStandIn & { talked: number };
  Object.assign(scene, {
    place: {},
    talked: 0,
    walkPlan: null,
    facing: 'down',
    currentTile: { x: 40, y: 44 },
    harbourLife: { at: (tile: GridPosition) => (tile.x === LOCAL.x && tile.y === LOCAL.y ? { id: 'local', kind: 'person' } : undefined) },
    otherPlayerAt: () => false,
    shoreKeeper: null,
    beachBottle: [],
    garden: undefined,
    fixtures: [],
    isBlocked: (tile: GridPosition) => tile.x === LOCAL.x && tile.y === LOCAL.y,
    player: { setFrame: () => undefined },
  });
  scene.tryInteract = () => {
    scene.talked += 1;
  };
  return scene;
}

describe('a tap in the harbour yard', () => {
  it('on a person walks up beside them, turns to them and does what SPACE does', () => {
    const scene = yard();
    scene.pointInYard(LOCAL);
    expect(scene.walkPlan?.steps).toEqual(['up', 'up', 'up']);
    // Walked: stood below them, then the plan's end turns and speaks.
    scene.currentTile = { x: 40, y: 41 };
    scene.walkPlan!.then();
    expect(scene.facing).toBe('up');
    expect(scene.talked).toBe(1);
  });

  it('on bare ground does nothing: the pad walks', () => {
    const scene = yard();
    scene.pointInYard({ x: 43, y: 44 });
    expect(scene.walkPlan).toBeNull();
    expect(scene.talked).toBe(0);
  });
});
