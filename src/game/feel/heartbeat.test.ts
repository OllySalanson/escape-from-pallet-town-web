import { describe, expect, it } from 'vitest';
import { HUNTER_WARNING_DISTANCE } from '../world/hunterWarning';
import { Heart, beatMs, darkAt } from './heartbeat';

const FRAME_MS = 1000 / 60;

/** Ten seconds of a hunter held at one distance: the beats, and the last frame. */
function chase(stepsAway: number | null, still = false, frameMs = FRAME_MS) {
  const heart = new Heart();
  const beats: number[] = [];
  let last = heart.advance(0, stepsAway, still);
  for (let at = 0; at < 10_000; at += frameMs) {
    last = heart.advance(frameMs, stepsAway, still);
    if (last.beat !== null) beats.push(last.beat);
  }
  return { heart, beats, last };
}

describe('the heart', () => {
  it('is quiet and the screen clear while nobody is close', () => {
    for (const steps of [null, HUNTER_WARNING_DISTANCE + 1]) {
      const { beats, last } = chase(steps);
      expect(beats).toEqual([]);
      expect(last.dark).toBe(0);
    }
  });

  it('beats faster and louder, and the edge is darker, the nearer the hunter is', () => {
    const far = chase(HUNTER_WARNING_DISTANCE);
    const near = chase(1);
    expect(near.beats.length).toBeGreaterThan(far.beats.length * 2);
    expect(near.beats[0]).toBeGreaterThan(far.beats[0]);
    expect(near.last.dark).toBeGreaterThan(far.last.dark);
    expect(near.beats[0]).toBe(1);
  });

  it('is felt on every beat: the edge comes in by a third of the whole, and lets go before the next', () => {
    const heart = new Heart();
    const seen: number[] = [];
    for (let at = 0; at < 4000; at += FRAME_MS) {
      const { dark } = heart.advance(FRAME_MS, 1);
      if (at > 1500) seen.push(dark);
    }
    expect(Math.max(...seen)).toBe(1);
    expect(Math.min(...seen)).toBeLessThan(0.7);
  });

  it('never flashes at the pace flashing content must stay under', () => {
    expect(1000 / beatMs(1)).toBeLessThan(3);
  });

  it('dies away once the hunter has lost them', () => {
    const { heart } = chase(1);
    let last = heart.advance(FRAME_MS, null);
    for (let at = 0; at < 600; at += FRAME_MS) last = heart.advance(FRAME_MS, null);
    expect(last).toEqual({ beat: null, dark: 0, squeeze: 0 });
  });

  it('holds its breath while somebody is talking, and goes on after', () => {
    const { heart, last } = chase(1);
    let beats = 0;
    let now = last;
    for (let at = 0; at < 5000; at += FRAME_MS) {
      now = heart.advance(FRAME_MS, 1, false, true);
      if (now.beat !== null) beats += 1;
    }
    expect(beats).toBe(0);
    expect(now.squeeze).toBe(0);
    expect(now.dark).toBeGreaterThan(0.5);
    for (let at = 0; at < 1000 && beats === 0; at += FRAME_MS) beats += heart.advance(FRAME_MS, 1).beat === null ? 0 : 1;
    expect(beats).toBe(1);
  });

  it('holds still for a player who asked for less motion, and is still heard', () => {
    const heart = new Heart();
    const seen = new Set<number>();
    let beats = 0;
    for (let at = 0; at < 6000; at += FRAME_MS) {
      const now = heart.advance(FRAME_MS, 2, true);
      expect(now.squeeze).toBe(0);
      if (now.beat !== null) beats += 1;
      if (at > 1500) seen.add(now.dark);
    }
    expect(seen.size).toBe(1);
    expect(beats).toBeGreaterThan(5);
  });

  it('keeps its pace at a slow frame', () => {
    expect(Math.abs(chase(1, false, 100).beats.length - chase(1).beats.length)).toBeLessThanOrEqual(1);
  });
});

describe('the dark at the edge', () => {
  it('leaves the middle of the screen clear and is darkest in the corners', () => {
    const [width, height] = [480, 270];
    for (let y = height * 0.3; y < height * 0.7; y += 1) {
      for (let x = width * 0.3; x < width * 0.7; x += 1) {
        expect(darkAt(Math.floor(x), Math.floor(y), width, height)).toBe(0);
      }
    }
    const corner = darkAt(0, 0, width, height);
    expect(corner).toBeGreaterThan(darkAt(width / 2, 2, width, height));
    // The map is still there under it.
    expect(corner).toBeLessThan(215);
  });
});
