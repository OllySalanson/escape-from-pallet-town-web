import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: { play: () => undefined },
}));

import { TAP_RUN_MS } from '../input/tapRun';
import { nextTileFromDirection, type GridPosition } from '../movement/gridMovement';
import { RunPhase } from '../run/RunManager';
import { extractionPointsOn, type ExtractionPoint } from '../world/extractionPoints';
import { isFishingWater } from '../world/fishing';
import { getWorldMap } from '../worldMap';
import { WorldScene } from './WorldScene';

/**
 * SPACE at a ride home gets on it. A bike is wider than its tile, so a player
 * stood touching it with a bush in the way, pressed SPACE and nothing happened,
 * with OUT BY 0:00! flashing: three times, at two gates (the non-gamer
 * playtest, 22 Dec 2026).
 */

const map = getWorldMap('greystone-vale');
const gate = (label: string): ExtractionPoint => extractionPointsOn('greystone-vale').find((each) => each.label === label)!;

interface Pressed {
  notePress(): void;
  tryInteract(tapped?: boolean): void;
  hintHere(): string;
  facing: string;
  time: { now: number; startTime: number };
}

/** On the tile `dx`, `dy` from a ride, facing away from it with nobody about. */
function besideRide(label: string, dx: number, dy: number, more: object = {}) {
  const point = gate(label);
  const left: string[] = [];
  const refused: unknown[][] = [];
  const said: string[] = [];
  const fished: GridPosition[] = [];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    runSession: { exitsOpened: [], plan: {}, manager: { phase: RunPhase.InRun, snapshot: () => ({ elapsedMs: 30_000 }) } },
    activatedPoiIds: new Set<string>(),
    currentMap: { ...map, entities: [], warps: [], pois: [], gates: [] },
    collisionData: map.collision,
    currentTile: { x: point.position.x + dx, y: point.position.y + dy },
    facing: 'down',
    time: { now: 60_000, startTime: 0 },
    pressedAtMs: 0,
    pressedBeforeMs: 0,
    bag: { count: () => 0 },
    extractionPointsForCurrentMap: () => extractionPointsOn('greystone-vale'),
    extractionMarkers: [{ point, ride: { shaken: { x: 0, y: 0 }, refuse: (...args: unknown[]) => refused.push(args) } }],
    player: { x: 0, y: 0 },
    showIdlePose: () => undefined,
    extractThrough: (by: ExtractionPoint) => left.push(by.label),
    firstCatchFigure: () => undefined,
    reactions: { refuse: () => undefined },
    sayInTheCorner: (words: string) => said.push(words),
    dialogBox: { showMessage: (line: string) => said.push(line) },
    tryGuardCharge: () => false,
    tryBoard: () => false,
    tryRideLift: () => false,
    tryCollectLootAt: () => null,
    tryActivatePoiAt: () => null,
    tryFieldMoveAt: () => null,
    tryOpenBarredExitAt: () => null,
    barredExitAt: () => undefined,
    switchesHere: () => [],
    poisHere: () => [],
    guardsHere: () => [],
    lootForCurrentMap: () => [],
    entitiesHolding: () => [],
    trainersForCurrentMap: () => [],
    raceHere: () => null,
    openSearchUnderfoot: () => false,
    lootUnderfoot: () => undefined,
    atEmptyCounter: () => false,
    tryFishAt: (tile: GridPosition) => fished.push(tile),
    ...more,
  });
  const driven = scene as unknown as Pressed;
  /** SPACE, at this time by the scene's clock. */
  const pressAt = (ms: number): void => {
    driven.time.now = ms;
    driven.notePress();
    driven.tryInteract();
  };
  return { scene: driven, left, refused, said, fished, pressAt };
}

const HELD = { exitsOpened: [], plan: { guidedMission: { errandId: 'medicine-bag', itemId: 'medicine-bag', held: true } }, manager: { phase: RunPhase.InRun, snapshot: () => ({ elapsedMs: 30_000 }) } };

describe('SPACE beside a ride home', () => {
  it('gets on it, from its corner as from its side, turned to face it', () => {
    for (const [label, dx, dy, facing] of [['WESTWARD ROAD', 1, 1, 'left'], ['WESTWARD ROAD', 1, 0, 'left'], ['MOOR GATE', 0, 1, 'up']] as const) {
      const { scene, left, pressAt } = besideRide(label, dx, dy);
      expect(scene.hintHere()).toBe('[SPACE] BIKE');
      pressAt(60_000);
      expect(left).toEqual([label]);
      expect(scene.facing).toBe(facing);
    }
  });

  it('is only for a ride they are touching', () => {
    const { scene, left, fished, pressAt } = besideRide('WESTWARD ROAD', 2, 0);
    expect(scene.hintHere()).toBe('');
    pressAt(60_000);
    expect(left).toEqual([]);
    // And goes on to what it did before.
    expect(fished).toHaveLength(1);
  });

  it('shakes no from there too, while it waits for the mission, and is not offered', () => {
    const { scene, left, refused, said, pressAt } = besideRide('WESTWARD ROAD', 1, 1, { runSession: HELD });
    expect(scene.hintHere()).toBe('');
    pressAt(60_000);
    expect(left).toEqual([]);
    expect(refused).toHaveLength(1);
    expect(refused[0][2]).toMatchObject({ onIt: false });
    expect(said).toEqual(["JOY'S MEDICINE BAG FIRST"]);
  });

  it('says what a locked one waits for, as walking on to it does', () => {
    const { left, said, pressAt } = besideRide('SALVAGE LAUNCH', -1, 0);
    pressAt(60_000);
    expect(left).toEqual([]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/^SALVAGE LAUNCH is LOCKED: /);
  });

  it('leaves the press to somebody they are facing', () => {
    const asked: unknown[] = [];
    const trainer = { trainer: { id: 'bram' }, position: { x: gate('WESTWARD ROAD').position.x + 1, y: gate('WESTWARD ROAD').position.y + 1 } };
    const { scene, left, pressAt } = besideRide('WESTWARD ROAD', 1, 0, {
      trainersForCurrentMap: () => [trainer],
      faceFigure: () => undefined,
      askForTrainerChallenge: (each: unknown) => asked.push(each),
    });
    expect(scene.hintHere()).toBe('');
    pressAt(60_000);
    expect(asked).toEqual([trainer]);
    expect(left).toEqual([]);
  });

  it('is not what a finger was for: somebody tapped who had walked off when the player got there', () => {
    const { scene, left, pressAt } = besideRide('WESTWARD ROAD', 1, 0);
    scene.time.now = 60_000;
    scene.tryInteract(true);
    expect(left).toEqual([]);
    pressAt(61_000);
    expect(left).toEqual(['WESTWARD ROAD']);
  });

  it('fishes instead with a rod in the pack and the water faced, unless the water is the boat', () => {
    const { position } = gate("FISHERS' BOAT");
    const seaward = (['up', 'down', 'left', 'right'] as const).filter((facing) =>
      isFishingWater(map, nextTileFromDirection({ x: position.x - 1, y: position.y - 1 }, facing)),
    );
    expect(seaward).not.toHaveLength(0);
    for (const rods of [1, 0]) {
      const { left, fished, pressAt } = besideRide("FISHERS' BOAT", -1, -1, { facing: seaward[0], bag: { count: () => rods } });
      pressAt(60_000);
      expect(fished).toHaveLength(rods);
      expect(left).toEqual(rods ? [] : ["FISHERS' BOAT"]);
    }
    const facingIt = besideRide("FISHERS' BOAT", -1, 0, { facing: 'right', bag: { count: () => 1 } });
    facingIt.pressAt(60_000);
    expect(facingIt.left).toEqual(["FISHERS' BOAT"]);
  });
});

describe('a run of presses beside a ride home', () => {
  it('never leaves the raid on the end of tapping through a box', () => {
    const { scene, left, pressAt } = besideRide('WESTWARD ROAD', 1, 1);
    // The press that moved the last box on.
    scene.time.now = 60_000;
    scene.notePress();
    pressAt(60_000 + TAP_RUN_MS - 1);
    expect(left).toEqual([]);
    pressAt(60_000 + TAP_RUN_MS + 200);
    expect(left).toEqual(['WESTWARD ROAD']);
  });

  it('nor on the end of the fight the player is back from', () => {
    const { scene, left, pressAt } = besideRide('WESTWARD ROAD', 1, 1);
    scene.time.startTime = 90_000;
    pressAt(90_200);
    expect(left).toEqual([]);
    pressAt(90_000 + TAP_RUN_MS);
    expect(left).toEqual(['WESTWARD ROAD']);
  });

  it('is on it within half a second, however fast it is hammered', () => {
    const { scene, left, pressAt } = besideRide('WESTWARD ROAD', 1, 1);
    scene.time.now = 60_000;
    scene.notePress();
    for (let ms = 60_100; left.length === 0; ms += 100) {
      pressAt(ms);
      expect(ms).toBeLessThanOrEqual(60_000 + TAP_RUN_MS);
    }
  });
});
