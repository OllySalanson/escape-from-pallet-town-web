import { describe, expect, it } from 'vitest';
import type { StatusName } from '../pokemon/battle/status';
import { ailmentBits, ailmentMs, ailmentOn } from './ailments';
import { MOVE_ART } from './moveArt';

const EVERY: readonly StatusName[] = ['poison', 'burn', 'sleep', 'paralysis', 'freeze', 'confusion'];

describe('what is wrong with a Pokemon, seen on it', () => {
  it('shows every status there is, on the Pokemon, and is gone when it is over', () => {
    for (const ailment of EVERY) {
      const over = ailmentMs(ailment);
      const all = Array.from({ length: Math.ceil(over / 10) }, (_, step) => ailmentBits(ailment, step * 10)).flat();
      expect(all.length, ailment).toBeGreaterThan(20);
      for (const bit of all) {
        expect(MOVE_ART[bit.art][bit.frame], `${ailment}: ${bit.art} ${bit.frame}`).toBeDefined();
        expect(Math.max(Math.abs(bit.x), Math.abs(bit.y)), ailment).toBeLessThanOrEqual(36);
      }
      expect(ailmentBits(ailment, over)).toEqual([]);
      // Over well before a line of it has been read.
      expect(over).toBeLessThanOrEqual(1200);
    }
  });

  it('gives one small sign of it between turns, and the birds that are one thing all together', () => {
    for (const ailment of EVERY) {
      const most = Math.max(...Array.from({ length: 120 }, (_, step) => ailmentBits(ailment, step * 10, true).length));
      expect(most).toBe(ailment === 'confusion' ? 3 : 1);
    }
  });

  it('is told by the lines that say so, and by no other', () => {
    expect(ailmentOn({ type: 'status-applied', user: 'enemy', name: 'PIDGEY', status: 'burn' })).toBe('burn');
    expect(ailmentOn({ type: 'status-prevented', user: 'player', name: 'PIDGEY', status: 'sleep' })).toBe('sleep');
    expect(ailmentOn({ type: 'status-cured', user: 'player', name: 'PIDGEY', status: 'sleep' })).toBeNull();
    expect(ailmentOn({ type: 'missed', user: 'player', name: 'PIDGEY' })).toBeNull();
  });
});
