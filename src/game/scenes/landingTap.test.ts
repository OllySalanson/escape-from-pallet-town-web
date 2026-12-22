import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class {}, GameObjects: { Container: class {} }, Input: { Keyboard: { JustDown: () => false } } },
}));

import { TOUCH_DOWN_MS, isCleanLanding } from '../world/raidArrival';
import { WorldScene } from './WorldScene';

/** Anything drawn while somebody falls: every property and every call of it is itself. */
const drawn: unknown = new Proxy(function drawnStandIn() {}, {
  get: (_target, key) => (key === Symbol.toPrimitive ? () => 0 : drawn),
  apply: () => drawn,
});

interface Falling {
  arrival: { elapsedMs: number; pressedAtMs: number | null; tapped: boolean };
  advanceArrival(deltaMs: number): void;
}

function falling(): Falling {
  const scene = Object.create(WorldScene.prototype) as Falling;
  Object.assign(scene, {
    arrival: {
      elapsedMs: 100, pressedAtMs: null, tapped: false, landed: false, partnerLanded: false, restY: 0, ground: { x: 0, y: 0 },
      cloud: drawn, shadow: drawn, dust: drawn, ring: drawn, ringHint: null,
    },
    player: drawn,
    cameras: drawn,
    facing: 'down',
    partner: undefined,
    controls: { interact: [] },
    drawLandingRing: () => undefined,
    tendFigureGlints: () => undefined,
  });
  return scene;
}

/**
 * The ring a landing is stuck with names its key, `[OK]` to a thumb. A finger on
 * it, or on the ring, is that press, as OK is; and only the first of them counts.
 */
describe('a finger as a raid lands', () => {
  it('is the one press a landing gets', () => {
    const scene = falling();
    scene.advanceArrival(10);
    expect(scene.arrival.pressedAtMs).toBeNull();

    scene.arrival.tapped = true;
    scene.advanceArrival(10);
    expect(scene.arrival.pressedAtMs).toBe(120);

    scene.advanceArrival(10);
    expect(scene.arrival.pressedAtMs).toBe(120);
  });

  /** A landing falling out of the sky (`moments/theDive.ts`), this far into it. */
  function diving(elapsedMs: number): Falling {
    const scene = falling();
    const dive = { draw: () => ({ x: 0, y: 0 }), destroy: vi.fn() };
    Object.assign(scene.arrival, { elapsedMs, cloud: null, dive, ring: { setPosition: () => undefined } });
    return scene;
  }

  it('ends the dive before the ring is out, and is not a try at the landing', () => {
    const scene = diving(-600);
    scene.arrival.tapped = true;
    scene.advanceArrival(10);
    expect(scene.arrival.elapsedMs).toBe(TOUCH_DOWN_MS);
    expect(isCleanLanding(scene.arrival.pressedAtMs!)).toBe(false);
  });

  it('sticks the landing out of a dive as it does without one', () => {
    const scene = diving(TOUCH_DOWN_MS - 60);
    scene.arrival.tapped = true;
    scene.advanceArrival(10);
    expect(scene.arrival.pressedAtMs).toBe(TOUCH_DOWN_MS - 50);
  });

  it('leaves any other key to end the dive, ring or no ring', () => {
    const scene = diving(TOUCH_DOWN_MS - 300);
    Object.assign(scene.arrival, { hurried: true });
    scene.advanceArrival(10);
    expect(scene.arrival.elapsedMs).toBe(TOUCH_DOWN_MS);
    expect(isCleanLanding(scene.arrival.pressedAtMs!)).toBe(false);
  });
});
