import { describe, expect, it } from 'vitest';
import { ARENA_CENTRE, PIT_MAP_CENTRE } from './arenaHall';
import { GLANCE_BACK_MS, GLANCE_HOLD_MS, GLANCE_MS, GLANCE_OUT_MS, cloudGlanceFrame, glanceShare, glancesAtTheCloud } from './cloudGlance';

// Where the hall's view stands as Oak's box goes up: south of the pit, at the rail.
const rest = { view: { x: 560, y: 760 }, eye: { x: 560, y: 820 } };
const overThePit = { x: Math.round(PIT_MAP_CENTRE.x), y: Math.round(PIT_MAP_CENTRE.y) };

describe("Oak's cloud line, shown as it is said", () => {
  it('is about two seconds, as the usability report of 12 Dec 2026 asked', () => {
    expect(GLANCE_MS).toBe(GLANCE_OUT_MS + GLANCE_HOLD_MS + GLANCE_BACK_MS);
    expect(GLANCE_MS).toBeGreaterThanOrEqual(1500);
    expect(GLANCE_MS).toBeLessThanOrEqual(2500);
    expect(cloudGlanceFrame(GLANCE_MS - 1, rest).done).toBe(false);
    expect(cloudGlanceFrame(GLANCE_MS, rest).done).toBe(true);
  });

  it('leaves from the rail and comes back to exactly where it left, so nothing jumps either side of it', () => {
    expect(cloudGlanceFrame(0, rest)).toEqual({ ...rest, done: false });
    expect(cloudGlanceFrame(GLANCE_MS, rest)).toEqual({ ...rest, done: true });
  });

  it('holds over the pit, looking straight down on its cloud with nothing slid', () => {
    for (const ms of [GLANCE_OUT_MS, GLANCE_OUT_MS + GLANCE_HOLD_MS / 2, GLANCE_OUT_MS + GLANCE_HOLD_MS - 1]) {
      const frame = cloudGlanceFrame(ms, rest);
      expect(frame.view).toEqual(overThePit);
      expect(frame.eye).toEqual(ARENA_CENTRE);
    }
  });

  it('goes out and comes back without turning, in whole pixels, never faster than a tenth of the screen a frame', () => {
    let last = cloudGlanceFrame(0, rest);
    for (let ms = 1000 / 60; ms <= GLANCE_MS; ms += 1000 / 60) {
      const frame = cloudGlanceFrame(ms, rest);
      expect(Number.isInteger(frame.view.x) && Number.isInteger(frame.view.y)).toBe(true);
      // The pit is north of the rail: out is up the screen, back is down it.
      if (ms <= GLANCE_OUT_MS) {
        expect(frame.view.y).toBeLessThanOrEqual(last.view.y);
      } else if (ms > GLANCE_OUT_MS + GLANCE_HOLD_MS) {
        expect(frame.view.y).toBeGreaterThanOrEqual(last.view.y);
      }
      expect(Math.hypot(frame.view.x - last.view.x, frame.view.y - last.view.y)).toBeLessThanOrEqual(24);
      last = frame;
    }
  });

  it('eases off and eases in, both ways', () => {
    expect(glanceShare(0)).toBe(0);
    expect(glanceShare(1)).toBeLessThan(0.001);
    expect(glanceShare(GLANCE_OUT_MS / 2)).toBeCloseTo(0.5);
    expect(glanceShare(GLANCE_OUT_MS)).toBe(1);
    expect(glanceShare(GLANCE_OUT_MS + GLANCE_HOLD_MS + 1)).toBeGreaterThan(0.999);
    expect(glanceShare(GLANCE_MS - GLANCE_BACK_MS / 2)).toBeCloseTo(0.5);
    expect(glanceShare(GLANCE_MS)).toBe(0);
  });

  it('is seen in a hall with a pit, and never by a player who asked for less motion', () => {
    expect(glancesAtTheCloud({ hasPit: true, still: false })).toBe(true);
    expect(glancesAtTheCloud({ hasPit: true, still: true })).toBe(false);
    expect(glancesAtTheCloud({ hasPit: false, still: false })).toBe(false);
  });
});
