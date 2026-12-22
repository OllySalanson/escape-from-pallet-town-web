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

import { BANK_MISSIONS, missionOfBank } from '../base/bankMissions';
import { doorNamed } from '../base/doors';
import { oakTakesYou, oakTakesYouOn } from '../base/oakEscort';
import { ScriptedWalker } from '../base/scriptedWalker';
import type { GridPosition } from '../movement/gridMovement';
import { FIRST_WORDS } from '../hub/firstWords';
import { BaseScene } from './BaseScene';

interface Escorting {
  phase: string;
  pause: unknown;
  oak: unknown;
  spot: GridPosition | null;
  heel?: GridPosition;
  trail?: GridPosition[];
  reached?: boolean;
  from?: GridPosition;
  stepIn?: readonly GridPosition[] | null;
  arrive: () => void;
  mission: unknown;
}

interface Driven {
  oakWalksYouOn(escort: unknown, oak: unknown): void;
  walkToJoy(short?: boolean): void;
  oakWaitsThere(leg: 'tour' | 'on' | 'door', short?: boolean): void;
  walkOnInTheYard(data: { escort?: true | 'center' | 'tour' }): void;
  oakTakesYouTo(data: { arrival?: string }): string | null;
  oakTakesYouToJoy(to: string): void;
  advanceEscort(deltaMs: number): boolean;
  advanceStep(deltaMs: number): void;
  speakToShoreKeeper(mission: unknown, at: GridPosition): void;
  partnerStepsBeside(heel: GridPosition | undefined): void;
  tendTheWayMarks(deltaMs: number): void;
  readonly watchingABeat: boolean;
  escort: Escorting | null;
  yardWayMark: unknown;
  stepCarryMs: number | null;
}

const policeman = BANK_MISSIONS.find((mission) => mission.bank === 'bolthole')!;
/** Before the POLICEMAN on his shore, where the player is to stand. */
const spot = { x: policeman.shore.x, y: policeman.shore.y - 1 };

function oakWalking() {
  return { tile: { x: spot.x + 6, y: spot.y - 4 }, facing: 'left', standing: false, held: false, gone: false, patient: false, walk: vi.fn(), halt: vi.fn(), face: vi.fn(), holds: () => false };
}

function aScene(fields: Record<string, unknown>) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, {
    escort: null,
    toJoysDoor: null,
    atJoysCounter: false,
    targetTile: null,
    facing: 'down',
    partner: null,
    keyPresses: { justPressed: () => false },
    controls: {},
    isBlocked: () => false,
    standStill: () => undefined,
    showTheWayToTheArena: () => undefined,
    // His place off their way in, unless a test says otherwise (`oakStandsAside`).
    oakStandsAsideFor: () => null,
    // No way out in front of them, unless a test says otherwise (`leadWay`).
    leadWayFor: () => null,
    ...fields,
  });
  return scene as unknown as Driven;
}

/**
 * The first-session critic's rounds 4 to 6, 9 Dec 2026: three fresh-eyes
 * judges running named the first homecoming as where they would close the
 * tab - a minute of it after a minute of raid, Oak's two walks (to JOY, and on
 * to the POLICEMAN) some 33 seconds of watching the player's own figure walked
 * along beside him. Firstmate's call: both walks on the player's own feet, the
 * floor arrow on where they are going, every line kept, as JOY's walk-in
 * already is; and the captain's homecoming (10 Dec 2026), "Oak should lead
 * you", a step ahead of them as firstmate picked. Then the captain, 12 Dec
 * 2026: "I think Oak should just walk you. You shouldn't have control over the
 * keys" - led a step ahead still, and the player's steps taken for them
 * behind him, his tale of THE RAID ARENA over his head to fill the walk.
 * Walked up to where he waits, come back to from a room or a reload, the walk
 * is still the player's own.
 */
describe("Oak's walks home, walked by him", () => {
  it('after his line, Oak sets off at once to lead them a step ahead, and walks them there behind him: the frame is never theirs', () => {
    const oak = oakWalking();
    const plan = { oak: [oak.tile, { x: spot.x + 2, y: spot.y }], player: [{ x: spot.x + 1, y: spot.y }, spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside: { x: spot.x + 2, y: spot.y } };
    const said: string[] = [];
    const shown: GridPosition[] = [];
    const walked: GridPosition[][] = [];
    const scene = aScene({
      currentTile: { x: spot.x + 5, y: spot.y - 4 },
      shoreKeeper: { mission: policeman },
      escortPlan: () => plan,
      say: (lines: readonly string[], _about: unknown, then: () => void) => {
        said.push(...lines);
        then();
      },
      showTheWayTo: (tile: GridPosition) => shown.push(tile),
      showHint: () => undefined,
      walkWithOak: (walk: { trail: GridPosition[] }) => walked.push(walk.trail),
    });

    scene.oakWalksYouOn({ short: false, mission: BANK_MISSIONS[0] }, oak);

    expect(said).toEqual([oakTakesYouOn(policeman.errand)]);
    expect(scene.escort).toMatchObject({ phase: 'walking', pause: null, spot, heel: plan.beside, mission: policeman, from: { x: spot.x + 5, y: spot.y - 4 } });
    // He waits for a player in his way as long as they stand there, rather than giving up and going.
    expect(oak.patient).toBe(true);
    // Walked there, they need no floor arrow.
    expect(shown).toEqual([]);
    // Their steps, to the spot: taken for them, and the frame never goes on to their keys or the yard's lists.
    expect(scene.escort!.trail!.at(-1)).toEqual(spot);
    expect(scene.advanceEscort(16)).toBe(false);
    expect(walked).toEqual([scene.escort!.trail]);
    expect(scene.watchingABeat).toBe(true);
    // He leads: off at once along his way, a step ahead of them, wherever they stand or are stepping to.
    expect(oak.walk).toHaveBeenCalledOnce();
    expect(oak.walk).toHaveBeenCalledWith(plan.oak);
    const leads = (oak as unknown as { leads: () => { them: GridPosition; to: GridPosition } | null }).leads;
    expect(leads()).toEqual({ them: { x: spot.x + 5, y: spot.y - 4 }, to: spot });
    (scene as unknown as { targetTile: GridPosition }).targetTile = { x: spot.x + 5, y: spot.y - 3 };
    expect(leads()).toEqual({ them: { x: spot.x + 5, y: spot.y - 3 }, to: spot });
    // Gone round him onto the way he has still to walk, he goes straight to his place instead.
    const overtaken = (oak as unknown as { overtaken: (() => void) | null }).overtaken;
    expect(overtaken).not.toBeNull();
    overtaken!();
    expect((oak.walk.mock.calls.at(-1)![0] as GridPosition[]).at(-1)).toEqual(plan.aside);
    oak.walk.mockClear();
    expect(scene.advanceEscort(16)).toBe(false);
    expect(oak.walk).not.toHaveBeenCalled();
    // On the spot, he leads them no further: he walks on into his place.
    scene.escort!.reached = true;
    expect(leads()).toBeNull();
  });

  it('gone their own way, Oak leads them no further', () => {
    const oak = oakWalking();
    const plan = { oak: [oak.tile, { x: spot.x + 2, y: spot.y }], player: [spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside: { x: spot.x + 2, y: spot.y } };
    const scene = aScene({
      currentTile: { x: spot.x + 5, y: spot.y - 4 },
      shoreKeeper: { mission: policeman },
      escortPlan: () => plan,
      say: (_lines: readonly string[], _about: unknown, then: () => void) => then(),
      showTheWayTo: () => undefined,
    });
    scene.oakWalksYouOn({ short: false, mission: BANK_MISSIONS[0] }, oak);
    const leads = (oak as unknown as { leads: () => GridPosition | null }).leads;
    expect(leads()).not.toBeNull();
    scene.escort = null;
    expect(leads()).toBeNull();
  });

  it('home from the raid, the hall sends them out without a word, and out at its door Oak says his one line and walks them', () => {
    const progress = { cloudEarned: 1, cloudLifted: 0 };
    const hall = aScene({ savedGame: { raidProgress: progress } });
    expect(hall.oakTakesYouTo({ arrival: 'raid' })).toBe('shore');
    // Walked back into the hall on the way, nobody takes them anywhere: Oak is waiting out in the yard.
    expect(hall.oakTakesYouTo({})).toBeNull();

    const said: string[] = [];
    const goTo = vi.fn();
    const leaving = aScene({ savedGame: { raidProgress: progress }, goTo, say: (lines: readonly string[]) => said.push(...lines) });
    leaving.oakTakesYouToJoy('shore');
    expect(said).toEqual([]);
    expect(goTo).toHaveBeenCalledWith(expect.objectContaining({ escort: true }), 'interiorLeave');

    const joy = BANK_MISSIONS.find((mission) => mission.bank === 'center')!;
    const before = { x: joy.shore.x, y: joy.shore.y + 1 };
    const plan = { oak: [{ x: 30, y: 10 }, { x: before.x + 2, y: before.y }], player: [before], front: before, beside: { x: before.x + 1, y: before.y }, aside: { x: before.x + 2, y: before.y } };
    const oak = { ...oakWalking(), tile: { x: 30, y: 10 }, standing: true };
    vi.spyOn(ScriptedWalker, 'standing').mockReturnValueOnce(oak as unknown as ScriptedWalker);
    const atTheDoor: string[] = [];
    const shown: GridPosition[] = [];
    const heard: string[] = [];
    const out = aScene({
      savedGame: { raidProgress: progress, stash: { partner: () => null, listPokemon: () => [] } },
      saveManager: { hearFirstWords: (id: string) => heard.push(id) },
      currentTile: { x: 29, y: 10 },
      facing: 'down',
      shoreKeeper: { mission: joy },
      escortPlan: () => plan,
      walkers: [],
      still: true,
      hurtAtBase: () => 'CHARMANDER',
      oakLeavesHisShore: () => undefined,
      escortBlocks: () => () => false,
      say: (lines: readonly string[], _about: unknown, then: () => void) => {
        atTheDoor.push(...lines);
        then();
      },
      showTheWayTo: (tile: GridPosition) => shown.push(tile),
      showHint: () => undefined,
      walkWithOak: () => undefined,
    });
    out.walkToJoy();
    // The set-off pause, then his line: said beside them at the door, turned to them.
    // Whose the cloud is waits until there is a cloud to look at (22 Dec 2026).
    expect(out.advanceEscort(16)).toBe(false);
    expect(atTheDoor).toEqual([oakTakesYou('CHARMANDER')]);
    expect(heard).toEqual([]);
    expect(oak.face).toHaveBeenCalledWith('left');
    expect(shown).toEqual([]);
    expect(out.escort).toMatchObject({ phase: 'walking', spot: before, from: { x: 29, y: 10 } });
    expect(out.escort!.trail!.at(-1)).toEqual(before);
    expect(out.advanceEscort(16)).toBe(false);
    expect(out.watchingABeat).toBe(true);
  });

  it("says whose the cloud is at its edge, before JOY's word, only the once and only with the town still all under it", () => {
    const joy = BANK_MISSIONS.find((mission) => mission.bank === 'center')!;
    const atTheEdge = (raidProgress: Record<string, unknown>, mission = joy, oak: ReturnType<typeof oakWalking> | null = oakWalking()) => {
      const said: string[] = [];
      const heard: string[] = [];
      const out = aScene({
        savedGame: { raidProgress },
        saveManager: { hearFirstWords: (id: string) => heard.push(id) },
        currentTile: { x: mission.shore.x, y: mission.shore.y + 1 },
        player: { setFrame: () => undefined },
        shoreKeeper: null,
        hearFirstWords: (id: string) => heard.push(id),
        talkWithJoy: () => said.push('JOY'),
        say: (lines: readonly string[], _about: unknown, then: () => void) => {
          said.push(...lines);
          then();
        },
      }) as unknown as { arriveAtJoy(escort: unknown): void };
      out.arriveAtJoy({ mission, oak });
      return { said, heard };
    };
    const line = `OAK: "${FIRST_WORDS.lab.lines[0]}"`;
    expect(line).toBe("OAK: \"That's TEAM PLANET's cloud. After them!\"");
    const oak = oakWalking();
    expect(atTheEdge({ cloudEarned: 1, cloudLifted: 0 }, joy, oak)).toEqual({ said: [line, 'JOY'], heard: ['lab'] });
    // Turned to the player to say it, and back to JOY for hers.
    expect(oak.face).toHaveBeenCalledTimes(3);
    // Heard before: not said again.
    expect(atTheEdge({ cloudEarned: 1, cloudLifted: 0, firstWordsHeard: ['lab'] })).toEqual({ said: ['JOY'], heard: [] });
    // Home with THE BOLTHOLE KEY, the square already awake: the cloud has been seen to go.
    expect(atTheEdge({ cloudEarned: 2, cloudLifted: 1 }, policeman)).toEqual({ said: ['JOY'], heard: [] });
    // Nobody there to say it: she goes on.
    expect(atTheEdge({ cloudEarned: 1, cloudLifted: 0 }, joy, null)).toEqual({ said: ['JOY'], heard: [] });
  });

  it("back in the yard from a room gone into on the way, Oak is waiting in his place and the floor arrow is on theirs", () => {
    const plan = { oak: [{ x: 1, y: 1 }], player: [spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside: { x: spot.x + 2, y: spot.y } };
    const oak = { ...oakWalking(), tile: plan.aside, standing: true };
    const standing = vi.spyOn(ScriptedWalker, 'standing').mockReturnValueOnce(oak as unknown as ScriptedWalker);
    const shown: GridPosition[] = [];
    const walkers: unknown[] = [];
    const scene = aScene({
      currentTile: { x: spot.x + 9, y: spot.y - 9 },
      shoreKeeper: { mission: policeman },
      escortPlan: () => plan,
      walkers,
      oakLeavesHisShore: () => undefined,
      showTheWayTo: (tile: GridPosition) => shown.push(tile),
    });

    scene.oakWaitsThere('on');

    expect(standing).toHaveBeenCalledWith(scene, 'prof-oak', plan.aside, expect.any(String), expect.any(Number));
    expect(walkers).toEqual([oak]);
    expect(shown).toEqual([spot]);
    expect(scene.escort).toMatchObject({ phase: 'walking', pause: null, spot, heel: plan.beside, mission: policeman });
    // Theirs to walk, and he is already there.
    expect(scene.advanceEscort(16)).toBe(true);
    expect(oak.walk).not.toHaveBeenCalled();
  });

  it('a step onto the spot stops them on it, and the walk is over once Oak stands beside them', () => {
    const oak = oakWalking();
    const arrive = vi.fn();
    const destroy = vi.fn();
    const showTheWayToTheArena = vi.fn();
    const scene = aScene({
      currentTile: { x: spot.x, y: spot.y - 1 },
      targetTile: { ...spot },
      stepProgress: 0.9,
      stepDurationMs: 150,
      stepStart: { x: 0, y: 0 },
      stepEnd: { x: 0, y: 0 },
      setPlayerPosition: () => undefined,
      place: { room: null },
      yardWayMark: { destroy },
      showTheWayToTheArena,
    });
    scene.escort = { phase: 'walking', pause: null, oak, spot, arrive, mission: policeman, from: { x: 0, y: 0 } };

    // A key held down: the step ends on the spot and no next step begins in the same frame.
    scene.advanceStep(100);
    expect(scene.stepCarryMs).toBeNull();
    expect(scene.escort.reached).toBe(true);
    expect(arrive).not.toHaveBeenCalled();
    // Oak a step behind: they stand, and the frame is not theirs.
    expect(scene.advanceEscort(16)).toBe(false);
    expect(scene.watchingABeat).toBe(true);
    expect(arrive).not.toHaveBeenCalled();

    oak.standing = true;
    expect(scene.advanceEscort(16)).toBe(false);
    expect(arrive).toHaveBeenCalledOnce();
    expect(destroy).toHaveBeenCalledOnce();
    // The yard's own way mark, wherever it pointed before he came for them, is put back.
    expect(showTheWayToTheArena).toHaveBeenCalledOnce();
    expect(oak.patient).toBe(false);
  });

  // The captain's homecoming, 10 Dec 2026: "Oak should lead you", a step ahead
  // of them as firstmate picked. Set off beside them he could never get ahead.
  describe('leading them, out in front', () => {
    const front = { x: spot.x + 4, y: spot.y - 2 };
    const lead = {
      toTheFront: [{ x: spot.x + 6, y: spot.y - 4 }, { x: spot.x + 5, y: spot.y - 4 }, { x: spot.x + 4, y: spot.y - 4 }, { x: spot.x + 4, y: spot.y - 3 }],
      on: [{ x: spot.x + 4, y: spot.y - 3 }, front, { x: spot.x + 3, y: spot.y - 2 }, { x: spot.x + 2, y: spot.y - 2 }, { x: spot.x + 2, y: spot.y - 1 }, { x: spot.x + 2, y: spot.y }],
    };
    const plan = { oak: [{ x: spot.x + 6, y: spot.y - 4 }, { x: spot.x + 2, y: spot.y }], player: [spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside: { x: spot.x + 2, y: spot.y } };
    const setUp = () => {
      const oak = { ...oakWalking(), holds: () => false };
      let closed: (() => void) | null = null;
      const scene = aScene({
        currentTile: { x: spot.x + 4, y: spot.y - 5 },
        shoreKeeper: { mission: policeman },
        escortPlan: () => plan,
        leadWayFor: () => lead,
        say: (_lines: readonly string[], _about: unknown, then: () => void) => {
          closed = then;
        },
        showTheWayTo: () => undefined,
      });
      scene.oakWalksYouOn({ short: false, mission: BANK_MISSIONS[0] }, oak);
      // There: he stands on the last tile of his way out in front of them.
      const atTheFront = (): void => {
        oak.tile = lead.toTheFront.at(-1)!;
        (oak.walk.mock.calls[0][1] as () => void)();
      };
      return { oak, scene, close: () => closed!(), atTheFront };
    };

    it('steps out in front of them as he says who wants a word, and turns back to them there', () => {
      const { oak, atTheFront } = setUp();
      expect(oak.walk).toHaveBeenCalledOnce();
      expect(oak.walk.mock.calls[0][0]).toEqual(lead.toTheFront);
      atTheFront();
      // Turned to them, up the screen, where they stand.
      expect(oak.face).toHaveBeenCalledWith('up');
      expect(oak.walk).toHaveBeenCalledOnce();
    });

    it('out in front when the walk is theirs, he leads on along it at once', () => {
      const { oak, close, atTheFront } = setUp();
      atTheFront();
      close();
      expect(oak.walk).toHaveBeenCalledTimes(2);
      expect(oak.walk).toHaveBeenLastCalledWith(lead.on);
    });

    it('still on his way out in front when the walk is theirs, he leads on once he is there', () => {
      const { oak, close, atTheFront } = setUp();
      close();
      expect(oak.walk).toHaveBeenCalledOnce();
      atTheFront();
      expect(oak.walk).toHaveBeenLastCalledWith(lead.on);
    });

    it('where they set off first and are further on than he is, he goes straight to his place rather than walking their way behind them', () => {
      const { oak, scene, close, atTheFront } = setUp();
      close();
      (scene as unknown as { currentTile: GridPosition }).currentTile = { x: spot.x, y: spot.y - 1 };
      atTheFront();
      const way = oak.walk.mock.calls.at(-1)![0] as GridPosition[];
      expect(way).not.toEqual(lead.on);
      expect(way[0]).toEqual(oak.tile);
      expect(way.at(-1)).toEqual(plan.aside);
    });
  });

  // The missions 8-14 phone run, 10 Dec 2026: on five of the last six hand-overs
  // Oak got to his place in the line first and stood in the player's lane, 1 to
  // 3 tiles short of the arrow.
  describe('with his place on their way in', () => {
    const aside = { x: spot.x + 2, y: spot.y };
    const wait = { x: spot.x + 2, y: spot.y + 1 };
    const plan = { oak: [{ x: spot.x + 6, y: spot.y - 4 }, aside], player: [{ x: spot.x + 1, y: spot.y }, spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside };
    const standsAside = { wait, oak: [{ x: spot.x + 6, y: spot.y - 4 }, wait], stepIn: [wait, aside] };

    it('Oak walks to wait a step off it, not to his place', () => {
      const oak = oakWalking();
      const scene = aScene({
        currentTile: { x: spot.x + 5, y: spot.y - 4 },
        shoreKeeper: { mission: policeman },
        escortPlan: () => plan,
        oakStandsAsideFor: () => standsAside,
        say: (_lines: readonly string[], _about: unknown, then: () => void) => then(),
        showTheWayTo: () => undefined,
      });
      scene.oakWalksYouOn({ short: false, mission: BANK_MISSIONS[0] }, oak);
      expect(oak.walk).toHaveBeenCalledWith(standsAside.oak);
      expect(oak.walk).not.toHaveBeenCalledWith(plan.oak);
    });

    it('once they are on the spot he steps into his place, and the walk is over when he stands in it', () => {
      const oak = oakWalking();
      oak.standing = true;
      oak.walk.mockImplementation(() => {
        oak.standing = false;
      });
      const arrive = vi.fn();
      const scene = aScene({ currentTile: { ...spot }, yardWayMark: { destroy: vi.fn() } });
      scene.escort = { phase: 'walking', pause: null, oak, spot, arrive, mission: policeman, from: { x: 0, y: 0 }, stepIn: standsAside.stepIn };

      expect(scene.advanceEscort(16)).toBe(false);
      expect(oak.walk).toHaveBeenCalledWith(standsAside.stepIn);
      expect(arrive).not.toHaveBeenCalled();
      // Stepping in: they stand, and wait for him.
      expect(scene.advanceEscort(16)).toBe(false);
      expect(oak.walk).toHaveBeenCalledOnce();
      expect(arrive).not.toHaveBeenCalled();
      oak.standing = true;
      expect(scene.advanceEscort(16)).toBe(false);
      expect(arrive).toHaveBeenCalledOnce();
      expect(oak.walk).toHaveBeenCalledOnce();
    });

    it('back in the yard from a room, he is waiting off it, and steps in once they are on the spot', () => {
      const oak = { ...oakWalking(), tile: wait, standing: true };
      const standing = vi.spyOn(ScriptedWalker, 'standing').mockReturnValueOnce(oak as unknown as ScriptedWalker);
      const scene = aScene({
        currentTile: { x: spot.x + 9, y: spot.y - 9 },
        shoreKeeper: { mission: policeman },
        escortPlan: () => plan,
        oakStandsAsideFor: () => standsAside,
        walkers: [],
        oakLeavesHisShore: () => undefined,
        showTheWayTo: () => undefined,
      });
      scene.oakWaitsThere('on');
      expect(standing).toHaveBeenCalledWith(scene, 'prof-oak', wait, expect.any(String), expect.any(Number));
      expect(scene.escort).toMatchObject({ stepIn: standsAside.stepIn });
    });
  });

  it('goes on without Oak where somebody else stands in his way for good: he says his lines from where he is', () => {
    const oak = { ...oakWalking(), held: true };
    const arrive = vi.fn();
    const scene = aScene({ currentTile: { ...spot }, yardWayMark: null });
    scene.escort = { phase: 'walking', pause: null, oak, spot, arrive, mission: policeman, from: { x: 0, y: 0 } };

    scene.advanceEscort(16);

    expect(oak.halt).toHaveBeenCalledOnce();
    expect(arrive).toHaveBeenCalledOnce();
  });

  it('the keeper they are walking to, spoken to from beside them, is them there; from any other walk, the keeper is spoken to as ever', () => {
    const arrive = vi.fn();
    const oak = { ...oakWalking(), standing: true };
    const asEver = (): never => {
      throw new Error('spoken to as ever');
    };
    const scene = aScene({ currentTile: { x: policeman.shore.x - 1, y: policeman.shore.y }, yardWayMark: null, towardThePlayer: asEver });
    scene.escort = { phase: 'walking', pause: null, oak, spot, arrive, mission: policeman, from: { x: 0, y: 0 } };

    scene.speakToShoreKeeper(policeman, policeman.shore);
    expect(arrive).toHaveBeenCalledOnce();

    // Walking with Oak to THE BOLTHOLE's door, the same mission's keeper is somebody else's beat: no door turns its key from here.
    const scene2 = aScene({ currentTile: { x: policeman.shore.x - 1, y: policeman.shore.y }, yardWayMark: null, towardThePlayer: asEver });
    scene2.escort = { phase: 'walking', pause: null, oak, spot: { x: spot.x + 9, y: spot.y - 9 }, arrive, mission: policeman, from: { x: 0, y: 0 } };
    expect(() => scene2.speakToShoreKeeper(policeman, policeman.shore)).toThrow('spoken to as ever');
    expect(arrive).toHaveBeenCalledOnce();
  });

  it("come straight down onto the spot, the partner on the player's head trots round to its place beside them", () => {
    const comeToHeel = vi.fn<(path: readonly GridPosition[]) => void>();
    const heel = { x: spot.x + 1, y: spot.y };
    const onTheirHead = aScene({ currentTile: { ...spot }, partner: { standingTile: () => ({ x: spot.x, y: spot.y - 1 }), comeToHeel } });
    onTheirHead.partnerStepsBeside(heel);
    expect(comeToHeel).toHaveBeenCalledOnce();
    const way = comeToHeel.mock.calls[0][0];
    expect(way.at(-1)).toEqual(heel);
    expect(way.some((tile) => tile.x === spot.x && tile.y === spot.y)).toBe(false);

    // Already beside them, it stays where it is.
    const besideThem = aScene({ currentTile: { ...spot }, partner: { standingTile: () => ({ x: spot.x - 1, y: spot.y }), comeToHeel } });
    besideThem.partnerStepsBeside(heel);
    expect(comeToHeel).toHaveBeenCalledOnce();
  });

  it('goes home round a player he was sent away by, wherever they are stepping, and never waits for them (22 Dec 2026)', () => {
    const doorway = doorNamed('raid-arena')!.tiles[0];
    const below = (steps: number): GridPosition => ({ x: doorway.x, y: doorway.y + steps });
    const oak = { ...oakWalking(), tile: below(4), facing: 'up', standing: true, patient: true, fadeOut: vi.fn() };
    // BACK pressed part way through a step: behind him still, and stepping up to him.
    const scene = aScene({ currentTile: below(2), targetTile: below(3), savedGame: { raidProgress: { cloudEarned: 3, cloudLifted: 2 } } });

    (scene as unknown as { oakGoesHome(oak: unknown): void }).oakGoesHome(oak);

    const way = oak.walk.mock.calls[0][0] as GridPosition[];
    expect(way[0]).toEqual(below(4));
    expect(way.at(-1)!.y).toBe(doorway.y);
    expect(way).not.toContainEqual(below(2));
    expect(way).not.toContainEqual(below(3));
    // Shut in all the same, he gives up and goes, as anybody walked home does.
    expect(oak.patient).toBe(false);
  });

  it("points the way clear of the hint's plate: on Oak's short walk it stood on the hint's own words", () => {
    const frame = vi.fn();
    const plate = { left: 200, top: 340, width: 170, height: 24 };
    const scene = aScene({
      currentTile: { x: spot.x, y: spot.y - 9 },
      yardWayMark: { frame },
      runnerWayMarks: null,
      wayMarkMs: 0,
      dialogBox: { visible: false },
      boxQuestion: null,
      leaving: false,
      sentIn: false,
      cloud: null,
      worldLabels: [],
      inspectLabel: null,
      player: { x: 0, y: 0 },
      hintPlate: plate,
      hintText: { visible: true },
      cameras: { main: { worldView: { left: 1000, top: 500 }, zoom: 1 } },
    });
    scene.escort = { phase: 'walking', pause: null, oak: oakWalking(), spot, arrive: () => undefined, mission: policeman, from: { x: 0, y: 0 } };

    scene.tendTheWayMarks(16);

    expect(frame).toHaveBeenCalledOnce();
    const [, , hidden, keepOff] = frame.mock.calls[0] as [number, unknown, boolean, readonly unknown[]];
    // Shown while they walk with him, and kept off the plate where it stands over the world.
    expect(hidden).toBe(false);
    expect(keepOff).toContainEqual({ left: 1200, top: 840, width: 170, height: 24 });
  });

  // The first session's look, 10 Dec 2026: CONTINUE on a save taken while Oak
  // was walking them to the READER after mission 9 woke her piece round her
  // where they stood - no Oak, no chevron, and MAUD'S LIBRARY BOOK never
  // handed over (`oaksTour.mjs --mission=9 --reload`).
  describe('his short walk, come back to in the yard any other way than out of the hall with him', () => {
    const reader = missionOfBank(8)!;
    /** Home from mission 9, the READER's piece not yet woken. */
    const homeFromMission9 = (fields: Record<string, unknown>) => {
      const calls = { walkToJoy: vi.fn(), oakWaitsThere: vi.fn(), breatheTheCloudIn: vi.fn() };
      const scene = aScene({
        visit: null,
        savedGame: { raidProgress: { cloudEarned: 9, cloudLifted: 8 } },
        shoreKeeper: { mission: reader },
        walkToJoysDoor: vi.fn(),
        ...calls,
        ...fields,
      });
      return { scene, ...calls };
    };

    it('out of a room gone into on the way, has Oak waiting by the keeper whose thing came home, not her piece woken round her', () => {
      expect(reader.errand.id).toBe('library-book');
      const { scene, oakWaitsThere, breatheTheCloudIn, walkToJoy } = homeFromMission9({});

      scene.walkOnInTheYard({});

      expect(oakWaitsThere).toHaveBeenCalledWith('tour', true);
      expect(breatheTheCloudIn).not.toHaveBeenCalled();
      expect(walkToJoy).not.toHaveBeenCalled();
    });

    it('still walks them from the hall as ever, and with nothing owed the piece wakes as they walk out', () => {
      const fromTheHall = homeFromMission9({});
      fromTheHall.scene.walkOnInTheYard({ escort: 'tour' });
      expect(fromTheHall.walkToJoy).toHaveBeenCalledWith(true, false);
      expect(fromTheHall.oakWaitsThere).not.toHaveBeenCalled();

      // Their own way taken: the piece woke, and nobody waits for them.
      const ownWay = homeFromMission9({ savedGame: { raidProgress: { cloudEarned: 9, cloudLifted: 9 } }, shoreKeeper: { mission: missionOfBank(9) } });
      ownWay.scene.walkOnInTheYard({});
      expect(ownWay.oakWaitsThere).not.toHaveBeenCalled();
      expect(ownWay.breatheTheCloudIn).toHaveBeenCalled();
    });

    it('waits with the chevron over their spot, and BACK still lets them go their own way', () => {
      const plan = { oak: [{ x: 1, y: 1 }], player: [spot], front: spot, beside: { x: spot.x + 1, y: spot.y }, aside: { x: spot.x + 2, y: spot.y } };
      const oak = { ...oakWalking(), tile: plan.aside, standing: true };
      vi.spyOn(ScriptedWalker, 'standing').mockReturnValueOnce(oak as unknown as ScriptedWalker);
      const shown: GridPosition[] = [];
      const scene = aScene({
        currentTile: { x: spot.x + 9, y: spot.y - 9 },
        shoreKeeper: { mission: reader },
        escortPlan: () => plan,
        walkers: [],
        oakLeavesHisShore: () => undefined,
        showTheWayTo: (tile: GridPosition) => shown.push(tile),
      });

      scene.oakWaitsThere('tour', true);

      expect(shown).toEqual([spot]);
      expect(scene.escort).toMatchObject({ short: true, phase: 'walking', spot, mission: reader });
    });
  });
});
