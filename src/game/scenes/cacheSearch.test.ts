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

const played: string[] = [];
vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy(
    {},
    { get: (_target, key) => (key === 'play' ? (name: string) => played.push(name) : vi.fn()) },
  ),
}));

import { KeyPresses } from '../input/KeyPresses';
import { PressLatch } from '../input/pressLatch';
import { Bag } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import { Pokemon, PokemonParty } from '../pokemon';
import { CHARMANDER } from '../pokemon/species';
import { RunPhase } from '../run/RunManager';
import type { CacheSearchState } from '../world/cacheSearch';
import { searchDurationMs, searchPieces } from '../world/cacheSearch';
import {
  DEFAULT_HUNTER_TUNING,
  findHunterPursuitPath,
  findHunterSpawnTile,
  HUNTER_IDLE_STEP_MS,
  type HunterState,
} from '../world/hunter';
import { cacheSurprise } from '../world/cacheSurprise';
import type { WorldPoi } from '../world/pois';
import { SpentPresses } from '../world/spentPresses';
import { getWorldMap } from '../worldMap';
import type { BagFinds } from './BagScene';
import { WorldScene } from './WorldScene';

/** The parts of the scene these tests drive, which are private to it. */
interface Driven {
  hunterState: HunterState;
  search: { readonly poi: WorldPoi; takingAll: boolean; said: string | null } | null;
  runSession: { cachesSearched?: Record<string, CacheSearchState> };
  tryActivatePoiAt(tile: GridPosition): readonly string[] | null;
  advanceRunClock(deltaMs: number): void;
  handleSearchInput(): boolean;
}

/**
 * A raid on the real Floodplain with a cache on the player's own tile - the
 * Flooded Supply Vault, carried there - and the hunter where its real arrival
 * search puts it, a few steps off. Keys are stubs the test presses by hand.
 */
function searchingWithTheHunterNear() {
  played.length = 0;
  const map = getWorldMap('floodplain-relay');
  const isBlocked = (tile: GridPosition): boolean => map.collision[tile.y]?.[tile.x] !== false;
  const bounds = { width: map.width, height: map.height };
  const player = map.collision
    .flatMap((row, y) => row.map((_blocked, x) => ({ x, y })))
    .find((tile) => !isBlocked(tile) && findHunterSpawnTile(tile, bounds, isBlocked) !== null)!;
  const hunter = findHunterSpawnTile(player, bounds, isBlocked, (tiles) => tiles[0])!;
  const vault = map.pois.find((poi) => poi.id === 'floodplain-supply-vault')!;
  const cache: WorldPoi = { ...vault, position: player };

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
    talkOpenMs: 0,
    currentMap: { ...map, pois: [cache] },
    collisionData: map.collision,
    bounds,
    currentTile: player,
    targetTile: null,
    facing: 'down',
    // They turn to a crate they stand on (`WorldScene.lookIntoTheCrate`).
    player: { stop: vi.fn(), setFrame: vi.fn() },
    currentInterior: null,
    hunterNear: false,
    hunterFacing: 'down',
    hunterStillMs: 0,
    hunterState: { spawned: true, defeated: false, mapId: map.id, position: hunter },
    activatedPoiIds: new Set<string>(),
    defeatedTrainerIds: new Set<string>(),
    completedContracts: [],
    poiSprites: new Map(),
    poiLabels: new Map(),
    packReseated: false,
    bag: new Bag(),
    search: null,
    dialogBox: { visible: false, showMessages: vi.fn(), setY: vi.fn() },
    party: new PokemonParty([new Pokemon(CHARMANDER, 10)]),
    cameras: { main: { flash: vi.fn() } },
    runSession: {
      stepsTaken: 40,
      manager: {
        phase: RunPhase.InRun,
        isEnraged: false,
        isEnrageGraceExpired: false,
        remainingMs: () => 60_000,
        snapshot: () => ({ elapsedMs: clock.elapsedMs }),
        tick: (deltaMs: number) => {
          clock.elapsedMs += deltaMs;
          return { elapsedMs: clock.elapsedMs, isEnraged: false };
        },
        registerFoundItem: vi.fn(),
      },
      plan: { loot: {}, hunter: { ...DEFAULT_HUNTER_TUNING, spawnDelayMs: 60_000 } },
    },
    placeFigure: vi.fn(),
    createHunterSprite: vi.fn(),
    playCutscene: vi.fn(),
    hunterBlocker: () => isBlocked,
    findHunterSpawnTile: () => hunter,
    interrupt: vi.fn(),
    refreshExtractionMarkers: vi.fn(),
    refreshRunTimerHud: vi.fn(),
  });
  const driven = scene as unknown as Driven;
  const press = (stub: StubKey) => {
    stub.justDown = true;
    const answered = driven.handleSearchInput();
    stub.justDown = false;
    return answered;
  };
  const stepsToHunter = (): number =>
    findHunterPursuitPath(driven.hunterState.position!, player, bounds, isBlocked).length + 1;
  return { scene: driven, controls, press, clock, cache, stepsToHunter, bag: (scene as unknown as { bag: Bag }).bag };
}

/** Runs the raid clock on for `ms`, a frame at a time, as `update` does. */
function frames(scene: Driven, ms: number): void {
  for (let spent = 0; spent < ms; spent += 16) {
    scene.advanceRunClock(16);
  }
}

describe('searching a cache in a raid', () => {
  it('opens a search rather than paying out, and hands nothing over until it is found and taken', () => {
    const { scene, bag, cache } = searchingWithTheHunterNear();
    expect(scene.tryActivatePoiAt(cache.position)).toEqual([]);
    expect(scene.search?.poi.id).toBe(cache.id);
    for (const { itemId } of cache.reward) {
      expect(bag.count(itemId)).toBe(0);
    }
  });

  it('has something under the usual things one raid in six, last to come to light, and never on a raid led to one thing', () => {
    const { scene, cache } = searchingWithTheHunterNear();
    const plan = (scene.runSession as { plan: Record<string, unknown> }).plan;
    const holds = () => (scene as unknown as { cacheReward(poi: WorldPoi): WorldPoi['reward'] }).cacheReward(cache);
    expect(holds()).toEqual(cache.reward);
    let seed = 1;
    while (!cacheSurprise(seed, cache.id, cache.reward)) seed += 1;
    plan.seed = seed;
    expect(holds()).toEqual([...cache.reward, { itemId: cacheSurprise(seed, cache.id, cache.reward), quantity: 1 }]);
    plan.guidedMission = { errandId: 'medicine-bag', itemId: 'medicine-bag', held: true };
    expect(holds()).toEqual(cache.reward);
  });

  it('holds the raid clock while a name is asked for, as the naming screen does', () => {
    const { scene, clock } = searchingWithTheHunterNear();
    (scene as unknown as { beingNamed: unknown }).beingNamed = {};
    const before = clock.elapsedMs;
    frames(scene, 1_600);
    expect(clock.elapsedMs).toBe(before);
    (scene as unknown as { beingNamed: unknown }).beingNamed = undefined;
    frames(scene, 1_600);
    expect(clock.elapsedMs).toBeGreaterThan(before);
  });

  it('is the player\'s own time: the raid clock runs through it and the hunter keeps coming', () => {
    const { scene, clock, cache, stepsToHunter } = searchingWithTheHunterNear();
    const before = stepsToHunter();
    scene.tryActivatePoiAt(cache.position);

    frames(scene, HUNTER_IDLE_STEP_MS + 100);

    expect(clock.elapsedMs).toBeGreaterThanOrEqual(90_000 + HUNTER_IDLE_STEP_MS);
    expect(stepsToHunter()).toBeLessThan(before);
    // And the search got on with it in the same time.
    expect(scene.runSession.cachesSearched?.[cache.id]?.searchedMs).toBeGreaterThan(0);
  });

  it('takes a row by its number once it has come to light, and not before - all of that thing, however many', () => {
    const { scene, press, controls, bag, cache } = searchingWithTheHunterNear();
    const pieces = searchPieces(cache.reward);
    const first = cache.reward[0];
    expect(first.quantity).toBeGreaterThan(1);
    scene.tryActivatePoiAt(cache.position);

    expect(press(controls.phrases[0])).toBe(true);
    expect(bag.count(first.itemId)).toBe(0);

    frames(scene, searchDurationMs(pieces));
    press(controls.phrases[0]);
    // One key, one row, the whole of it: never "1 takes one, 2 takes the other".
    expect(bag.count(first.itemId)).toBe(first.quantity);
    expect(scene.runSession.cachesSearched?.[cache.id]?.taken).toEqual(Array.from({ length: first.quantity }, (_piece, index) => index));
    expect(played).toContain('lootPickup');
  });

  it('is handed to the pack opened over it, which takes a row as its number does and is told when there is no more', () => {
    const { scene, bag, cache } = searchingWithTheHunterNear();
    const pieces = searchPieces(cache.reward);
    scene.tryActivatePoiAt(cache.position);
    const launch = vi.fn();
    const hide = vi.fn();
    Object.assign(scene as object, { scene: { pause: vi.fn(), launch }, searchPanel: { hide, render: vi.fn() } });
    Object.assign(scene.runSession as object, { secureSlot: {} });
    const opened = (): BagFinds => {
      (scene as unknown as { openBag(): void }).openBag();
      return (launch.mock.calls.at(-1)![1] as { finds: BagFinds }).finds;
    };
    // Nothing has come to light yet, so there is nothing to say.
    expect(opened().left()).toEqual([]);
    // And the pack keeps hold of what somebody has asked for.
    const { keeps } = launch.mock.calls.at(-1)![1] as { keeps: (itemId: string) => boolean };
    expect([keeps('bolthole-key'), keeps('potion')]).toEqual([true, false]);

    frames(scene, searchDurationMs(pieces));
    hide.mockClear();
    const finds = opened();
    // Its own list is not left standing under a phone's pack.
    expect(hide).toHaveBeenCalled();
    expect(finds.title).toBe(cache.label);
    expect(finds.left().map(({ itemId, quantity }) => ({ itemId, quantity }))).toEqual(cache.reward);

    // No room: nothing changes, and the pack is what says so.
    Object.assign(scene as object, { collectRunItem: () => false, makeRoomWithMoney: () => null, makeRoomForAnErrand: () => null });
    expect(finds.take(0)).toBe('refused');
    expect(scene.search?.said).toBeNull();
    delete (scene as unknown as { collectRunItem?: unknown }).collectRunItem;

    cache.reward.forEach((each, index) => {
      const last = index === cache.reward.length - 1;
      expect(finds.take(finds.left()[0].row)).toBe(last ? 'over' : 'taken');
      expect(bag.count(each.itemId)).toBe(each.quantity);
    });
    expect(finds.left()).toEqual([]);
  });

  it('takes everything with the interact key, including what has not come to light yet, and is then spent', () => {
    const { scene, press, controls, bag, cache } = searchingWithTheHunterNear();
    const pieces = searchPieces(cache.reward);
    scene.tryActivatePoiAt(cache.position);
    press(controls.interact[0]);
    expect(scene.search?.takingAll).toBe(true);

    frames(scene, searchDurationMs(pieces));

    for (const { itemId, quantity } of cache.reward) {
      expect(bag.count(itemId)).toBe(quantity);
    }
    expect(scene.search).toBeNull();
    expect(scene.tryActivatePoiAt(cache.position)).toBeNull();
  });

  it('takes everything with the interact key even when an errand\'s thing is among it, and only then says the find', () => {
    // SPACE ALL on MEOWTH'S HOARD took the BOLTHOLE KEY alone: Oak broke in
    // about the bike and a second SPACE took the rest (usability test, 12 Dec 2026).
    const { scene, press, controls, bag, cache } = searchingWithTheHunterNear();
    const pieces = searchPieces(cache.reward);
    const errandThing = cache.reward[0].itemId;
    const found = ['You found the thing!', "OAK: The bike's coming to WESTWARD ROAD!"];
    const interrupt = vi.fn();
    Object.assign(scene as object, {
      interrupt,
      errandThingFound: (itemId: string) => (itemId === errandThing ? found : null),
    });
    scene.tryActivatePoiAt(cache.position);
    frames(scene, searchDurationMs(pieces));

    press(controls.interact[0]);

    for (const { itemId, quantity } of cache.reward) {
      expect(bag.count(itemId)).toBe(quantity);
    }
    expect(scene.search).toBeNull();
    expect(interrupt).toHaveBeenCalledTimes(1);
    expect(interrupt).toHaveBeenCalledWith(found);
    expect(scene.tryActivatePoiAt(cache.position)).toBeNull();
  });

  it('pressed before the rest has come to light, holds the errand\'s find until the rest is in too', () => {
    const { scene, press, controls, bag, cache } = searchingWithTheHunterNear();
    const pieces = searchPieces(cache.reward);
    const errandThing = cache.reward[0].itemId;
    const found = ['You found the thing!'];
    const interrupt = vi.fn();
    Object.assign(scene as object, {
      interrupt,
      errandThingFound: (itemId: string) => (itemId === errandThing ? found : null),
    });
    scene.tryActivatePoiAt(cache.position);
    press(controls.interact[0]);

    // The errand's thing comes to light first and is taken; the box waits.
    frames(scene, searchDurationMs(pieces.slice(0, 1)) + 50);
    expect(bag.count(errandThing)).toBeGreaterThan(0);
    expect(interrupt).not.toHaveBeenCalled();
    expect(scene.search?.poi.id).toBe(cache.id);

    frames(scene, searchDurationMs(pieces));
    for (const { itemId, quantity } of cache.reward) {
      expect(bag.count(itemId)).toBe(quantity);
    }
    expect(scene.search).toBeNull();
    expect(interrupt).toHaveBeenCalledTimes(1);
    expect(interrupt).toHaveBeenCalledWith(found);
  });

  it('takes only the row asked for when that row is an errand\'s thing', () => {
    const { scene, press, controls, bag, cache } = searchingWithTheHunterNear();
    const pieces = searchPieces(cache.reward);
    const errandThing = cache.reward[0].itemId;
    Object.assign(scene as object, {
      errandThingFound: (itemId: string) => (itemId === errandThing ? ['You found the thing!'] : null),
    });
    scene.tryActivatePoiAt(cache.position);
    frames(scene, searchDurationMs(pieces));

    press(controls.phrases[0]);

    expect(bag.count(errandThing)).toBe(cache.reward[0].quantity);
    for (const { itemId } of cache.reward.slice(1)) {
      expect(bag.count(itemId)).toBe(0);
    }
  });

  it('stays open under the arrow that walked the player onto it, and closes on the next press', () => {
    // The captain's trainer bags in Cerulean Gym: walked onto with the arrow
    // held, the search flashed up and closed on the next frame, and a bag once
    // opened does not open again for a passing step.
    const { scene, press, controls, cache } = searchingWithTheHunterNear();
    controls.left.isDown = true;
    scene.tryActivatePoiAt(cache.position);

    expect(scene.handleSearchInput()).toBe(false);
    expect(scene.search?.poi.id).toBe(cache.id);
    frames(scene, 500);
    expect(scene.handleSearchInput()).toBe(false);
    expect(scene.search?.poi.id).toBe(cache.id);

    controls.left.isDown = false;
    scene.handleSearchInput();
    expect(scene.search?.poi.id).toBe(cache.id);
    controls.left.isDown = true;
    press(controls.left);
    expect(scene.search).toBeNull();
  });

  it('closes on BACK where the player stands, as every other box does, and takes nothing', () => {
    // A new phone player, 22 Dec 2026: at their own lost bag BACK did nothing.
    const { scene, press, controls, bag, cache } = searchingWithTheHunterNear();
    const at = { ...(scene as unknown as { currentTile: { x: number; y: number } }).currentTile };
    scene.tryActivatePoiAt(cache.position);
    frames(scene, searchDurationMs(searchPieces(cache.reward)));

    expect(press(controls.back)).toBe(true);

    expect(scene.search).toBeNull();
    for (const { itemId } of cache.reward) {
      expect(bag.count(itemId)).toBe(0);
    }
    // Nor does one stood on open again by itself under a player who has just shut it.
    expect((scene as unknown as { currentTile: unknown }).currentTile).toEqual(at);
    expect((scene as unknown as { searchShutAt: unknown }).searchShutAt).toEqual(at);
  });

  it('closes when the player walks away, keeps what was taken, and carries on when they come back', () => {
    const { scene, press, controls, bag, cache } = searchingWithTheHunterNear();
    const pieces = searchPieces(cache.reward);
    scene.tryActivatePoiAt(cache.position);
    frames(scene, searchDurationMs(pieces));
    press(controls.phrases[0]);

    controls.left.isDown = true;
    expect(press(controls.left)).toBe(false);
    controls.left.isDown = false;
    expect(scene.search).toBeNull();
    expect(bag.count(cache.reward[0].itemId)).toBe(cache.reward[0].quantity);

    expect(scene.tryActivatePoiAt(cache.position)).toEqual([]);
    expect(scene.search?.poi.id).toBe(cache.id);
    // Already searched: the rest is there to take at once.
    press(controls.interact[0]);
    for (const { itemId, quantity } of cache.reward) {
      expect(bag.count(itemId)).toBe(quantity);
    }
  });
});
