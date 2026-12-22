import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: { Scene: class {}, GameObjects: { Container: class {} }, Input: { Keyboard: { JustDown: () => false } } },
}));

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
});
