import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; }, Linear: (from: number) => from },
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

let onThePlate: ((end: { readonly name: string } | 'later') => void) | undefined;
let plateHost: { readonly typed: (name: string) => void; readonly seenIn: (clear: { top: number; bottom: number }) => unknown } | undefined;
vi.mock('../ui/NamePlateOverlay', () => ({
  openNamePlate: (_scene: unknown, host: typeof plateHost, onDone: typeof onThePlate) => {
    opened.push('the plate');
    plateHost = host;
    onThePlate = onDone;
    host!.seenIn({ top: 0, bottom: 200 });
    return { destroy: () => undefined };
  },
}));
vi.mock('../names/nameService', () => ({ nameService: () => ({}), isLocalNames: () => true }));
vi.mock('../base/boltholeDoor', () => ({ BoltholeDoor: class {}, DOORWAY_CELL: { x: 1, y: 3 } }));

import { NameGoesUp } from '../feel/nameGoesUp';
import { BaseScene } from './BaseScene';

const prototype = BaseScene.prototype as unknown as Record<string, (this: unknown, ...args: unknown[]) => unknown>;

/** Out in the yard at their own front door, on a stand-in of the harbour with the house home. */
function atTheirDoor({ laterAt, name = '' }: { readonly laterAt?: number; readonly name?: string } = {}) {
  opened.length = 0;
  onThePlate = undefined;
  const happened: string[] = [];
  const letters = new NameGoesUp(name);
  const doorway = { x: 37, y: 34 };
  const scene = Object.create(BaseScene.prototype) as Record<string, unknown>;
  Object.assign(scene, {
    still: false,
    leaving: false,
    currentTile: { x: 37, y: 35 },
    facing: 'left',
    place: { room: null },
    scale: { width: 480, height: 270 },
    savedGame: { raidProgress: laterAt === undefined ? {} : { nameLaterAt: laterAt } },
    saveManager: { nameAskedLater: (missions: number) => happened.push(`LATER at ${missions}`) },
    namePlate: { name: letters, doorway, get bare() { return letters.name === '' && !letters.asking; } },
    namePrompt: null,
    plateLook: undefined,
    escort: null,
    oakAtTheHouseDoor: null,
    boltholeDoor: null,
    player: { x: 592, y: 560, setFrame: () => undefined, stop: () => undefined },
    partner: { hop: (quiet: boolean) => happened.push(quiet ? 'hop' : 'hop and chirp'), arrived: () => undefined },
    cameras: { main: { zoom: 1, width: 480, height: 270, midPoint: { x: 592, y: 560 }, stopFollow: () => undefined, setZoom: () => undefined, setScroll: () => undefined } },
    screenCamera: { fit: () => undefined },
    underCloud: () => false,
    standStill: () => undefined,
    standWhatCameHome: () => undefined,
    showHint: () => undefined,
    showMoment: () => happened.push('the yard again'),
    configureCamera: () => happened.push('the view is back'),
    nameScreenEnded: () => { scene.namePrompt = null; },
    takeTheName: (each: string) => happened.push(`called ${each}`),
    oakGivesHisOwn: () => happened.push('In you go!'),
  });
  /** Frames of the yard, for as long as it takes. */
  const wait = (ms: number): void => {
    for (let at = 0; at < ms; at += 16) {
      (scene.lookAtThePlate as (deltaMs: number) => void).call(scene, 16);
    }
  };
  return { scene, happened, letters, wait };
}

function theKeyTurns(house: ReturnType<typeof atTheirDoor>): void {
  const escort: { pause?: { readonly then: () => void } } = {};
  prototype.theKeyTurns.call(house.scene, escort, { tile: { x: 38, y: 35 }, face: () => undefined }, { x: 37, y: 34 });
  escort.pause!.then();
}

/**
 * It came down as a brown form over JOY getting her bag back, and was the only
 * thing in ten minutes that looked like a website (the judge, 22 Dec 2026).
 */
describe('YOUR NAME?, on the plate over their own front door', () => {
  it('is asked as the key turns in it, and OAK sends them in once their name is up', () => {
    const house = atTheirDoor();
    theKeyTurns(house);
    expect(opened).toEqual(['the plate']);
    house.wait(1000);
    expect(house.happened).toEqual([]);
    plateHost!.typed('S');
    plateHost!.typed('SA');
    plateHost!.typed('S');
    expect(house.letters.name).toBe('S');
    expect(house.happened).toEqual(['hop', 'hop']);
    house.happened.length = 0;
    onThePlate!({ name: 'SAM' });
    expect(house.letters.name).toBe('SAM');
    expect(house.happened).toEqual(['hop', 'called SAM']);
    house.wait(3000);
    expect(house.happened).toEqual(['hop', 'called SAM', 'the view is back', 'In you go!']);
  });

  it('is one press to put off: what was typed comes down, it is written down, and OAK goes on', () => {
    const house = atTheirDoor();
    theKeyTurns(house);
    plateHost!.typed('S');
    house.wait(500);
    house.happened.length = 0;
    onThePlate!('later');
    house.wait(1500);
    expect(house.letters.name).toBe('');
    expect(house.happened).toEqual(['LATER at 0', 'the view is back', 'In you go!']);
    expect((house.scene.savedGame as { raidProgress: { nameLaterAt?: number } }).raidProgress.nameLaterAt).toBe(0);
  });

  it.each([
    ['somebody with a name', { name: 'MISTY' }],
    ['somebody who has said LATER', { laterAt: 0 }],
  ])('is never asked of %s', (_who, game) => {
    const house = atTheirDoor(game);
    theKeyTurns(house);
    expect(opened).toEqual([]);
    expect(house.happened).toEqual(['In you go!']);
  });

  it('is asked of a game from before there was a plate the first time they step up to their own door, and once', () => {
    const house = atTheirDoor();
    Object.assign(house.scene, { stepProgress: 0.99, stepDurationMs: 150, targetTile: { x: 37, y: 35 }, setPlayerPosition: () => undefined, stepStart: {}, stepEnd: {}, walkingWithOak: () => null, wentPastThem: () => false, pickUpBottle: () => false });
    prototype.advanceStep.call(house.scene, 16);
    expect(opened).toEqual(['the plate']);
    expect(house.scene.facing).toBe('up');
    onThePlate!('later');
    house.wait(1500);
    Object.assign(house.scene, { stepProgress: 0.99, targetTile: { x: 37, y: 35 } });
    prototype.advanceStep.call(house.scene, 16);
    expect(opened).toEqual(['the plate']);
  });

  it('is there to be pressed for as long as the plate is bare', () => {
    const later = atTheirDoor({ laterAt: 0 });
    Object.assign(later.scene, { facing: 'up' });
    expect(prototype.barePlateAt.call(later.scene, { x: 40, y: 33 })).toBe(true);
    expect(prototype.askOnThePlate.call(later.scene, () => undefined)).toBe(true);
    expect(opened).toEqual(['the plate']);
    // Not twice over.
    expect(prototype.askOnThePlate.call(later.scene, () => undefined)).toBe(false);
    const named = atTheirDoor({ name: 'MISTY' });
    expect(prototype.barePlateAt.call(named.scene, { x: 40, y: 33 })).toBe(false);
  });

  it('is not hung out of reach under the cloud', () => {
    const shut = atTheirDoor();
    Object.assign(shut.scene, { underCloud: () => true });
    expect(prototype.nameIsDueAtTheDoor.call(shut.scene)).toBe(false);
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
