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

import { baseGame } from '../base/baseGames.testkit';
import { BASE_ROOMS, buildRoom, type BaseRoom, type BuiltRoom } from '../base/rooms';
import { TapRun } from '../input/tapRun';
import { nextTileFromDirection, type Direction, type GridPosition } from '../movement/gridMovement';
import { BaseScene } from './BaseScene';

/**
 * Every room of the base answers a finger, and it is asked of every room there
 * is: a room added to `BASE_ROOMS` is asked here without being named, so none can
 * be left out again. Jess, on an upright phone, was shut in their own house on
 * 22 Dec 2026: only the rooms on a list answered a tap, and nobody had put the
 * house on it.
 */

const TILE = 16;
const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;

interface RoomStandIn {
  currentTile: GridPosition;
  facing: Direction;
  walkPlan: { steps: Direction[]; then: () => void } | null;
  asked: GridPosition[];
  went: string[];
  pointInRoom(tile: GridPosition, byTouch?: boolean): void;
  pointAtHall(pointer: unknown, byTouch?: boolean): void;
}

/** The real room, as the scene builds it, with a player stood in it and nothing else going on. */
function standIn(built: BuiltRoom, at: GridPosition): RoomStandIn {
  const scene = Object.create(BaseScene.prototype) as RoomStandIn;
  Object.assign(scene, {
    place: { room: built, width: built.room.width, height: built.room.height },
    bounds: { width: built.room.width, height: built.room.height },
    collision: built.collision,
    currentTile: { ...at },
    targetTile: null,
    facing: 'down',
    walkPlan: null,
    asked: [],
    went: [],
    // The hall, with nobody at its rail, no telescope up and no pit under the finger.
    arena: null,
    jump: null,
    leadersHere: [],
    rivalHere: null,
    canTakeAPointer: () => true,
    tapRun: new TapRun(),
    time: { now: 0 },
    isBlocked: (tile: GridPosition) => built.collision[tile.y]?.[tile.x] !== false,
    player: { setFrame: () => undefined },
    cameras: { main: { getWorldPoint: (x: number, y: number) => ({ x, y }) } },
    walkMarker: { headFor: () => undefined, refuse: () => undefined, arrive: () => undefined },
    tryInteract: () => scene.asked.push(nextTileFromDirection(scene.currentTile, scene.facing)),
    leaveRoom: (room: BaseRoom) => scene.went.push(`out of ${room.id}`),
    climb: (_room: BaseRoom, to: string) => scene.went.push(to),
  });
  return scene;
}

/** A finger on a tile, through whichever of the scene's two readers the room is listened to by, and the walk it asked for walked. */
function tap(scene: RoomStandIn, built: BuiltRoom, tile: GridPosition): void {
  if (built.pit) {
    const at = { x: tile.x * TILE + 8, y: tile.y * TILE + 8 };
    scene.pointAtHall({ ...at, worldX: at.x, worldY: at.y }, true);
  } else {
    scene.pointInRoom(tile, true);
  }
  const plan = scene.walkPlan;
  scene.walkPlan = null;
  for (const step of plan?.steps ?? []) {
    scene.currentTile = nextTileFromDirection(scene.currentTile, step);
  }
  plan?.then();
}

/** Every tile walked to from here. */
function reachedFrom(built: BuiltRoom, from: GridPosition): GridPosition[] {
  const found = [from];
  for (const at of found) {
    for (const direction of ['up', 'down', 'left', 'right'] as const) {
      const next = nextTileFromDirection(at, direction);
      if (built.collision[next.y]?.[next.x] === false && !found.some((each) => same(each, next))) {
        found.push(next);
      }
    }
  }
  return found;
}

const wayIn = (room: BaseRoom): GridPosition => room.mat ?? room.stairs[0].tile;
const beside = (a: GridPosition, b: GridPosition): boolean => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

describe.each(BASE_ROOMS.map((room) => [room.id, room] as const))('a finger in %s', (_id, room) => {
  const built = buildRoom(room, baseGame());
  const floor = reachedFrom(built, wayIn(room));

  it('goes out by the mat, tapped from across the room and from on it', () => {
    if (!room.mat) {
      expect(room.stairs.length, 'a room with no mat has another way out').toBeGreaterThan(0);
      return;
    }
    for (const from of [floor[floor.length - 1], room.mat]) {
      const scene = standIn(built, from);
      tap(scene, built, room.mat);
      expect(scene.went).toEqual([`out of ${room.id}`]);
    }
  });

  it('goes through every staircase and open arch, tapped from across the room and from its foot', () => {
    for (const stair of room.stairs.filter(({ tile }) => floor.some((each) => same(each, tile)))) {
      for (const from of [floor[floor.length - 1], stair.tile]) {
        for (const tapped of [stair.tile, ...(stair.flight ?? [])]) {
          const scene = standIn(built, from);
          tap(scene, built, tapped);
          expect(scene.went, `${tapped.x},${tapped.y}`).toEqual([stair.to]);
        }
      }
    }
  });

  it('asks everything in it that can be walked up to, and whoever keeps it', () => {
    const things = built.things
      // The hall's own stations and telescopes are opened by `pointAtHall` itself, over the pit it draws.
      .filter((thing) => !(built.pit && thing.opens !== undefined && thing.opens !== 'friend'))
      .map((thing) => ({ name: thing.name, tiles: thing.tiles }));
    const keeper = room.keeper
      ? [{ name: room.keeper.name, tiles: room.counter.length > 0 ? room.counter : [room.keeper.position] }]
      : [];
    const asked = [...keeper, ...things].filter(({ tiles }) => floor.some((at) => tiles.some((tile) => beside(at, tile))));
    expect(asked.length, 'something here to tap').toBeGreaterThan(0);
    for (const { name, tiles } of asked) {
      const scene = standIn(built, wayIn(room));
      tap(scene, built, tiles[0]);
      expect(scene.asked, name).toHaveLength(1);
      expect(scene.went, name).toEqual([]);
    }
  });

  it('is left alone while the house is being decorated or somebody is being answered', () => {
    for (const busy of [{ decor: {} }, { knockPrompt: {} }, { namePrompt: {} }, { resting: true }]) {
      const scene = standIn(built, wayIn(room));
      Object.assign(scene, busy);
      tap(scene, built, wayIn(room));
      expect(scene.went).toEqual([]);
    }
  });
});
