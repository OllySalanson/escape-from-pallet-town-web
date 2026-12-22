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

import { audioManager } from '../audio/AudioManager';
import { nextTileFromDirection, type Direction, type GridInputState, type GridPosition } from '../movement/gridMovement';
import { BaseScene } from './BaseScene';

// A local stood at (40,40) on open ground; the player four tiles below them.
const LOCAL = { x: 40, y: 40 };

interface YardStandIn {
  walkPlan: { steps: string[]; then: () => void } | null;
  facing: string;
  currentTile: GridPosition;
  pointInYard(tile: GridPosition, byTouch?: boolean): void;
  tryInteract: () => void;
  isBlocked: (tile: GridPosition) => boolean;
  followWalkPlan(input: GridInputState): GridInputState | null;
}

const NO_KEYS = { up: false, down: false, left: false, right: false };

/** The walk asked for, walked a step at a time as the scene does it: whatever is in the way is walked into and not through. */
function walkIt(scene: YardStandIn, meanwhile: (steps: number) => void = () => undefined): void {
  for (let steps = 0; scene.walkPlan && steps < 60; steps += 1) {
    meanwhile(steps);
    const asked = scene.followWalkPlan(NO_KEYS);
    const way = (['up', 'down', 'left', 'right'] as const).find((each: Direction) => asked?.[each]);
    const next = way && nextTileFromDirection(scene.currentTile, way);
    if (next && !scene.isBlocked(next)) {
      scene.currentTile = next;
    }
  }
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
    // A finger's walk asks the scene's own pointer rule, and draws its ring.
    bounds: { width: 80, height: 80 },
    targetTile: null,
    canTakeAPointer: () => true,
    walkMarker: { headFor: () => undefined, refuse: () => undefined, arrive: () => undefined },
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

  it('on bare ground by a mouse does nothing: the keys walk', () => {
    const scene = yard();
    scene.pointInYard({ x: 43, y: 44 });
    expect(scene.walkPlan).toBeNull();
    expect(scene.talked).toBe(0);
  });

  it('on bare ground by a finger walks there, and says nothing to anybody', () => {
    const scene = yard();
    scene.pointInYard({ x: 43, y: 42 }, true);
    expect(scene.walkPlan?.steps).toHaveLength(5);
    expect([...scene.walkPlan!.steps].sort()).toEqual(['right', 'right', 'right', 'up', 'up']);
    scene.currentTile = { x: 43, y: 42 };
    scene.walkPlan!.then();
    expect(scene.talked).toBe(0);
  });

  it('round a person stood in the way, never through them', () => {
    const scene = yard();
    scene.pointInYard({ x: 40, y: 38 }, true);
    expect(scene.walkPlan?.steps).toHaveLength(8);
  });

  it('on ground nobody can get to sets nobody walking', () => {
    const scene = yard();
    scene.isBlocked = (tile: GridPosition) => tile.y < 44 || tile.y > 44 || tile.x < 38 || tile.x > 42;
    scene.pointInYard({ x: 40, y: 30 }, true);
    expect(scene.walkPlan).toBeNull();
  });

  it('goes round somebody who steps into the way, and still ends in front of whoever it was for', () => {
    const scene = yard();
    const crossing = { x: 40, y: 42 };
    let before: GridPosition | null = null;
    scene.pointInYard(LOCAL);
    scene.isBlocked = (tile: GridPosition) => [LOCAL, crossing].some((each) => tile.x === each.x && tile.y === each.y);
    let stoodStill = 0;
    walkIt(scene, () => {
      stoodStill += scene.currentTile === before ? 1 : 0;
      before = scene.currentTile;
    });
    expect(stoodStill, 'frames spent going nowhere').toBe(0);
    expect(Math.abs(scene.currentTile.x - LOCAL.x) + Math.abs(scene.currentTile.y - LOCAL.y), 'beside them').toBe(1);
    expect(nextTileFromDirection(scene.currentTile, scene.facing as Direction)).toEqual(LOCAL);
    expect(scene.talked).toBe(1);
  });

  it('stops where it is, and opens nothing, when there is no way left to get there', () => {
    const denied = vi.spyOn(audioManager, 'play').mockImplementation(() => undefined);
    const scene = yard();
    scene.pointInYard(LOCAL);
    walkIt(scene, (steps) => {
      if (steps === 1) {
        // Off the map is solid in the yard itself, which is what ends the search.
        scene.isBlocked = (tile: GridPosition) => tile.y < 43 || tile.y > 50 || tile.x < 30 || tile.x > 50;
      }
    });
    expect(scene.currentTile).toEqual({ x: 40, y: 43 });
    expect(scene.walkPlan).toBeNull();
    expect(scene.talked).toBe(0);
    expect(denied).toHaveBeenCalledWith('denied');
    denied.mockRestore();
  });
});
