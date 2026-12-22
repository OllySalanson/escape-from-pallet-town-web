import { describe, expect, it } from 'vitest';
import { ACROSS_MS, GOES_IN_MS, handsOut, looksBetween, LOOKS_BACK_MS, opensAt, standsBeside, THROWN_MS, tradedAt, type TradeSeat } from './tradedAcross';

const swap: TradeSeat = { ground: { x: 240, y: 544 }, hands: { x: 224, y: 524 }, him: 'up', you: 'left', comesBack: false };
const andBack: TradeSeat = { ...swap, comesBack: true };
const all = (seat: TradeSeat): ReturnType<typeof tradedAt>[] => Array.from({ length: opensAt(seat.comesBack) + 2_000 }, (_each, ms) => tradedAt(ms, seat));

describe('a trade, seen', () => {
  it('has yours look at him and then back at you before it is in its ball', () => {
    expect(tradedAt(LOOKS_BACK_MS - 1, swap).standing).toMatchObject({ who: 'gave', facing: 'up', white: false });
    expect(tradedAt(LOOKS_BACK_MS, swap).standing).toMatchObject({ who: 'gave', facing: 'left', white: false });
    expect(tradedAt(GOES_IN_MS, swap).standing).toMatchObject({ who: 'gave', white: true });
    expect(tradedAt(THROWN_MS, swap).standing).toBeNull();
  });

  it('has both balls in the air at once, and they pass each other', () => {
    const middle = tradedAt(THROWN_MS + ACROSS_MS / 2, swap);
    expect(middle.balls).toHaveLength(2);
    // Yours over the top of his.
    expect(middle.balls[0].y).toBeLessThan(middle.balls[1].y - 14);
    expect(middle.passing).not.toBeNull();
    const last = tradedAt(THROWN_MS + ACROSS_MS - 1, swap).balls;
    expect(Math.abs(last[0].x - swap.hands.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(last[1].x - swap.ground.x)).toBeLessThanOrEqual(1);
    // One sent over and back is the only one there is.
    expect(Math.max(...all(andBack).map(({ balls }) => balls.length))).toBe(1);
  });

  it('ends on whoever came, facing you, on the ground and in its own colours', () => {
    for (const seat of [swap, andBack]) {
      expect(tradedAt(opensAt(seat.comesBack) + 1_990, seat)).toMatchObject({ standing: { who: 'got', facing: 'left', up: 0, white: false }, balls: [], sparks: [], passing: null });
    }
  });

  it('opens on a shape that is one and then the other, for one sent over and back and for no other', () => {
    const turns = (seat: TradeSeat): number =>
      all(seat)
        .slice(opensAt(seat.comesBack))
        .filter(({ standing }, index, them) => index > 0 && standing?.who !== them[index - 1].standing?.who).length;
    expect(turns(swap)).toBe(0);
    expect(turns(andBack)).toBe(5);
  });

  it('is never nothing at all, and is always on whole pixels', () => {
    for (const now of [...all(swap), ...all(andBack)]) {
      expect(now.standing !== null || now.balls.length > 0).toBe(true);
      const numbers = [now.standing?.up ?? 0, ...now.balls.flatMap(({ x, y }) => [x, y])];
      expect(numbers.every(Number.isInteger)).toBe(true);
    }
  });

  it('stands at your side where there is room, never on him, and nowhere if there is none', () => {
    const [him, you] = [{ x: 14, y: 33 }, { x: 14, y: 34 }];
    expect(standsBeside(you, him, () => true)).toEqual({ x: 15, y: 34 });
    expect(standsBeside(you, him, ({ x }) => x < 15)).toEqual({ x: 13, y: 34 });
    expect(standsBeside(you, him, ({ x, y }) => x === 14 && y === 33)).toBeNull();
    expect(looksBetween({ x: 15, y: 34 }, him, you)).toEqual({ him: 'up', you: 'left' });
    // The ball he has is out at his side, whichever side it is on, and never over his face.
    expect(handsOut(him, { x: 15, y: 34 }, 16)).toEqual({ x: 233, y: 529 });
    expect(handsOut(him, { x: 13, y: 34 }, 16)).toEqual({ x: 215, y: 529 });
    // Spoken to from his side, he is past you: it looks at him that way, and out at you.
    expect(looksBetween({ x: 16, y: 33 }, him, { x: 15, y: 33 })).toEqual({ him: 'left', you: 'down' });
  });
});
