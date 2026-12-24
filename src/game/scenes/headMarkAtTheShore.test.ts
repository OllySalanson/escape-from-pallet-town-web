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
import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { BaseScene } from './BaseScene';

interface Driven {
  settleHeadMark(): void;
}

const brock = BANK_MISSIONS.find((mission) => mission.errand.id === 'brocks-crate')!;
const below = (tile: GridPosition): GridPosition => ({ x: tile.x, y: tile.y + 1 });

/**
 * The player standing at `at` in the yard, with Brock waiting at his cloud's
 * edge and whoever a beat is walking, and the head mark as the scene sets it.
 */
function yard(at: GridPosition, options: { keeperShown?: boolean; walkers?: { tile: GridPosition; toward: GridPosition | null; gone: boolean }[] } = {}) {
  const mark = { visible: true, setVisible(visible: boolean) { this.visible = visible; return this; } };
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, {
    currentTile: { ...at },
    targetTile: null,
    place: { room: null },
    playerHeadMark: mark,
    shoreKeeper: { mission: brock, sprite: { visible: options.keeperShown ?? true }, bubble: { visible: true } },
    walkers: options.walkers ?? [],
    garden: null,
    harbourLife: null,
    rivalOn: () => false,
    leaderOn: () => undefined,
    partnerAt: () => false,
    headMarkOnAThought: () => false,
  });
  return { scene: scene as unknown as Driven, mark };
}

/**
 * The first session's look, 9 Dec 2026: home with OAK'S PARCEL, Oak's tour
 * stopped the player on the tile under BROCK at his cloud's edge, and the
 * player's teal mark sat on Brock's face all the while he asked for his
 * crate. The mark already gave way to anybody standing above the player in a
 * room, in the garden and about the harbour - not to the keeper at a cloud's
 * edge, nor to whoever a beat was walking.
 */
describe("the player's head mark at a cloud's edge", () => {
  it("gives way to the keeper waiting there, instead of covering their face", () => {
    const { scene, mark } = yard(below(brock.shore));

    scene.settleHeadMark();

    expect(mark.visible).toBe(false);
  });

  it('stays for a keeper beside the player, and for one not drawn', () => {
    const beside = yard({ x: brock.shore.x + 1, y: brock.shore.y });
    beside.scene.settleHeadMark();
    expect(beside.mark.visible).toBe(true);

    const away = yard(below(brock.shore), { keeperShown: false });
    away.scene.settleHeadMark();
    expect(away.mark.visible).toBe(true);
  });

  it('gives way to Oak standing above the player on a walk, but not while he steps past or once he has gone', () => {
    const at = { x: brock.shore.x + 3, y: brock.shore.y + 3 };
    const above = { x: at.x, y: at.y - 1 };

    const standing = yard(at, { walkers: [{ tile: above, toward: null, gone: false }] });
    standing.scene.settleHeadMark();
    expect(standing.mark.visible).toBe(false);

    const passing = yard(at, { walkers: [{ tile: above, toward: { x: above.x + 1, y: above.y }, gone: false }] });
    passing.scene.settleHeadMark();
    expect(passing.mark.visible).toBe(true);

    const gone = yard(at, { walkers: [{ tile: above, toward: null, gone: true }] });
    gone.scene.settleHeadMark();
    expect(gone.mark.visible).toBe(true);
  });
});

describe("the player's head mark before THE RAID ARENA's gate", () => {
  it('gives way to the arrow in the gate, and comes back with it gone', () => {
    const { scene, mark } = yard({ x: 0, y: 0 }, { keeperShown: false });
    const marks = { overThePlayer: true };
    Object.assign(scene as object, { runnerWayMarks: marks });
    scene.settleHeadMark();
    expect(mark.visible).toBe(false);
    marks.overThePlayer = false;
    scene.settleHeadMark();
    expect(mark.visible).toBe(true);
  });
});

describe("the player's head mark with one back from THE DAY-CARE on top of them", () => {
  it('is not left hanging over somebody flat on their back, and is there again as they get up', () => {
    const { scene, mark } = yard({ x: 0, y: 0 }, { keeperShown: false });
    const cameBack = { hasYouDown: false };
    Object.assign(scene as object, { cameBack });
    scene.settleHeadMark();
    expect(mark.visible).toBe(true);
    cameBack.hasYouDown = true;
    scene.settleHeadMark();
    expect(mark.visible).toBe(false);
    cameBack.hasYouDown = false;
    scene.settleHeadMark();
    expect(mark.visible).toBe(true);
  });
});

describe("the player's head mark with something held up over their head", () => {
  it('is off it, and stays for what somebody else is holding', () => {
    const { scene, mark } = yard({ x: 4, y: 6 }, { keeperShown: false });
    const middle = 4.5 * TILE_SIZE;
    const isOver = vi.fn((x: number) => x === middle);
    Object.assign(scene as object, { handed: { isOver } });
    scene.settleHeadMark();
    expect(mark.visible).toBe(false);
    isOver.mockReturnValue(false);
    scene.settleHeadMark();
    expect(mark.visible).toBe(true);
  });
});
