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
import { HOUSE_DOOR_ID, doorNamed } from '../base/doors';
import { CLOUD_BANKS } from '../base/harbourCloud';
import { OAK_COME_AND_FIND_ME, OAK_SENDS_YOU_IN } from '../base/oakEscort';
import type { GridPosition } from '../movement/gridMovement';
import { BaseScene } from './BaseScene';

interface Driven {
  oakGivesHisOwn(escort: unknown, oak: unknown): void;
  advanceStep(deltaMs: number): void;
  oakAtTheHouseDoor: unknown;
  sentIn: boolean;
  targetTile: GridPosition | null;
  stepProgress: number;
}

const parcel = BANK_MISSIONS.find((mission) => mission.errand.id === 'oaks-parcel')!;
const door = doorNamed(HOUSE_DOOR_ID)!.tiles[0];
const doorstep = { x: door.x, y: door.y + 1 };

/**
 * The first-session critic, round 3, 9 Dec 2026: home with THE BOLTHOLE KEY,
 * Oak said his own want - the parcel, its ribbon stamped - between the key
 * turning and "In you go", so the next raid was lost in the house's reveal
 * and the room the newcomer walked into said nothing of it. The house is had
 * first now, and the parcel said as they come back out to him.
 */
function atTheBoltholeDoor({ partnerFainted = false } = {}) {
  const said: string[] = [];
  const stamped: string[] = [];
  const events: string[] = [];
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const oak = { tile: { x: doorstep.x + 1, y: doorstep.y }, gone: false, face: () => undefined };
  Object.assign(scene as object, {
    shoreKeeper: { mission: parcel, sprite: { setVisible: () => undefined }, bubble: { setVisible: () => undefined } },
    escort: { phase: 'show' },
    sentIn: false,
    oakAtTheHouseDoor: null,
    walkPlan: null,
    facing: 'up',
    currentTile: { ...doorstep },
    targetTile: null,
    stepProgress: 0,
    stepDurationMs: 150,
    stepStart: { x: 0, y: 0 },
    stepEnd: { x: 0, y: 0 },
    stepCarryMs: null,
    partner: null,
    place: { room: null },
    player: { stop: () => undefined, setFrame: () => undefined },
    faintedAtBase: () => null,
    partnerOwedJoy: () => partnerFainted,
    oakWalksOnToJoysDoor: () => {
      events.push("on to Joy's door");
      return true;
    },
    showHint: () => undefined,
    setPlayerPosition: () => undefined,
    pickUpBottle: () => events.push('bottle'),
    enterRoom: (through: { id: string }) => events.push(`in through ${through.id}`),
    say: (lines: readonly string[], _about: unknown, then?: () => void) => {
      said.push(...lines);
      then?.();
    },
    stampTheMission: (escort: { mission: typeof parcel }, then: () => void) => {
      stamped.push(escort.mission.errand.id);
      then();
    },
    oakToHisShore: () => events.push("Oak to his lab's cloud"),
    lookAtThePlace: () => 0,
    hearFirstWords: () => undefined,
  });
  return { scene: scene as unknown as Driven, said, stamped, events, oak };
}

describe("Oak's own want at THE BOLTHOLE's door", () => {
  it('sends them in first, and keeps the parcel for when they come back out', () => {
    const { scene, said, stamped, events, oak } = atTheBoltholeDoor();

    scene.oakGivesHisOwn({ phase: 'show' }, oak);

    expect(said).toEqual([OAK_SENDS_YOU_IN]);
    expect(stamped).toEqual([]);
    expect(events).toEqual([]);
    expect(scene.oakAtTheHouseDoor).not.toBeNull();
  });

  it('through the door he waits: nothing is said, and in they go', () => {
    const { scene, said, events, oak } = atTheBoltholeDoor();
    scene.oakGivesHisOwn({ phase: 'show' }, oak);

    scene.targetTile = { ...door };
    scene.advanceStep(1000);

    expect(said).toEqual([OAK_SENDS_YOU_IN]);
    expect(events).toEqual([`in through ${HOUSE_DOOR_ID}`]);
    expect(scene.oakAtTheHouseDoor).not.toBeNull();
  });

  it('walked off the doorstep, he says to come and find him and goes to his lab with the parcel - no "Wait!", no ribbon here', () => {
    const { scene, said, stamped, events, oak } = atTheBoltholeDoor();
    scene.oakGivesHisOwn({ phase: 'show' }, oak);

    scene.targetTile = { x: doorstep.x - 1, y: doorstep.y };
    scene.advanceStep(1000);

    // The parcel waits as a mission at his lab's cloud rather than on the
    // doorstep (the captain's homecoming, 10 Dec 2026). And he sends nobody to
    // jump: Olly went, and was out for a parcel nobody had asked them for (22 Dec 2026).
    expect(OAK_COME_AND_FIND_ME).not.toMatch(/jump|free/i);
    expect(said).toEqual([OAK_SENDS_YOU_IN, OAK_COME_AND_FIND_ME]);
    expect(stamped).toEqual([]);
    expect(events).toEqual(["Oak to his lab's cloud"]);
    expect(scene.oakAtTheHouseDoor).toBeNull();
    // The way to THE RAID ARENA comes up: the next raid is the way now.
    expect(scene.sentIn).toBe(false);
  });

  it("home with the partner fainted, he says so and walks them on to Joy's door instead of going to his cloud", () => {
    const { scene, said, events, oak } = atTheBoltholeDoor({ partnerFainted: true });
    scene.oakGivesHisOwn({ phase: 'show' }, oak);

    scene.targetTile = { x: doorstep.x - 1, y: doorstep.y };
    scene.advanceStep(1000);

    expect(said).toEqual([OAK_SENDS_YOU_IN, OAK_COME_AND_FIND_ME]);
    expect(events).toEqual(["on to Joy's door"]);
  });

  it('says it beside them, with them on the screen, and the view goes with him after - no look away while he talks', () => {
    // The camera used to look along the cloud to his lab while he said it, the
    // player off the screen, and come back before he set off: five fresh
    // players then stood at the house wondering what was next (usability
    // retest, 15 Dec 2026).
    const { scene, said, oak } = atTheBoltholeDoor();
    const looks: string[] = [];
    Object.assign(scene as object, {
      still: false,
      lookAtThePlace: () => {
        looks.push('look');
        return 1;
      },
      oakToHisShore: (walker: unknown, watched: boolean) => looks.push(`Oak to his lab's cloud${walker === oak && watched ? ', watched' : ''}`),
    });
    scene.oakGivesHisOwn({ phase: 'show' }, oak);
    scene.targetTile = { x: doorstep.x - 1, y: doorstep.y };
    scene.advanceStep(1000);

    expect(said).toEqual([OAK_SENDS_YOU_IN, OAK_COME_AND_FIND_ME]);
    expect(looks).toEqual(["Oak to his lab's cloud, watched"]);
  });
});

interface Followed {
  oakToHisShore(oak: unknown, watched?: boolean): void;
  followOakHome(deltaMs: number): void;
  cloudLook: unknown;
  oakGoingHome: unknown;
  oakGoesToHisShore: boolean;
}

/** The lab's piece of cloud, by its place in the order the pieces lift. */
const lab = CLOUD_BANKS.findIndex((bank) => bank.id === 'lab');

/** Oak at the doorstep, walking to his lab's cloud, under a camera that records where it is put. */
function oakWalkingHome(overrides: Record<string, unknown> = {}) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const events: string[] = [];
  let arrive: (() => void) | null = null;
  let walked: readonly GridPosition[] = [];
  const oak = {
    tile: { x: doorstep.x + 1, y: doorstep.y },
    facing: 'left',
    gone: false,
    drawnAt: { x: (doorstep.x + 1) * 16, y: doorstep.y * 16 - 4 },
    walk: (path: readonly GridPosition[], then: () => void) => {
      walked = path;
      arrive = then;
    },
    destroy: () => events.push('Oak stands as the keeper'),
    fadeOut: () => undefined,
  };
  const camera = {
    midPoint: { x: 400, y: 300 },
    followOffset: { x: 0, y: 0 },
    stopFollow: () => events.push('camera lets go of the player'),
    centerOn: (x: number, y: number) => {
      camera.midPoint = { x, y };
    },
  };
  const thought = { setPosition: () => thought, setVisible: () => thought, destroy: () => events.push('thought gone') };
  const delayed: (() => void)[] = [];
  Object.assign(scene as object, {
    shoreKeeper: { mission: parcel, sprite: { destroy: () => undefined }, bubble: { destroy: () => undefined } },
    still: false,
    place: { room: null },
    cloudLook: null,
    oakGoingHome: null,
    currentTile: { ...doorstep },
    cameras: { main: camera },
    // Two missions home and the parcel asked for: he is the keeper at his lab's cloud.
    savedGame: { raidProgress: { cloudEarned: lab, cloudLifted: lab, errands: [{ id: parcel.errand.id, status: 'started', found: 0, lossesHeard: 0 }] } },
    player: { active: false },
    dropShoreKeeper: () => Object.assign(scene as object, { shoreKeeper: null }),
    placeShoreKeeper: () => events.push('keeper placed'),
    standStill: () => events.push('player stands'),
    isBlocked: () => false,
    thinkingOf: (itemId: string) => {
      events.push(`thinks of ${itemId}`);
      return thought;
    },
    cloud: { bumped: (tile: GridPosition) => events.push(`cloud stirs at ${tile.x},${tile.y}`) },
    time: { delayedCall: (_ms: number, then: () => void) => delayed.push(then) },
    lookBackFromTheCloud: () => events.push('view comes back'),
    ...overrides,
  });
  return {
    scene: scene as unknown as Followed,
    oak,
    camera,
    events,
    delayed,
    walked: () => walked,
    arrive: () => arrive?.(),
  };
}

describe("the view goes with Oak to his lab's cloud, after he says to come and find him", () => {
  const look = CLOUD_BANKS[lab].look;

  it('lets go of the player, waits them, and puts his parcel over his head as he walks', () => {
    const { scene, oak, events, walked } = oakWalkingHome();
    scene.oakToHisShore(oak, true);
    expect(walked().length).toBeGreaterThan(0);
    expect(walked().at(-1)).toEqual(parcel.shore);
    expect(events).toEqual(['player stands', 'camera lets go of the player', `thinks of ${parcel.errand.itemId}`]);
    // The player waits as for any look at the cloud; this one goes with him, to no place of its own.
    expect(scene.cloudLook).toMatchObject({ to: null, back: false });
  });

  it('eases toward him in whole pixels, a little behind, the same at any frame rate', () => {
    const { scene, oak, camera } = oakWalkingHome();
    scene.oakToHisShore(oak, true);
    const him = { x: oak.drawnAt.x + 8, y: oak.drawnAt.y + 8 };
    const start = { ...camera.midPoint };
    scene.followOakHome(16);
    expect(Number.isInteger(camera.midPoint.x) && Number.isInteger(camera.midPoint.y)).toBe(true);
    // Part of the way, not there: a camera that follows somebody trails them.
    expect(Math.abs(camera.midPoint.x - him.x)).toBeLessThan(Math.abs(start.x - him.x));
    expect(Math.abs(camera.midPoint.x - him.x)).toBeGreaterThan(0);

    const tenFrames = oakWalkingHome();
    tenFrames.scene.oakToHisShore(tenFrames.oak, true);
    for (let frame = 0; frame < 6; frame += 1) {
      tenFrames.scene.followOakHome(100);
    }
    const sixtyFrames = oakWalkingHome();
    sixtyFrames.scene.oakToHisShore(sixtyFrames.oak, true);
    for (let frame = 0; frame < 36; frame += 1) {
      sixtyFrames.scene.followOakHome(1000 / 60);
    }
    expect(Math.abs(tenFrames.camera.midPoint.x - sixtyFrames.camera.midPoint.x)).toBeLessThanOrEqual(1);

    // Settled on him at last, to the pixel, at either rate: never stopped short.
    for (let frame = 0; frame < 120; frame += 1) {
      tenFrames.scene.followOakHome(100);
      sixtyFrames.scene.followOakHome(1000 / 60);
    }
    expect(tenFrames.camera.midPoint).toEqual(him);
    expect(sixtyFrames.camera.midPoint).toEqual(him);
  });

  it('at his lab the cloud stirs where it looks, he stands as its keeper, and after a hold the view comes back', () => {
    const { scene, oak, events, delayed, arrive } = oakWalkingHome();
    scene.oakToHisShore(oak, true);
    events.length = 0;
    arrive();
    expect(events).toEqual(['Oak stands as the keeper', 'keeper placed', 'thought gone', `cloud stirs at ${look.x},${look.y}`]);
    expect(scene.oakGoingHome).toBeNull();
    expect(scene.oakGoesToHisShore).toBe(false);
    events.length = 0;
    delayed.forEach((then) => then());
    expect(events).toEqual(['view comes back']);
  });

  it('stays on the player with less motion asked for: he walks there as ever', () => {
    const { scene, oak, events, arrive } = oakWalkingHome({ still: true });
    scene.oakToHisShore(oak, true);
    arrive();
    expect(scene.cloudLook).toBeNull();
    expect(events).toEqual(['Oak stands as the keeper', 'keeper placed']);
  });

  it('stays on the player when he is not watched going, as from the door of a later homecoming', () => {
    const { scene, oak, events } = oakWalkingHome();
    scene.oakToHisShore(oak);
    expect(scene.cloudLook).toBeNull();
    expect(events).toEqual([]);
  });
});
