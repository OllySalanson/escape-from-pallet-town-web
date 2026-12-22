import { describe, expect, it, vi } from 'vitest';

interface StubKey {
  justDown: boolean;
  isDown: boolean;
}

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: (key: StubKey) => key?.justDown === true } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: () => vi.fn() }),
}));

import { KeyPresses } from '../input/KeyPresses';
import { PressLatch } from '../input/pressLatch';
import { Bag } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import { Pokemon, PokemonParty } from '../pokemon';
import { CHARMANDER } from '../pokemon/species';
import { RunPhase } from '../run/RunManager';
import { searchDurationMs, searchPieces, type CacheSearchState } from '../world/cacheSearch';
import { trainersOn } from '../world/mapTrainers';
import type { WorldPoi } from '../world/pois';
import { SpentPresses } from '../world/spentPresses';
import { ChunkStream } from '../world/chunkStream';
import { BAG_GLINT_LINE, bagIdFor, kitFor, travellingLightLine, type TrainerBag } from '../world/trainerBags';
import type { RunTrainerEncounter } from '../world/trainers';
import { interiorsForMap } from '../world/interiors';
import { BUILT_IN_MAP_IDS, getWorldMap } from '../worldMap';
import { WorldScene } from './WorldScene';

/** The parts of the scene these tests drive, which are private to it. */
interface Driven {
  search: { readonly poi: WorldPoi; takingAll: boolean } | null;
  runSession: { cachesSearched?: Record<string, CacheSearchState>; trainerBags?: Record<string, TrainerBag | null> };
  defeatedTrainerIds: Set<string>;
  bagLines: string[];
  dropBeatenTrainersBags(): void;
  poisHere(): readonly WorldPoi[];
  tryActivatePoiAt(tile: GridPosition, steppedOn?: boolean): readonly string[] | null;
  closeSearch(): void;
  openSearchUnderfoot(asked?: boolean): boolean;
  bagGlints(poi: WorldPoi): boolean;
  trainerBagGlints(trainer: RunTrainerEncounter): boolean;
  poiCaption(poi: WorldPoi, worked: false): string;
  createTrainerGlint(trainer: RunTrainerEncounter): void;
  tendTrainerGlints(): void;
  dropTrainerGlint(trainerId: string): void;
  clearMap(): void;
  trainerGlints: Map<string, { visible: boolean; destroyed: boolean }>;
  hunterBagOwner(hunter: { id: string; rivalId: 'blue' | 'lorelei' }): { standing: string };
  whereTrainerFell(trainer: RunTrainerEncounter): GridPosition | undefined;
  currentTile: GridPosition;
  advanceRunClock(deltaMs: number): void;
  handleSearchInput(): boolean;
}

const VALE = 'greystone-vale';

/**
 * A raid on the real vale, standing beside a real trainer of it, with the
 * seed a bag is rolled on. Keys are stubs the test presses by hand.
 */
function besideATrainer(trainer: RunTrainerEncounter, seed: number, roadside: readonly string[] = [], firstRaid = false) {
  const map = getWorldMap(VALE);
  const key = (): StubKey => ({ justDown: false, isDown: false });
  const controls = {
    up: key(), down: key(), left: key(), right: key(),
    w: key(), a: key(), s: key(), d: key(),
    interact: [key()],
    back: key(),
    phrases: [key(), key(), key(), key(), key(), key()],
  };
  const clock = { elapsedMs: 90_000 };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    controls,
    keyPresses: new KeyPresses(() => 0),
    spentPresses: new SpentPresses(),
    directionPresses: new PressLatch(),
    game: { loop: { frame: 0 } },
    currentMap: map,
    collisionData: map.collision,
    bounds: { width: map.width, height: map.height },
    currentTile: { x: trainer.position.x, y: trainer.position.y + 1 },
    targetTile: null,
    facing: 'up',
    // They turn to a crate they stand on (`WorldScene.lookIntoTheCrate`).
    player: { stop: vi.fn(), setFrame: vi.fn() },
    currentInterior: null,
    hunterState: { spawned: false, defeated: false },
    activatedPoiIds: new Set<string>(),
    collectedLootIds: new Set<string>(),
    defeatedTrainerIds: new Set<string>(),
    trainerEncounters: [trainer],
    bagLines: [],
    bagsFalling: [],
    completedContracts: [],
    mapObjects: [],
    poiSprites: new Map(),
    poiLabels: new Map(),
    packReseated: false,
    bag: new Bag(),
    search: null,
    dialogBox: { visible: false, showMessages: vi.fn(), setY: vi.fn() },
    party: new PokemonParty([new Pokemon(CHARMANDER, 10)]),
    cameras: { main: { flash: vi.fn() } },
    // A prize taken puts the raid on air (`world/onAir.ts`), on the scene's clock.
    time: { now: 0 },
    runSession: {
      seed,
      stepsTaken: 40,
      manager: {
        phase: RunPhase.InRun,
        isEnraged: false,
        isEnrageGraceExpired: false,
        snapshot: () => ({ elapsedMs: clock.elapsedMs }),
        tick: (deltaMs: number) => {
          clock.elapsedMs += deltaMs;
          return { elapsedMs: clock.elapsedMs, isEnraged: false };
        },
        registerFoundItem: vi.fn(),
      },
      plan: { hunter: { spawnDelayMs: 600_000 }, loot: {}, roadsideTrainers: roadside, ...(firstRaid ? { stagedChase: true } : {}) },
    },
    hunterPackHere: () => undefined,
    interrupt: vi.fn(),
    refreshExtractionMarkers: vi.fn(),
    refreshRunTimerHud: vi.fn(),
    createPoi: vi.fn(),
    trainerGlints: new Map(),
    // The ground still to be made, which the map drops with it (`world/chunkStream.ts`).
    chunkStream: new ChunkStream(),
    worldLabels: [],
    watchedGround: [],
    figureGlints: [],
    trainersForCurrentMap: () => [trainer],
    // Where a bag may lie is `boulderMayRest`'s, tested with the boulders; here only open ground matters.
    boulderMayRest: (tile: GridPosition) => map.collision[tile.y]?.[tile.x] === false,
    npcSprites: new Map(),
    npcAppearances: new Map(),
    lootSprites: new Map(),
    prizeLabels: new Map(),
    prizeGleams: new Map(),
    contractMarkers: new Map(),
    dropInLabels: new Map(),
    add: {
      graphics: () => {
        const mark = {
          y: 0, visible: true, destroyed: false,
          setDepth: () => mark, fillStyle: () => mark, fillRect: () => mark,
          setPosition: (_x: number, y: number) => { mark.y = y; return mark; },
          setVisible: (visible: boolean) => { mark.visible = visible; return mark; },
          destroy: () => { mark.destroyed = true; },
        };
        return mark;
      },
    },
    removePoi: vi.fn(),
    renderSearch: vi.fn(),
  });
  const driven = scene as unknown as Driven;
  return { scene: driven, controls, bag: (scene as unknown as { bag: Bag }).bag };
}

/** A hiker of the vale: a rucksack is carried nine times in ten. */
const hiker = trainersOn(VALE).find((encounter) => encounter.design === 'hiker' && encounter.bossId === undefined)!;

/** The first raid seed whose roll gives this trainer a bag. */
function seedWithABag(trainer: RunTrainerEncounter): number {
  for (let seed = 1; ; seed += 1) {
    const { scene } = besideATrainer(trainer, seed);
    scene.defeatedTrainerIds.add(trainer.trainer.id);
    scene.dropBeatenTrainersBags();
    if (scene.runSession.trainerBags?.[bagIdFor(trainer.trainer.id)]) {
      return seed;
    }
  }
}

describe("a beaten trainer's bag in a raid", () => {
  it('drops nothing for a trainer not yet beaten', () => {
    const { scene } = besideATrainer(hiker, 1);
    scene.dropBeatenTrainersBags();
    expect(scene.runSession.trainerBags ?? {}).toEqual({});
    expect(scene.poisHere().some((poi) => poi.id === bagIdFor(hiker.trainer.id))).toBe(false);
  });

  it('lies on the tile the trainer stood on, named for them and their kind, once beaten', () => {
    const seed = seedWithABag(hiker);
    const { scene } = besideATrainer(hiker, seed);
    scene.defeatedTrainerIds.add(hiker.trainer.id);
    scene.dropBeatenTrainersBags();

    // Drawn once, by the map's own caches: a second drawing here left a
    // caption behind that never changed while the bag was searched.
    expect((scene as unknown as { createPoi: ReturnType<typeof vi.fn> }).createPoi).not.toHaveBeenCalled();
    const bag = scene.poisHere().find((poi) => poi.id === bagIdFor(hiker.trainer.id))!;
    expect(bag.position).toEqual(hiker.position);
    expect(bag.label).toBe(`${hiker.trainer.name}'S ${kitFor('hiker').noun}`);
    expect(bag.reward.length).toBeGreaterThan(0);
  });

  it('is rolled once: the world rebuilt after the next fight finds the same bag where it was', () => {
    const seed = seedWithABag(hiker);
    const { scene } = besideATrainer(hiker, seed);
    scene.defeatedTrainerIds.add(hiker.trainer.id);
    scene.dropBeatenTrainersBags();
    const first = scene.runSession.trainerBags![bagIdFor(hiker.trainer.id)];
    scene.dropBeatenTrainersBags();
    expect(scene.runSession.trainerBags![bagIdFor(hiker.trainer.id)]).toBe(first);
  });

  it('is searched as a cache is, and everything in it goes into the pack', () => {
    const seed = seedWithABag(hiker);
    const { scene, controls, bag } = besideATrainer(hiker, seed);
    scene.defeatedTrainerIds.add(hiker.trainer.id);
    scene.dropBeatenTrainersBags();
    const dropped = scene.runSession.trainerBags![bagIdFor(hiker.trainer.id)]!;

    expect(scene.tryActivatePoiAt(hiker.position)).toEqual([]);
    expect(scene.search?.poi.id).toBe(dropped.id);
    controls.interact[0].justDown = true;
    scene.handleSearchInput();
    controls.interact[0].justDown = false;
    for (let spent = 0; spent < searchDurationMs(searchPieces(dropped.reward)); spent += 16) {
      scene.advanceRunClock(16);
    }

    for (const { itemId, quantity } of dropped.reward) {
      expect(bag.count(itemId), itemId).toBe(quantity);
    }
    expect(scene.search).toBeNull();
    expect(scene.tryActivatePoiAt(hiker.position)).toBeNull();
  });

  it('says so when the trainer beaten had no bag on them, and lays nothing', () => {
    const swimmer = trainersOn(VALE).find((encounter) => kitFor(encounter.design).carried < 0.5 && encounter.bossId === undefined)!;
    for (let seed = 1; seed < 200; seed += 1) {
      const { scene } = besideATrainer(swimmer, seed);
      scene.defeatedTrainerIds.add(swimmer.trainer.id);
      scene.dropBeatenTrainersBags();
      if (scene.runSession.trainerBags?.[bagIdFor(swimmer.trainer.id)] === null) {
        expect(scene.bagLines).toEqual([travellingLightLine(swimmer.trainer.name)]);
        expect(scene.poisHere().some((poi) => poi.id === bagIdFor(swimmer.trainer.id))).toBe(false);
        // Rolled once: the next rebuild says nothing more.
        scene.bagLines.length = 0;
        scene.dropBeatenTrainersBags();
        expect(scene.bagLines).toEqual([]);
        return;
      }
    }
    throw new Error('no raid in 200 left the swimmer without a bag');
  });

  it("drops a roadside trainer's bag with its signature piece alone, and shows no glint over them", () => {
    for (let seed = 1; seed < 60; seed += 1) {
      const { scene } = besideATrainer(hiker, seed, [hiker.trainer.id]);
      expect(scene.trainerBagGlints(hiker)).toBe(false);
      scene.defeatedTrainerIds.add(hiker.trainer.id);
      scene.dropBeatenTrainersBags();
      const bag = scene.runSession.trainerBags![bagIdFor(hiker.trainer.id)];
      if (bag) {
        expect(bag.reward).toHaveLength(1);
        expect(kitFor('hiker').signature.map((row) => row.itemId)).toContain(bag.reward[0].itemId);
      }
    }
  });

  it('glints over a trainer whose bag holds a prize, before the fight, and on the bag only while the prize is in it', () => {
    let seed = 1;
    for (; seed < 2000; seed += 1) {
      if (besideATrainer(hiker, seed).scene.trainerBagGlints(hiker)) break;
    }
    const { scene, controls } = besideATrainer(hiker, seed);
    scene.defeatedTrainerIds.add(hiker.trainer.id);
    scene.dropBeatenTrainersBags();
    const dropped = scene.runSession.trainerBags![bagIdFor(hiker.trainer.id)]!;
    expect(['rare', 'treasure']).toContain(dropped.best);
    const poi = scene.poisHere().find((candidate) => candidate.id === dropped.id)!;
    expect(scene.bagGlints(poi)).toBe(true);

    scene.tryActivatePoiAt(hiker.position);
    controls.interact[0].justDown = true;
    scene.handleSearchInput();
    controls.interact[0].justDown = false;
    for (let spent = 0; spent < searchDurationMs(searchPieces(dropped.reward)); spent += 16) {
      scene.advanceRunClock(16);
    }
    expect(scene.bagGlints(poi)).toBe(false);
  });

  it('does not open a half-searched bag again on a passing step, only when faced and asked', () => {
    const seed = seedWithABag(hiker);
    const { scene } = besideATrainer(hiker, seed);
    scene.defeatedTrainerIds.add(hiker.trainer.id);
    scene.dropBeatenTrainersBags();
    expect(scene.tryActivatePoiAt(hiker.position, true)).toEqual([]);
    scene.closeSearch();
    expect(scene.tryActivatePoiAt(hiker.position, true)).toBeNull();
    expect(scene.search).toBeNull();
    expect(scene.tryActivatePoiAt(hiker.position)).toEqual([]);
    expect(scene.search).not.toBeNull();
  });

  it('opens a half-searched bag again for a player who steps back on to it and stops, but not one walking on through', () => {
    // The captain, 1 Dec 2026: off a beaten trainer's bag and back on to it,
    // and nothing offered to pick anything up.
    const seed = seedWithABag(hiker);
    const { scene, controls } = besideATrainer(hiker, seed);
    scene.defeatedTrainerIds.add(hiker.trainer.id);
    scene.dropBeatenTrainersBags();
    scene.tryActivatePoiAt(hiker.position, true);
    scene.closeSearch();

    scene.currentTile = { ...hiker.position };
    expect(scene.tryActivatePoiAt(hiker.position, true)).toBeNull();
    controls.up.isDown = true;
    expect(scene.openSearchUnderfoot()).toBe(false);
    controls.up.isDown = false;
    expect(scene.openSearchUnderfoot()).toBe(true);
    expect(scene.search?.poi.id).toBe(bagIdFor(hiker.trainer.id));
  });

  it("always puts a find in the bags of a new save's first raid, roadside or not: the first bags sell bags", () => {
    let bags = 0;
    for (let seed = 1; seed < 80; seed += 1) {
      const { scene } = besideATrainer(hiker, seed, [hiker.trainer.id], true);
      scene.defeatedTrainerIds.add(hiker.trainer.id);
      scene.dropBeatenTrainersBags();
      const bag = scene.runSession.trainerBags![bagIdFor(hiker.trainer.id)];
      expect(bag, `seed ${seed}: travelling light on a first raid`).not.toBeNull();
      bags += 1;
      expect(bag!.best, `seed ${seed}`).not.toBe('basic');
    }
    expect(bags).toBe(79);
  });

  it('keeps saying SOMETHING GLINTS INSIDE on an opened bag until its prize is taken, not only before it is opened', () => {
    let seed = 1;
    for (; seed < 2000; seed += 1) {
      if (besideATrainer(hiker, seed).scene.trainerBagGlints(hiker)) break;
    }
    const { scene, controls } = besideATrainer(hiker, seed);
    scene.defeatedTrainerIds.add(hiker.trainer.id);
    scene.dropBeatenTrainersBags();
    const poi = () => scene.poisHere().find((candidate) => candidate.id === bagIdFor(hiker.trainer.id))!;
    expect(scene.poiCaption(poi(), false)).toContain(BAG_GLINT_LINE);

    // Opened and walked away from with the find still to come to light.
    scene.tryActivatePoiAt(hiker.position);
    scene.advanceRunClock(16);
    scene.closeSearch();
    expect(scene.poiCaption(poi(), false)).toMatch(/OPENED: \d+ STILL INSIDE\nSOMETHING GLINTS INSIDE/);

    scene.tryActivatePoiAt(hiker.position);
    controls.interact[0].justDown = true;
    scene.handleSearchInput();
    controls.interact[0].justDown = false;
    for (let spent = 0; spent < searchDurationMs(searchPieces(poi().reward)); spent += 16) {
      scene.advanceRunClock(16);
    }
    expect(scene.poisHere().some((candidate) => candidate.id === bagIdFor(hiker.trainer.id))).toBe(true);
    expect(scene.bagGlints(poi())).toBe(false);
  });

  it('hides the mark over a trainer while the player is beside them, takes it down when they come, and drops it with the map', () => {
    const { scene } = besideATrainer(hiker, 1);
    scene.createTrainerGlint(hiker);
    const mark = scene.trainerGlints.get(hiker.trainer.id)!;
    scene.currentTile = { x: hiker.position.x, y: hiker.position.y - 4 };
    scene.tendTrainerGlints();
    expect(mark.visible).toBe(true);
    scene.currentTile = { x: hiker.position.x + 1, y: hiker.position.y - 1 };
    scene.tendTrainerGlints();
    expect(mark.visible).toBe(false);

    scene.dropTrainerGlint(hiker.trainer.id);
    expect(mark.destroyed).toBe(true);
    expect(scene.trainerGlints.size).toBe(0);

    scene.createTrainerGlint(hiker);
    scene.clearMap();
    expect(scene.trainerGlints.size).toBe(0);
  });

  it('rolls only the first hunter a raid beats at a hunter\'s odds, and every later one at a veteran\'s', () => {
    const { scene } = besideATrainer(hiker, 1);
    expect(scene.hunterBagOwner({ id: 'hunter:a', rivalId: 'blue' }).standing).toBe('hunter');
    // A first hunter whose bag found nowhere to fall did not use the raid's hunter-odds bag up.
    scene.runSession.trainerBags = { [bagIdFor('hunter:a')]: null };
    expect(scene.hunterBagOwner({ id: 'hunter:b', rivalId: 'lorelei' }).standing).toBe('hunter');
    scene.runSession.trainerBags = {
      [bagIdFor('hunter:a')]: { id: bagIdFor('hunter:a'), mapId: VALE, position: { x: 0, y: 0 }, label: 'BLUE', reward: [], best: 'basic' },
    };
    expect(scene.hunterBagOwner({ id: 'hunter:b', rivalId: 'lorelei' }).standing).toBe('veteran');
  });

  it("drops a watching trainer's bag where the fight was - beside the player they walked up to - not back at their post", () => {
    const { scene } = besideATrainer(hiker, 1);
    // Spoken to from beside them: the bag is on their own tile.
    expect(scene.whereTrainerFell(hiker)).toEqual(hiker.position);
    // Caught down their line: they walked up, and fell on the tile between the
    // player and their post - not behind the player, not back at the post.
    const map = getWorldMap(VALE);
    const open = (tile: GridPosition): boolean => map.collision[tile.y]?.[tile.x] === false;
    const line = [1, 2, 3, 4, 5]
      .flatMap((d) => [{ x: hiker.position.x, y: hiker.position.y + d }, { x: hiker.position.x, y: hiker.position.y - d }, { x: hiker.position.x + d, y: hiker.position.y }, { x: hiker.position.x - d, y: hiker.position.y }])
      .find((tile) => {
        const away = Math.abs(tile.x - hiker.position.x) + Math.abs(tile.y - hiker.position.y);
        const toward = { x: tile.x + Math.sign(hiker.position.x - tile.x), y: tile.y + Math.sign(hiker.position.y - tile.y) };
        return away >= 3 && open(tile) && open(toward);
      })!;
    scene.currentTile = line;
    const toward = { x: line.x + Math.sign(hiker.position.x - line.x), y: line.y + Math.sign(hiker.position.y - line.y) };
    expect(scene.whereTrainerFell(hiker)).toEqual(toward);
    // That tile taken (an exit, a piece of loot), it falls on the nearest free one instead.
    (scene as unknown as { boulderMayRest: (tile: GridPosition) => boolean }).boulderMayRest = (tile) =>
      open(tile) && !(tile.x === toward.x && tile.y === toward.y);
    const moved = scene.whereTrainerFell(hiker)!;
    expect(moved).not.toEqual(toward);
    expect(moved).not.toEqual(line);
    expect(Math.max(Math.abs(moved.x - toward.x), Math.abs(moved.y - toward.y))).toBeLessThanOrEqual(2);
  });

  it("keeps the mark of a trainer under a roof hidden from outside it, and shows it under that roof", () => {
    // The vale is roofed nowhere today; a shipped map with a cave stands in, as a map that gains one would.
    const roofedMap = BUILT_IN_MAP_IDS.find((id) => interiorsForMap(id).length > 0)!;
    const interior = interiorsForMap(roofedMap)[0];
    const map = getWorldMap(roofedMap);
    const inside = Array.from({ length: interior.roof.width * interior.roof.height }, (_, index) => ({
      x: interior.roof.x + (index % interior.roof.width),
      y: interior.roof.y + Math.floor(index / interior.roof.width),
    })).filter((tile) => map.collision[tile.y]?.[tile.x] === false);
    const post = inside[0];
    const standing = inside.find((tile) => Math.abs(tile.x - post.x) + Math.abs(tile.y - post.y) >= 3)!;
    const roofed = { ...hiker, mapId: roofedMap, position: post };
    const { scene } = besideATrainer(roofed, 1);
    (scene as unknown as { currentMap: unknown }).currentMap = map;
    scene.createTrainerGlint(roofed);
    const mark = scene.trainerGlints.get(roofed.trainer.id)!;
    scene.currentTile = { x: interior.roof.x - 6, y: interior.roof.y - 6 };
    (scene as unknown as { currentInterior: unknown }).currentInterior = null;
    scene.tendTrainerGlints();
    expect(mark.visible).toBe(false);
    scene.currentTile = standing;
    (scene as unknown as { currentInterior: unknown }).currentInterior = interior;
    scene.tendTrainerGlints();
    expect(mark.visible).toBe(true);
  });
});
