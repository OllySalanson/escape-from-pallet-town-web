import { describe, expect, it } from 'vitest';
import { JOINED_MS, OPENS_MS, joining } from './caughtJoins';

const LAY = { x: 245, y: 90 };
const OPENS = { x: 23, y: 130 };

describe('the one you caught, coming over', () => {
  it('starts where the ball lies and opens at your side', () => {
    expect(joining(0, LAY, OPENS).ball).toEqual({ ...LAY, angle: 0 });
    const last = joining(OPENS_MS - 0.01, LAY, OPENS).ball!;
    expect([last.x, last.y]).toEqual([OPENS.x, OPENS.y]);
    expect(joining(OPENS_MS, LAY, OPENS).ball).toBeNull();
  });

  it('has nobody out before the ball opens, and somebody ever after', () => {
    expect(joining(OPENS_MS - 1, LAY, OPENS).friend).toBeNull();
    for (const ms of [OPENS_MS, OPENS_MS + 200, JOINED_MS, 60_000]) {
      expect(joining(ms, LAY, OPENS).friend).not.toBeNull();
    }
  });

  it('ends with it standing there, its own size and colours, and nothing left flying', () => {
    const end = joining(JOINED_MS, LAY, OPENS);
    expect(end.friend?.size).toBeCloseTo(1);
    expect(end.friend?.lit).toBe(false);
    expect(end).toMatchObject({ joy: 0, light: [], gold: [] });
  });

  it('has the two of them jump, up from the ground and never under it', () => {
    const joys = Array.from({ length: Math.ceil(JOINED_MS / 10) }, (_one, index) => joining(index * 10, LAY, OPENS).joy);
    expect(Math.max(...joys)).toBeGreaterThan(0.9);
    expect(Math.min(...joys)).toBe(0);
  });
});
