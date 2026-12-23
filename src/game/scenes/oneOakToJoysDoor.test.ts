import { afterEach, describe, expect, it, vi } from 'vitest';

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
import { doorNamed } from '../base/doors';
import { JOY_HOME } from '../base/oakEscort';
import { ScriptedWalker } from '../base/scriptedWalker';
import { BaseScene } from './BaseScene';

interface Driven {
  walkToJoysDoor(): void;
  toJoysDoor: unknown;
}

const doorway = doorNamed(JOY_HOME)!.tiles[Math.floor(doorNamed(JOY_HOME)!.tiles.length / 2)];
const front = { x: doorway.x, y: doorway.y + 1 };

/** A figure drawn or not, as the scene sets it. */
const drawn = () => ({ visible: true, setVisible(visible: boolean) { this.visible = visible; return this; } });

/**
 * Home from a lost raid with the partner fainted, the player at the hall's
 * door and whoever's mission is in hand waiting at their cloud's edge.
 */
function homeFainted(missionId: string) {
  const mission = BANK_MISSIONS.find((each) => each.errand.id === missionId)!;
  const keeper = { mission, sprite: drawn(), bubble: drawn() };
  const oak = { tile: { x: front.x + 1, y: front.y + 4 }, gone: false, walk: () => undefined };
  vi.spyOn(ScriptedWalker, 'standing').mockReturnValue(oak as unknown as ScriptedWalker);
  const scene = Object.create(BaseScene.prototype) as BaseScene;
  Object.assign(scene as object, {
    shoreKeeper: keeper,
    savedGame: { raidProgress: { cloudEarned: 3, cloudLifted: 2 } },
    walkers: [],
    still: true,
    facing: 'down',
    toJoysDoor: null,
    besideThePlayer: () => oak.tile,
    escortPlan: () => ({ oak: [{ x: front.x + 1, y: front.y }], player: [front], front }),
    standStill: () => undefined,
  });
  return { scene: scene as unknown as Driven, keeper };
}

afterEach(() => {
  vi.restoreAllMocks();
});

/**
 * The first session's look, 9 Dec 2026: home from a lost raid during OAK'S
 * PARCEL, Oak walked the player to Joy's door while Oak also stood at his
 * lab's cloud with the parcel in his thoughts - two PROF. OAKs, a few tiles
 * apart. The tour and the wait at THE BOLTHOLE's door already put the one at
 * his cloud away; the walk to Joy's door does too.
 */
describe("Oak's walk to Joy's door", () => {
  it('puts away Oak at his lab\'s cloud while his parcel is the mission: there is one of him', () => {
    const { scene, keeper } = homeFainted('oaks-parcel');

    scene.walkToJoysDoor();

    expect(scene.toJoysDoor).not.toBeNull();
    expect(keeper.sprite.visible).toBe(false);
    expect(keeper.bubble.visible).toBe(false);
  });

  it('leaves anybody else at their cloud where they stand', () => {
    const { scene, keeper } = homeFainted('brocks-crate');

    scene.walkToJoysDoor();

    expect(scene.toJoysDoor).not.toBeNull();
    expect(keeper.sprite.visible).toBe(true);
    expect(keeper.bubble.visible).toBe(true);
  });
});
