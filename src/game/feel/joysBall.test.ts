import { describe, expect, it } from 'vitest';
import { BALL_SET_DOWN_MS, MACHINE_CHIME_MS, MACHINE_CHIMES, MACHINE_DONE_MS, MACHINE_SLOTS } from '../base/joysCounter';
import { SEND_OUT_BURST_MS } from '../base/partnerSendOut';
import { chimeBits, CHIMES_MS, comingOff, goingOn, IN_ITS_BALL_MS, MACHINE_MIDDLE, ON_THE_MACHINE_MS, OPENS_MS } from './joysBall';

const stood = { x: 120, y: 72 };
const slot = { x: 93, y: 28 };

describe("a partner on JOY's machine", () => {
  it('goes white, into its ball where it stood, and over on to the machine', () => {
    expect(goingOn(0, stood, slot)).toEqual({ partner: 1, ball: null, sparks: [] });
    const sizes = Array.from({ length: IN_ITS_BALL_MS }, (_each, ms) => goingOn(ms, stood, slot)?.partner ?? 0);
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(goingOn(IN_ITS_BALL_MS, stood, slot)).toMatchObject({ partner: null, ball: { ...stood, small: false } });
    const last = goingOn(ON_THE_MACHINE_MS - 1, stood, slot)?.ball;
    expect(Math.hypot(last!.x - slot.x, last!.y - slot.y)).toBeLessThan(3);
    expect(last?.small).toBe(true);
    expect(goingOn(ON_THE_MACHINE_MS, stood, slot)).toBeNull();
  });

  it('takes no longer than the machine did: it is on before the first chime could sound', () => {
    expect(ON_THE_MACHINE_MS).toBeLessThan(BALL_SET_DOWN_MS * 2);
  });

  it('comes back over the counter, opens, and is done', () => {
    expect(comingOff(0, slot, stood)?.ball).toMatchObject({ ...slot, small: true });
    const last = comingOff(OPENS_MS - 1, slot, stood)?.ball;
    expect(Math.hypot(last!.x - stood.x, last!.y - stood.y)).toBeLessThan(4);
    expect(comingOff(OPENS_MS, slot, stood)?.ball).toBeNull();
    expect(comingOff(OPENS_MS, slot, stood)?.sparks.length).toBeGreaterThan(0);
    expect(comingOff(OPENS_MS + SEND_OUT_BURST_MS, slot, stood)).toBeNull();
  });

  it('sends glints up on every chime, and they are gone by the time she takes it off', () => {
    for (let chime = 0; chime < MACHINE_CHIMES; chime += 1) {
      expect(chimeBits(chime * MACHINE_CHIME_MS + 100).length).toBeGreaterThan(0);
    }
    expect(chimeBits(CHIMES_MS)).toEqual([]);
    expect(CHIMES_MS).toBeLessThan((MACHINE_CHIMES - 1) * MACHINE_CHIME_MS + MACHINE_DONE_MS + 200);
    expect(MACHINE_SLOTS.every(({ x, y }) => Math.abs(x + 2 - MACHINE_MIDDLE.x) <= 4 && Math.abs(y + 2 - MACHINE_MIDDLE.y) <= 6)).toBe(true);
  });
});
