import { describe, expect, it } from 'vitest';
import { getErrand } from '../hub/errands';
import { JOY_STEP_MS, LOOKS_UP_MS, QUIET_MS, goneAtMs, joyComesAtMs, joysWords, landsAtMs, outOfTheCloseUp, pidgeyAt, startledAt, watchedAt, type PidgeyFlight } from './pidgeyFindsJoy';
import { SEND_OUT_OPEN_MS } from './partnerSendOut';

const FLIGHT: PidgeyFlight = { from: { x: 34, y: 54 }, looks: 'right', outOfSightY: 63, joyRunsMs: 10 * JOY_STEP_MS };
const asks = getErrand('medicine-bag')!.asks;

describe('the PIDGEY that finds JOY', () => {
  it('is in its ball, then looks at whoever caught it, and is off down the hall', () => {
    expect(pidgeyAt(FLIGHT, SEND_OUT_OPEN_MS - 1)).toBeNull();
    expect(pidgeyAt(FLIGHT, SEND_OUT_OPEN_MS)).toMatchObject({ ...FLIGHT.from, lift: 0, facing: 'right', seen: true });
    const going = pidgeyAt(FLIGHT, goneAtMs(FLIGHT) - 1)!;
    expect(going.facing).toBe('down');
    expect(going.lift).toBeGreaterThan(0);
    expect(going.y).toBeCloseTo(FLIGHT.outOfSightY, 0);
  });

  it('hops at them once before it goes, and is down again', () => {
    const lifts = Array.from({ length: LOOKS_UP_MS / 10 }, (_, tenth) => pidgeyAt(FLIGHT, SEND_OUT_OPEN_MS + tenth * 10)!.lift);
    expect(Math.max(...lifts)).toBe(5);
    expect(lifts.filter((lift, at) => lift > 0 && lifts[at - 1] === 0)).toHaveLength(1);
    expect(lifts.at(-1)).toBe(0);
  });

  it('is gone for a whole second, with nothing to see', () => {
    expect(QUIET_MS).toBeGreaterThanOrEqual(1_000);
    for (let ms = goneAtMs(FLIGHT); ms < joyComesAtMs(FLIGHT); ms += 100) {
      expect(pidgeyAt(FLIGHT, ms)?.seen, `${ms} ms`).toBe(false);
    }
  });

  it('comes back the way it went with her behind it, and is down where it left from before she is there', () => {
    const back = pidgeyAt(FLIGHT, joyComesAtMs(FLIGHT))!;
    expect(back).toMatchObject({ seen: true, facing: 'up' });
    expect(back.y).toBeCloseTo(FLIGHT.outOfSightY);
    expect(landsAtMs(FLIGHT)).toBeLessThan(joyComesAtMs(FLIGHT) + FLIGHT.joyRunsMs);
    expect(pidgeyAt(FLIGHT, landsAtMs(FLIGHT))).toMatchObject({ ...FLIGHT.from, lift: 0, facing: 'right', seen: true });
  });

  it('never jumps: every sixtieth of a second it is close to where it was', () => {
    let last = pidgeyAt(FLIGHT, SEND_OUT_OPEN_MS)!;
    for (let ms = SEND_OUT_OPEN_MS; ms < landsAtMs(FLIGHT) + 200; ms += 1000 / 60) {
      const now = pidgeyAt(FLIGHT, ms)!;
      if (now.seen && last.seen) {
        expect(Math.abs(now.y - last.y), `${ms} ms`).toBeLessThan(0.5);
        expect(Math.abs(now.lift - last.lift), `${ms} ms`).toBeLessThanOrEqual(2);
      }
      last = now;
    }
  });

  it('jumps when it is startled, and is back on the same spot', () => {
    const standing = pidgeyAt(FLIGHT, landsAtMs(FLIGHT))!;
    const lifts = Array.from({ length: 60 }, (_, tenth) => startledAt(standing, tenth * 10).lift);
    expect(Math.max(...lifts)).toBe(9);
    expect(startledAt(standing, -1)).toEqual(standing);
    expect(startledAt(standing, 590)).toEqual(standing);
  });

  it('is followed a little of the way, let go, and followed back up to where they stand', () => {
    const player = { x: 35, y: 53 };
    const start = watchedAt(FLIGHT, player, 0);
    expect(start).toEqual({ x: 35, y: 53.5 });
    let last = start;
    let furthest = 0;
    for (let ms = 0; ms < joyComesAtMs(FLIGHT) + FLIGHT.joyRunsMs; ms += 1000 / 60) {
      const now = watchedAt(FLIGHT, player, ms);
      expect(Math.abs(now.y - last.y), `${ms} ms`).toBeLessThan(0.5);
      furthest = Math.max(furthest, now.y - start.y);
      last = now;
    }
    expect(furthest).toBe(1.5);
    expect(last).toEqual(start);
  });

  it('is out of the close view before it is gone, as tall as it is and as high as it flies', () => {
    for (const tiles of [120 / 16, 163 / 16]) {
      const tile = outOfTheCloseUp(FLIGHT.from, tiles);
      const foot = FLIGHT.from.y - 0.5 + 1.5 + 0.5 + tiles / 2;
      expect(tile + 1 - (24 + 14) / 16, `${tiles} tiles`).toBeGreaterThanOrEqual(foot - 0.1);
    }
  });

  it('is all over in under six seconds', () => {
    expect(joyComesAtMs(FLIGHT) + FLIGHT.joyRunsMs).toBeLessThan(6_000);
  });
});

describe('what JOY says', () => {
  it('is who she is, her last POTION for a team that needs it, and what was taken', () => {
    expect(joysWords({ foundByPidgey: true, hurt: true, asks })).toEqual({
      lines: [
        'JOY: "Your PIDGEY found me! I\'m JOY!"',
        'JOY: "You\'re hurt! Here, my very last POTION!"',
        ...asks.map((line) => `JOY: "${line}"`),
      ],
      potionAt: 1,
      takenAt: 2,
      wentAt: 3,
    });
  });

  it('is no POTION for a team that is well, and no PIDGEY where there was none', () => {
    const { lines, potionAt, takenAt, wentAt } = joysWords({ foundByPidgey: false, hurt: false, asks });
    expect(potionAt).toBeNull();
    // Whatever else she says, what was taken and where it went are the words they are shown with.
    expect(lines[takenAt]).toContain('took our MEDICINE BAG');
    expect(lines[wentAt]).toContain('MILLBROOK');
    expect(lines).toHaveLength(1 + asks.length);
    expect(lines.join(' ')).not.toMatch(/PIDGEY|POTION/);
  });
});
