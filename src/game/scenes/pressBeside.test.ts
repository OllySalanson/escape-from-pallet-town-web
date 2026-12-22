import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: { play: () => undefined },
}));

import { nextTileFromDirection, type Direction, type GridPosition } from '../movement/gridMovement';
import { RunPhase } from '../run/RunManager';
import { WorldScene } from './WorldScene';

/**
 * OK takes a thing plainly beside the player. "The BOLTHOLE KEY's right there",
 * said the box, and it was, at their corner: OK did nothing for twelve seconds,
 * for both players who had never played (22 Dec 2026).
 */

const PLAYER = { x: 5, y: 5 };
const NOTHING = { up: false, down: false, left: false, right: false };

interface Driven {
  tryInteract(tapped?: boolean): void;
  followTappedWalk(input: typeof NOTHING): Record<Direction, boolean> | null;
  currentTile: GridPosition;
  facing: Direction;
  tappedWalk: unknown;
}

function pressing(more: object = {}) {
  const opened: GridPosition[] = [];
  const headedFor: GridPosition[] = [];
  const fished: GridPosition[] = [];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const box = { id: 'hoard', position: { x: 3, y: 4 }, label: 'BOX' };
  const ground = Array.from({ length: 12 }, () => Array.from({ length: 12 }, () => false));
  Object.assign(scene as object, {
    runSession: { manager: { phase: RunPhase.InRun } },
    activatedPoiIds: new Set<string>(),
    completedContracts: [],
    collectedLootIds: new Set<string>(),
    currentMap: { id: 'greystone-vale', entities: [], warps: [], pois: [], gates: [], terrain: [], collision: ground },
    bounds: { width: 12, height: 12 },
    currentTile: { ...PLAYER },
    facing: 'left',
    tappedWalk: null,
    walkMarker: { headFor: (tile: GridPosition) => headedFor.push(tile), clear: () => undefined, arrive: () => undefined },
    dialogBox: { showMessages: () => undefined },
    showIdlePose: () => undefined,
    tryGuardCharge: () => false,
    tryBoard: () => false,
    tryRideLift: () => false,
    tryCollectLootAt: () => null,
    tryActivatePoiAt: (tile: GridPosition) => {
      if (tile.x !== box.position.x || tile.y !== box.position.y) {
        return null;
      }
      opened.push(tile);
      return [];
    },
    tryFieldMoveAt: () => null,
    tryOpenBarredExitAt: () => null,
    switchesHere: () => [],
    poisHere: () => [box],
    guardsHere: () => [],
    lootForCurrentMap: () => [],
    trainerStoodOn: () => undefined,
    inTheirHole: () => false,
    raceHere: () => null,
    openSearchUnderfoot: () => false,
    lootUnderfoot: () => undefined,
    atEmptyCounter: () => false,
    rideInReach: () => undefined,
    isBlocked: (tile: GridPosition) => tile.x === box.position.x && tile.y === box.position.y,
    tryFishAt: (tile: GridPosition) => fished.push(tile),
    ...more,
  });
  const driven = scene as unknown as Driven;
  /** Frames gone by with nothing held, each step taken as the world takes it. */
  const goOn = (): number => {
    let steps = 0;
    for (let frame = 0; frame < 10 && driven.tappedWalk; frame += 1) {
      const input = driven.followTappedWalk(NOTHING);
      const way = (['up', 'down', 'left', 'right'] as const).find((direction) => input?.[direction]);
      if (way) {
        driven.currentTile = nextTileFromDirection(driven.currentTile, way);
        steps += 1;
      }
    }
    return steps;
  };
  return { scene: driven, opened, headedFor, fished, goOn };
}

describe('OK with a thing beside the player and nothing in front', () => {
  it('goes to the box and opens it, from two along and one down', () => {
    const { scene, opened, headedFor, fished, goOn } = pressing();
    scene.tryInteract();
    expect(headedFor).toEqual([{ x: 3, y: 4 }]);
    expect(goOn()).toBe(2);
    expect(opened).toEqual([{ x: 3, y: 4 }]);
    expect(nextTileFromDirection(scene.currentTile, scene.facing)).toEqual({ x: 3, y: 4 });
    expect(fished).toEqual([]);
  });

  it('turns to one right beside them, with no step', () => {
    const { scene, opened, goOn } = pressing({ currentTile: { x: 4, y: 4 }, facing: 'down' });
    scene.tryInteract();
    expect(goOn()).toBe(0);
    expect(opened).toHaveLength(1);
  });

  it('leaves alone a box with nothing left in it, one a guard still sits by, and one out of the way', () => {
    for (const more of [
      { activatedPoiIds: new Set(['hoard']), piecesLeftIn: () => 0 },
      { guardsHere: () => [{ guards: { poiId: 'hoard' } }] },
      { currentTile: { x: 8, y: 8 } },
      { runSession: { manager: { phase: RunPhase.Escaped } } },
    ]) {
      const { scene, headedFor, fished } = pressing(more);
      scene.tryInteract();
      expect(headedFor).toEqual([]);
      expect(fished).toHaveLength(1);
    }
  });

  it('picks up what lies there, and never gives away what is hidden or in somebody’s hands', () => {
    const lying = { id: 'ball', itemId: 'poke-ball', quantity: 1, position: { x: 6, y: 6 } };
    const asked = (loot: object, more: object = {}) => {
      const { scene, headedFor } = pressing({ poisHere: () => [], lootForCurrentMap: () => [loot], ...more });
      scene.tryInteract();
      return headedFor;
    };
    expect(asked(lying)).toEqual([{ x: 6, y: 6 }]);
    expect(asked({ ...lying, hidden: true })).toEqual([]);
    expect(asked(lying, { collectedLootIds: new Set(['ball']) })).toEqual([]);
    expect(asked(lying, { upInTheAir: 'ball' })).toEqual([]);
  });

  it('is for the water when that is what they face', () => {
    const terrain = Array.from({ length: 12 }, () => Array.from({ length: 12 }, () => 'water'));
    const wet = Array.from({ length: 12 }, () => Array.from({ length: 12 }, () => true));
    const { scene, headedFor, fished } = pressing({
      currentMap: { id: 'greystone-vale', entities: [], warps: [], pois: [], gates: [], terrain, collision: wet },
    });
    scene.tryInteract();
    expect(headedFor).toEqual([]);
    expect(fished).toEqual([{ x: 4, y: 5 }]);
  });
});
