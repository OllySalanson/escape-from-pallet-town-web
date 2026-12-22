import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import type { GridPosition } from '../movement/gridMovement';
import { EMPTY_COUNTER_LINE, emptyCounterTiles } from '../world/emptyCounters';
import type { MapFileArea } from '../world/mapFile';
import { getWorldMap } from '../worldMap';
import { WorldScene } from './WorldScene';

/**
 * A POKéMON CENTER with nobody behind its counter says so. In MILLBROOK's, with
 * a fainted CHARMANDER and the clock going, OK at the counter said nothing,
 * twice (the new-phone testers, 22 Dec 2026).
 */

const map = getWorldMap('greystone-vale');
const counters = map.emptyCounters ?? [];
const open = (tile: GridPosition): boolean => map.collision[tile.y]?.[tile.x] === false;

/** Stood below a tile of a counter and facing it. */
function stoodAt(counter: GridPosition) {
  const said: string[] = [];
  const fished: unknown[] = [];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: { ...map, entities: [], warps: [], pois: [] },
    currentTile: { x: counter.x, y: counter.y + 1 },
    facing: 'up',
    dialogBox: { showMessage: (line: string) => said.push(line), showMessages: (lines: string[]) => said.push(...lines) },
    tryGuardCharge: () => false,
    tryBoard: () => false,
    tryRideLift: () => false,
    tryCollectLootAt: () => null,
    tryActivatePoiAt: () => null,
    tryFieldMoveAt: () => null,
    tryOpenBarredExitAt: () => null,
    switchesHere: () => [],
    poisHere: () => [],
    lootForCurrentMap: () => [],
    entitiesHolding: () => [],
    trainersForCurrentMap: () => [],
    raceHere: () => null,
    openSearchUnderfoot: () => false,
    lootUnderfoot: () => undefined,
    tryFishAt: (tile: unknown) => fished.push(tile),
  });
  return { scene: scene as unknown as { tryInteract(): void; answersATap(tile: GridPosition): boolean }, said, fished };
}

describe("a Center's counter with nobody behind it", () => {
  it('is all of the front of it, each tile somewhere a player can stand and press', () => {
    expect(counters).toHaveLength(7);
    for (const counter of counters) {
      expect(open(counter)).toBe(false);
      expect(open({ x: counter.x, y: counter.y + 1 })).toBe(true);
    }
  });

  it('answers OK, and a tap, from every tile along it', () => {
    for (const counter of counters) {
      const { scene, said, fished } = stoodAt(counter);
      expect(scene.answersATap(counter)).toBe(true);
      scene.tryInteract();
      expect(said).toEqual([EMPTY_COUNTER_LINE]);
      expect(fished).toEqual([]);
    }
  });

  it('is walked up to by a finger on it, or on where JOY would be stood behind it', () => {
    for (const row of [0, 1, 2]) {
      const counter = counters[3];
      const { scene } = stoodAt(counter);
      const headed: GridPosition[] = [];
      Object.assign(scene as object, {
        currentTile: { x: counter.x, y: counter.y + 3 },
        targetTile: null,
        dialogBox: { visible: false },
        bounds: { width: map.width, height: map.height },
        isBlocked: (tile: GridPosition) => !open(tile),
        hunterPackHere: () => null,
        isHunterOnCurrentMap: () => false,
        walkMarker: { headFor: (tile: GridPosition) => headed.push(tile), refuse: () => headed.push({ x: -1, y: -1 }) },
      });
      const walking = scene as unknown as { walkToTapped(tile: GridPosition, byTouch: boolean, screen: object): void; tappedWalk: { answers: boolean } | null };
      walking.walkToTapped({ x: counter.x, y: counter.y - row }, true, { x: 0, y: 0 });
      expect(headed).toEqual([counter]);
      expect(walking.tappedWalk?.answers).toBe(true);
    }
  });

  it('is only the counter: the wall behind it and the floor before it say nothing', () => {
    const { scene } = stoodAt(counters[0]);
    expect(scene.answersATap({ x: counters[0].x, y: counters[0].y - 1 })).toBe(false);
    expect(scene.answersATap({ x: counters[0].x, y: counters[0].y + 1 })).toBe(false);
  });

  it('is left to whoever stands behind it', () => {
    const area = { id: 'center', buildings: [{ kind: 'center-counter', x: 0, y: 0 }] } as unknown as MapFileArea;
    const placed = [{ id: 'center', name: 'Center', rect: { x: 40, y: 10, width: 15, height: 9 } }] as unknown as Parameters<typeof emptyCounterTiles>[1];
    expect(emptyCounterTiles([area], placed, [])).toHaveLength(7);
    expect(emptyCounterTiles([area], placed, [{ area: 'center', x: 7, y: 2 }])).toEqual([]);
    // Somebody waiting in the room is not behind the counter.
    expect(emptyCounterTiles([area], placed, [{ area: 'center', x: 4, y: 6 }])).toHaveLength(7);
  });
});
