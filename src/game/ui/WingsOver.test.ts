import { describe, expect, it } from 'vitest';
import { FLIES } from '../moments/lanceWings';
import { WingsOver, fliesOver, outOfSight } from './WingsOver';

const YOU = { x: 1_000, y: 800 };

describe('the shadow of the wings over the raid', () => {
  it.each([[1, 0], [-1, 0], [0, 1], [0, -1], [3, -2]])('sets off from out of sight on their side (%i, %i) and goes right over you', (x, y) => {
    const far = outOfSight({ width: 400, height: 240 });
    const from = fliesOver(YOU, { x, y }, far);
    const long = Math.hypot(x, y);
    expect(from.x - YOU.x).toBeCloseTo((x / long) * far);
    expect(from.y - YOU.y).toBeCloseTo((y / long) * far);
    // Going the way its nose is, that far on is where you are.
    expect(from.x + Math.sin(from.yaw) * far).toBeCloseTo(YOU.x);
    expect(from.y - Math.cos(from.yaw) * far).toBeCloseTo(YOU.y);
  });

  it('is gone by itself, before they could be on you, and draws nothing on a scene that cannot', () => {
    const scene = { scale: { width: 400, height: 240 } } as never;
    const over = new WingsOver(scene, YOU, 0, { x: 1, y: 0 });
    const far = outOfSight({ width: 400, height: 240 });
    expect(over.update(far / FLIES)).toBe(true);
    expect(over.update((far * 2) / FLIES + 1)).toBe(false);
    expect((far * 2) / FLIES).toBeLessThan(3_500);
    // After the look it is over you already, and only has to go.
    const after = new WingsOver(scene, { ...YOU, yaw: 0, ms: 0 }, 0);
    expect(after.update(far / FLIES + 1)).toBe(false);
    over.destroy();
  });
});
