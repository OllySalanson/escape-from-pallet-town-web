import { describe, expect, it } from 'vitest';
import { FOLLOWER_ART } from '../base/generated/followerArt';
import type { Direction } from '../movement/gridMovement';
import { BASKET_INKS, basketOn, fitsTheBasket, LEAP_MS, leapingAt, seatOn, sunkInSeat } from './ridesAlong';

const FACINGS: readonly Direction[] = ['down', 'up', 'left', 'right'];
const CHARMANDER = FOLLOWER_ART.charmander.topPixelY;
const SNORLAX = FOLLOWER_ART.snorlax.topPixelY;

describe('your partner on the bicycle', () => {
  it('has the three it can be to begin with in the basket, and the ones they grow into on the back', () => {
    for (const small of ['bulbasaur', 'charmander', 'squirtle', 'pidgey', 'pikachu'] as const) {
      expect(fitsTheBasket(FOLLOWER_ART[small].topPixelY)).toBe(true);
    }
    for (const big of ['venusaur', 'charizard', 'blastoise', 'snorlax'] as const) {
      expect(fitsTheBasket(FOLLOWER_ART[big].topPixelY)).toBe(false);
    }
  });

  it('sits ahead in the basket and behind on the back, whichever way the bicycle goes', () => {
    expect([seatOn('left', CHARMANDER).x < 0, seatOn('right', CHARMANDER).x > 0]).toEqual([true, true]);
    expect([seatOn('left', SNORLAX).x > 0, seatOn('right', SNORLAX).x < 0]).toEqual([true, true]);
    // Coming towards you the basket is the nearer, and going away the back is.
    expect(FACINGS.filter((facing) => seatOn(facing, CHARMANDER).isInFront)).toEqual(['down', 'left', 'right']);
    expect(FACINGS.filter((facing) => seatOn(facing, SNORLAX).isInFront)).toEqual(['up']);
  });

  it('is never hidden: with the rider before it, its head is over theirs', () => {
    for (const { topPixelY } of Object.values(FOLLOWER_ART)) {
      for (const facing of ['down', 'up'] as const) {
        const seat = seatOn(facing, topPixelY);
        expect(seat.isOverHead).toBe(!seat.isInFront);
        if (seat.isOverHead) {
          expect(seat.y + topPixelY).toBeLessThan(5);
        }
      }
    }
  });

  it('leaps from where it stood, over the top, to its seat, and lands with a dip', () => {
    const [from, to] = [{ x: 100, y: 50 }, { x: 88, y: 42 }];
    expect(leapingAt(0, from, to)).toEqual(from);
    expect(leapingAt(LEAP_MS, from, to)).toEqual(to);
    expect(leapingAt(LEAP_MS / 2, from, to).y).toBeLessThan(35);
    expect(sunkInSeat(LEAP_MS - 1, true)).toBe(0);
    expect(sunkInSeat(LEAP_MS + 1, false)).toBe(2);
    expect(sunkInSeat(LEAP_MS + 2000, false)).toBe(0);
    expect(new Set(Array.from({ length: 60 }, (_, index) => sunkInSeat(LEAP_MS + 200 + index * 10, true)))).toEqual(new Set([0, -1]));
  });

  it('has a basket to be seen from everywhere but behind, every row of it as wide', () => {
    expect(FACINGS.filter((facing) => basketOn(facing) === null)).toEqual(['up']);
    for (const facing of FACINGS) {
      const rows = basketOn(facing)?.rows ?? [];
      expect(new Set(rows.map((row) => row.length)).size).toBeLessThanOrEqual(1);
      expect([...rows.join('')].every((letter) => letter === '.' || letter in BASKET_INKS)).toBe(true);
    }
  });
});
