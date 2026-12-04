import { describe, expect, it } from 'vitest';
import { cloudEdgeAway, cloudEdgeField } from './cloudEdge';

// A field 64 pixels square, in cells of one pixel.
const SIZE = 64;
const field = (isCloud: (x: number, y: number) => boolean, softness: number) => cloudEdgeField(SIZE, SIZE, 1, isCloud, softness);

describe("the cloud's edge, with its corners rounded", () => {
  it('is the plain distance to the cloud with no softness: out over open ground, in from it in the cloud', () => {
    const left = field((x) => x < 32, 0);
    expect(cloudEdgeAway(left, 40.5, 20.5)).toBeCloseTo(8.5, 5);
    expect(cloudEdgeAway(left, 20.5, 20.5)).toBeCloseTo(-11.5, 5);
  });

  it('leaves a straight run of edge where it was', () => {
    const left = field((x) => x < 32, 6);
    for (const away of [2, 6, 12]) {
      expect(cloudEdgeAway(left, 32 + away, 32)).toBeCloseTo(away, 1);
    }
  });

  // The captain, 4 Dec 2026: the cloud's edge "changes direction at right angles,
  // which is not how fog behaves".
  it('fills a corner the cloud wraps round with a curve, and draws a corner it pokes out at back into one', () => {
    // Cloud to the left and above: open ground is the corner of a room.
    const wraps = (x: number, y: number): boolean => x < 32 || y < 32;
    // Cloud only up and to the left: a corner poking out into open ground.
    const pokes = (x: number, y: number): boolean => x < 32 && y < 32;
    const sharp = { wraps: field(wraps, 0), pokes: field(pokes, 0) };
    const soft = { wraps: field(wraps, 6), pokes: field(pokes, 6) };
    // Four pixels out from the corner along its diagonal.
    const at = 32 + 4;
    expect(cloudEdgeAway(soft.wraps, at, at)).toBeLessThan(cloudEdgeAway(sharp.wraps, at, at) - 2);
    expect(cloudEdgeAway(soft.pokes, at, at)).toBeGreaterThan(cloudEdgeAway(sharp.pokes, at, at) + 1);
    // An edge drawn six pixels out from it crosses the diagonal at a curve, not a
    // point: further out than a sharp corner would put it, wrapped round.
    const crossing = (each: typeof soft.wraps): number => {
      for (let step = 0; step < 30; step += 0.25) {
        if (cloudEdgeAway(each, 32 + step, 32 + step) >= 6) return step;
      }
      return Infinity;
    };
    expect(crossing(soft.wraps)).toBeGreaterThan(crossing(sharp.wraps) + 2);
  });

  it('is far out everywhere there is no cloud at all, and far in where there is nothing else', () => {
    const none = cloudEdgeAway(field(() => false, 4), 10, 10);
    expect(Number.isFinite(none) && none > SIZE).toBe(true);
    const all = cloudEdgeAway(field(() => true, 4), 10, 10);
    expect(Number.isFinite(all) && all < -SIZE).toBe(true);
  });
});
