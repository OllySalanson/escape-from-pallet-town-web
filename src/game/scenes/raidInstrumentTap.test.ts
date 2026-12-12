import { describe, expect, it, vi } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { RaidHud, type RaidHudState } from '../ui/RaidHud';
import { stubScene } from '../ui/RaidHud.testkit';
import { COMPASS_SIZE } from '../world/raidCompass';
import { WorldScene } from './WorldScene';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

/**
 * A tap on the raid's clock or compass is a tap on the instruments, never on
 * the ground drawn under them: on a phone held sideways, the compass tapped to
 * ask the way walked the player off to the grass beneath it (the phones bug
 * hunt, 12 Dec 2026). The real scene's tap, and the real HUD seated on a
 * 400-wide screen.
 */
interface Tapped {
  walkToTapped(tile: GridPosition, byTouch: boolean, screen: { x: number; y: number }): void;
  tappedWalk: unknown;
  planned: number;
}

const STATE: RaidHudState = {
  clock: { label: 'RAID 4:55', tone: 'calm', pulses: false },
  compass: { mode: 'job', point: 2, picture: { icon: 'contract-recover' } },
  place: null,
  weather: 'RAIN',
};

function raid(): { scene: Tapped; hud: RaidHud } {
  const hud = new RaidHud(stubScene(400).scene);
  hud.render(STATE, 0);
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  const standIn = scene as unknown as Tapped;
  Object.assign(scene as object, {
    raidHud: hud,
    planned: 0,
    currentTile: { x: 10, y: 10 },
    targetTile: null,
    dialogBox: { visible: false },
    isWarping: false,
    pendingHubTransition: false,
    answersATap: () => false,
    // Open ground everywhere: any tap that is let through plans a walk.
    planTappedWalk: () => {
      standIn.planned += 1;
      return { steps: ['up'], goal: { x: 10, y: 9 } };
    },
    walkMarker: { headFor: () => undefined, refuse: () => undefined },
  });
  return { scene: standIn, hud };
}

const middle = (rect: { x: number; y: number; width: number; height: number }) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });

describe('a tap on the raid clock or compass', () => {
  it('plans no walk on the compass, the clock or the plate beside the dial', () => {
    const { scene, hud } = raid();
    const dial = hud.occupied.find((rect) => rect.width === COMPASS_SIZE && rect.height === COMPASS_SIZE)!;
    const plate = hud.occupied.find((rect) => rect.width === 20 && rect.height === 20)!;
    const clock = hud.occupied.find((rect) => rect.x > 200 && rect.y < 20)!;
    for (const box of [dial, clock, plate]) {
      scene.walkToTapped({ x: 14, y: 6 }, true, middle(box));
    }
    expect(scene.planned).toBe(0);
    expect(scene.tappedWalk ?? null).toBeNull();
  });

  it('still walks a finger on the ground beside them', () => {
    const { scene, hud } = raid();
    const dial = hud.occupied.find((rect) => rect.width === COMPASS_SIZE && rect.height === COMPASS_SIZE)!;
    scene.walkToTapped({ x: 14, y: 8 }, true, { x: dial.x + dial.width / 2, y: dial.y + dial.height + 4 });
    expect(scene.planned).toBe(1);
    expect(scene.tappedWalk).not.toBeNull();
  });
});
