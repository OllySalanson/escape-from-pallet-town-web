import { describe, expect, it } from 'vitest';
import { MOVE_ART } from './moveArt';
import { GOES_IN_MS, HABIT_MS, OPENS_MS, SHUT, ballLater, standsAt, waitingAt, type BallOnTheRail } from './partnerWaits';

const THREE = Object.keys(HABIT_MS);
const open = (ms: number): BallOnTheRail => ({ out: 1, ms: OPENS_MS + ms });

describe('a ball on the rail', () => {
  it('is open well inside the time it takes to press, and shut again before the next step ends', () => {
    let ball = SHUT;
    for (let ms = 0; ms <= OPENS_MS; ms += 20) ball = ballLater(ball, true, 20);
    expect(ball.out).toBe(1);
    for (let ms = 0; ms <= GOES_IN_MS; ms += 20) ball = ballLater(ball, false, 20);
    expect(ball).toEqual(SHUT);
    expect(OPENS_MS).toBeLessThanOrEqual(250);
    expect(GOES_IN_MS).toBeLessThan(150);
  });

  it('opens again from wherever it had got to, for somebody who turns straight back', () => {
    const shutting = ballLater(open(900), false, 60);
    expect(shutting.out).toBeGreaterThan(0);
    expect(ballLater(shutting, true, 16).out).toBeGreaterThan(shutting.out);
  });

  it('opens and shuts at once with less motion, and whoever is in it holds still', () => {
    const ball = ballLater(SHUT, true, 16, true);
    expect(ball.out).toBe(1);
    expect(ballLater(ball, false, 16, true)).toEqual(SHUT);
    for (const who of THREE) {
      expect(waitingAt(who, ballLater(ball, true, 5000, true), true, true)).toEqual({ size: 1, wide: 1, tall: 1, x: 0, up: 0, lit: false, bits: [] });
    }
  });
});

describe.each(THREE)('%s stood on the rail', (who) => {
  it('is nobody while its ball is shut, white as it comes, and then itself', () => {
    expect(waitingAt(who, SHUT, true)).toBeNull();
    expect(waitingAt(who, { out: 0.2, ms: 40 }, true)).toMatchObject({ lit: true });
    expect(waitingAt(who, open(0), true)).toMatchObject({ size: 1, lit: false });
    // White all the way back in.
    expect(waitingAt(who, { out: 0.9, ms: 5000 }, false)).toMatchObject({ lit: true, bits: [] });
  });

  it('does its one small thing over and over, in whole pixels, with pictures that are drawn', () => {
    const cycle = Array.from({ length: HABIT_MS[who] / 20 }, (_each, step) => waitingAt(who, open(step * 20), true)!);
    expect(waitingAt(who, open(HABIT_MS[who] + 400), true)).toEqual(waitingAt(who, open(400), true));
    for (const { x, up, wide, tall, bits } of cycle) {
      expect([x, up].every(Number.isInteger)).toBe(true);
      expect(up).toBeGreaterThanOrEqual(0);
      expect(Math.max(Math.abs(wide - 1), Math.abs(tall - 1))).toBeLessThanOrEqual(0.21);
      for (const bit of bits) {
        expect(MOVE_ART[bit.art][bit.frame]).toBeDefined();
        expect(Number.isInteger(bit.x) && Number.isInteger(bit.y)).toBe(true);
        expect(Math.abs(bit.x)).toBeLessThanOrEqual(40);
        expect(Math.abs(bit.y)).toBeLessThanOrEqual(48);
      }
    }
    // Somebody who stops for a second sees it begin, and it ends as it began: stood there.
    expect(cycle.slice(0, 50).some(({ x, up, bits }) => x !== 0 || up > 0 || bits.some(({ art }) => art !== 'flame'))).toBe(true);
    expect(cycle.at(-1)).toMatchObject({ x: 0, up: 0, wide: 1, tall: 1 });
  });
});

it('they stand at a whole size, as big as the hall has room for', () => {
  // The hall's own stage less the box along its foot: a laptop's, a tall phone's, the smallest phone's.
  expect(standsAt(402, 168)).toBe(2);
  expect(standsAt(412, 408)).toBe(3);
  expect(standsAt(375, 213)).toBe(2);
});

it('no two of them do the same thing', () => {
  const arts = THREE.map((who) => new Set(Array.from({ length: HABIT_MS[who] / 20 }, (_each, step) => waitingAt(who, open(step * 20), true)!.bits.map(({ art }) => art)).flat()));
  for (const [index, mine] of arts.entries()) {
    expect(mine.size).toBeGreaterThan(0);
    expect(arts.some((others, other) => other !== index && [...mine].some((art) => others.has(art)))).toBe(false);
  }
});
