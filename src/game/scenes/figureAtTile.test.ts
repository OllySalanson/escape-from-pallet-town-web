import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import type { GridPosition } from '../movement/gridMovement';
import { RunPhase } from '../run/RunManager';
import { getWorldMap } from '../worldMap';
import type { WorldEntity } from '../world/npcs';
import { createIdleFigures, type IdleFigure } from '../world/npcIdle';
import { WorldScene } from './WorldScene';

/** The parts of the scene these tests drive, which are private to it. */
interface Driven {
  idleFigures: IdleFigure[];
  isBlocked(tile: GridPosition): boolean;
  wasMet(entity: unknown): boolean;
  entityHolds(entity: WorldEntity, tile: GridPosition): boolean;
  entitiesHolding(tile: GridPosition): WorldEntity[];
}

/**
 * The partner asks once a frame whether the tile it stands on is blocked
 * (`updatePartner`), and the answer asked every figure on the map where it
 * stood - each of those searching the townsfolk keeping a beat for itself. On
 * Greystone Vale that was a thousand figures by four hundred beats: 16ms of
 * every raid frame, standing still, on a laptop (`tools/playtest/frameSurvey.mjs`).
 * These are the real scene's own question, on the real vale, its townsfolk out.
 */
function standingOnTheVale() {
  const map = getWorldMap('greystone-vale');
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: map,
    collisionData: map.collision,
    bounds: { width: map.width, height: map.height, links: map.links },
    currentTile: { x: 0, y: 0 },
    currentInterior: null,
    hunterState: { spawned: false, defeated: false },
    idleFigures: createIdleFigures(map.entities, () => 0.5),
    caughtLegends: [],
    trainerEncounters: [],
    defeatedTrainerIds: new Set<string>(),
    activatedPoiIds: new Set<string>(),
    runSession: { manager: { phase: RunPhase.InRun, isEnraged: false, snapshot: () => ({ elapsedMs: 60_000 }) }, plan: { secrets: [] } },
  });
  return { scene: scene as unknown as Driven, map };
}

describe('whether a figure stands on a tile', () => {
  it('asks only the figures that could be on it', () => {
    const { scene, map } = standingOnTheVale();
    expect(scene.idleFigures.length).toBeGreaterThan(100);
    const asked = vi.spyOn(scene, 'wasMet');
    const open = { x: 0, y: 0 };
    for (let y = 0; y < map.height && !open.y; y += 1) {
      const x = map.collision[y].indexOf(false);
      if (x >= 0 && !map.entities.some((entity) => entity.position.x === x && entity.position.y === y)) Object.assign(open, { x, y });
    }

    expect(scene.isBlocked(open)).toBe(false);
    // It was every figure on the map, every frame.
    expect(asked.mock.calls.length).toBe(0);
  });

  it('still finds a townsperson where their beat has taken them, and on the tile they are leaving', () => {
    const { scene, map } = standingOnTheVale();
    const empty = (tile: GridPosition) =>
      !map.collision[tile.y][tile.x] && !map.entities.some((entity) => entity.position.x === tile.x && entity.position.y === tile.y);
    const walker = scene.idleFigures.find((figure) => empty({ x: figure.position.x + 1, y: figure.position.y }))!;
    const from = walker.position;
    const to = { x: from.x + 1, y: from.y };
    scene.idleFigures = scene.idleFigures.map((figure) => (figure.id === walker.id ? { ...walker, position: to, walk: { from, elapsedMs: 0 } } : figure));

    expect(scene.isBlocked(to)).toBe(true);
    expect(scene.isBlocked(from)).toBe(true);

    // Arrived: the tile left behind is free again.
    scene.idleFigures = scene.idleFigures.map((figure) => (figure.id === walker.id ? { ...walker, position: to, walk: null } : figure));
    expect(scene.isBlocked(to)).toBe(true);
    expect(scene.isBlocked(from)).toBe(map.collision[from.y][from.x]);
  });

  it('answers every tile as asking every figure on the map would, in the map\'s own order', () => {
    const { scene, map } = standingOnTheVale();
    const empty = (tile: GridPosition) =>
      !map.collision[tile.y]?.[tile.x] && !map.entities.some((entity) => entity.position.x === tile.x && entity.position.y === tile.y);
    // Every third townsperson mid-step onto a free tile beside them, so they
    // hold two tiles and neither is the one they were put on.
    scene.idleFigures = scene.idleFigures.map((figure, index) => {
      const to = [
        { x: figure.position.x + 1, y: figure.position.y },
        { x: figure.position.x, y: figure.position.y + 1 },
      ].find(empty);
      if (index % 3 !== 0 || !to) {
        return figure;
      }
      const from = { x: figure.position.x - (to.x - figure.position.x), y: figure.position.y - (to.y - figure.position.y) };
      return { ...figure, position: to, walk: { from: empty(from) ? from : figure.position, elapsedMs: 100 } };
    });
    // Every tile anything was put on or stands on, and the tiles beside each.
    const tiles = new Map<string, GridPosition>();
    const around = (tile: GridPosition) => {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const near = { x: tile.x + dx, y: tile.y + dy };
        if (near.x >= 0 && near.y >= 0 && near.x < map.width && near.y < map.height) tiles.set(`${near.x},${near.y}`, near);
      }
    };
    map.entities.forEach((entity) => around(entity.position));
    scene.idleFigures.forEach((figure) => [figure.position, ...(figure.walk ? [figure.walk.from] : [])].forEach(around));
    expect(tiles.size).toBeGreaterThan(1000);

    const differ = [...tiles.values()].filter((tile) => {
      const everyOne = map.entities.filter((entity) => scene.entityHolds(entity, tile)).map((entity) => entity.id);
      return scene.entitiesHolding(tile).map((entity) => entity.id).join() !== everyOne.join();
    });
    expect(differ).toEqual([]);
  });
});
