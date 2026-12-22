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
import { isArenaDoor } from '../base/arenaHall';
import { baseGame } from '../base/baseGames.testkit';
import { BANK_MISSIONS } from '../base/bankMissions';
import { doorNamed } from '../base/doors';
import { OAK_BACK_TO_HIS_LAB, OAK_GOES_BACK, saidBy } from '../base/oakEscort';
import { buildRoom, roomNamed } from '../base/rooms';
import { LEAD_REACH, type ScriptedWalker } from '../base/scriptedWalker';
import { CHOOSING_ROOM, OAK_AT_THE_RAIL } from '../base/starterTable';
import { withErrandAsked, withErrandTold } from '../hub/errands';
import type { GridPosition } from '../movement/gridMovement';
import { BaseScene } from './BaseScene';

const policeman = BANK_MISSIONS.find((mission) => mission.bank === 'bolthole')!;
const parcel = BANK_MISSIONS.find((mission) => mission.errand.id === 'oaks-parcel')!;
const arenaDoor = doorNamed(CHOOSING_ROOM)!;
const doorway = arenaDoor.tiles[Math.floor((arenaDoor.tiles.length - 1) / 2)];
const doorstep = { x: doorway.x, y: doorway.y + 1 };

interface Driven {
  oakGoesBack(escort: unknown, oak: unknown): void;
  oakLeadsYouUpTheHall(): void;
  tendTheHallWalk(): void;
  updateWalkers(deltaMs: number): void;
  speakToShoreKeeper(mission: unknown, at: GridPosition): void;
  escort: { phase: string; spot: GridPosition | null; arrive: () => void; trail?: GridPosition[] } | null;
  hallWalk: unknown;
  upTheHall: { readonly trail: GridPosition[] } | null;
  walkers: ScriptedWalker[];
  currentTile: GridPosition;
  targetTile: GridPosition | null;
}

function aScene(fields: Record<string, unknown>): Driven {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, {
    escort: null,
    toJoysDoor: null,
    visit: null,
    targetTile: null,
    facing: 'up',
    partner: null,
    standStill: () => undefined,
    showTheWayToTheArena: () => undefined,
    partnerOwedJoy: () => false,
    hearFirstWords: () => undefined,
    // His place off their way in (`oakStandsAside`, asked of the map in play).
    oakStandsAsideFor: () => null,
    // No way out in front of them on the yard's walks, unless a test says otherwise (`leadWay`).
    leadWayFor: () => null,
    ...fields,
  });
  return scene as unknown as Driven;
}

/** A sprite that answers every call with itself, for a figure the test only walks. */
function sprite(): unknown {
  const self: Record<string, unknown> = new Proxy({}, { get: (_target, key) => (key === 'then' ? undefined : () => self) });
  return self;
}

/**
 * The captain's homecoming, 10 Dec 2026: "I think Oak should lead you to the
 * policeman you talk to the policeman and then Oak leads you back to the rail
 * and you jump back in." Home from the first raid, the POLICEMAN's want said,
 * Oak went back up the avenue alone and left the player in the yard.
 */
describe('home from the first raid, Oak leads the player back to the rail', () => {
  it("after the POLICEMAN, his 'To the rail!' sets off a walk with him to THE RAID ARENA's door, and in they go together", () => {
    const said: string[] = [];
    const shown: GridPosition[] = [];
    const went: unknown[] = [];
    const oak = { tile: { x: doorstep.x + 3, y: doorstep.y + 4 }, gone: false, patient: false, face: vi.fn(), walk: vi.fn(), holds: () => false };
    const plan = { oak: [oak.tile, { x: doorstep.x + 1, y: doorstep.y }], player: [doorstep], front: doorstep, beside: { x: doorstep.x - 1, y: doorstep.y }, aside: { x: doorstep.x + 1, y: doorstep.y }, face: 'up' };
    const savedGame = { raidProgress: { cloudEarned: 2, cloudLifted: 2, firstWordsHeard: [] } };
    const scene = aScene({
      savedGame,
      currentTile: { x: doorstep.x + 2, y: doorstep.y + 4 },
      isBlocked: () => false,
      escortPlan: (_from: GridPosition, target: GridPosition) => (target.x === doorway.x && target.y === doorway.y ? plan : null),
      say: (lines: readonly string[], _about: unknown, then: () => void) => {
        said.push(...lines);
        then();
      },
      showTheWayTo: (tile: GridPosition) => shown.push(tile),
      goTo: (data: unknown) => went.push(data),
      oakGoesHome: () => went.push('alone'),
    });

    scene.oakGoesBack({ mission: policeman }, oak);

    expect(said).toEqual([OAK_GOES_BACK]);
    expect(scene.escort).toMatchObject({ phase: 'walking', spot: doorstep });
    // A walk like his others: he walks them to the arena's doorstep, so no floor arrow is needed.
    expect(scene.escort!.trail!.at(-1)).toEqual(doorstep);
    expect(shown).toEqual([]);
    expect(oak.patient).toBe(true);
    expect(went).toEqual([]);

    scene.escort!.arrive();
    expect(went).toEqual([{ savedGame, room: CHOOSING_ROOM, throughDoor: true, escort: 'rail' }]);
    expect(scene.escort).toBeNull();
  });

  it('once his lab is out of the cloud, he goes back to it alone, as he always has', () => {
    const said: string[] = [];
    const went: unknown[] = [];
    const oak = { tile: { x: 30, y: 36 }, gone: false, patient: false, face: vi.fn(), walk: vi.fn() };
    const scene = aScene({
      savedGame: { raidProgress: { cloudEarned: 4, cloudLifted: 4, firstWordsHeard: ['stakes'] } },
      currentTile: { x: 29, y: 36 },
      say: (lines: readonly string[], _about: unknown, then: () => void) => {
        said.push(...lines);
        then();
      },
      goTo: (data: unknown) => went.push(data),
      oakGoesHome: () => went.push('alone'),
    });

    scene.oakGoesBack({ mission: policeman }, oak);

    expect(said).toEqual([OAK_BACK_TO_HIS_LAB]);
    expect(went).toEqual(['alone']);
  });

  const hallScene = () => {
    const hall = buildRoom(roomNamed(CHOOSING_ROOM)!, baseGame(), new Date(2026, 5, 15, 12), { oakAtTheRail: true });
    const collision = hall.collision.map((row) => [...row]);
    const wasSolid = collision[OAK_AT_THE_RAIL.y][OAK_AT_THE_RAIL.x];
    const seated = { visible: true, setVisible(visible: boolean) { this.visible = visible; return this; } };
    const doors = { open: false, swinging: false };
    const walkers: ScriptedWalker[] = [];
    let pushes = 0;
    const scene = aScene({
      figures: new Map([['prof-oak', seated]]),
      currentTile: { ...ARENA_MAT },
      collision,
      hallDoors: doors,
      walkers,
      add: { sprite },
      // Solid as the game's is: the hall's walls and whoever is walking in it.
      isBlocked: (tile: GridPosition) => (collision[tile.y]?.[tile.x] ?? true) || walkers.some((walker) => walker.holds(tile)),
      pushTheDoors: () => {
        pushes += 1;
        doors.swinging = true;
      },
    });

    scene.oakLeadsYouUpTheHall();
    // Walked up behind him (the captain, 12 Dec 2026): their steps are his to take, up the runner to its top at the rail.
    expect(scene.upTheHall!.trail.at(-1)).toEqual({ x: ARENA_MAT.x, y: OAK_AT_THE_RAIL.y });
    expect(scene.upTheHall!.trail.every((tile) => tile.x === ARENA_MAT.x)).toBe(true);
    return { scene, seated, doors, collision, wasSolid, pushes: () => pushes };
  };

  it('in the hall he leads them up from the mat a step ahead, waits at the great doors while they swing, and stands in his place at the rail', () => {
    const { scene, seated, doors, collision, wasSolid, pushes: pushed } = hallScene();
    expect(seated.visible).toBe(false);
    const [oak] = scene.walkers;
    // In ahead of them, on the runner two tiles in front of the mat.
    expect(oak.tile).toEqual({ x: ARENA_MAT.x, y: ARENA_MAT.y - 2 });
    expect(oak.facing).toBe('up');
    const apart = (a: GridPosition, b: GridPosition): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
    const ahead = (): void => {
      for (const tile of [oak.tile, oak.toward].filter((each) => each !== null)) {
        expect(apart(tile, scene.currentTile)).toBeLessThanOrEqual(LEAD_REACH);
      }
    };
    // Stood on the mat, he waits there in front of them for as long as they stand.
    for (let ms = 0; ms < 20_000; ms += 50) {
      scene.updateWalkers(50);
      scene.tendTheHallWalk();
      ahead();
    }
    expect(oak.tile).toEqual({ x: ARENA_MAT.x, y: ARENA_MAT.y - 2 });
    expect(oak.gone).toBe(false);
    expect(pushed()).toBe(0);
    // They walk up the runner behind him, a tile a step, while nobody is on the tile ahead.
    let sinceStep = 0;
    let behindHim = 0;
    let frames = 0;
    const tick = (ms: number): void => {
      scene.updateWalkers(ms);
      scene.tendTheHallWalk();
      sinceStep += ms;
      const up = { x: scene.currentTile.x, y: scene.currentTile.y - 1 };
      if (sinceStep >= 150 && !(collision[up.y]?.[up.x] ?? true) && (oak.gone || !oak.holds(up))) {
        sinceStep = 0;
        scene.currentTile = up;
      }
      // Never further ahead of them than LEAD_REACH, until they are past him to the rail.
      if (!oak.gone && oak.tile.y < scene.currentTile.y) {
        ahead();
      }
      // On the runner, he is in front of them.
      if (!oak.gone && oak.tile.x === ARENA_MAT.x) {
        frames += 1;
        behindHim += oak.tile.y < scene.currentTile.y ? 1 : 0;
      }
    };
    for (let ms = 0; ms < 20_000 && pushed() === 0; ms += 50) {
      tick(50);
    }
    // At the doors, shut: he pushes them, and waits for them to open rather than walking through them.
    expect(pushed()).toBe(1);
    const atTheDoors = { ...oak.tile };
    expect(isArenaDoor({ x: atTheDoors.x, y: atTheDoors.y - 1 })).toBe(true);
    for (let ms = 0; ms < 2_000; ms += 50) {
      tick(50);
    }
    expect(oak.tile).toEqual(atTheDoors);
    doors.open = true;
    doors.swinging = false;
    for (let ms = 0; ms < 20_000 && !seated.visible; ms += 50) {
      tick(50);
    }
    expect(seated.visible).toBe(true);
    expect(oak.gone).toBe(true);
    expect(collision[OAK_AT_THE_RAIL.y][OAK_AT_THE_RAIL.x]).toBe(wasSolid);
    expect(scene.hallWalk).toBeNull();
    // Up the runner, he was in front of them all the way.
    expect(frames).toBeGreaterThan(50);
    expect(behindHim).toBe(frames);
  });

  it('in the hall, gone round him and up to the rail ahead of him, they are not waited behind: he goes straight to his place', () => {
    const { scene, seated, doors } = hallScene();
    doors.open = true;
    const [oak] = scene.walkers;
    // Up the floor beside the runner and onto its top, at the rail, on his way to his place.
    const top = { x: ARENA_MAT.x, y: OAK_AT_THE_RAIL.y };
    scene.currentTile = top;
    for (let ms = 0; ms < 20_000 && !seated.visible; ms += 50) {
      scene.updateWalkers(50);
      scene.tendTheHallWalk();
      expect(oak.holds(top)).toBe(false);
    }
    expect(seated.visible).toBe(true);
    expect(scene.hallWalk).toBeNull();
  });

  it('in the hall any other way, nobody walks: he is at the rail as he always is', () => {
    const seated = { visible: true, setVisible: vi.fn() };
    const scene = aScene({ figures: new Map([['prof-oak', seated]]), currentTile: { ...ARENA_MAT }, walkers: [], isBlocked: () => true });
    scene.oakLeadsYouUpTheHall();
    expect(scene.walkers).toEqual([]);
    expect(seated.setVisible).not.toHaveBeenCalled();
  });
});

/**
 * The captain's homecoming, 10 Dec 2026: the parcel waits as a mission rather
 * than on THE BOLTHOLE's doorstep. Walked up to at his lab's cloud, Oak says
 * it, and its ribbon comes down the first time.
 */
describe("Oak's parcel, said at his lab's cloud", () => {
  it('walked up to the first time he says it and its ribbon comes down; after that he only says it', () => {
    const said: string[] = [];
    const stamped: string[] = [];
    const asked = { raidProgress: { ...baseGame().raidProgress, errands: withErrandAsked([], parcel.errand.id) } };
    const scene = aScene({
      savedGame: asked,
      saveManager: {
        tellErrand: (id: string) => Boolean((asked.raidProgress.errands = withErrandTold(asked.raidProgress.errands, id))),
        load: () => asked,
      },
      currentTile: { x: parcel.shore.x, y: parcel.shore.y + 1 },
      facing: 'up',
      shoreKeeper: { mission: parcel, sprite: { setFrame: () => undefined } },
      player: { stop: () => undefined, setFrame: () => undefined },
      walkingWithOak: () => null,
      towardThePlayer: () => 'down',
      tourKeeperWaits: () => false,
      faintedAtBase: () => null,
      favourHere: () => null,
      say: (lines: readonly string[], _about: unknown, then?: () => void) => {
        said.push(...lines);
        then?.();
      },
      stampTheMission: (escort: { mission: typeof parcel }, then: () => void) => {
        stamped.push(escort.mission.errand.id);
        then();
      },
    });

    // Said with his name on it, as his every other line is (the usability re-test, 15 Dec 2026).
    const asks = parcel.errand.asks.map((line) => saidBy('OAK', line));
    expect(asks).toEqual(['OAK: "HIGH MOOR! TEAM PLANET\'s got my PARCEL!"']);
    scene.speakToShoreKeeper(parcel, parcel.shore);
    expect(said).toEqual(asks);
    expect(said[0]).not.toMatch(/Wait!/);
    expect(stamped).toEqual(['oaks-parcel']);
    expect(scene.escort).toBeNull();

    scene.speakToShoreKeeper(parcel, parcel.shore);
    expect(said).toEqual([...asks, ...asks]);
    expect(stamped).toEqual(['oaks-parcel']);
  });
});
