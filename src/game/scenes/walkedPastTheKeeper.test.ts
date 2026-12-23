import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; }, Linear: (from: number, to: number, t: number) => from + (to - from) * t },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { ARENA_MAT } from '../base/arenaHall';
import { RUNNER_AT_THE_RAIL } from '../base/arenaRim';
import { restoreBase } from '../base/baseGames.testkit';
import { BANK_MISSIONS } from '../base/bankMissions';
import { getBaseMapFor } from '../base/baseMap';
import { CAUGHT_IN_THE_HALL_STEPS, CHAPTER_MISSIONS, WALKS_PAST_STEPS } from '../base/firstChapter';
import { OAK_DESIGN, oakTakesYouToTheCenter, saidBy, straightestPath } from '../base/oakEscort';
import { hasAsked, withErrandTold, type ErrandRecord } from '../hub/errands';
import type { GridPosition } from '../movement/gridMovement';
import type { RestoredGame } from '../save/SaveManager';
import { createStartingStash, getStarterSpecies } from '../stash';
import { BaseScene, COMES_AFTER_YOU } from './BaseScene';

const parcel = BANK_MISSIONS[2];
const ASKS = parcel.errand.asks.map((line) => saidBy('OAK', line));
const CALL = saidBy('OAK', COMES_AFTER_YOU);

/** A save with this many missions home and the next one's keeper at their shore with it still to ask. */
function game(lifted: number, next: Partial<ErrandRecord> = {}): RestoredGame {
  const errands = BANK_MISSIONS.slice(0, lifted + 1).map(({ errand }, index): ErrandRecord =>
    index < lifted ? { id: errand.id, status: 'completed', found: 1, lossesHeard: 1 } : { id: errand.id, status: 'started', found: 0, lossesHeard: 0, ...next });
  return restoreBase(createStartingStash(getStarterSpecies('charmander')), { cloudEarned: lifted, cloudLifted: lifted, errands });
}

interface Driven {
  wentPastThem(): boolean;
  lookDown(): void;
  whoComesFirst(): unknown;
  updateWalkers(deltaMs: number): void;
  tellMission(id: string): void;
  currentTile: GridPosition;
  savedGame: RestoredGame;
  escort: unknown;
  shoreKeeper: unknown;
  walkers: { tile: GridPosition }[];
}

/** The harbour or its hall on that save, the boxes read the moment they are said and everybody who walks really walking. */
function harbour(savedGame: RestoredGame, { hall = false, at = parcel.shore, storage = true, walled = false }: { readonly hall?: boolean; readonly at?: GridPosition; readonly storage?: boolean; readonly walled?: boolean } = {}) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const said: string[] = [];
  const ribbons: string[] = [];
  const { collision } = getBaseMapFor(savedGame.raidProgress);
  const sprite = { x: 0, y: 0, visible: true, setOrigin: () => sprite, setPosition: () => sprite, setDepth: () => sprite, setFrame: () => sprite, setAlpha: () => sprite, setTint: () => sprite, destroy: () => undefined };
  const bubble = { fillStyle: () => bubble, fillRect: () => bubble, setDepth: () => bubble, setPosition: () => bubble, destroy: () => undefined };
  const next = BANK_MISSIONS[savedGame.raidProgress.cloudLifted ?? 0];
  Object.assign(scene as object, {
    savedGame,
    saveManager: {
      tellErrand: () => storage,
      load: () => ({ ...scene_().savedGame, raidProgress: { ...scene_().savedGame.raidProgress, errands: withErrandTold(scene_().savedGame.raidProgress.errands, next.errand.id) } }),
    },
    visit: null, escort: null, toJoysDoor: null, upTheHall: null, leaving: false, still: false, walkPlan: null, stepCarryMs: null, nearestToThem: undefined,
    place: { room: hall ? { room: { id: 'raid-arena' } } : null },
    arena: hall ? {} : null,
    shoreKeeper: hall ? null : { mission: next, sprite },
    currentTile: { ...at }, targetTile: null, facing: 'up', partner: null, walkers: [], playerTexture: 'player',
    player: { x: 0, y: 0, stop: () => undefined, setFrame: () => undefined },
    add: { sprite: () => sprite, graphics: () => bubble },
    isBlocked: (tile: GridPosition) => walled || (hall ? false : (collision[tile.y]?.[tile.x] ?? true)),
    escortBlocks: () => (tile: GridPosition) => walled || (hall ? false : (collision[tile.y]?.[tile.x] ?? true)),
    onScreen: () => true,
    showHint: () => undefined,
    showMoment: () => undefined,
    dropShoreKeeper: () => { scene_().shoreKeeper = null; },
    placeShoreKeeper: () => { scene_().shoreKeeper = { mission: next, sprite }; },
    say: (lines: readonly string[], _about: unknown, then?: () => void) => { said.push(...lines); then?.(); },
    putTheRibbonUp: (mission: { title: string }) => ribbons.push(mission.title),
  });
  const scene_ = (): Driven => scene as unknown as Driven;
  /** Time for whoever is walking to get where they are going, and back. */
  const wait = (ms = 20_000): void => {
    for (let gone = 0; gone < ms; gone += 50) scene_().updateWalkers(50);
  };
  return { scene: scene_(), said, ribbons, wait, asked: () => hasAsked(next.errand, scene_().savedGame.raidProgress.errands!.find(({ id }) => id === next.errand.id)!) };
}

/** Their steps from the shore by THE RAID ARENA's way: out along the street and up FOSSIL AVENUE. */
function towardTheArena(): readonly GridPosition[] {
  const { collision } = getBaseMapFor(game(2).raidProgress);
  return straightestPath({ x: 36, y: 36 }, 'left', { x: 28, y: 20 }, (tile) => collision[tile.y]?.[tile.x] ?? true)!;
}

describe('walked past with the next thing still to ask', () => {
  it('OAK lets them come his way, and runs after them once they go the other', () => {
    const { scene, said, ribbons, wait, asked } = harbour(game(2));
    let caughtAt = -1;
    towardTheArena().forEach((tile, index) => {
      if (caughtAt >= 0) return;
      scene.currentTile = { ...tile };
      if (scene.wentPastThem()) caughtAt = index;
    });
    // Off up the avenue, and well short of the hall's door.
    expect(caughtAt).toBeGreaterThan(WALKS_PAST_STEPS);
    expect(caughtAt).toBeLessThan(towardTheArena().length - 1);
    expect(said).toEqual([CALL]);
    // The frame is not theirs until he has got there and said it.
    expect(scene.escort).not.toBeNull();
    expect(asked()).toBe(false);

    wait();
    expect(said).toEqual([CALL, ...ASKS]);
    expect(ribbons).toEqual(["OAK'S PARCEL"]);
    expect(asked()).toBe(true);
    expect(scene.escort).toBeNull();
    expect(scene.whoComesFirst()).toBeNull();
    // And there is one of him, back at his shore.
    expect(scene.walkers).toEqual([]);
    expect(scene.shoreKeeper).not.toBeNull();
  });

  it('a look round beside him is not walking past him', () => {
    const { scene, said } = harbour(game(2));
    for (let steps = 0; steps <= WALKS_PAST_STEPS; steps += 1) {
      scene.currentTile = { x: parcel.shore.x + steps, y: parcel.shore.y };
      expect(scene.wentPastThem()).toBe(false);
    }
    expect(said).toEqual([]);
  });

  it('gone into THE RAID ARENA without him, he comes in after them, asks, and goes out again', () => {
    const { scene, said, wait, asked } = harbour(game(2), { hall: true, at: { x: ARENA_MAT.x, y: ARENA_MAT.y - CAUGHT_IN_THE_HALL_STEPS + 1 } });
    expect(scene.wentPastThem()).toBe(false);
    scene.currentTile = { x: ARENA_MAT.x, y: ARENA_MAT.y - CAUGHT_IN_THE_HALL_STEPS };
    expect(scene.wentPastThem()).toBe(true);
    wait();
    expect(said).toEqual([CALL, ...ASKS]);
    expect(asked()).toBe(true);
    expect(scene.walkers).toEqual([]);
    expect(scene.wentPastThem()).toBe(false);
  });

  it('already at the rail when they look down, the same: nobody is told no', () => {
    const { scene, said, wait, asked } = harbour(game(2), { hall: true, at: RUNNER_AT_THE_RAIL });
    scene.lookDown();
    wait();
    expect(said).toEqual([CALL, ...ASKS]);
    expect(asked()).toBe(true);
  });

  it('has asked by the end of it with nowhere to stand, and with a save that will not be written', () => {
    for (const how of [{ walled: true }, { storage: false }]) {
      const { scene, wait, asked } = harbour(game(2), { hall: true, at: RUNNER_AT_THE_RAIL, ...how });
      scene.lookDown();
      wait();
      expect(asked(), JSON.stringify(how)).toBe(true);
      expect(scene.whoComesFirst()).toBeNull();
      expect(scene.escort).toBeNull();
    }
  });

  it('nobody comes after them once they have asked, or in free roam, or in somebody else’s harbour', () => {
    const free = game(CHAPTER_MISSIONS);
    for (const save of [game(2, { told: true }), game(2, { found: 1 }), free]) {
      const { scene, said } = harbour(save, { hall: true, at: RUNNER_AT_THE_RAIL });
      expect(scene.wentPastThem()).toBe(false);
      expect(said).toEqual([]);
    }
    const visiting = harbour(game(2), { hall: true, at: RUNNER_AT_THE_RAIL });
    Object.assign(visiting.scene, { visit: {} });
    expect(visiting.scene.whoComesFirst()).toBeNull();
  });
});

/**
 * JOY told NOT NOW with everybody fainted, the edge answered "Nobody can jump yet"
 * and which way her door was: the one plain no in the game (playtest, 22 Dec 2026).
 */
describe('at the edge with nobody left standing, and JOY told NOT NOW', () => {
  const atTheEdge = ({ oakThere = false, fainted = true } = {}) => {
    const save = game(4, { told: true });
    save.stash.listPokemon().forEach(({ pokemon }) => {
      pokemon.currentHp = 0;
    });
    const went: unknown[] = [];
    const refused: string[] = [];
    const hall = harbour(save, { hall: true, at: RUNNER_AT_THE_RAIL });
    Object.assign(hall.scene, {
      kit: { flow: { notReady: 'Why not.', everyoneFainted: fainted } },
      figures: new Map(oakThere ? [[OAK_DESIGN, {}]] : []),
      goTo: (data: { readonly escort?: unknown }) => went.push(data.escort),
      nobodyJumps: (line: string) => refused.push(line),
    });
    return { ...hall, went, refused };
  };
  const TO_JOY = oakTakesYouToTheCenter('CHARMANDER');

  it('OAK at the rail walks them to her again, as often as they come', () => {
    const { scene, said, went, refused } = atTheEdge({ oakThere: true });
    scene.lookDown();
    expect(said).toEqual([TO_JOY]);
    expect(went).toEqual(['center']);
    scene.lookDown();
    expect(went).toEqual(['center', 'center']);
    expect(refused).toEqual([]);
  });

  it('OAK long back in his lab, he runs in after them and stands beside them to say it', () => {
    const { scene, said, went, wait, refused } = atTheEdge();
    scene.lookDown();
    // Theirs to watch, and not to walk away from.
    expect(said).toEqual([CALL]);
    expect(scene.escort).not.toBeNull();
    expect(went).toEqual([]);
    wait();
    expect(said).toEqual([CALL, TO_JOY]);
    expect(went).toEqual(['center']);
    expect(refused).toEqual([]);
    const [oak] = scene.walkers;
    expect(Math.abs(oak.tile.x - RUNNER_AT_THE_RAIL.x) + Math.abs(oak.tile.y - RUNNER_AT_THE_RAIL.y)).toBe(1);
  });

  it('leaves a team of their own choosing to them: somebody at base can still go', () => {
    const { scene, said, went, refused } = atTheEdge({ fainted: false });
    scene.lookDown();
    expect(refused).toHaveLength(1);
    expect([said, went]).toEqual([[], []]);
  });
});
