import { describe, expect, it } from 'vitest';
import { SEND_OUT_OPEN_MS } from '../base/partnerSendOut';
import { besideThem, comesOutAt, heldUp, looksAt, LOOKED_BACK_MS, LOOKS_BACK_MS, TURNS_ROUND_MS, turnsTo } from './newFriend';

const bill = { x: 14, y: 43 };
const you = { x: 15, y: 43 };

describe('a Pokemon given away', () => {
  it('is in its ball until it opens, then looks at whoever had it, and then round at you', () => {
    expect(besideThem(SEND_OUT_OPEN_MS - 1, 'right', 'left')).toBeNull();
    expect(besideThem(SEND_OUT_OPEN_MS, 'right', 'left')).toMatchObject({ facing: 'right', white: true });
    expect(besideThem(TURNS_ROUND_MS - 1, 'right', 'left')).toMatchObject({ facing: 'right', white: false });
    expect(besideThem(TURNS_ROUND_MS, 'right', 'left')).toMatchObject({ facing: 'left' });
  });

  it('hops twice for them and once for you, and always comes down', () => {
    const heights = Array.from({ length: TURNS_ROUND_MS + 2_000 }, (_each, ms) => besideThem(ms, 'right', 'left')?.up ?? 0);
    const takeOffs = heights.filter((up, ms) => up > 0 && heights[ms - 1] === 0);
    expect(takeOffs).toHaveLength(3);
    expect(Math.min(...heights)).toBe(0);
    expect(heights.at(-1)).toBe(0);
  });

  it('looks at you as it jumps, out at everybody once it is held up, and back at them once', () => {
    expect(heldUp(-1, 'left', 'right').facing).toBe('right');
    const looks = Array.from({ length: 4_000 }, (_each, up) => heldUp(up, 'left', 'right').facing);
    expect(looks.filter((facing, up) => facing !== looks[up - 1])).toEqual(['down', 'left', 'down']);
    expect(looks.indexOf('left')).toBe(LOOKS_BACK_MS);
    expect(looks.lastIndexOf('left')).toBe(LOOKED_BACK_MS - 1);
  });

  it('comes out on open ground beside them, never on you, and nowhere if there is none', () => {
    expect(comesOutAt(bill, you, () => true)).toEqual({ x: 14, y: 44 });
    // The quay ends below him, as it does at his shore.
    expect(comesOutAt(bill, you, ({ y }) => y < 44)).toEqual({ x: 13, y: 43 });
    expect(comesOutAt(bill, { x: 13, y: 43 }, ({ y }) => y === 43)).toEqual({ x: 15, y: 43 });
    expect(comesOutAt(bill, you, (tile) => tile.x === you.x && tile.y === you.y)).toBeNull();
  });

  it('is seen to turn, even with you stood behind them', () => {
    expect(turnsTo({ x: 13, y: 43 }, bill, you)).toBe('down');
    expect(turnsTo({ x: 14, y: 44 }, bill, you)).toBe('right');
  });

  it('looks across before it looks up or down', () => {
    expect([looksAt(bill, you), looksAt(you, bill), looksAt(bill, { x: 14, y: 40 }), looksAt(bill, { x: 14, y: 44 }), looksAt(bill, { x: 13, y: 44 })]).toEqual(['right', 'left', 'up', 'down', 'left']);
  });
});
