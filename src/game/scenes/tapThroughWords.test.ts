import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: { POINTER_DOWN: 'pointerdown', POINTER_MOVE: 'pointermove' } },
    Scenes: { Events: { SHUTDOWN: 'shutdown', UPDATE: 'update' } },
    Scale: { Events: { RESIZE: 'resize' } },
    BlendModes: { ADD: 1 },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { TAP_RUN_MS, TapRun } from '../input/tapRun';
import type { GridPosition } from '../movement/gridMovement';
import { BaseScene } from './BaseScene';
import { WorldScene } from './WorldScene';

/**
 * Tapping through what somebody says ends there. Jess tapped twice to be rid of
 * a box and the second tap walked them off across the harbour (the new-phone
 * testers, 22 Dec 2026); on a person it asked them to say it all again. Asked
 * of all four places a finger is listened to: the yard, a room, THE RAID
 * ARENA's hall and a raid.
 */

type Heard = (pointer: { x: number; y: number; wasTouch: boolean; isDown: boolean }, over: readonly unknown[]) => void;

interface TapStandIn {
  readonly heard: Heard[];
  readonly asked: GridPosition[];
  readonly dialogBox: { visible: boolean };
  readonly time: { now: number };
  readonly input: { on: (event: string, heard: Heard) => void; off: () => void; activePointer?: unknown };
  boxQuestion: unknown;
}

function standIn(prototype: object, more: object): TapStandIn {
  const scene = Object.create(prototype) as TapStandIn;
  const heard: Heard[] = [];
  Object.assign(scene, {
    heard,
    asked: [],
    dialogBox: { visible: false },
    boxQuestion: null,
    phrasePicker: null,
    tapRun: new TapRun(),
    time: { now: 10_000 },
    events: { once: () => undefined },
    input: { on: (event: string, each: Heard) => event === 'pointerdown' && heard.push(each), off: () => undefined },
    cameras: { main: { getWorldPoint: (x: number, y: number) => ({ x, y }) } },
    ...more,
  });
  return scene;
}

const ask = (scene: TapStandIn) => (tile: GridPosition): void => void scene.asked.push(tile);

const PLACES: readonly (readonly [string, () => TapStandIn])[] = [
  [
    'the yard',
    () => {
      const scene = standIn(BaseScene.prototype, {});
      Object.assign(scene, { pointInYard: ask(scene) });
      (scene as unknown as { listenForPointerInYard(): void }).listenForPointerInYard();
      scene.heard.push((pointer, over) => (scene as unknown as { clickOnWords: Heard }).clickOnWords(pointer, over));
      return scene;
    },
  ],
  [
    'a room',
    () => {
      const scene = standIn(BaseScene.prototype, { place: { room: { room: {} } } });
      Object.assign(scene, { pointInRoom: ask(scene) });
      (scene as unknown as { listenForPointerInRoom(): void }).listenForPointerInRoom();
      scene.heard.push((pointer, over) => (scene as unknown as { clickOnWords: Heard }).clickOnWords(pointer, over));
      return scene;
    },
  ],
  [
    "THE RAID ARENA's hall",
    () => {
      const scene = standIn(BaseScene.prototype, { hallThingAt: () => undefined });
      Object.assign(scene, { pointInRoom: ask(scene) });
      scene.heard.push(
        (pointer) => (scene as unknown as { pointAtHall(pointer: unknown, byTouch: boolean): void }).pointAtHall(pointer, true),
        (pointer, over) => (scene as unknown as { clickOnWords: Heard }).clickOnWords(pointer, over),
      );
      return scene;
    },
  ],
  [
    'a raid',
    () => {
      const scene = standIn(WorldScene.prototype, {});
      // The scene's own rule for when a tap is the map's, less the rest of the raid.
      Object.assign(scene, { walkToTapped: (tile: GridPosition) => !scene.dialogBox.visible && scene.asked.push(tile) });
      (scene as unknown as { listenForTaps(): void }).listenForTaps();
      return scene;
    },
  ],
];

const FLOOR = { x: 100, y: 84 };

function tap(scene: TapStandIn, at: { x: number; y: number }, over: readonly unknown[] = []): void {
  const pointer = { ...at, wasTouch: true, isDown: true };
  scene.input.activePointer = pointer;
  for (const each of scene.heard) {
    each(pointer, over);
  }
}

describe.each(PLACES)('tapping through a box in %s', (_place, open) => {
  it('goes nowhere on the tap just past the end of it, nor on the one after', () => {
    const scene = open();
    scene.dialogBox.visible = true;
    tap(scene, FLOOR);
    scene.dialogBox.visible = false;
    scene.time.now += 250;
    tap(scene, { x: FLOOR.x + 6, y: FLOOR.y - 5 });
    scene.time.now += 250;
    tap(scene, FLOOR);
    expect(scene.asked).toEqual([]);
  });

  it('walks a moment later, and at once to somewhere else', () => {
    for (const [later, to] of [[TAP_RUN_MS, FLOOR], [200, { x: FLOOR.x + 60, y: FLOOR.y }]] as const) {
      const scene = open();
      scene.dialogBox.visible = true;
      tap(scene, FLOOR);
      scene.dialogBox.visible = false;
      scene.time.now += later;
      tap(scene, to);
      expect(scene.asked).toEqual([{ x: Math.floor(to.x / 16), y: Math.floor(to.y / 16) }]);
    }
  });

  it('walks twice for two quick taps on the ground with nothing being said', () => {
    const scene = open();
    tap(scene, FLOOR);
    scene.time.now += 200;
    tap(scene, FLOOR);
    expect(scene.asked).toHaveLength(2);
  });
});

describe('a finger on NOT NOW', () => {
  it('answers, and does not walk to where NOT NOW was', () => {
    const scene = PLACES[0][1]();
    Object.assign(scene, { spentPresses: { spendHeld: () => undefined }, directionKeys: () => [] });
    // The answer hears its own tap first, and the question is gone before the ground is asked.
    const answered = (): void => {
      scene.boxQuestion = null;
      (scene as unknown as { spendAnsweringTap(): void }).spendAnsweringTap();
    };
    scene.boxQuestion = {};
    scene.heard.unshift(answered);
    tap(scene, FLOOR, [{}]);
    expect(scene.asked).toEqual([]);
  });
});
