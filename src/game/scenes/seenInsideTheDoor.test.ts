import { describe, expect, it, vi } from 'vitest';

vi.mock('../audio/AudioManager', () => ({ audioManager: { play: vi.fn() } }));
vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Math: { Vector2: class { public x = 0; public y = 0; } },
    Geom: { Rectangle: class { public static Contains = () => true; } },
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false }, Events: {} },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Scale: { Events: { RESIZE: 'resize' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete', FADE_IN_COMPLETE: 'camerafadeincomplete' } } },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

import { TILE_SIZE } from '../worldMap';
import { WorldScene } from './WorldScene';

/**
 * In at a house's door on a raid, the player steps up into the dark as the
 * screen goes black, and stands on the mat inside when it comes back. The last
 * frame of that step comes after the screen is dark, so it used to put them
 * back out in the street: the room came up with nobody in it (22 Dec 2026).
 */
const DOORSTEP = { x: 108, y: 149 };
const MAT = { x: 391, y: 7 };

function goingIn() {
  const player = { x: DOORSTEP.x * TILE_SIZE, y: DOORSTEP.y * TILE_SIZE, stop: vi.fn(), play: vi.fn() };
  const steps: { y: number; removed: boolean }[] = [];
  const dark: (() => void)[] = [];
  const scene = Object.create(WorldScene.prototype) as Record<string, unknown>;
  const nothing = Object.fromEntries(
    ['showIdlePose', 'noteWading', 'settleRiding', 'standPartnerBesidePlayer', 'cameOutOfADoor', 'configureCamera', 'saveGame', 'noteDistrict', 'surveyGround', 'refreshRunTimerHud'].map((name) => [name, vi.fn()]),
  );
  Object.assign(scene, nothing, {
    player,
    currentTile: DOORSTEP,
    reducedMotion: false,
    textures: { createCanvas: vi.fn() },
    doorBefore: () => ({ x: DOORSTEP.x, y: DOORSTEP.y - 1 }),
    playerWalkKey: () => 'walk-up',
    currentArea: () => null,
    setPlayerPosition: (x: number, y: number) => Object.assign(player, { x, y }),
    spentPresses: { spendHeld: vi.fn() },
    controls: {},
    tweens: {
      add: ({ y }: { y: number }) => {
        const step = { y, removed: false, remove: () => void (step.removed = true) };
        steps.push(step);
        return step;
      },
    },
    cameras: { main: { fadeOut: vi.fn(), fadeIn: vi.fn(), centerOn: vi.fn(), once: (event: string, then: () => void) => event === 'camerafadeoutcomplete' && dark.push(then) } },
  });
  (scene.walkThrough as (warp: unknown) => void).call(scene, { source: DOORSTEP, destination: MAT, facing: 'up', toward: 'up' });
  return { player, steps, dark };
}

describe('in at a house door on a raid', () => {
  it('stands the player in the room, whatever is left of the step up into its doorway', () => {
    const { player, steps, dark } = goingIn();
    expect(steps).toHaveLength(1);
    dark.forEach((then) => then());
    const stood = { x: player.x, y: player.y };
    expect(stood.x).toBe(MAT.x * TILE_SIZE);
    // The step's own last frame, as Phaser gives it if it is still going.
    steps.filter((step) => !step.removed).forEach((step) => (player.y = step.y));
    expect({ x: player.x, y: player.y }).toEqual(stood);
  });
});
