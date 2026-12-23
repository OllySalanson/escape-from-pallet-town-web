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

import { baseGame } from '../base/baseGames.testkit';
import { BEFORE_BROCK, HOP_MS, SHOW_MOST_HOPS, hopAt, planBrocksShow } from '../base/brocksShow';
import { doorNamed } from '../base/doors';
import { BROCK_HOME, brockComeAndSee } from '../base/oakEscort';
import { buildRoom, ERRAND_DISPLAY, roomNamed } from '../base/rooms';
import type { GridPosition } from '../movement/gridMovement';
import { Stash } from '../stash';
import { BaseScene } from './BaseScene';

interface Driven {
  joyAndOakGoHome(escort: unknown): void;
  enterRoom(door: unknown): void;
  brockShowsYouRound(): void;
  advanceStep(deltaMs: number): void;
  followingIn: { readonly door: string; readonly oakWaits: GridPosition | null } | null;
  brocksShowWaits: boolean;
  escort: unknown;
  toJoysDoor: unknown;
}

const doorway = (): GridPosition => {
  const door = doorNamed(BROCK_HOME)!;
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
  Object.assign(scene as object, { followingIn: null, brocksShowWaits: false, brocksShow: null, toJoysDoor: null, isBlocked: () => false, ...fields });
  return scene as unknown as Driven;
}

/**
 * The captain, 16 Dec 2026, playing: "We just did the Brock's mission and took
 * him his pack ... and we didn't go in and see Brock after he finished the
 * mission and unlocked something. The whole purpose is for you to learn about
 * that thing. So, just like with the bolt hole, you should be taken into
 * Brock's pad." Home with BROCK'S CRATE, Oak used to walk the player straight
 * on from the workshop's door to the ANGLER.
 */
describe("Brock's crate home: taken into his workshop", () => {
  it('with his workshop awake, Brock says come in and walks the player in after him, Oak waiting outside - not on to the next keeper', () => {
    const door = doorway();
    const brock = aWalker({ x: door.x, y: door.y + 2 });
    const oak = aWalker({ x: door.x + 2, y: door.y + 2 });
    const oaksWay = [oak.tile, { x: door.x + 1, y: door.y + 1 }];
    const said: string[] = [];
    const oakWalksYouOn = vi.fn();
    const scene = aScene({
      partner: null,
      currentTile: { x: door.x - 1, y: door.y + 2 },
      facing: 'up',
      escortPlan: (_from: GridPosition, to: GridPosition) => ({ front: { x: to.x, y: to.y + 1 }, player: [{ x: to.x, y: to.y + 1 }], oak: oaksWay }),
      say: (lines: readonly string[], _about: unknown, then: () => void) => {
        said.push(...lines);
        then();
      },
      oakWalksYouOn,
    });
    const escort = { joy: brock, oak, mission: { bank: 'workshop' }, phase: 'awake' };
    scene.escort = escort;

    scene.joyAndOakGoHome(escort);

    expect(said).toEqual([brockComeAndSee()]);
    expect(oakWalksYouOn).not.toHaveBeenCalled();
    expect(brock.walk).toHaveBeenCalledOnce();
    expect(brock.walk.mock.calls[0][0].at(-1)).toEqual(door);
    expect(scene.toJoysDoor).toMatchObject({ oak: brock, trail: [{ x: door.x, y: door.y + 1 }, door], doorway: door, sentIn: true });
    expect(scene.followingIn).toEqual({ door: BROCK_HOME, oakWaits: oaksWay.at(-1) });
  });

  it('through his door after him, the room is told to show his workshop; through Joy\'s, it is not', () => {
    const goTo = vi.fn<(data: { readonly room?: string; readonly brocksShow?: boolean; readonly joysBag?: boolean }) => void>();
    const scene = aScene({ learnKey: () => undefined, goTo, savedGame: {}, intoJoysDoor: false });
    scene.followingIn = { door: BROCK_HOME, oakWaits: { x: 1, y: 1 } };
    scene.enterRoom(doorNamed(BROCK_HOME));
    expect(goTo.mock.calls[0][0]).toMatchObject({ room: BROCK_HOME, brocksShow: true });
    expect(goTo.mock.calls[0][0].joysBag).toBeUndefined();
    expect(scene.followingIn).toBeNull();

    scene.followingIn = { door: BROCK_HOME, oakWaits: null };
    scene.enterRoom(doorNamed('pokemon-centre'));
    expect(goTo.mock.calls[1][0].brocksShow).toBeUndefined();
    expect(goTo.mock.calls[1][0].joysBag).toBeUndefined();
  });

  it('inside, the tile before his bench is shown and walked up to, and stepping onto it starts his show', () => {
    const shown: GridPosition[] = [];
    const brockShows = vi.fn();
    const scene = aScene({
      place: { room: { room: { id: BROCK_HOME, screen: 'workshop' } } },
      currentTile: { x: BEFORE_BROCK.x, y: BEFORE_BROCK.y + 2 },
      thoughts: new Map(),
      showTheWayTo: (tile: GridPosition) => shown.push(tile),
      speakToKeeper: vi.fn(),
      brockShows,
    });

    scene.brockShowsYouRound();
    expect(scene.brocksShowWaits).toBe(true);
    expect(shown).toEqual([BEFORE_BROCK]);
    expect(brockShows).not.toHaveBeenCalled();

    Object.assign(scene as object, {
      currentTile: { x: BEFORE_BROCK.x, y: BEFORE_BROCK.y + 1 },
      targetTile: { ...BEFORE_BROCK },
      stepProgress: 0.9,
      stepDurationMs: 150,
      stepStart: { x: 0, y: 0 },
      stepEnd: { x: 0, y: 0 },
      setPlayerPosition: () => undefined,
      partner: null,
    });
    scene.advanceStep(100);
    expect(brockShows).toHaveBeenCalledOnce();
  });
});

// It opened on "0 of 4" for a machine that differed from one player to the next (the ten-minute judge, 22 Dec 2026).
it("opens his crate as he shows it, and shows the machine its parts are all of, whatever else has been found", () => {
  const order: string[] = [];
  const openWorkshop = vi.fn((_machine: string) => order.push('his screen'));
  const stash = new Stash({ items: { 'radio-valve': 3, 'mooring-rope': 1 } });
  const drawn = { setOrigin: () => drawn, setDepth: () => drawn, setAlpha: () => drawn, setVisible: () => drawn, destroy: () => undefined };
  const scene = aScene({
    place: { room: buildRoom(roomNamed(BROCK_HOME)!, baseGame()) },
    player: { setFrame: vi.fn() },
    standStill: vi.fn(),
    yardWayMark: null,
    still: true,
    figures: new Map(),
    add: { rectangle: () => drawn, image: () => drawn },
    saveManager: { openBrocksCrate: () => order.push('the crate') },
    freshGame: () => ({ stash, raidProgress: { workshopUpgrades: [] } }),
    oweFavour: vi.fn(),
    openWorkshop,
  });
  (scene as unknown as { brockShows(): void }).brockShows();
  expect(order).toEqual(['the crate', 'his screen']);
  expect(openWorkshop).toHaveBeenCalledExactlyOnceWith('secure-locker-1');
});

describe("Brock's show", () => {
  const crate = ERRAND_DISPLAY['brocks-crate'];
  const bay = { x: 2, y: 4, width: 2, height: 2 };

  it('hops one part a unit of what the build takes, kinds in turn, from the crate into the middle of its bay', () => {
    const plan = planBrocksShow(crate, bay, [
      { itemId: 'parts-crate', quantity: 2 },
      { itemId: 'cable-coil', quantity: 1 },
    ]);
    expect(plan.hops.map((hop) => hop.itemId)).toEqual(['parts-crate', 'cable-coil', 'parts-crate']);
    for (const hop of plan.hops) {
      expect(hop.from).toEqual({ x: crate.x, y: crate.y });
      // Landed inside the bay's own pixels.
      expect(hop.to.x).toBeGreaterThanOrEqual(bay.x * 16);
      expect(hop.to.x + 16).toBeLessThanOrEqual((bay.x + bay.width) * 16);
      expect(hop.to.y).toBeGreaterThanOrEqual(bay.y * 16);
    }
    expect(plan.flashMs).toBe(plan.hops.at(-1)!.startMs + HOP_MS);
    expect(plan.doneMs).toBeGreaterThan(plan.flashMs);
  });

  it('a dear build is no long wait', () => {
    expect(planBrocksShow(crate, bay, [{ itemId: 'parts-crate', quantity: 40 }]).hops).toHaveLength(SHOW_MOST_HOPS);
  });

  it('a part arcs up and comes down where it was going', () => {
    const [hop] = planBrocksShow(crate, bay, [{ itemId: 'parts-crate', quantity: 1 }]).hops;
    expect(hopAt(hop, 0)).toEqual(hop.from);
    expect(hopAt(hop, 1)).toEqual(hop.to);
    const middle = hopAt(hop, 0.5);
    expect(middle.y).toBeLessThan(Math.min(hop.from.y, hop.to.y));
  });
});
