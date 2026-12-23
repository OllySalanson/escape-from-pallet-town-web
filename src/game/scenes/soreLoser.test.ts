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
  it('has his say where he walked up to, stamps off two tiles, and is there still after another fight', () => {
    const scene = back({ x: 10, y: 14 });
    scene.keepTheSoreLoser();
    const at = { mapId: 'greystone-vale', x: 12, y: 13, from: { x: 10, y: 13 } };
    expect(scene.runSession.soreLoserAt).toEqual(at);
    expect(scene.isBlocked({ x: 12, y: 13 })).toBe(true);
    expect(scene.isBlocked({ x: 10, y: 13 })).toBe(false);
    expect(scene.isBlocked(POST)).toBe(false);

    const later = back({ x: 10, y: 3 }, { session: scene.runSession });
    later.keepTheSoreLoser();
    expect(later.runSession.soreLoserAt).toEqual(at);
  });

  it('stamps off across the screen, where your own head hides none of it, and never past you', () => {
    for (const [player, lies] of [
      [{ x: 10, y: 11 }, { x: 12, y: 10 }],
      [{ x: 10, y: 9 }, { x: 12, y: 10 }],
      [{ x: 9, y: 10 }, { x: 12, y: 10 }],
      [{ x: 11, y: 10 }, { x: 8, y: 10 }],
    ]) {
      const scene = back(player);
      scene.keepTheSoreLoser();
      expect(scene.runSession.soreLoserAt).toEqual({ mapId: 'greystone-vale', ...lies, from: POST });
      expect(scene.soreLoserOn(lies)).toBe(true);
    }
  });

  it('never shuts a way: he stops short of a wall, and with no open ground to have it on he is gone', () => {
    // Each wall is beside where he would have gone: the other way, then straight off, then only one tile.
    const walls = [{ x: 13, y: 10 }, { x: 7, y: 10 }, { x: 10, y: 7 }];
    for (const [built, lies] of [[1, { x: 8, y: 10 }], [2, { x: 10, y: 8 }], [3, { x: 11, y: 10 }]] as const) {
      const short = back({ x: 10, y: 11 }, { walls: walls.slice(0, built) });
      short.keepTheSoreLoser();
      expect(short.runSession.soreLoserAt).toMatchObject(lies);
    }
    // Nothing is walked through to get to open ground behind it.
    const behind = back({ x: 9, y: 10 }, { walls: [{ x: 11, y: 10 }] });
    behind.keepTheSoreLoser();
    expect(behind.runSession.soreLoserAt).toBeUndefined();

    const alley = back({ x: 10, y: 13 }, { walls: Array.from({ length: 20 }, (_wall, y) => [{ x: 9, y }, { x: 11, y }]).flat() });
    alley.keepTheSoreLoser();
    expect(alley.runSession.soreLoserAt).toBeUndefined();
  });

  it('has your partner smile once his own MANKEY has sat down on him, and not over its face before', () => {
    const scene = back({ x: 10, y: 11 });
    const joy = { emote: 'happy', quiet: false };
    const mankey = { sat: false, update: vi.fn() };
    const gladOf = vi.fn();
    Object.assign(scene as object, {
      tantrum: { tile: { x: 12, y: 10 }, begin: vi.fn(), update: vi.fn() },
      hisMankey: mankey,
      partner: { gladOf },
      gladOnceTheyAreGone: joy,
      dialogBox: { visible: false },
      toHoldUp: [],
    });
    const tend = () => (scene as unknown as { tendTantrum(deltaMs: number): void }).tendTantrum(16);
    tend();
    expect(gladOf).not.toHaveBeenCalled();
    mankey.sat = true;
    tend();
    tend();
    expect(gladOf.mock.calls).toEqual([[joy]]);
  });

  it('is nobody unbeaten', () => {
    const scene = back({ x: 10, y: 11 }, { beaten: false });
    scene.keepTheSoreLoser();
    expect(scene.runSession.soreLoserAt).toBeUndefined();
  });
});
