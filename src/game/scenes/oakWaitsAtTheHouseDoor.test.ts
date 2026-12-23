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
import { STEP_DURATION_MS } from '../movement/stepClock';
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

  it('says it beside them, with them on the screen, and the view never leaves them', () => {
    // The camera used to look along the cloud to his lab while he said it, the
    // player off the screen, and come back before he set off (usability retest,
    // 15 Dec 2026), and then went with him: seven seconds with nothing to press
    // (the judge of the first ten minutes, 22 Dec 2026).
    const { scene, said, oak } = atTheBoltholeDoor();
    const looks: string[] = [];
    Object.assign(scene as object, {
      still: false,
      lookAtThePlace: () => {
        looks.push('look');
        return 1;
      },
      oakToHisShore: () => looks.push("Oak to his lab's cloud"),
    });
    scene.oakGivesHisOwn({ phase: 'show' }, oak);
    scene.targetTile = { x: doorstep.x - 1, y: doorstep.y };
    scene.advanceStep(1000);

    expect(said).toEqual([OAK_SENDS_YOU_IN, OAK_COME_AND_FIND_ME]);
    expect(looks).toEqual(["Oak to his lab's cloud"]);
  });
});

interface Followed {
  oakToHisShore(oak: unknown): void;
  thoughtGoesWithOak(): void;
  updateWalkers(deltaMs: number): void;
  isBlocked(tile: GridPosition): boolean;
  cloudLook: unknown;
  oakGoingHome: { mission: unknown } | null;
}

/** The lab's piece of cloud, by its place in the order the pieces lift. */
const lab = CLOUD_BANKS.findIndex((bank) => bank.id === 'lab');

/** Oak at the doorstep, walking to his lab's cloud. */
function oakWalkingHome(overrides: Record<string, unknown> = {}) {
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  const events: string[] = [];
  let arrive: (() => void) | null = null;
  let walked: readonly GridPosition[] = [];
  let pace: number | undefined;
  const oak = {
    tile: { x: doorstep.x + 1, y: doorstep.y },
    facing: 'left',
    gone: false,
    drawnAt: { x: (doorstep.x + 1) * 16, y: doorstep.y * 16 - 4 },
    walk: (path: readonly GridPosition[], then: () => void, stepMs?: number) => {
      walked = path;
      arrive = then;
      pace = stepMs;
    },
    destroy: () => events.push('Oak stands as the keeper'),
    fadeOut: () => undefined,
  };
  const thought = { destroy: () => events.push('thought gone') };
  Object.assign(scene as object, {
    shoreKeeper: { mission: parcel, sprite: { destroy: () => undefined }, bubble: { destroy: () => undefined } },
    still: false,
    place: { room: null },
    cloudLook: null,
    oakGoingHome: null,
    currentTile: { ...doorstep },
    // Two missions home and the parcel asked for: he is the keeper at his lab's cloud.
    savedGame: { raidProgress: { cloudEarned: lab, cloudLifted: lab, errands: [{ id: parcel.errand.id, status: 'started', found: 0, lossesHeard: 0 }] } },
    player: { active: false },
    dropShoreKeeper: () => Object.assign(scene as object, { shoreKeeper: null }),
    placeShoreKeeper: () => events.push('keeper placed'),
    isBlocked: () => false,
    thinkingOf: (itemId: string) => {
      events.push(`thinks of ${itemId}`);
      return thought;
    },
    seatThought: () => events.push('thought over him'),
    cloud: { bumped: (tile: GridPosition) => events.push(`cloud stirs at ${tile.x},${tile.y}`) },
    ...overrides,
  });
  return {
    scene: scene as unknown as Followed,
    oak,
    events,
    walked: () => walked,
    pace: () => pace,
    arrive: () => arrive?.(),
  };
}

describe("Oak walks to his lab's cloud, after he says to come and find him", () => {
  const look = CLOUD_BANKS[lab].look;

  it('with the player on their feet: the view stays on them, his parcel is over his head, and he goes at their pace', () => {
    const { scene, oak, events, walked, pace } = oakWalkingHome();
    scene.oakToHisShore(oak);
    expect(walked().length).toBeGreaterThan(0);
    expect(walked().at(-1)).toEqual(parcel.shore);
    expect(pace()).toBe(STEP_DURATION_MS);
    expect(scene.cloudLook).toBeNull();
    expect(events).toEqual([`thinks of ${parcel.errand.itemId}`, 'thought over him']);
    scene.thoughtGoesWithOak();
    expect(events.at(-1)).toBe('thought over him');
  });

  it('his place is kept for him: nobody stands on it while he walks there, and he does', () => {
    const { scene, oak } = oakWalkingHome({ isBlocked: undefined, collision: [], npcs: [], garden: null });
    delete (scene as { isBlocked?: unknown }).isBlocked;
    let free: ((tile: GridPosition) => boolean) | null = null;
    Object.assign(oak, { holds: () => false, update: (_ms: number, taken: (tile: GridPosition) => boolean) => { free = taken; } });
    Object.assign(scene as object, {
      collision: Array.from({ length: parcel.shore.y + 9 }, () => Array.from({ length: parcel.shore.x + 9 }, () => false)),
      walkers: [oak],
      targetTile: null,
      oakGoingHome: { oak, mission: parcel, thought: null },
    });
    expect(scene.isBlocked(parcel.shore)).toBe(true);
    scene.updateWalkers(16);
    expect(free!(parcel.shore)).toBe(false);
    // The player's own tile is still theirs.
    expect(free!(doorstep)).toBe(true);
  });

  it('there, he stands as its keeper and the cloud stirs where the lab lies under it', () => {
    const { scene, oak, events, arrive } = oakWalkingHome();
    scene.oakToHisShore(oak);
    events.length = 0;
    arrive();
    expect(events).toEqual(['thought gone', 'Oak stands as the keeper', 'keeper placed', `cloud stirs at ${look.x},${look.y}`]);
    expect(scene.oakGoingHome).toBeNull();
  });
});
