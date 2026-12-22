import { describe, expect, it } from 'vitest';
import { RAID_CLOCK_CAUTION_MS, RAID_CLOCK_URGENT_MS } from '../scenes/raidHud';
import {
  COMPASS_POINTS,
  COMPASS_SIZE,
  COMPASS_SWITCH_MS,
  COMPASS_HELD_OUT_MS,
  COMPASS_TURNS_OUT_MS,
  CompassNeedle,
  NEEDLE_SWING_MS,
  aheadAlongWalk,
  compassHeldOut,
  compassLeaving,
  compassNeedlePoint,
  compassPixels,
  compassPoint,
  needleSwing,
} from './raidCompass';

/** A distance field to `goal` over an open grid with walls where `walls` says. */
function field(width: number, height: number, goal: { x: number; y: number }, walls: readonly string[] = []): Int32Array[] {
  const rows = Array.from({ length: height }, () => new Int32Array(width).fill(-1));
  const blocked = (x: number, y: number) => walls[y]?.[x] === '#';
  const queue = [goal];
  rows[goal.y][goal.x] = 0;
  while (queue.length > 0) {
    const at = queue.shift()!;
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const x = at.x + dx;
      const y = at.y + dy;
      if (x >= 0 && y >= 0 && x < width && y < height && rows[y][x] < 0 && !blocked(x, y)) {
        rows[y][x] = rows[at.y][at.x] + 1;
        queue.push({ x, y });
      }
    }
  }
  return rows;
}

describe('which way the compass points', () => {
  it('counts sixteen points clockwise from north, north being up the screen', () => {
    const here = { x: 10, y: 10 };
    expect(compassPoint(here, { x: 10, y: 2 })).toBe(0);
    expect(compassPoint(here, { x: 18, y: 2 })).toBe(2);
    expect(compassPoint(here, { x: 18, y: 10 })).toBe(4);
    expect(compassPoint(here, { x: 10, y: 18 })).toBe(8);
    expect(compassPoint(here, { x: 2, y: 10 })).toBe(12);
    expect(compassPoint(here, { x: 2, y: 2 })).toBe(14);
    expect(compassPoint(here, here)).toBeNull();
  });

  it('turns to the way out in the last minute and through the enrage, on the frame the clock turns yellow', () => {
    expect(compassLeaving({ remainingMs: 290_000, enraged: false })).toBe(false);
    expect(compassLeaving({ remainingMs: 60_001, enraged: false })).toBe(false);
    expect(compassLeaving({ remainingMs: 60_000, enraged: false })).toBe(true);
    expect(compassLeaving({ remainingMs: 0, enraged: true })).toBe(true);
    expect(COMPASS_TURNS_OUT_MS).toBe(RAID_CLOCK_CAUTION_MS);
  });

  it('can still be sent after something else until the clock turns red, and not after', () => {
    expect(compassHeldOut({ remainingMs: 30_001, enraged: false })).toBe(false);
    expect(compassHeldOut({ remainingMs: 30_000, enraged: false })).toBe(true);
    expect(compassHeldOut({ remainingMs: 0, enraged: true })).toBe(true);
    expect(COMPASS_HELD_OUT_MS).toBe(RAID_CLOCK_URGENT_MS);
  });
});

describe('the needle looks a few steps along the walk', () => {
  it('points round a wall rather than into it', () => {
    // The goal is due east behind a wall the walk goes round to the south.
    const walls = [
      '.....#....',
      '.....#....',
      '.....#....',
      '.....#....',
      '..........',
    ];
    const goal = { x: 8, y: 1 };
    const here = { x: 3, y: 1 };
    const lead = aheadAlongWalk(field(10, 5, goal, walls), here);
    expect(compassPoint(here, goal)).toBe(4);
    // Straight at it is east; along the walk it is south-east, round the wall's foot.
    expect(compassPoint(here, lead)).toBeGreaterThan(4);
    expect(compassPoint(here, lead)).toBeLessThanOrEqual(8);
  });

  it('stops on the thing itself once it is nearer than the look ahead', () => {
    const goal = { x: 5, y: 5 };
    expect(aheadAlongWalk(field(10, 10, goal), { x: 5, y: 7 })).toEqual(goal);
  });

  it('keeps a straight line across open ground', () => {
    const goal = { x: 9, y: 0 };
    const lead = aheadAlongWalk(field(10, 10, goal), { x: 0, y: 0 }, 6);
    expect(lead).toEqual({ x: 6, y: 0 });
  });

  it('stays put where the field cannot be walked from', () => {
    const rows = field(4, 4, { x: 0, y: 0 }, ['....', '####', '....', '....']);
    expect(aheadAlongWalk(rows, { x: 2, y: 3 })).toEqual({ x: 2, y: 3 });
  });
});

describe('the switch between the job and the way out', () => {
  it('spins the needle once round the dial, a point at a time, and lands where it points', () => {
    const seen = new Set<number>();
    for (let ms = 0; ms < COMPASS_SWITCH_MS; ms += 10) {
      seen.add(compassNeedlePoint(5, ms));
    }
    expect(seen.size).toBe(COMPASS_POINTS);
    expect(compassNeedlePoint(5, COMPASS_SWITCH_MS)).toBe(5);
    expect(compassNeedlePoint(5, null)).toBe(5);
  });

  it('does not spin with reduced motion', () => {
    expect(compassNeedlePoint(5, 100, true)).toBe(5);
  });
});

describe('the dial', () => {
  it('is a round dial inside its square, with a rim, a face and a pin in the middle', () => {
    const pixels = [...compassPixels(0), ...compassPixels(null)];
    expect(pixels.every((pixel) => pixel.x >= 0 && pixel.y >= 0 && pixel.x < COMPASS_SIZE && pixel.y < COMPASS_SIZE)).toBe(true);
    const inks = new Set(pixels.map((pixel) => pixel.ink));
    expect(inks).toEqual(new Set(['line', 'rim', 'face', 'needle', 'pin']));
    const middle = (COMPASS_SIZE - 1) / 2;
    expect(compassPixels(null).find((pixel) => pixel.x === middle && pixel.y === middle)?.ink).toBe('pin');
    // The corners are the map's: a dial is round.
    expect(pixels.some((pixel) => pixel.x === 0 && pixel.y === 0)).toBe(false);
  });

  // Alfie, 22 Dec 2026: on a small phone they walked away from the parcel for 73
  // seconds, three times running, because the needle had two ends.
  it('points with an arrow that has one end: its wide head on the side it points to, and nothing but its shaft behind', () => {
    const middle = (COMPASS_SIZE - 1) / 2;
    const pictures = new Set<string>();
    for (let point = 0; point < COMPASS_POINTS; point += 1) {
      const angle = (point / COMPASS_POINTS) * Math.PI * 2;
      const needle = compassPixels(point).filter((pixel) => pixel.ink === 'needle');
      const seen = needle.map(({ x, y }) => ({
        ahead: (x - middle) * Math.sin(angle) - (y - middle) * Math.cos(angle),
        across: (x - middle) * Math.cos(angle) + (y - middle) * Math.sin(angle),
      }));
      const reach = (cells: typeof seen) => Math.max(...cells.map(({ across }) => Math.abs(across)));
      const front = seen.filter(({ ahead }) => ahead > 1);
      const back = seen.filter(({ ahead }) => ahead < -1);
      expect(reach(front), `point ${point}`).toBeGreaterThanOrEqual(3.5);
      expect(reach(back), `point ${point}`).toBeLessThanOrEqual(1.8);
      // Its tip is where it points, and nothing goes further the other way.
      expect(Math.max(...seen.map(({ ahead }) => ahead)), `point ${point}`).toBeGreaterThanOrEqual(5.6);
      expect(front.length, `point ${point}`).toBeGreaterThan(back.length * 1.5);
      // Whole on the face, never on the rim.
      expect(needle.every(({ x, y }) => Math.hypot(x - middle, y - middle) <= middle - 1.6), `point ${point}`).toBe(true);
      pictures.add(JSON.stringify(needle));
    }
    expect(pictures.size).toBe(COMPASS_POINTS);
  });

  it('has no needle stood on the very tile', () => {
    expect(compassPixels(null).some((pixel) => pixel.ink === 'needle')).toBe(false);
  });
});

describe('the needle swinging round to a new heading', () => {
  const swing = (from: number, to: number) => {
    const drawn: number[] = [];
    for (let ms = 0; ms <= NEEDLE_SWING_MS * 12; ms += NEEDLE_SWING_MS) {
      drawn.push(needleSwing(from, to, ms));
    }
    return drawn;
  };

  it('steps a single point with no overshoot', () => {
    expect(swing(3, 4).slice(0, 2)).toEqual([4, 4]);
  });

  it('passes through every point between, then runs one past and comes back', () => {
    expect(swing(2, 5).slice(0, 6)).toEqual([3, 4, 5, 6, 6, 5]);
    expect(swing(2, 5).at(-1)).toBe(5);
  });

  it('goes the short way round, across north', () => {
    expect(swing(14, 1).slice(0, 6)).toEqual([15, 0, 1, 2, 2, 1]);
    expect(swing(1, 14).slice(0, 6)).toEqual([0, 15, 14, 13, 13, 14]);
  });

  it('is simply where it points with reduced motion', () => {
    expect(needleSwing(2, 9, 0, true)).toBe(9);
  });

  it('starts a second turn from wherever the first had got to', () => {
    const needle = new CompassNeedle();
    expect(needle.aim(0, 0)).toBe(0);
    expect(needle.aim(4, 1000)).toBe(1);
    expect(needle.aim(4, 1000 + NEEDLE_SWING_MS)).toBe(2);
    // Turned back to 0 half-way: it swings back from 2, not from 4.
    expect(needle.aim(0, 2000)).toBe(1);
    expect(needle.aim(0, 2000 + NEEDLE_SWING_MS)).toBe(0);
    expect(needle.aim(0, 2000 + NEEDLE_SWING_MS * 10)).toBe(0);
  });

  it('has no needle with nothing to point at, and stands still once held', () => {
    const needle = new CompassNeedle();
    expect(needle.aim(null, 0)).toBeNull();
    needle.hold(7);
    expect(needle.aim(7, 50)).toBe(7);
  });
});
