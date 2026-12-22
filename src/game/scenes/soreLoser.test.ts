import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class {}, GameObjects: { Container: class {} }, Input: { Keyboard: { JustDown: () => false } } },
}));

import { ERRANDS, errandLoot } from '../hub/errands';
import type { GridPosition } from '../movement/gridMovement';
import type { ActiveRunSession } from '../run/RunSession';
import { holderEncounter } from '../world/heldThings';
import type { WorldLoot } from '../world/loot';
import { WorldScene } from './WorldScene';

const belt = ERRANDS.find((errand) => errand.id === 'champion-belt')!;
const POST = { x: 10, y: 10 };
const BELT = { ...errandLoot(belt), position: POST } as WorldLoot;
const RUFUS = holderEncounter(BELT.id, belt.heldBy!, 'greystone-vale', POST, 'down');

interface Driven {
  keepTheSoreLoser(): void;
  whereTrainerFell(encounter: typeof RUFUS): GridPosition | undefined;
  soreLoserOn(tile: GridPosition): boolean;
  isBlocked(tile: GridPosition): boolean;
  runSession: Pick<ActiveRunSession, 'soreLoserAt' | 'trainerBags'>;
}

/** The world as it comes back from the fight with him, the player at `player`; `walls` are shut. */
function back(player: GridPosition, options: { readonly beaten?: boolean; readonly walls?: readonly GridPosition[]; readonly session?: Driven['runSession'] } = {}): Driven {
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const shut = (x: number, y: number): boolean => (options.walls ?? []).some((wall) => wall.x === x && wall.y === y);
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale', width: 20, height: 20, warps: [], entities: [], gates: [], pois: [] },
    collisionData: Array.from({ length: 20 }, (_row, y) => Array.from({ length: 20 }, (_tile, x) => shut(x, y))),
    bounds: { width: 20, height: 20 },
    currentTile: player,
    idleFigures: [],
    collectedLootIds: new Set(),
    defeatedTrainerIds: new Set(options.beaten === false ? [] : [RUFUS.trainer.id]),
    trainerEncounters: [RUFUS],
    trainersForCurrentMap: () => [],
    lootForCurrentMap: () => [BELT],
    extractionPointsForCurrentMap: () => [],
    entitiesHolding: () => [],
    barredExitAt: () => undefined,
    theirsToWalkRound: () => false,
    isHunterOnCurrentMap: () => false,
    hunterPackHere: () => undefined,
    racerStandsOn: () => false,
    runSession: options.session ?? {},
  });
  return scene as unknown as Driven;
}

describe('a sore loser, beaten', () => {
  it('stays where he walked up to, in the way as he ever was, and is there still after another fight', () => {
    const scene = back({ x: 10, y: 13 });
    scene.keepTheSoreLoser();
    expect(scene.runSession.soreLoserAt).toEqual({ mapId: 'greystone-vale', x: 10, y: 12 });
    expect(scene.isBlocked({ x: 10, y: 12 })).toBe(true);
    expect(scene.isBlocked(POST)).toBe(false);

    const later = back({ x: 10, y: 3 }, { session: scene.runSession });
    later.keepTheSoreLoser();
    expect(later.runSession.soreLoserAt).toEqual({ mapId: 'greystone-vale', x: 10, y: 12 });
  });

  it('stays at his post, spoken to there', () => {
    const scene = back({ x: 10, y: 11 });
    scene.keepTheSoreLoser();
    expect(scene.soreLoserOn(POST)).toBe(true);
  });

  it('never shuts a way: with a wall beside where he walked to he is back at his post, and with one there too he is gone', () => {
    const beside = back({ x: 10, y: 13 }, { walls: [{ x: 9, y: 13 }] });
    beside.keepTheSoreLoser();
    expect(beside.runSession.soreLoserAt).toMatchObject(POST);

    const neither = back({ x: 10, y: 13 }, { walls: [{ x: 9, y: 13 }, { x: 9, y: 9 }] });
    neither.keepTheSoreLoser();
    expect(neither.runSession.soreLoserAt).toBeUndefined();
  });

  it('is nobody unbeaten', () => {
    const scene = back({ x: 10, y: 11 }, { beaten: false });
    scene.keepTheSoreLoser();
    expect(scene.runSession.soreLoserAt).toBeUndefined();
  });
});
