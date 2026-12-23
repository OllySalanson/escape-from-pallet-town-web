import { describe, expect, it } from 'vitest';
import { GIVES_AT_MS, goesOver, jumpsForJoy, standsBeside } from './hisMankey';

const him = { x: 10, y: 10 };
const anywhere = () => true;

describe('his own MANKEY', () => {
  it('stands beside him, out of the way of him and of whoever won', () => {
    expect(standsBeside(him, { x: 10, y: 11 }, { x: 12, y: 10 }, anywhere)).toEqual({ x: 9, y: 10 });
    expect(standsBeside(him, { x: 10, y: 11 }, { x: 8, y: 10 }, anywhere)).toEqual({ x: 11, y: 10 });
    expect(standsBeside(him, { x: 9, y: 10 }, { x: 12, y: 10 }, anywhere)).toEqual({ x: 10, y: 11 });
  });

  it('finds somewhere else to stand with that shut, and is not there with nowhere', () => {
    const player = { x: 9, y: 10 };
    const goes = { x: 12, y: 10 };
    const at = standsBeside(him, player, goes, ({ x }) => x === 11);
    expect(at).toEqual({ x: 11, y: 9 });
    expect(standsBeside(him, player, goes, () => false)).toBeUndefined();
    // Nowhere but where the winner is, and where he is off to.
    expect(standsBeside(him, player, goes, ({ x, y }) => y === 10 && x !== 10)).toBeUndefined();
  });

  it('jumps with it, and is not long about it', () => {
    const ups = Array.from({ length: GIVES_AT_MS }, (_each, ms) => jumpsForJoy(ms));
    expect(Math.max(...ups)).toBeGreaterThanOrEqual(5);
    expect(Math.min(...ups)).toBe(0);
    expect(GIVES_AT_MS).toBeLessThan(800);
  });

  it('goes over to him a hop to a tile, the last of them up on to him', () => {
    const all = Array.from({ length: 120 }, (_each, frame) => goesOver(frame * 16, 3)).filter((each) => each !== null);
    expect(all[0]).toEqual({ along: 0, up: 0 });
    expect(all.length * 16).toBeLessThan(900);
    all.slice(1).forEach(({ along }, each) => expect(along).toBeGreaterThan(all[each].along));
    const third = Math.floor((all.length * 2) / 3);
    expect(Math.max(...all.slice(third).map(({ up }) => up))).toBeGreaterThan(Math.max(...all.slice(0, third).map(({ up }) => up)));
    // Lying where it stands, it still gets up on him.
    expect(goesOver(0, 0)).not.toBeNull();
  });
});
