import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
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
import { BANK_MISSIONS, type BankMission } from '../base/bankMissions';
import { cloudBankIndex } from '../base/harbourCloud';
import { BROCK_HOME, brockComeAndSee } from '../base/oakEscort';
import { CHOOSING_ROOM, OAK_AT_THE_RAIL } from '../base/starterTable';
import { withErrandAsked, withErrandCompleted, type ErrandRecord } from '../hub/errands';
import type { GridPosition } from '../movement/gridMovement';
import type { RestoredGame } from '../save/SaveManager';
import { PressedAgain } from '../input/pressedAgain';
import { BaseScene, type BaseSceneData } from './BaseScene';

const missionFor = (bank: BankMission['bank']): BankMission => BANK_MISSIONS.find((mission) => mission.bank === bank)!;

/** The save as the player climbs out of the pit with this mission's thing, or once its piece of the town has `woken`. */
function gameWith(bank: BankMission['bank'], woken = false): RestoredGame {
  const lifted = cloudBankIndex(bank) + (woken ? 1 : 0);
  const base = baseGame();
  // Every mission so far asked for, and all but the one in hand handed over.
  const inHand = BANK_MISSIONS.find((mission) => cloudBankIndex(mission.bank) === lifted)!;
  const errands = BANK_MISSIONS.filter((mission) => cloudBankIndex(mission.bank) <= lifted).reduce<readonly ErrandRecord[]>(
    (records, { errand }) => (errand.id === inHand.errand.id ? withErrandAsked(records, errand.id) : withErrandCompleted(withErrandAsked(records, errand.id), errand.id)),
    [],
  );
  return { ...base, raidProgress: { ...base.raidProgress, cloudEarned: cloudBankIndex(bank) + 1, cloudLifted: lifted, errands, firstWordsHeard: ['stakes'] } };
}

interface Hall {
  whoIsAtTheRail(data: BaseSceneData): 'home' | 'next' | undefined;
  metAtTheRail(about: 'home' | 'next'): void;
  advanceEscort(deltaMs: number): boolean;
  backFromBrocks(rail: { at: GridPosition; facing: string }): void;
  leaveRoom(room: { id: string; screen: string }): void;
  brocksShowWaits: boolean;
  shoreKeeper: { mission: BankMission; sprite: unknown; bubble: unknown } | null;
  escort: unknown;
  facing: string;
}

const at = { x: 30, y: 50 };
const gone = { destroy: () => undefined };

/** The hall with the player at its rail, facing the pit, and what is said, shown and gone to written down. */
function atTheRail(savedGame: RestoredGame, taken: readonly GridPosition[] = []) {
  const log: unknown[] = [];
  const scene = Object.create(BaseScene.prototype) as object;
  const figure = { ...gone, setFrame: () => undefined, stop: () => undefined };
  Object.assign(scene, {
    savedGame,
    saveManager: {
      load: () => savedGame,
      recordCloudLifted: (count: number) => log.push(['lifted', count]),
      tellErrand: (id: string) => {
        log.push(['told', id]);
        return true;
      },
      hearFirstWords: (id: string) => log.push(['heard', id]),
      workshopWalkedOutOn: () => log.push(['walked out on BROCK']),
    },
    player: figure,
    partner: null,
    escort: null,
    shoreKeeper: null,
    leaving: false,
    still: true,
    filmEndedIn: 'black',
    currentTile: at,
    facing: 'up',
    standStill: () => undefined,
    showMoment: () => undefined,
    isBlocked(tile: GridPosition) {
      const held = (this as unknown as Hall).shoreKeeper?.mission.shore;
      return [...taken, ...(held ? [held] : [])].some(({ x, y }) => x === tile.x && y === tile.y);
    },
    someoneElseOn: () => false,
    standTheKeeper(mission: BankMission) {
      (this as unknown as Hall).shoreKeeper = { mission, sprite: figure, bubble: { ...gone, setVisible: () => undefined } };
    },
    say: (lines: readonly string[], about: readonly GridPosition[], then?: () => void) => {
      log.push(['say', lines, about]);
      then?.();
    },
    favourHere: () => undefined,
    showTheBoss: (id: string, then: () => void) => {
      log.push(['boss', id]);
      then();
    },
    showFilm(film: string, told: { bank: number }, then: () => void) {
      log.push(['film', film, told.bank]);
      Object.assign(this, { filmEndedIn: 'white' });
      then();
      return true;
    },
    putTheRibbonUp: (title: { icon: string }) => log.push(['ribbon', title.icon]),
    goTo: (data: BaseSceneData) => log.push(['goTo', data]),
    scene: { start: (_key: string, data: BaseSceneData) => log.push(['start', data]) },
  });
  return { hall: scene as unknown as Hall, log };
}

const home: BaseSceneData = { arrival: 'raid', room: CHOOSING_ROOM };

/**
 * From the fourth mission on nobody walks the player out to whoever's thing they
 * have: they are at the rail (`base/railMeeting.ts`; the veteran of 22 Dec 2026
 * timed the walks at twice the raid).
 */
describe('met at the rail', () => {
  it('has them beside the player from the first frame, the film where they stand, and the hall built again with whoever is next', () => {
    const cove = missionFor('cove');
    const { hall, log } = atTheRail(gameWith('cove'));
    expect(hall.whoIsAtTheRail(home)).toBe('home');
    expect(hall.shoreKeeper!.mission).toMatchObject({ bank: 'cove', shore: { x: at.x + 1, y: at.y }, facing: 'left' });

    hall.metAtTheRail('home');
    expect(hall.facing).toBe('right');
    hall.advanceEscort(16);
    expect(log).toEqual([
      ['film', 'homecoming', cloudBankIndex('cove')],
      ['lifted', cloudBankIndex('cove') + 1],
      ['boss', cove.errand.id],
      ['start', expect.objectContaining({ room: CHOOSING_ROOM, at, facing: 'up', nextAtTheRail: 'white' })],
    ]);
  });

  it('the next of them says what was taken from the same spot, and the player is free and facing the pit as the ribbon comes down', () => {
    const game = gameWith('cove', true);
    const { hall, log } = atTheRail(game);
    // The hall is one scene built again, and whoever it was is still in it.
    hall.shoreKeeper = { mission: { ...missionFor('cove'), shore: { x: at.x + 1, y: at.y } }, sprite: gone, bubble: gone };
    expect(hall.whoIsAtTheRail({ room: CHOOSING_ROOM, at, facing: 'up', nextAtTheRail: 'white' })).toBe('next');
    const next = hall.shoreKeeper.mission;
    expect(next.shore).toEqual({ x: at.x + 1, y: at.y });
    expect(cloudBankIndex(next.bank)).toBe(cloudBankIndex('cove') + 1);

    hall.metAtTheRail('next');
    hall.advanceEscort(16);
    const [said, told, ribbon] = log as [string, readonly string[]][];
    expect(said[1]).toHaveLength(next.errand.asks.length);
    expect(told).toEqual(['told', next.errand.id]);
    expect(ribbon[0]).toBe('ribbon');
    expect(hall.escort).toBeNull();
    expect(hall.facing).toBe('up');
  });

  it('has OAK there to tell of the job on his board, the once', () => {
    const game = gameWith('cove', true);
    const unheard = { ...game, raidProgress: { ...game.raidProgress, firstWordsHeard: [] } };
    const { hall, log } = atTheRail(unheard);
    hall.whoIsAtTheRail({ room: CHOOSING_ROOM, nextAtTheRail: 'white' });
    hall.metAtTheRail('next');
    hall.advanceEscort(16);
    expect(log).toContainEqual(['say', expect.anything(), [OAK_AT_THE_RAIL]]);
    expect(log).toContainEqual(['heard', 'oaksBoard']);
  });

  it('BROCK takes them in to see what his crate is for, and back to where they stood', () => {
    const { hall, log } = atTheRail(gameWith('workshop'));
    expect(hall.whoIsAtTheRail(home)).toBe('home');
    hall.metAtTheRail('home');
    hall.advanceEscort(16);
    expect(log.slice(-2)).toEqual([
      ['say', [brockComeAndSee()], [{ x: at.x + 1, y: at.y }]],
      ['goTo', expect.objectContaining({ room: BROCK_HOME, brocksShow: true, throughDoor: true })],
    ]);
    hall.backFromBrocks({ at, facing: 'up' });
    expect(log.at(-1)).toEqual(['goTo', expect.objectContaining({ room: CHOOSING_ROOM, at, facing: 'up', nextAtTheRail: 'black' })]);
  });

  // Out in the yard there was nobody: the ANGLER was never heard, and the pit was open (22 Dec 2026).
  it('walked out on, BROCK still has them back at the rail, where whoever is next is waiting', () => {
    const { hall, log } = atTheRail(gameWith('workshop'));
    hall.whoIsAtTheRail(home);
    hall.metAtTheRail('home');
    hall.advanceEscort(16);
    hall.brocksShowWaits = true;
    hall.leaveRoom({ id: BROCK_HOME, screen: 'workshop' });
    expect(log.slice(-2)).toEqual([
      ['walked out on BROCK'],
      ['goTo', expect.objectContaining({ room: CHOOSING_ROOM, at, facing: 'up', nextAtTheRail: 'black' })],
    ]);
  });

  it('is nobody home from a raid of the first three missions, or from one that brought nothing back', () => {
    for (const bank of ['center', 'bolthole', 'lab'] as const) {
      expect(atTheRail(gameWith(bank)).hall.whoIsAtTheRail(home)).toBeUndefined();
    }
    expect(atTheRail(gameWith('cove', true)).hall.whoIsAtTheRail(home)).toBeUndefined();
  });

  it('is nobody walking into the hall by its door', () => {
    const { hall } = atTheRail(gameWith('cove'));
    hall.whoIsAtTheRail(home);
    const later = atTheRail(gameWith('cove', true));
    later.hall.whoIsAtTheRail({ arrival: 'raid', room: CHOOSING_ROOM });
    expect(later.hall.whoIsAtTheRail({ room: CHOOSING_ROOM, throughDoor: true })).toBeUndefined();
  });
});

/** The hall's own walking frame, home from a raid the house roars at, with somebody waiting to speak or nobody. */
function homeToARoar(due: { readonly railMeeting?: 'home'; readonly escortDue?: 'center'; readonly nameDue?: true }) {
  const happened: string[] = [];
  let pressed = false;
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    leaving: false,
    crowdLookMs: 1700,
    currentTile: at,
    place: { room: null },
    controls: {},
    keyPresses: { justPressed: () => false },
    dialogBox: { visible: false, update: () => undefined },
    learnKey: () => undefined,
    showMoment: () => undefined,
    isInteractionPressed: () => pressed,
    tryInteract: () => happened.push('over the edge'),
    sameWords: new PressedAgain(),
    time: { now: 0 },
    metAtTheRail: () => happened.push('they speak'),
    oakTakesYouToJoy: () => happened.push('OAK speaks'),
    walkThen: () => happened.push('over the edge'),
    hallThingAt: () => ({ rail: 'rim' }),
    arena: { share: {} },
    ...due,
  });
  const frame = (press = false): void => {
    pressed = press;
    (scene.updateWalking as (deltaMs: number) => void).call(scene, 16);
    pressed = false;
  };
  const click = (): void => (scene.pointAtHall as (pointer: unknown) => void).call(scene, { downTime: 0 });
  return { scene, happened, frame, click };
}

/**
 * Home with a haul the whole house roars at, the view goes to the crowd first. A
 * SPACE pressed at them was spent on the pit in front of the player, so the next
 * raid began with the thing still on them (the game closed everywhere, 22 Dec 2026).
 */
describe('a press while the crowd has the view', () => {
  it('is done with the crowd, and whoever is waiting speaks: at the rail, or OAK', () => {
    for (const [due, speaks] of [[{ railMeeting: 'home' }, 'they speak'], [{ escortDue: 'center' }, 'OAK speaks']] as const) {
      const { happened, frame } = homeToARoar(due);
      frame();
      expect(happened).toEqual([]);
      frame(true);
      frame();
      expect(happened).toEqual([speaks]);
    }
  });

  it('is the same from a click on the pit', () => {
    const { happened, frame, click } = homeToARoar({ railMeeting: 'home' });
    click();
    frame();
    expect(happened).toEqual(['they speak']);
  });

  it('waits for the name as well, where there is none yet', () => {
    const { scene, happened, frame } = homeToARoar({ railMeeting: 'home', nameDue: true });
    frame(true);
    frame(true);
    expect(happened).toEqual([]);
    scene.nameDue = false;
    frame();
    expect(happened).toEqual(['they speak']);
  });

  it('is still for the pit with nobody waiting', () => {
    const { happened, frame } = homeToARoar({});
    frame(true);
    expect(happened).toEqual(['over the edge']);
  });
});
