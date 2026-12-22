import { describe, expect, it } from 'vitest';
import {
  CRATE_LANDS_MS,
  CRATE_OPEN_MS,
  LEAVES_MS,
  PRICE_SHOWN_MS,
  REACTION_MS,
  SNAP_MS,
  crateOpening,
  headNod,
  headShake,
  knockedClock,
  shakenLeaves,
  snappedHalves,
  thumpSwell,
} from './reactions';

/** A reaction read a frame at a time, as a 60-frames-a-second screen draws it. */
const frames = (until: number): number[] => Array.from({ length: Math.ceil(until / 16) + 4 }, (_each, index) => index * 16);

describe('a reaction', () => {
  it('is over in a third of a second, and is nothing before and after', () => {
    expect(REACTION_MS).toBeLessThanOrEqual(334);
    for (const at of [-1, REACTION_MS, REACTION_MS + 500]) {
      expect(headShake(at)).toBe(0);
      expect(thumpSwell(at)).toBe(0);
    }
  });

  it('moves nothing under reduced motion', () => {
    for (const at of frames(REACTION_MS)) {
      expect(headShake(at, REACTION_MS, true)).toBe(0);
      expect(thumpSwell(at, true)).toBe(0);
    }
  });
});

describe('headShake', () => {
  it('goes both ways, a pixel each, and back again', () => {
    const seen = frames(REACTION_MS).map((at) => headShake(at)).filter((shift) => shift !== 0);
    const turns = seen.filter((shift, index) => index > 0 && shift !== seen[index - 1]).length;
    expect(new Set(seen)).toEqual(new Set([-1, 1]));
    expect(turns).toBeGreaterThanOrEqual(4);
  });
});

describe('headNod', () => {
  it('goes down and up again, never to either side of where it stood, and is over with the rest', () => {
    const seen = frames(REACTION_MS).map((at) => headNod(at));
    const dips = seen.filter((dip, index) => dip === 1 && (seen[index - 1] ?? 0) === 0).length;
    expect(dips).toBeGreaterThanOrEqual(2);
    expect(headNod(REACTION_MS)).toBe(0);
    expect(frames(REACTION_MS).every((at) => headNod(at, true) === 0)).toBe(true);
  });
});

describe('crateOpening', () => {
  it('is off the ground on the first frame, and down with its lid open before the panel is up', () => {
    expect(crateOpening(0)).toEqual({ rise: 2, lid: 'shut' });
    expect(crateOpening(CRATE_LANDS_MS)).toEqual({ rise: 0, lid: 'open' });
    expect(CRATE_LANDS_MS).toBeLessThan(CRATE_OPEN_MS);
    expect(CRATE_OPEN_MS).toBeLessThanOrEqual(REACTION_MS);
  });

  it('goes up and comes down once, its lid only ever opening', () => {
    const poses = frames(CRATE_OPEN_MS).map((at) => crateOpening(at));
    const top = poses.findIndex((pose) => pose.rise === Math.max(...poses.map((each) => each.rise)));
    poses.slice(1, top).forEach((pose, index) => expect(pose.rise).toBeGreaterThanOrEqual(poses[index].rise));
    poses.slice(top + 1).forEach((pose, index) => expect(pose.rise).toBeLessThanOrEqual(poses[top + index].rise));
    const lids = poses.map((pose) => ['shut', 'ajar', 'open'].indexOf(pose.lid));
    expect(lids).toEqual([...lids].sort((one, other) => one - other));
  });

  it('waits shut on the ground for a pick still turning, and is only open under reduced motion', () => {
    expect(crateOpening(-1)).toEqual({ rise: 0, lid: 'shut' });
    expect(crateOpening(0, true)).toEqual({ rise: 0, lid: 'open' });
  });
});

describe('what is shaken loose', () => {
  it('comes down off the tree a leaf at a time, in whole pixels, and is all down by the end', () => {
    const seen = frames(LEAVES_MS).map((at) => shakenLeaves(at));
    expect(seen[0].length).toBeGreaterThan(0);
    expect(Math.max(...seen.map((leaves) => leaves.length))).toBeGreaterThanOrEqual(3);
    expect(seen.flat().every((leaf) => Number.isInteger(leaf.x) && Number.isInteger(leaf.y))).toBe(true);
    expect(shakenLeaves(LEAVES_MS)).toEqual([]);
    expect(shakenLeaves(100, true)).toEqual([]);
  });

  it('throws the two halves of a snapped pick apart and down, and then there is no pick', () => {
    const [early, late] = [snappedHalves(20)!, snappedHalves(SNAP_MS - 1)!];
    expect(early.left.x).toBeLessThan(early.right.x);
    expect(late.right.x - late.left.x).toBeGreaterThan(early.right.x - early.left.x);
    expect(late.left.y).toBeGreaterThan(early.left.y);
    expect(snappedHalves(SNAP_MS)).toBeNull();
    // Still seen in two under reduced motion, where it lay.
    expect(snappedHalves(20, true)).toEqual(snappedHalves(200, true));
  });
});

describe('thumpSwell', () => {
  it('beats twice, the second the smaller, in whole pixels', () => {
    const seen = frames(REACTION_MS).map((at) => thumpSwell(at));
    const beats = seen.filter((swell, index) => swell > 0 && swell > (seen[index - 1] ?? 0));
    expect(beats).toEqual([2, 1]);
  });
});

describe('knockedClock', () => {
  const LEFT = 200_000;
  const COST = 40_000;

  it('shows what the clock stood at until the price comes off it', () => {
    expect(knockedClock(LEFT, COST, -1)).toEqual({ shownMs: LEFT + COST, red: false, fallen: null });
  });

  it('runs the digits down in red to exactly what is left, never back up, in a third of a second', () => {
    const shown = frames(REACTION_MS).map((at) => knockedClock(LEFT, COST, at));
    expect(shown.every((clock) => clock.red)).toBe(true);
    // The very first frame is already a drop: the press that paid it is long gone.
    expect(shown[0].shownMs).toBeLessThan(LEFT + COST);
    shown.slice(1).forEach((clock, index) => expect(clock.shownMs).toBeLessThanOrEqual(shown[index].shownMs));
    expect(new Set(shown.map((clock) => clock.shownMs)).size).toBeGreaterThanOrEqual(5);
    expect(knockedClock(LEFT, COST, REACTION_MS).shownMs).toBe(LEFT);
  });

  it('drops the price off the clock, bounces it once where it lands, and it is gone in a second', () => {
    const fallen = (at: number) => knockedClock(LEFT, COST, at).fallen ?? Number.NaN;
    const down = [0, 80, 160, 240, 320].map(fallen);
    expect(down[0]).toBe(0);
    expect(down).toEqual([...down].sort((a, b) => a - b));
    // Quicker at the end than off the clock, as a dropped thing is.
    expect(down[4] - down[3]).toBeGreaterThan(down[1] - down[0]);
    expect(fallen(REACTION_MS + 40)).toBeLessThan(1);
    expect(fallen(REACTION_MS + 120)).toBe(1);
    expect(fallen(PRICE_SHOWN_MS - 1)).toBe(1);
    expect(PRICE_SHOWN_MS).toBeLessThanOrEqual(1_000);
    expect(knockedClock(LEFT, COST, PRICE_SHOWN_MS)).toEqual({ shownMs: LEFT, red: false, fallen: null });
  });

  it('is there at once under reduced motion: the red, the new time and the price, with nothing moving', () => {
    const first = knockedClock(LEFT, COST, 0, true);
    expect(first).toMatchObject({ shownMs: LEFT, red: true });
    expect(knockedClock(LEFT, COST, PRICE_SHOWN_MS - 1, true)).toEqual(first);
  });
});
