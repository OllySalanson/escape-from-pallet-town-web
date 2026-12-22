import { describe, expect, it } from 'vitest';
import { GLITTERS_MS, ICE_ALL, iceComes, iceCracks, layIceField, paintIce, paintShatter } from './iceField';

const SPOTS = { yours: { x: 81, ground: 175 }, his: { x: 245, ground: 90 } };
const FOOT = 174;
const field = layIceField(SPOTS, FOOT);
const inks = new Uint32Array(field.width * field.height);
const inked = () => inks.reduce((sum, ink) => sum + (ink === 0 ? 0 : 1), 0);
/** Whether there is ice at this place of the field. */
const at = (x: number, y: number) => inks[(y - field.top) * field.width + x - field.left] !== 0;

describe('the ice over the field', () => {
  it('is under her Pokemon from the first, and comes at yours with every blow', () => {
    paintIce(inks, field, iceComes(1), 0);
    expect(at(SPOTS.his.x, SPOTS.his.ground + 8)).toBe(true);
    expect(at(SPOTS.yours.x, SPOTS.yours.ground - 6)).toBe(false);
    let least = inked();
    for (const left of [0.8, 0.6, 0.4, 0.2, 0]) {
      paintIce(inks, field, iceComes(left), 0);
      expect(inked(), `${left} left`).toBeGreaterThan(least);
      least = inked();
    }
    expect(at(SPOTS.yours.x, SPOTS.yours.ground - 6)).toBe(true);
  });

  it('has more cracks in it for every blow of yours, from under her Pokemon outwards, and is never all in pieces before the last', () => {
    const loose = (theirs: number) => field.pieces.filter((piece) => piece.loose <= iceCracks(theirs));
    expect(loose(1)).toHaveLength(0);
    const counts = [0.8, 0.6, 0.4, 0.2].map((left) => loose(left).length);
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(new Set(counts).size).toBe(4);
    expect(loose(0.2).length).toBeLessThan(field.pieces.length);
    expect(loose(0)).toHaveLength(field.pieces.length);
    const far = ({ x, y }: { x: number; y: number }) => Math.hypot(x + field.left - SPOTS.his.x, (y + field.top - SPOTS.his.ground) * 2);
    expect(Math.max(...loose(0.6).map(far))).toBeLessThan(Math.max(...field.pieces.map(far)) * 0.8);
  });

  it('breaks, all of it, however far it had come, and leaves the field as it was', () => {
    for (const left of [1, 0.4]) {
      paintIce(inks, field, iceComes(left), 1);
      const whole = inked();
      paintShatter(inks, field, iceComes(left), 300);
      expect(inked()).toBeGreaterThan(whole * 0.3);
      // It is in the air: over where the ice ever was.
      expect(inks.subarray(0, field.width * 60).some((ink) => ink !== 0)).toBe(true);
      paintShatter(inks, field, iceComes(left), GLITTERS_MS);
      expect(inked()).toBe(0);
    }
  });

  it('stays in its own picture on a tall phone, where her side stands further up', () => {
    const tall = layIceField({ ...SPOTS, his: { x: 245, ground: 40 } }, FOOT);
    expect(tall.height).toBeGreaterThan(field.height);
    const painted = new Uint32Array(tall.width * tall.height);
    paintIce(painted, tall, ICE_ALL, 0.5, true);
    expect(painted[(FOOT - 6 - tall.top) * tall.width + 81 - tall.left]).not.toBe(0);
    expect(painted[(48 - tall.top) * tall.width + 245 - tall.left]).not.toBe(0);
  });
});
