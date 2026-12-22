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

const opened: string[] = [];
let answerTheName: ((end: { readonly name: string } | 'later') => void) | undefined;
vi.mock('../ui/PlayerNameOverlay', () => ({
  openNameScreen: (_scene: unknown, options: { readonly where: string }, onDone: typeof answerTheName) => {
    opened.push(options.where);
    answerTheName = onDone;
    return { destroy: () => undefined };
  },
}));

import { BaseScene } from './BaseScene';

type Hall = Record<string, unknown> & { rivalAtTheRail: object | null; namePrompt: object | null; nameDue: boolean };

const prototype = BaseScene.prototype as unknown as Record<string, (this: Hall, ...args: never[]) => unknown>;

/**
 * Home from a new game's first raid, on a stand-in of the hall: Oak has just
 * named the red line, BLUE is about to climb out of the pit and read the raid,
 * and a name is due. Every tween and timer is held until the test plays it.
 */
function homeWithANameDue() {
  opened.length = 0;
  const said: { readonly lines: readonly string[]; readonly then?: () => void }[] = [];
  const held: (() => void)[] = [];
  const sprite = { setOrigin: () => sprite, setTint: () => sprite, setDepth: () => sprite, setAlpha: () => sprite, setFrame: () => sprite, destroy: () => undefined };
  const hall: Hall = {
    nameDue: true,
    replay: null,
    fogLift: null,
    crowdLookMs: 0,
    dialogBox: { visible: false },
    boxQuestion: null,
    partner: null,
    rivalAtTheRail: null,
    namePrompt: null,
    arenaPanel: null,
    currentTile: { x: 35, y: 52 },
    add: { sprite: () => sprite },
    tweens: { add: (tween: { readonly onComplete?: () => void }) => held.push(() => tween.onComplete?.()) },
    time: { delayedCall: (_ms: number, then: () => void) => held.push(then) },
    railBesideThePlayer: () => ({ x: 36, y: 52 }),
    say: (lines: readonly string[], _about: unknown, then?: () => void) => said.push({ lines, then }),
    standStill: () => undefined,
  };
  Object.defineProperty(hall, 'homecomingHeld', Object.getOwnPropertyDescriptor(BaseScene.prototype, 'homecomingHeld')!);
  for (const name of ['askTheNameOnceHome', 'rivalReadsTheReplay']) {
    hall[name] = prototype[name];
  }
  /** A frame of the hall: it asks the name whenever nothing else holds the player. */
  const frame = () => (hall.askTheNameOnceHome as () => void).call(hall);
  /** Plays whatever the hall is waiting on - a tween's end or a timer - one at a time, a frame after each. */
  const playOn = () => {
    for (let guard = 0; guard < 20 && held.length > 0; guard += 1) {
      held.shift()?.();
      frame();
      if (said.length > 0 && hall.rivalAtTheRail && opened.length === 0) {
        return;
      }
    }
  };
  return { hall, frame, playOn, said, held };
}

describe('the name asked once a first raid is home', () => {
  it('waits for BLUE to climb out of the pit, read the raid and go back over the fence', () => {
    const { hall, frame, playOn, said, held } = homeWithANameDue();
    // Oak's line is read and gone: BLUE starts his climb, and nothing is being said.
    (hall.rivalReadsTheReplay as (reading: string) => void).call(hall, 'BLUE: "MILLBROOK. Predictable."');
    frame();
    expect(opened).toEqual([]);
    // Up over the fence, down on to the floor and a look at the pit: still nobody asks.
    playOn();
    expect(said.map((each) => each.lines)).toEqual([['BLUE: "MILLBROOK. Predictable."']]);
    expect(opened).toEqual([]);
    expect(hall.nameDue).toBe(true);
    // His line read, he vaults back over: the hall has finished with the player, and asks.
    said[0].then?.();
    frame();
    expect(opened).toEqual([]);
    for (let guard = 0; guard < 10 && held.length > 0; guard += 1) {
      held.shift()?.();
      frame();
    }
    expect(hall.rivalAtTheRail).toBeNull();
    expect(opened).toEqual(['first-raid']);
    expect(hall.nameDue).toBe(false);
  });

  it('asks at once where nobody is at the rail and nothing is being said', () => {
    const { hall, frame } = homeWithANameDue();
    frame();
    expect(opened).toEqual(['first-raid']);
    expect(hall.nameDue).toBe(false);
  });

  // It opened over OAK's TAKE PIDGEY / NOT NOW, still waiting for its answer, and
  // over CHARMANDER's heart (the judge of the first ten minutes, 22 Dec 2026).
  it('never stands on a question, nor on the heart their partner is showing them', () => {
    const { hall, frame } = homeWithANameDue();
    hall.boxQuestion = {};
    frame();
    hall.boxQuestion = null;
    hall.partner = { greets: true };
    frame();
    expect(opened).toEqual([]);
    hall.partner = { greets: false };
    frame();
    expect(opened).toEqual(['first-raid']);
  });

  it('writes LATER down, with how many missions are home', () => {
    const { hall, frame } = homeWithANameDue();
    const later: number[] = [];
    Object.assign(hall, {
      savedGame: { raidProgress: {} },
      saveManager: { nameAskedLater: (missions: number) => later.push(missions) },
      nameAskedLater: prototype.nameAskedLater,
      nameScreenEnded: () => undefined,
      showMoment: () => undefined,
    });
    frame();
    answerTheName?.('later');
    expect(later).toEqual([0]);
    expect((hall.savedGame as { raidProgress: { nameLaterAt?: number } }).raidProgress.nameLaterAt).toBe(0);
  });
});

describe('the board for raiding with a friend, read by somebody with no name yet', () => {
  const atTheBoard = () => {
    opened.length = 0;
    const views: unknown[] = [];
    const named: string[] = [];
    const hall = {
      facing: 'up',
      currentTile: { x: 4, y: 5 },
      savedGame: {},
      namePrompt: null as object | null,
      player: { stop: () => undefined, setFrame: () => undefined },
      askInBox: (_question: string, answer: (yes: boolean) => void) => answer(true),
      standStill: () => undefined,
      nameScreenEnded: () => { hall.namePrompt = null; },
      takeTheName: (name: string) => named.push(name),
      showMoment: () => undefined,
      openHub: (data: { readonly view: string }) => views.push(data.view),
    };
    (prototype.askAtTheFriendBoard as (this: unknown, room: { readonly id: string }) => void).call(hall, { id: 'raid-arena' });
    return { views, named };
  };

  it('asks for one there and then, and goes on to the sign-up once it has it (Olly, 22 Dec 2026: the words on every screen)', () => {
    const { views, named } = atTheBoard();
    expect(opened).toEqual(['friend']);
    expect(views).toEqual([]);
    answerTheName?.({ name: 'MATE' });
    expect(named).toEqual(['MATE']);
    expect(views).toEqual(['friend']);
  });

  it('opens nothing for LATER: there is nothing on it to choose without a name', () => {
    const { views } = atTheBoard();
    answerTheName?.('later');
    expect(views).toEqual([]);
  });
});
