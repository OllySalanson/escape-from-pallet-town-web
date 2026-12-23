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


import { BANK_MISSIONS } from '../base/bankMissions';
import { ESCORT_RUN_MS, ESCORT_STEP_MS } from '../base/oakEscort';
import type { GridPosition } from '../movement/gridMovement';
import { BaseScene } from './BaseScene';

interface Driven {
  oakWalksYouOn(escort: unknown, oak: unknown): void;
  advanceEscort(deltaMs: number): boolean;
  readonly watchingABeat: boolean;
  escort: { reached?: boolean; trail?: GridPosition[] } | null;
  currentTile: GridPosition;
  targetTile: GridPosition | null;
  facing: string;
}

const policeman = BANK_MISSIONS.find((mission) => mission.bank === 'bolthole')!;
/** Before the POLICEMAN on his shore, where the player is to stand. */
const spot = { x: policeman.shore.x, y: policeman.shore.y - 1 };

/** Oak, out in front of them and standing at his place by the time they get there: the test watches the player's steps. */
function anOak(tile: GridPosition) {
  return {
    tile,
    toward: null as GridPosition | null,
    facing: 'down',
    standing: true,
    held: false,
    gone: false,
    patient: false,
    walk: vi.fn(),
    halt: vi.fn(),
    pace: vi.fn(),
    face: vi.fn(),
    holds: (at: GridPosition) => at.x === tile.x && at.y === tile.y,
  };
}

/**
 * A scene that steps the player as the game does (`beginStep`, `advanceStep`),
 * with every key down and pressed on every frame - the arrows, OK, the lists -
 * as a player mashing to take the walk over would have them.
 */
function aMashedScene(fields: Record<string, unknown>) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const keyDown = { isDown: true };
  const vector = () => ({ x: 0, y: 0, set(x: number, y: number) { this.x = x; this.y = y; } });
  Object.assign(scene as object, {
    escort: null,
    savedGame: { raidProgress: { cloudEarned: 1, cloudLifted: 1 } },
    toJoysDoor: null,
    atJoysCounter: false,
    targetTile: null,
    stepCarryMs: null,
    stepProgress: 0,
    stepDurationMs: 150,
    stepStart: vector(),
    stepEnd: vector(),
    facing: 'down',
    partner: null,
    walkers: [],
    place: { room: null },
    player: { play: vi.fn(), stop: vi.fn(), setFrame: vi.fn() },
    playerTexture: 'player',
    keyPresses: { justPressed: () => true },
    controls: { up: keyDown, down: keyDown, left: keyDown, right: keyDown, interact: [keyDown], run: keyDown },
    isBlocked: () => false,
    setPlayerPosition: () => undefined,
    showHint: () => undefined,
    showMoment: () => undefined,
    showTheWayTo: () => undefined,
    showTheWayToTheArena: () => undefined,
    oakStandsAsideFor: () => null,
    leadWayFor: () => null,
    yardWayMark: null,
    pickUpBottle: () => undefined,
    say: (_lines: readonly string[], _about: unknown, then: () => void) => then(),
    ...fields,
  });
  return scene as unknown as Driven;
}

/**
 * The captain, 12 Dec 2026: "I think Oak should just walk you. You shouldn't
 * have control over the keys, he'd take you to the place, and then you chat
 * with the person, then he takes you back". The rule this pins: from Oak's
 * setting off until they are there, no key steers the player - every frame
 * stops short of the keys (`BaseScene.update` returns on `advanceEscort`'s
 * false) - and the player is walked, step by step, along the way to the spot.
 */
describe('Oak walks the player: the keys do not', () => {
  it('with every key mashed, the player is walked to the spot along his way, and no frame of the walk goes to their keys', () => {
    const from = { x: spot.x, y: spot.y - 6 };
    const oak = anOak({ x: spot.x + 2, y: spot.y });
    const plan = { oak: [oak.tile], player: [spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside: oak.tile };
    const there = vi.fn();
    const scene = aMashedScene({
      currentTile: { ...from },
      shoreKeeper: { mission: policeman },
      escortPlan: () => plan,
      keeperGivesTheMission: there,
    });

    scene.oakWalksYouOn({ mission: BANK_MISSIONS[0] }, oak);
    const trail = [...scene.escort!.trail!];
    expect(trail.at(-1)).toEqual(spot);

    const stood: GridPosition[] = [{ ...from }];
    for (let frame = 0; frame < 400 && !there.mock.calls.length; frame += 1) {
      // The game's frame: walked by Oak, the frame never goes on to the keys.
      expect(scene.advanceEscort(16)).toBe(false);
      expect(scene.watchingABeat).toBe(true);
      const at = stood.at(-1)!;
      if (at.x !== scene.currentTile.x || at.y !== scene.currentTile.y) {
        stood.push({ ...scene.currentTile });
      }
    }

    expect(there).toHaveBeenCalledOnce();
    expect(scene.currentTile).toEqual(spot);
    // Every tile they stood on was the next of the way, one step at a time, and nothing else.
    expect(stood.slice(1)).toEqual(trail);
  });

  it('they never step into Oak: a tile he is on waits until he is off it', () => {
    const from = { x: spot.x, y: spot.y - 3 };
    const oak = { ...anOak({ x: spot.x, y: spot.y - 2 }), standing: false };
    const plan = { oak: [oak.tile], player: [spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside: { x: spot.x + 2, y: spot.y } };
    const scene = aMashedScene({ currentTile: { ...from }, shoreKeeper: { mission: policeman }, escortPlan: () => plan, keeperGivesTheMission: vi.fn() });

    scene.oakWalksYouOn({ mission: BANK_MISSIONS[0] }, oak);
    for (let frame = 0; frame < 60; frame += 1) {
      expect(scene.advanceEscort(16)).toBe(false);
    }
    expect(scene.currentTile).toEqual(from);
    expect(scene.targetTile).toBeNull();

    // Off he goes, and on they come behind him.
    oak.tile = { x: spot.x + 2, y: spot.y };
    for (let frame = 0; frame < 60; frame += 1) {
      scene.advanceEscort(16);
    }
    expect(scene.currentTile).not.toEqual(from);
  });

  // Seven walks were 28 seconds of the first ten minutes with nothing to press but BACK, which
  // had them run and which nobody pressed (the judge of the first ten minutes, 22 Dec 2026).
  it('is a walk the first time, and a run by itself every time after: BACK neither starts it nor gets out of it', () => {
    const walked = (cloudLifted: number) => {
      const oak = anOak({ x: spot.x + 2, y: spot.y });
      const plan = { oak: [oak.tile], player: [spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside: oak.tile };
      const there = vi.fn();
      const scene = aMashedScene({
        savedGame: { raidProgress: { cloudEarned: cloudLifted + 1, cloudLifted } },
        currentTile: { x: spot.x, y: spot.y - 8 },
        shoreKeeper: { mission: policeman },
        escortPlan: () => plan,
        keeperGivesTheMission: there,
      });
      scene.oakWalksYouOn({ mission: BANK_MISSIONS[0] }, oak);
      let ms = 0;
      for (; ms < 6_000 && !there.mock.calls.length; ms += 15) {
        expect(scene.advanceEscort(15)).toBe(false);
        expect(scene.escort).not.toBeNull();
      }
      expect(there).toHaveBeenCalledOnce();
      expect(scene.currentTile).toEqual(spot);
      return { ms, paces: oak.pace.mock.calls.map(([stepMs]) => stepMs as number) };
    };
    const first = walked(0);
    // Oak at the pace they are taken at, and back to a walk once they are there.
    expect(first.paces).toEqual([ESCORT_STEP_MS, ESCORT_STEP_MS]);
    for (const cloudLifted of [1, 2, 7]) {
      const later = walked(cloudLifted);
      expect(later.paces).toEqual([ESCORT_RUN_MS, ESCORT_STEP_MS]);
      expect(later.ms).toBeLessThan(first.ms * 0.6);
    }
  });
});
