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
import { BANK_MISSIONS, missionTitle } from '../base/bankMissions';
import { doorNamed } from '../base/doors';
import { GYM_TELESCOPE, OAK_TO_THE_TELESCOPE } from '../base/firstGym';
import { OAK_AT_THE_END } from '../base/harbourAwake';
import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { STAMP_LEAST_MS, STAMP_WIND_UP_MS } from '../base/missionStamp';
import { ESCORT_RUN_MS, OAK_GOES_BACK, OAK_GOODBYES, saidBy } from '../base/oakEscort';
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
  walkUpTheHall(deltaMs: number): void;
  updateWalkers(deltaMs: number): void;
  speakToShoreKeeper(mission: unknown, at: GridPosition): void;
  escort: { phase: string; spot: GridPosition | null; arrive: () => void; trail?: GridPosition[] } | null;
  hallWalk: unknown;
  upTheHall: { readonly trail: GridPosition[] } | null;
  walkers: ScriptedWalker[];
  currentTile: GridPosition;
  targetTile: GridPosition | null;
}

interface Stamped {
  stampTheMission(escort: unknown, then: () => void, speaking?: boolean): void;
  advanceEscort(deltaMs: number): boolean;
  escort: unknown;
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
    const oak = { tile: { x: doorstep.x + 3, y: doorstep.y + 4 }, gone: false, patient: false, face: vi.fn(), walk: vi.fn(), pace: vi.fn(), holds: () => false };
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

    expect(said).toEqual([OAK_GOODBYES[1]]);
    expect(went).toEqual(['alone']);
  });

  /**
   * Olly, 22 Dec 2026: "Oak should take the player to the first or should point
   * at the first gym." The harbour's ending finished on "I'll be in my lab!".
   */
  it('from the harbour’s ending, he walks them to THE RAID ARENA for its telescope - until a gym is beaten, when it is his lab', () => {
    const errands = BANK_MISSIONS.map(({ errand }) => ({ id: errand.id, status: 'completed', found: 1, lossesHeard: 0 }));
    const goesBack = (defeatedBosses: readonly string[], way = true) => {
      const said: string[] = [];
      const went: unknown[] = [];
      const oak = { tile: { x: doorstep.x + 3, y: doorstep.y + 4 }, gone: false, patient: false, face: vi.fn(), walk: vi.fn(), pace: vi.fn(), holds: () => false };
      const plan = { oak: [oak.tile, { x: doorstep.x + 1, y: doorstep.y }], player: [doorstep], front: doorstep, beside: { x: doorstep.x - 1, y: doorstep.y }, aside: { x: doorstep.x + 1, y: doorstep.y }, face: 'up' };
      const savedGame = { raidProgress: { cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT, errands, defeatedBosses, firstWordsHeard: [] as string[] } };
      const say = (lines: readonly string[], _about: unknown, then: () => void): void => {
        said.push(...lines);
        then();
      };
      const scene = aScene({
        savedGame,
        currentTile: { x: doorstep.x + 2, y: doorstep.y + 4 },
        isBlocked: () => false,
        escortPlan: () => (way ? plan : null),
        // The film of it comes first (`baseFilms.test.ts`), with nothing said until it is over.
        theEnding: (then: () => void) => {
          expect(said).toEqual([]);
          went.push('the ending');
          then();
        },
        hearFirstWords: (id: string) => savedGame.raidProgress.firstWordsHeard.push(id),
        startCheer: (_show: unknown, words: { lines(): readonly string[]; then(): void }) => say(words.lines(), [], () => words.then()),
        say,
        goTo: (data: unknown) => went.push(data),
        oakGoesHome: () => went.push('alone'),
      });
      scene.oakGoesBack({ mission: policeman }, oak);
      return { scene, said, went, savedGame };
    };

    const shown = goesBack([]);
    // One box, and nothing about what they have just watched.
    expect(shown.said).toEqual([OAK_TO_THE_TELESCOPE]);
    expect(shown.scene.escort).toMatchObject({ phase: 'walking', spot: doorstep });
    expect(shown.savedGame.raidProgress.firstWordsHeard).toEqual(['harbourAwake']);
    shown.scene.escort!.arrive();
    expect(shown.went).toEqual(['the ending', { savedGame: shown.savedGame, room: CHOOSING_ROOM, throughDoor: true, escort: 'rail' }]);

    for (const { said, went } of [goesBack(['vale-gym-misty']), goesBack([], false)]) {
      expect(said).toEqual([OAK_AT_THE_END]);
      expect(went).toEqual(['the ending', 'alone']);
    }
  });

  const hallScene = (fields: Record<string, unknown> = {}, top: GridPosition = { x: ARENA_MAT.x, y: OAK_AT_THE_RAIL.y }) => {
    const hall = buildRoom(roomNamed(CHOOSING_ROOM)!, baseGame(), new Date(2026, 5, 15, 12), { oakAtTheRail: true });
    const collision = hall.collision.map((row) => [...row]);
    const wasSolid = collision[OAK_AT_THE_RAIL.y][OAK_AT_THE_RAIL.x];
    const seated = { visible: true, setVisible(visible: boolean) { this.visible = visible; return this; }, setFrame() { return this; } };
    const doors = { open: false, swinging: false };
    const walkers: ScriptedWalker[] = [];
    let pushes = 0;
    const scene = aScene({
      // Up the hall is never his first walk: he runs it, and waits where they are slower.
      savedGame: { raidProgress: { cloudEarned: 1, cloudLifted: 1 } },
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
      ...fields,
    });

    scene.oakLeadsYouUpTheHall();
    // Walked up behind him (the captain, 12 Dec 2026): their steps are his to take, up the runner to its top at the rail.
    expect(scene.upTheHall!.trail.at(-1)).toEqual(top);
    expect(scene.upTheHall!.trail.every((tile) => tile.x === ARENA_MAT.x || tile.y <= OAK_AT_THE_RAIL.y + 1)).toBe(true);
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
    // They run up the runner behind him, as he runs, a tile a step while nobody is on the tile ahead.
    let sinceStep = 0;
    let behindHim = 0;
    let frames = 0;
    const tick = (ms: number): void => {
      scene.updateWalkers(ms);
      scene.tendTheHallWalk();
      sinceStep += ms;
      const up = { x: scene.currentTile.x, y: scene.currentTile.y - 1 };
      if (sinceStep >= ESCORT_RUN_MS && !(collision[up.y]?.[up.x] ?? true) && (oak.gone || !oak.holds(up))) {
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
    for (let ms = 0; ms < 20_000 && pushed() === 0; ms += 25) {
      tick(25);
    }
    // At the doors, shut: he pushes them, and waits for them to open rather than walking through them.
    expect(pushed()).toBe(1);
    const atTheDoors = { ...oak.tile };
    expect(isArenaDoor({ x: atTheDoors.x, y: atTheDoors.y - 1 })).toBe(true);
    for (let ms = 0; ms < 2_000; ms += 25) {
      tick(25);
    }
    expect(oak.tile).toEqual(atTheDoors);
    doors.open = true;
    doors.swinging = false;
    for (let ms = 0; ms < 20_000 && !seated.visible; ms += 25) {
      tick(25);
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

  it('to be shown the first gym, they are walked on round his place to the telescope beside it, and the glass opens there by itself', () => {
    const looked: unknown[] = [];
    const heard: string[] = [];
    const { scene, seated, doors } = hallScene(
      {
        ledToTheGlass: true,
        hearFirstWords: (id: string) => heard.push(id),
        lookThroughTelescope(this: { telescope: unknown }, swings: boolean) {
          looked.push(swings);
          this.telescope = {};
        },
      },
      GYM_TELESCOPE.stance,
    );
    const trail = scene.upTheHall!.trail;
    // Round him where he stands, never through him, a tile at a time, and up to the glass from below: they face it as they come.
    expect(trail).not.toContainEqual(OAK_AT_THE_RAIL);
    expect(trail.at(-2)).toEqual({ x: GYM_TELESCOPE.stance.x, y: GYM_TELESCOPE.stance.y + 1 });
    [ARENA_MAT, ...trail].slice(1).forEach((tile, index) => {
      const before = [ARENA_MAT, ...trail][index];
      expect(Math.abs(tile.x - before.x) + Math.abs(tile.y - before.y)).toBe(1);
    });
    doors.open = true;
    // Behind him all the way, waiting where he is in the way.
    const [oak] = scene.walkers;
    let sinceStep = 0;
    for (let ms = 0; ms < 40_000 && (trail.length > 0 || !seated.visible); ms += 50) {
      scene.updateWalkers(50);
      scene.tendTheHallWalk();
      sinceStep += 50;
      if (sinceStep >= 150 && trail.length > 0 && (oak.gone || !oak.holds(trail[0]))) {
        sinceStep = 0;
        scene.currentTile = trail.shift()!;
      }
    }
    expect(scene.currentTile).toEqual(GYM_TELESCOPE.stance);
    expect(seated.visible).toBe(true);
    expect(heard).toEqual([]);
    scene.walkUpTheHall(16);
    expect(looked).toEqual([true]);
    expect(heard).toEqual(['firstGym']);
    expect(scene.upTheHall).toBeNull();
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

  // Near three seconds with nothing to press but look at it, every mission (the judge of the first ten minutes, 22 Dec 2026).
  it('the ribbon is walked under: their feet are back as it lands, and somebody speaking next waits only until it is seen', () => {
    const heldFor = (still: boolean, speaking: boolean): { ms: number; up: number } => {
      let up = 0;
      const scene = aScene({ still, putTheRibbonUp: () => (up += 1) }) as unknown as Stamped;
      const then = vi.fn();
      const escort = { phase: 'talking', pause: null, mission: parcel };
      scene.escort = escort;
      scene.stampTheMission(escort, then, speaking);
      let ms = 0;
      for (; then.mock.calls.length === 0 && ms < 5_000; ms += 10) {
        expect(scene.advanceEscort(10)).toBe(false);
      }
      return { ms, up };
    };
    expect(heldFor(false, false)).toEqual({ ms: STAMP_WIND_UP_MS, up: 1 });
    expect(heldFor(false, true)).toEqual({ ms: STAMP_WIND_UP_MS + STAMP_LEAST_MS, up: 1 });
    expect(heldFor(true, false)).toEqual({ ms: 10, up: 1 });
  });

  it('an OK too many as his ribbon comes down does not have him say it all again, and one once it has gone does', () => {
    const spoken: unknown[] = [];
    const number = missionTitle(parcel.errand)!.number;
    const scene = aScene({
      place: { room: null },
      currentTile: { x: parcel.shore.x, y: parcel.shore.y + 1 },
      facing: 'up',
      shoreKeeper: { mission: parcel },
      oakAtTheHouseDoor: null,
      missionStamp: { given: number },
      waitingPastThePartner: () => null,
      readPlaytestBoard: () => false,
      partnerAt: () => false,
      waveAt: () => false,
      pickUpBottle: () => false,
      speakToShoreKeeper: (mission: unknown) => spoken.push(mission),
    }) as unknown as { tryInteract(): void; missionStamp: unknown };
    scene.tryInteract();
    expect(spoken).toEqual([]);
    // Put up as a reminder on a game come back to, it is nobody's words.
    scene.missionStamp = { given: null };
    scene.tryInteract();
    scene.missionStamp = null;
    scene.tryInteract();
    expect(spoken).toEqual([parcel, parcel]);
  });
});
