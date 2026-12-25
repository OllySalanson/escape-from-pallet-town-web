import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

const played: string[] = [];
vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy(
    {},
    { get: (_target, key) => (key === 'play' ? (name: string) => played.push(name) : vi.fn()) },
  ),
}));

import { Bag, type ItemId } from '../items';
import { searchPieces } from '../world/cacheSearch';
import type { GridPosition } from '../movement/gridMovement';
import { RunPhase } from '../run/RunManager';
import { getWorldMap, type BuiltInMapId } from '../worldMap';
import { EXTRACTION_POINTS, isDugExit, itemThatOpens, type ExtractionPoint } from '../world/extractionPoints';
import { WORLD_POIS, type WorldPoi } from '../world/pois';
import { SpentPresses } from '../world/spentPresses';
import { WorldScene } from './WorldScene';

/** The parts of the scene these tests drive, which are private to it. */
interface Driven {
  tryOpenBarredExitAt(tile: GridPosition): readonly string[] | null;
  tryActivatePoiAt(tile: GridPosition): readonly string[] | null;
  advanceSearch(clockMs: number): void;
  takeSearched(indices: readonly number[]): void;
  search: { said: string | null } | null;
  lastFind: { words: string; icon: string } | null;
  isBlocked(tile: GridPosition): boolean;
  isExtractionOpen(point: ExtractionPoint): boolean;
  reachableExitPositions(): GridPosition[];
}

function exitNamed(label: string): ExtractionPoint {
  const point = EXTRACTION_POINTS.find((candidate) => candidate.label === label);
  if (!point) {
    throw new Error(`no exit ${label}`);
  }
  return point;
}

function crateNamed(label: string): WorldPoi {
  const poi = WORLD_POIS.find((candidate) => candidate.label === label);
  if (!poi) {
    throw new Error(`no landmark ${label}`);
  }
  return poi;
}

/**
 * The world scene on a real shipped map in a live raid, carrying `pack`. The
 * exits are the authored ones; nothing else about the raid is under test.
 */
function inARaid(mapId: BuiltInMapId, pack: readonly ItemId[] = [], bag = new Bag()) {
  played.length = 0;
  for (const itemId of pack) {
    bag.add(itemId, 1);
  }
  const map = getWorldMap(mapId);
  const refreshExtractionMarkers = vi.fn();
  const runSession = {
    exitsOpened: [] as string[],
    cachesSearched: undefined as Record<string, unknown> | undefined,
    manager: {
      phase: RunPhase.InRun,
      snapshot: () => ({ elapsedMs: 30_000 }),
      registerFoundItem: vi.fn(),
    },
  };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: map,
    collisionData: map.collision.map((row) => [...row]),
    bag,
    runSession,
    activatedPoiIds: new Set<string>(),
    poiSprites: new Map(),
    poiLabels: new Map(),
    worldLabels: [],
    completedContracts: [],
    trainerEncounters: [],
    defeatedTrainerIds: new Set<string>(),
    hunterState: { spawned: false, defeated: false, position: null },
    idleFigures: [],
    caughtLegends: [],
    packReseated: false,
    cameras: { main: { shake: vi.fn(), flash: vi.fn() } },
    refreshExtractionMarkers,
    currentTile: { x: 0, y: 0 },
    player: { x: 0, y: 0 },
    extractionMarkers: [],
    lastFind: null,
    time: { now: 0 },
    // A search spends the arrows held as it opens (`beginSearch`): none are, here.
    controls: Object.fromEntries(['up', 'down', 'left', 'right', 'w', 'a', 's', 'd'].map((key) => [key, { isDown: false }])),
    spentPresses: new SpentPresses(),
  });
  return { scene: scene as unknown as Driven, bag, runSession, refreshExtractionMarkers };
}

/** Searches the open cache to the end and takes every piece the pack will hold. */
function searchOut(raid: ReturnType<typeof inARaid>): void {
  raid.scene.advanceSearch(60_000);
  const pieces = raid.scene.search ? searchPieces((raid.scene.search as unknown as { poi: { reward: WorldPoi['reward'] } }).poi.reward) : [];
  raid.scene.takeSearched(pieces.map((_piece, index) => index));
}

describe('a locked gate', () => {
  const gate = exitNamed('WEIR GATE');

  it('is a wall, shut, until a raid carrying its own key opens it', () => {
    const raid = inARaid('pallet-town');
    expect(raid.scene.isBlocked(gate.position)).toBe(true);
    expect(raid.scene.isExtractionOpen(gate)).toBe(false);
    // Nobody may be sent to it: not the hunter's lane, not a pushed boulder.
    expect(raid.scene.reachableExitPositions()).not.toContainEqual(gate.position);
  });

  it('clanks, shows its key and says where that is found, with no box, and opens nothing', () => {
    const raid = inARaid('pallet-town');
    expect(raid.scene.tryOpenBarredExitAt(gate.position)).toEqual([]);
    // Rubble says where its tool comes from (Bill); a key is never sold, so
    // the gate says it is a find of this map's own.
    expect(raid.scene.lastFind).toMatchObject({ words: 'THE WEIR KEY IS ON THIS MAP', icon: 'weir-key' });
    expect(played).toEqual(['landThud', 'denied']);
    expect(raid.runSession.exitsOpened).toEqual([]);
    expect(raid.scene.isBlocked(gate.position)).toBe(true);
  });

  it('on every shipped map, says its key is a find of that map', () => {
    const keyGates = EXTRACTION_POINTS.filter((point) => itemThatOpens(point) && !isDugExit(point));
    expect(keyGates.length).toBeGreaterThan(0);
    for (const point of keyGates) {
      const raid = inARaid(point.mapId as BuiltInMapId);
      expect(raid.scene.tryOpenBarredExitAt(point.position), point.label).toEqual([]);
      expect(raid.scene.lastFind?.words, point.label).toMatch(/^THE .+ IS ON THIS MAP$/);
    }
  });

  it('will not turn for a Lockpick, a Pickaxe or another map\'s key', () => {
    const raid = inARaid('pallet-town', ['lockpick', 'pickaxe', 'paddock-key']);
    raid.scene.tryOpenBarredExitAt(gate.position);
    expect(raid.scene.isExtractionOpen(gate)).toBe(false);
    expect(raid.bag.count('lockpick')).toBe(1);
  });

  it('opens to its key for the rest of the raid, and the key is not used up', () => {
    const raid = inARaid('pallet-town', ['weir-key']);
    expect(raid.scene.tryOpenBarredExitAt(gate.position)).toEqual([]);
    expect(raid.scene.lastFind).toMatchObject({ words: 'WEIR GATE IS OPEN', icon: 'weir-key' });
    expect(raid.runSession.exitsOpened).toEqual(['WEIR GATE']);
    expect(raid.refreshExtractionMarkers).toHaveBeenCalled();
    expect(raid.scene.isExtractionOpen(gate)).toBe(true);
    expect(raid.scene.isBlocked(gate.position)).toBe(false);
    expect(raid.scene.reachableExitPositions()).toContainEqual(gate.position);
    expect(raid.bag.count('weir-key')).toBe(1);
    // An open gate is just ground: facing it again says nothing.
    expect(raid.scene.tryOpenBarredExitAt(gate.position)).toBeNull();
  });
});

describe('rubble on a shipped map', () => {
  const rubble = exitNamed('ROCKFALL');

  it('is the map maker\'s Pickaxe exit: a wall until a Pickaxe digs it out', () => {
    const without = inARaid('pallet-town', ['weir-key', 'lockpick']);
    expect(without.scene.tryOpenBarredExitAt(rubble.position)).toEqual([]);
    expect(without.scene.lastFind).toMatchObject({ words: 'BILL TRADES PICKAXES', icon: 'pickaxe' });
    expect(without.scene.isBlocked(rubble.position)).toBe(true);

    const dug = inARaid('pallet-town', ['pickaxe']);
    expect(dug.scene.tryOpenBarredExitAt(rubble.position)).toEqual([]);
    expect(dug.scene.lastFind).toMatchObject({ words: 'ROCKFALL IS OPEN', icon: 'pickaxe' });
    expect(dug.scene.isExtractionOpen(rubble)).toBe(true);
    expect(dug.bag.count('pickaxe')).toBe(1);
  });
});

describe('a locked crate', () => {
  const crate = crateNamed('KILN STRONGBOX');

  it('pays nothing and spends nothing without a Lockpick: it rattles, shows one, and says who has them, with no box', () => {
    const raid = inARaid('pallet-town');
    expect(raid.scene.tryActivatePoiAt(crate.position)).toEqual([]);
    expect(raid.scene.lastFind).toMatchObject({ words: 'BILL TRADES LOCKPICKS', icon: 'lockpick' });
    expect(played).toEqual(['bagDropped', 'denied']);
    expect(raid.bag.count('super-potion')).toBe(0);
    expect(raid.scene.search ?? null).toBeNull();
    // Still there to come back to.
    expect(raid.scene.tryActivatePoiAt(crate.position)).toEqual([]);
    expect(raid.scene.search ?? null).toBeNull();
  });

  // Stepped onto, it was under the player's feet: it rattled where nobody could
  // see it, and they had their back to it.
  it('stood on, turns the player to it and rattles in front of them, until it is done or they walk on', () => {
    const raid = inARaid('pallet-town');
    const station = {
      x: 0,
      y: 0,
      depth: 0,
      setY(y: number) {
        this.y = y;
      },
      setDepth(depth: number) {
        this.depth = depth;
      },
    };
    let answering: (now: boolean) => void = () => undefined;
    const scene = Object.assign(raid.scene as object, {
      currentTile: { ...crate.position },
      targetTile: null as GridPosition | null,
      facing: 'up',
      player: { x: 0, y: 0, stop: vi.fn(), setFrame: vi.fn() },
      poiSprites: new Map([[crate.id, station]]),
      reactions: { refuse: (...given: unknown[]) => (answering = given[4] as typeof answering) },
    });
    raid.scene.tryActivatePoiAt(crate.position);
    expect(scene.facing).toBe('down');
    answering(false);
    const atRest = { y: station.y, depth: station.depth };
    answering(true);
    expect(station.y).toBeGreaterThan(atRest.y);
    expect(station.depth).toBeGreaterThan(atRest.depth);
    scene.targetTile = { x: crate.position.x, y: crate.position.y + 1 };
    answering(true);
    expect({ y: station.y, depth: station.depth }).toEqual(atRest);
  });

  it('opens to a Lockpick, which snaps in the lock, and is then searched for the whole cache', () => {
    const raid = inARaid('pallet-town', ['lockpick', 'lockpick']);
    expect(raid.scene.tryActivatePoiAt(crate.position)).toEqual([]);
    expect(raid.scene.lastFind).toMatchObject({ words: 'THE LOCKPICK SNAPPED', icon: 'lockpick' });
    expect(raid.bag.count('lockpick')).toBe(1);
    // Opening hands nothing over: what is in it comes to light as it is searched.
    for (const { itemId } of crate.reward) {
      expect(raid.bag.count(itemId)).toBe(0);
    }
    searchOut(raid);
    for (const { itemId, quantity } of crate.reward) {
      expect(raid.bag.count(itemId)).toBe(quantity);
    }
    // Opened once a raid, like every cache, and spent once it is emptied.
    expect(raid.scene.tryActivatePoiAt(crate.position)).toBeNull();
    expect(raid.bag.count('lockpick')).toBe(1);
  });

  it('opens to a pick even when the pack is full, and keeps what will not go in for later', () => {
    // A Satchel's twelve squares, eleven of them full of Potions.
    const raid = inARaid('pallet-town', [], new Bag({ potion: 11 }, { width: 4, height: 3 }));
    raid.bag.add('lockpick', 1);
    expect(raid.scene.tryActivatePoiAt(crate.position)).toEqual([]);
    expect(raid.bag.count('lockpick')).toBe(0);
    searchOut(raid);
    expect(raid.scene.search?.said).toMatch(/^NO ROOM FOR /);
    expect(played).toContain('denied');
    // Walked back to, it carries on: no second pick, the same search.
    raid.scene.search = null;
    expect(raid.scene.tryActivatePoiAt(crate.position)).toEqual([]);
    expect(raid.scene.search).not.toBeNull();
    expect(raid.runSession.cachesSearched?.[crate.id]).toBeDefined();
  });

  it('is an ordinary cache to every crate without a lock', () => {
    const open = crateNamed('TOWN PUMP');
    const raid = inARaid('pallet-town', ['lockpick']);
    raid.scene.tryActivatePoiAt(open.position);
    searchOut(raid);
    expect(raid.bag.count('lockpick')).toBe(1);
    expect(raid.bag.count('antidote')).toBe(1);
  });
});

describe('what a cache says when it opens', () => {
  // Opening a cache used to pay it out whole into a line of dialogue that
  // stopped the player. It is searched now, in a panel that stops nothing, so
  // opening one has nothing to say in a box.
  it('raises no dialogue: the search panel speaks for it', () => {
    const open = crateNamed('TOWN PUMP');
    const raid = inARaid('pallet-town');
    expect(raid.scene.tryActivatePoiAt(open.position)).toEqual([]);
    expect(raid.scene.search).not.toBeNull();
    expect(played).toContain('cacheOpen');
  });

  it('names what will not fit in capitals, and sends the player to the pack', () => {
    const open = crateNamed('TOWN PUMP');
    const raid = inARaid('pallet-town', [], new Bag({ potion: 18 }, { width: 6, height: 3 }));
    raid.scene.tryActivatePoiAt(open.position);
    searchOut(raid);
    expect(raid.scene.search?.said).toBe('NO ROOM FOR POTION: [B] PACK');
    expect(raid.bag.count('antidote')).toBe(0);
  });
});

describe("the ranger station's forecast", () => {
  // Read off the lone hunter's state, it counted down to a pack that had been
  // out on its patches for minutes (25 Dec 2026).
  it('says what the pack that keeps the map is doing, and nothing on a raid nobody hunts on', () => {
    const mast = WORLD_POIS.find((poi) => poi.effect === 'unlock-extraction')!;
    const worked = (modes: readonly string[], cameOut = true, plan = {}): string => {
      const raid = inARaid(mast.mapId as BuiltInMapId);
      const pack = { cameOut, enrageAnswered: false, hunters: modes.map((mode) => ({ mode })) };
      Object.assign(raid.runSession, { hunterPacks: new Map([[mast.mapId, pack]]), plan: { hunter: { spawnDelayMs: 90_000 }, ...plan } });
      return raid.scene.tryActivatePoiAt(mast.position)!.join(' ');
    };
    expect(worked(['waiting', 'waiting'], false)).toContain('hunters come out in about 60s');
    expect(worked(['patrol', 'beaten'])).toContain('hunters are out, each on a patch of its own');
    expect(worked(['beaten', 'beaten'])).toContain('every hunter out here is beaten');
    expect(worked(['waiting'], false, { pidgeyMission: true })).toMatch(/ is open\.$/);
  });
});

describe('the flash a landmark is worked with', () => {
  // Playtest 6: every pickup and every cache flashed the whole screen to solid
  // colour for a frame, because Phaser's flash starts fully opaque. It is a
  // glint now: whatever the camera's flash starts from is held to the peak. A
  // cache has none: it is seen to open, and a flash hid that.
  it('starts no stronger than a glint, so the map stays readable under it, and a cache has none', async () => {
    const { FLASH_PEAK_ALPHA } = await import('../ui/screenFlash');
    const mast = WORLD_POIS.find((poi) => poi.effect === 'unlock-extraction')!;
    const raid = inARaid(mast.mapId as BuiltInMapId);
    const startedAt: number[] = [];
    const flashEffect = { alpha: 1 };
    (raid.scene as unknown as { cameras: unknown }).cameras = {
      main: { shake: vi.fn(), flashEffect, flash: () => startedAt.push(flashEffect.alpha) },
    };
    const cache = WORLD_POIS.find((poi) => poi.mapId === mast.mapId && poi.effect !== 'unlock-extraction' && !poi.locked)!;
    raid.scene.tryActivatePoiAt(cache.position);
    expect(startedAt).toEqual([]);
    raid.scene.tryActivatePoiAt(mast.position);
    expect(startedAt).toHaveLength(1);
    expect(startedAt[0]).toBeLessThanOrEqual(FLASH_PEAK_ALPHA);
  });
});
