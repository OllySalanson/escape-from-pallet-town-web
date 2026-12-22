import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { nextTileFromDirection, type Direction, type GridPosition } from '../movement/gridMovement';
import { placedAreaAt } from '../world/mapAreas';
import { getWorldMap, type MapWarp } from '../worldMap';
import { WorldScene } from './WorldScene';

/**
 * A finger on the way out of a raid's building goes out by it. In MILLBROOK's
 * POKéMON CENTER, with the clock running, a tap walked Ravi onto the mat and two
 * more did nothing: only the pad's DOWN let them out (the new-phone testers,
 * 22 Dec 2026). Asked of every way through a place on the vale, so a new
 * building is asked without being named.
 */

const map = getWorldMap('greystone-vale');
const outdoors = map.areas![0];
const indoors = map.warps.filter(
  (warp) => warp.activation === 'push' && !warp.secondary && placedAreaAt([outdoors], warp.source) === undefined,
);
const NO_KEYS = { up: false, down: false, left: false, right: false };

interface RaidStandIn {
  currentTile: GridPosition;
  facing: Direction;
  went: MapWarp[];
  walkToTapped(tile: GridPosition, byTouch: boolean, screen: { x: number; y: number }): void;
  followTappedWalk(input: typeof NO_KEYS): Partial<Record<Direction, boolean>> | null;
  tappedWalk: unknown;
}

function standIn(at: GridPosition): RaidStandIn {
  const scene = Object.create(WorldScene.prototype) as RaidStandIn;
  Object.assign(scene, {
    currentMap: map,
    bounds: { width: map.width, height: map.height },
    currentTile: { ...at },
    targetTile: null,
    facing: 'up',
    tappedWalk: null,
    went: [],
    dialogBox: { visible: false },
    isWarping: false,
    pendingHubTransition: false,
    answersATap: () => false,
    isBlocked: (tile: GridPosition) => map.collision[tile.y]?.[tile.x] !== false,
    hunterPackHere: () => null,
    isHunterOnCurrentMap: () => false,
    showIdlePose: () => undefined,
    walkMarker: { headFor: () => undefined, refuse: () => undefined, arrive: () => undefined, clear: () => undefined },
    warp: (warp: MapWarp) => scene.went.push(warp),
  });
  return scene;
}

/** Taps, and walks what the tap asked for, a tile at a time as the frames would. */
function tap(scene: RaidStandIn, tile: GridPosition): void {
  scene.walkToTapped(tile, true, { x: 0, y: 0 });
  for (let guard = 0; guard < 200 && scene.tappedWalk; guard += 1) {
    const step = (Object.entries(scene.followTappedWalk(NO_KEYS) ?? {}) as [Direction, boolean][]).find(([, on]) => on);
    if (step) {
      scene.currentTile = nextTileFromDirection(scene.currentTile, step[0]);
    }
  }
}

describe('a finger on the way out of a building in a raid', () => {
  it('has buildings to ask about', () => {
    expect(indoors.length).toBeGreaterThan(50);
  });

  it('goes out by it, stood on it already or walked up to', () => {
    const shutIn: string[] = [];
    for (const warp of indoors) {
      const room = placedAreaAt(map.areas!, warp.source)!;
      const drawn = warp.art!;
      const picture = { x: drawn.x + Math.floor(drawn.width / 2), y: drawn.y + drawn.height - 1 };
      const back = (['up', 'down', 'left', 'right'] as const)
        .map((direction) => nextTileFromDirection(warp.source, direction))
        .find((tile) => map.collision[tile.y]?.[tile.x] === false && !map.warps.some(({ source }) => source.x === tile.x && source.y === tile.y));
      for (const from of [warp.source, ...(back ? [back] : [])]) {
        const scene = standIn(from);
        tap(scene, picture);
        if (scene.went.length !== 1 || placedAreaAt(map.areas!, scene.went[0].destination) !== placedAreaAt(map.areas!, warp.destination)) {
          shutIn.push(`${room.id}: ${JSON.stringify(picture)} from ${JSON.stringify(from)}`);
        }
      }
    }
    expect(shutIn).toEqual([]);
  });

  it('stops where it was asked to on the floor beside the way out, and goes nowhere', () => {
    const warp = indoors.find(({ toward, art }) => toward === 'down' && art)!;
    const beside = { x: warp.source.x, y: warp.source.y - 1 };
    const scene = standIn(warp.source);
    tap(scene, beside);
    expect(scene.currentTile).toEqual(beside);
    expect(scene.went).toEqual([]);
  });

  it('walks to a doorstep outside without going in, until the door itself is tapped', () => {
    const door = map.warps.find((warp) => warp.activation === 'push' && !warp.secondary && warp.toward === 'up' && placedAreaAt([outdoors], warp.source))!;
    const step = { x: door.source.x, y: door.source.y + 1 };
    const scene = standIn(step);
    tap(scene, door.source);
    expect(scene.currentTile).toEqual(door.source);
    expect(scene.went).toEqual([]);
    tap(scene, nextTileFromDirection(door.source, 'up'));
    expect(scene.went).toEqual([door]);
  });
});
