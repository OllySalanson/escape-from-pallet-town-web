import { describe, expect, it } from 'vitest';
import { DUST_OVER_MS, FALL_MS, SLOW_MS, fallDust, slowness, sunk, winsIt } from './lastFall';

const down = { type: 'fainted', user: 'enemy', name: 'PIDGEY' } as const;
const sentIn = { type: 'enemy-sent-out', trainer: 'TESTER', name: 'RATTATA' } as const;

describe('going down', () => {
  it('stands, then sinks quicker and quicker until all of it has gone', () => {
    const rows = Array.from({ length: 51 }, (_each, step) => sunk((FALL_MS / 50) * step, 64));
    expect(rows[0]).toBe(0);
    expect(rows.at(-1)).toBe(64);
    const steps = rows.slice(1).map((each, index) => each - rows[index]);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(0);
    expect(steps.at(-1)).toBeGreaterThan(steps[15]);
  });

  it('leaves no dust behind it', () => {
    expect(fallDust(0)).toEqual([]);
    expect(fallDust(FALL_MS).length).toBeGreaterThan(3);
    expect(fallDust(DUST_OVER_MS)).toEqual([]);
  });
});

describe('the blow that wins it', () => {
  it('is the one that leaves nobody to send in', () => {
    const blow = { target: 'enemy', targetSlot: 0 } as const;
    expect(winsIt(blow, [undefined, down])).toBe(true);
    expect(winsIt(blow, [])).toBe(false);
    expect(winsIt(blow, [down, sentIn])).toBe(false);
    // The other of a pair is still standing, and strikes.
    expect(winsIt(blow, [{ ...down, slot: 1 }])).toBe(false);
    expect(winsIt({ target: 'player', targetSlot: 0 }, [{ ...down, user: 'player' }])).toBe(false);
  });

  it('runs slowly at first and is soon at its own speed', () => {
    expect(slowness(0)).toBeLessThan(0.25);
    expect(slowness(SLOW_MS)).toBe(1);
    expect(SLOW_MS).toBeLessThan(500);
  });
});
