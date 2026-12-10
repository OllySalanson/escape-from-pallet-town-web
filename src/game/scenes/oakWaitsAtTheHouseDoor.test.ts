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
import { OAK_FREE_TO_EXPLORE, OAK_SENDS_YOU_IN } from '../base/oakEscort';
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
function atTheBoltholeDoor() {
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
    lookAtTheCloud: () => false,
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

  it('walked off the doorstep, he says the harbour is theirs and goes to his lab with the parcel - no "Wait!", no ribbon here', () => {
    const { scene, said, stamped, events, oak } = atTheBoltholeDoor();
    scene.oakGivesHisOwn({ phase: 'show' }, oak);

    scene.targetTile = { x: doorstep.x - 1, y: doorstep.y };
    scene.advanceStep(1000);

    // The captain's homecoming, 10 Dec 2026: free to explore, and the parcel
    // waits as a mission at his lab's cloud rather than on the doorstep.
    expect(said).toEqual([OAK_SENDS_YOU_IN, OAK_FREE_TO_EXPLORE]);
    expect(stamped).toEqual([]);
    expect(events).toEqual(["Oak to his lab's cloud"]);
    expect(scene.oakAtTheHouseDoor).toBeNull();
    // The way to THE RAID ARENA comes up: the next raid is the way now.
    expect(scene.sentIn).toBe(false);
  });

  it('as he says it the camera looks along the cloud to his lab, its edge stirs, and he sets off once it is back', () => {
    const { scene, said, events, oak } = atTheBoltholeDoor();
    const looks: string[] = [];
    let bumpedAt: GridPosition | null = null;
    Object.assign(scene as object, {
      still: false,
      lookAtTheCloud: (bank: number, withOak: boolean) => {
        looks.push(`look ${bank} ${withOak}`);
        return true;
      },
      time: { delayedCall: (_ms: number, then: () => void) => then() },
      cloud: { bumped: (tile: GridPosition) => (bumpedAt = tile) },
      lookBackFromTheCloud: (then: () => void) => {
        looks.push('back');
        then();
      },
    });
    scene.oakGivesHisOwn({ phase: 'show' }, oak);
    scene.targetTile = { x: doorstep.x - 1, y: doorstep.y };
    scene.advanceStep(1000);

    expect(said).toEqual([OAK_SENDS_YOU_IN, OAK_FREE_TO_EXPLORE]);
    const lab = CLOUD_BANKS.findIndex((bank) => bank.id === 'lab');
    expect(looks).toEqual([`look ${lab} true`, 'back']);
    expect(bumpedAt).toEqual(CLOUD_BANKS[lab].look);
    expect(events).toEqual(["Oak to his lab's cloud"]);
  });
});
