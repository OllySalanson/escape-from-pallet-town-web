import { describe, expect, it } from 'vitest';
import { ARENA_CENTRE, PIT_MAP_CENTRE } from './arenaHall';
import { OPENING_HOLD_MS, OPENING_MS, openingFrame, openingShare, opensWithAFirstLook } from './hallOpening';

// Where a new game's hall view comes to rest: somewhere south of the pit, at the rail.
const rest = { view: { x: 560, y: 760 }, eye: { x: 560, y: 820 } };

describe("a new game's first look at the hall", () => {
  it('is never longer than a second (firstmate, 7 Dec 2026: a first view, not a trailer)', () => {
    expect(OPENING_MS).toBeLessThanOrEqual(1000);
    expect(openingFrame(OPENING_MS, rest).done).toBe(true);
    expect(openingFrame(OPENING_MS - 1, rest).done).toBe(false);
  });

  it('opens looking straight down the pit, from over its middle, with nothing slid', () => {
    const first = openingFrame(0, rest);
    expect(first.view).toEqual({ x: Math.round(PIT_MAP_CENTRE.x), y: Math.round(PIT_MAP_CENTRE.y) });
    expect(first.eye).toEqual(ARENA_CENTRE);
    // And holds there long enough to see what it is.
    expect(openingFrame(OPENING_HOLD_MS, rest)).toEqual({ ...first, done: false });
  });

  it('comes to rest exactly where the hall stands a new game, so nothing jumps after it', () => {
    expect(openingFrame(OPENING_MS, rest)).toEqual({ ...rest, done: true });
  });

  it('comes down without ever turning back, in whole pixels, and never faster than a tenth of the screen a frame', () => {
    let last = openingFrame(0, rest);
    for (let ms = 1000 / 60; ms <= OPENING_MS; ms += 1000 / 60) {
      const frame = openingFrame(ms, rest);
      expect(Number.isInteger(frame.view.x) && Number.isInteger(frame.view.y)).toBe(true);
      expect(frame.view.y).toBeGreaterThanOrEqual(last.view.y);
      expect(frame.eye.y).toBeGreaterThanOrEqual(last.eye.y);
      expect(Math.hypot(frame.view.x - last.view.x, frame.view.y - last.view.y)).toBeLessThanOrEqual(24);
      last = frame;
    }
  });

  it('eases off and eases in', () => {
    expect(openingShare(0)).toBe(0);
    expect(openingShare(OPENING_HOLD_MS + 1)).toBeLessThan(0.001);
    expect(openingShare((OPENING_HOLD_MS + OPENING_MS) / 2)).toBeCloseTo(0.5);
    expect(openingShare(OPENING_MS - 1)).toBeGreaterThan(0.999);
    expect(openingShare(OPENING_MS)).toBe(1);
  });

  it("is a new game's only, fresh into the hall, and never for a player who asked for less motion", () => {
    const fresh = { choosing: true, held: false, hasPit: true, still: false };
    expect(opensWithAFirstLook(fresh)).toBe(true);
    // Every later visit to the hall, home from a raid or in from the harbour.
    expect(opensWithAFirstLook({ ...fresh, choosing: false })).toBe(false);
    // The hall built again on YES, under the view the partner was chosen under.
    expect(opensWithAFirstLook({ ...fresh, held: true })).toBe(false);
    expect(opensWithAFirstLook({ ...fresh, still: true })).toBe(false);
    expect(opensWithAFirstLook({ ...fresh, hasPit: false })).toBe(false);
  });
});
