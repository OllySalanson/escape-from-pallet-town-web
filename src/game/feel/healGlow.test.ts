import { describe, expect, it } from 'vitest';
import { HEAL_GLOW_MS, healBits, isCure } from './healGlow';
import { MOVE_ART } from './moveArt';

describe('health coming back', () => {
  it('climbs the Pokemon in glints there is a picture for, and is over in under a second', () => {
    const all = Array.from({ length: HEAL_GLOW_MS / 10 }, (_, step) => healBits(step * 10));
    expect(Math.max(...all.map((bits) => bits.length))).toBeGreaterThan(3);
    for (const { art, frame, x, y } of all.flat()) {
      expect(MOVE_ART[art][frame]).toBeDefined();
      expect(Math.abs(x)).toBeLessThanOrEqual(26);
      expect(Math.abs(y)).toBeLessThanOrEqual(26);
    }
    expect(healBits(HEAL_GLOW_MS)).toEqual([]);
    expect(HEAL_GLOW_MS).toBeLessThan(1000);
  });

  it('is for a cure as well, and for nothing else said', () => {
    expect(isCure({ type: 'status-cured', user: 'player', name: 'PIDGEY', status: 'sleep' })).toBe(true);
    expect(isCure({ type: 'missed', user: 'player', name: 'PIDGEY' })).toBe(false);
  });
});
