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

import { doorNamed } from '../base/doors';
import { CHAPTER_MISSIONS } from '../base/firstChapter';
import { BEFORE_JOY } from '../base/joysCounter';
import { JOY_HOME, joyComeWithMe } from '../base/oakEscort';
import type { GridPosition } from '../movement/gridMovement';
import { BaseScene, COMES_AFTER_YOU } from './BaseScene';

interface Driven {
  keeperLeadsYouIn(escort: unknown, home: string, comeWithMe: string): void;
  enterRoom(door: unknown): void;
  joyTakesHerBag(): void;
  advanceStep(deltaMs: number): void;
  speakToKeeper(room: unknown, screen: string): void;
  leaveRoom(room: unknown): void;
  joyTakesItHere(): void;
  followWalkPlan(input: Record<'up' | 'down' | 'left' | 'right', boolean>): Record<'up' | 'down' | 'left' | 'right', boolean> | null;
  readonly watchingABeat: boolean;
  readonly place: { readonly room: { readonly room: unknown } };
  followingIn: { readonly door: string; readonly oakWaits: GridPosition | null } | null;
  joysBagWaits: boolean;
  atJoysCounter: boolean;
  escort: unknown;
  toJoysDoor: unknown;
  yardWayMark: unknown;
}

const doorway = (): GridPosition => {
  const door = doorNamed(JOY_HOME)!;
  return door.tiles[Math.floor(door.tiles.length / 2)];
};

function aWalker(tile: GridPosition) {
  return {
    tile: { ...tile },
    facing: 'down',
    gone: false,
    followsBehind: null as unknown,
    face: vi.fn(),
    walk: vi.fn<(path: readonly GridPosition[], then?: () => void) => void>(),
    fadeOut: vi.fn(),
  };
}

function aScene(fields: Record<string, unknown>) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, { followingIn: null, joysBagWaits: false, atJoysCounter: false, toJoysDoor: null, isBlocked: () => false, ...fields });
  return scene as unknown as Driven;
}

/**
 * The first-session critic's rounds 4 and 5, 9 Dec 2026: the first homecoming
 * outlasted the raid before it, and two fresh-eyes judges in a row named it
 * as where they would close the tab. Between Joy's "Come with me!" and her
 * bag on the counter the player was walked, six seconds watching their own
 * figure move. Firstmate's call: pace only, every line kept, and the player
 * walks themselves in, shown the way by the floor arrow. The captain, 12 Dec
 * 2026, put it back the other way for every walk of the homecoming: "Oak
 * should just walk you. You shouldn't have control over the keys". Followed
 * in, the player is walked after her as they are after him; inside, the walk
 * up to her counter is theirs.
 */
describe('Joy followed in', () => {
  it('"Come with me!" sets Joy and Oak off and walks the player in after her, their keys moving nothing', () => {
    const door = doorway();
    const joy = aWalker({ x: door.x - 3, y: door.y + 3 });
    const oak = aWalker({ x: door.x - 2, y: door.y + 4 });
    const oaksWay = [oak.tile, { x: door.x - 1, y: door.y + 4 }, { x: door.x - 1, y: door.y + 1 }];
    const said: string[] = [];
    const shown: (GridPosition & { readonly face: string })[] = [];
    const scene = aScene({
      partner: null,
      currentTile: { x: door.x - 3, y: door.y + 5 },
      facing: 'up',
      escortPlan: (_from: GridPosition, to: GridPosition) => ({ front: { x: to.x, y: to.y + 1 }, player: [{ x: to.x, y: to.y + 1 }], oak: oaksWay }),
      say: (lines: readonly string[], _about: unknown, then: () => void) => {
        said.push(...lines);
        then();
      },
      showTheWayTo: (tile: GridPosition, face: string) => shown.push({ ...tile, face }),
    });
    scene.escort = { joy, oak };

    scene.keeperLeadsYouIn(scene.escort, JOY_HOME, joyComeWithMe());

    expect(said).toEqual([joyComeWithMe()]);
    // Walked in behind her, as Oak's walks are (the captain, 12 Dec 2026): to her doorstep and up into her doorway.
    expect(scene.escort).toBeNull();
    expect(scene.toJoysDoor).toEqual({ pause: null, oak: joy, trail: [{ x: door.x, y: door.y + 1 }, door], doorway: door, sentIn: true, tells: false });
    expect(joy.walk).toHaveBeenCalledOnce();
    expect(joy.walk.mock.calls[0][0].at(-1)).toEqual(door);
    expect(oak.walk).toHaveBeenCalledOnce();
    expect(oak.walk.mock.calls[0][0]).toBe(oaksWay);
    expect(oak.followsBehind).toBe(joy);
    // He waits where his walk ends, for whenever they go in.
    expect(scene.followingIn).toEqual({ door: JOY_HOME, oakWaits: oaksWay.at(-1) });
    // Walked there, so no floor arrow on her doorstep.
    expect(shown).toEqual([]);
  });

  it('through her door after her, the room is told her bag has come; through any other, it is not', () => {
    const goTo = vi.fn<(data: { readonly room?: string; readonly joysBag?: boolean }) => void>();
    const scene = aScene({ learnKey: () => undefined, goTo, savedGame: {}, intoJoysDoor: false });
    scene.followingIn = { door: JOY_HOME, oakWaits: { x: 1, y: 1 } };
    scene.enterRoom(doorNamed(JOY_HOME));
    expect(goTo.mock.calls[0][0]).toMatchObject({ room: JOY_HOME, joysBag: true });
    expect(scene.followingIn).toBeNull();

    scene.followingIn = { door: JOY_HOME, oakWaits: null };
    scene.enterRoom({ id: 'great-library', tiles: [{ x: 0, y: 0 }] });
    expect(goTo.mock.calls[1][0].joysBag).toBeUndefined();
    expect(scene.followingIn).toBeNull();
  });

  it('inside, the tile before her counter is shown and walked up to, and stepping onto it hands the bag over', () => {
    const shown: GridPosition[] = [];
    const handJoyHerBag = vi.fn();
    const destroy = vi.fn();
    const speakToKeeper = vi.fn();
    const scene = aScene({
      place: { room: { room: { id: JOY_HOME, screen: 'stash' } } },
      currentTile: { x: BEFORE_JOY.x, y: BEFORE_JOY.y + 2 },
      thoughts: new Map(),
      showTheWayTo: (tile: GridPosition) => {
        shown.push(tile);
        scene.yardWayMark = { destroy };
      },
      speakToKeeper,
      handJoyHerBag,
      standStill: () => undefined,
    });

    scene.joyTakesHerBag();
    expect(scene.joysBagWaits).toBe(true);
    expect(shown).toEqual([BEFORE_JOY]);
    expect(speakToKeeper).not.toHaveBeenCalled();
    expect(handJoyHerBag).not.toHaveBeenCalled();

    // A step up, onto the tile before her: she takes it.
    Object.assign(scene as object, {
      currentTile: { x: BEFORE_JOY.x, y: BEFORE_JOY.y + 1 },
      targetTile: { ...BEFORE_JOY },
      stepProgress: 0.9,
      stepDurationMs: 150,
      stepStart: { x: 0, y: 0 },
      stepEnd: { x: 0, y: 0 },
      setPlayerPosition: () => undefined,
      partner: null,
    });
    scene.advanceStep(100);
    expect(handJoyHerBag).toHaveBeenCalledOnce();
    expect(scene.atJoysCounter).toBe(true);
    expect(scene.joysBagWaits).toBe(false);
    expect(destroy).toHaveBeenCalledOnce();
    expect(scene.yardWayMark).toBeNull();
  });

  it('spoken to from the mat with her bag in hand, she takes it there rather than greeting and asking to heal', () => {
    const said: string[] = [];
    const handJoyHerBag = vi.fn();
    const scene = aScene({
      player: { stop: () => undefined, setFrame: () => undefined },
      facing: 'up',
      say: (lines: readonly string[]) => said.push(...lines),
      yardWayMark: null,
      standStill: () => undefined,
      handJoyHerBag,
    });
    scene.joysBagWaits = true;
    scene.speakToKeeper({ id: JOY_HOME, keeper: { position: { x: 7, y: 2 } } }, 'stash');
    expect(handJoyHerBag).toHaveBeenCalledOnce();
    expect(said).toEqual([]);
    expect(scene.joysBagWaits).toBe(false);
  });

  const offOutOfHerDoor = (cloudEarned: number) => {
    const said: string[] = [];
    const goTo = vi.fn();
    const handJoyHerBag = vi.fn();
    const scene = aScene({
      savedGame: { raidProgress: { cloudEarned, cloudLifted: cloudEarned } },
      place: { room: { room: { id: JOY_HOME, screen: 'stash', keeper: { position: { x: BEFORE_JOY.x, y: BEFORE_JOY.y - 2 } } } } },
      currentTile: { x: BEFORE_JOY.x, y: BEFORE_JOY.y + 2 },
      player: { stop: () => undefined, setFrame: () => undefined },
      facing: 'down',
      yardWayMark: null,
      walkPlan: null,
      houseKeys: () => '',
      standStill: () => undefined,
      say: (lines: readonly string[], _about: unknown, then?: () => void) => {
        said.push(...lines);
        then?.();
      },
      goTo,
      handJoyHerBag,
    });
    scene.joysBagWaits = true;
    return { scene, said, goTo, handJoyHerBag };
  };

  it('off out of her door with it still in hand, she calls and they walk it up to her, whatever keys are held', () => {
    const { scene, said, goTo, handJoyHerBag } = offOutOfHerDoor(1);
    scene.leaveRoom(scene.place.room.room);
    expect(said).toEqual([`JOY: "${COMES_AFTER_YOU}"`]);
    expect(goTo).not.toHaveBeenCalled();

    const heldDown = { up: false, down: true, left: false, right: false };
    const up = { up: true, down: false, left: false, right: false };
    // And no button that does nothing is lit on a phone.
    expect(scene.watchingABeat).toBe(true);
    expect(scene.followWalkPlan(heldDown)).toEqual(up);
    expect(scene.followWalkPlan(heldDown)).toEqual(up);
    // Arrived: stepping onto the tile has handed it over, and the walk's end does not do it twice.
    scene.joyTakesItHere();
    expect(scene.followWalkPlan(heldDown)).toBeNull();
    expect(handJoyHerBag).toHaveBeenCalledOnce();
  });

  it('and once the harbour is theirs to go about in, her door is a door', () => {
    const { scene, said, goTo } = offOutOfHerDoor(CHAPTER_MISSIONS);
    scene.leaveRoom(scene.place.room.room);
    expect(said).toEqual([]);
    expect(goTo).toHaveBeenCalledOnce();
  });
});
