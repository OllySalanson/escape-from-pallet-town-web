import { describe, expect, it } from 'vitest';
import {
  BELL_CAT_GOES_AT_MS,
  BELL_FALLS_AT_MS,
  BELL_GOES_AT_MS,
  BELL_LANDS_AT_MS,
  BELL_NEEDS_MS,
  BELL_RINGS_FOR_MS,
  BELL_SAYS,
  BELL_SAYS_FOR_MS,
  CAT_GETS_OFF_AT_MS,
  CAT_LOOKS_FOR_IT_AT_MS,
  HOOKED_AT_MS,
  SORRY_AT_MS,
  bellFalling,
  bellGoing,
  bellShadow,
  bellStarFor,
  middleOf,
  netHops,
  ringing,
  ropeFrom,
  timeToNearlyWin,
} from './planetBell';
import { AWAY_MS, CAT_STEP_MS, LETS_GO_AT_MS, STAR_MS, WORDS_AT_MS } from './planetLaunch';
import { NET_LIFTS_AT_MS } from './planetNet';
import { LEAVING_ORBIT } from './planetSightings';

const GROUND = middleOf({ x: 20, y: 30 });
const STAR = { x: 210, y: 260 };
const every = (from: number, to: number): number[] => Array.from({ length: Math.ceil((to - from) / 10) }, (_each, at) => from + at * 10);

describe('the bell TEAM PLANET very nearly get (mission 11, 22 Dec 2026)', () => {
  it('goes the way of things in a net: over it, up after them, a star of its own, and nothing left there', () => {
    expect(netHops(NET_LIFTS_AT_MS, STAR, GROUND)).toEqual(STAR);
    expect(netHops(HOOKED_AT_MS, STAR, GROUND)).toBeUndefined();
    expect(bellGoing(HOOKED_AT_MS - 1, GROUND, STAR)).toBeUndefined();
    expect(bellGoing(HOOKED_AT_MS, GROUND, STAR)).toEqual({ ...GROUND, as: 'bagged', turn: 0 });
    // It is still on the ground when they are let go of, and he has the rope.
    expect(BELL_GOES_AT_MS).toBeGreaterThan(LETS_GO_AT_MS);
    expect(bellGoing(LETS_GO_AT_MS, GROUND, STAR)).toMatchObject(GROUND);
    expect(bellGoing(BELL_GOES_AT_MS + AWAY_MS - 1, GROUND, STAR)).toMatchObject({ as: 'tiny' });
    expect(bellGoing(BELL_GOES_AT_MS + AWAY_MS, GROUND, STAR)).toBeUndefined();
    expect(bellStarFor(BELL_GOES_AT_MS + AWAY_MS)).toBe(0);
  });

  it('is really gone for a moment, and then he says sorry, and it is back where it was', () => {
    // Out as a star, and her words read, before anybody says sorry.
    expect(BELL_SAYS).not.toBe(LEAVING_ORBIT);
    expect(SORRY_AT_MS).toBeGreaterThan(BELL_GOES_AT_MS + AWAY_MS + STAR_MS);
    expect(SORRY_AT_MS).toBeGreaterThan(WORDS_AT_MS + BELL_SAYS_FOR_MS);
    expect(BELL_FALLS_AT_MS).toBeGreaterThan(SORRY_AT_MS);
    expect(bellFalling(BELL_FALLS_AT_MS, STAR, GROUND)).toMatchObject({ ...STAR, as: 'tiny' });
    const last = bellFalling(BELL_LANDS_AT_MS - 1, STAR, GROUND)!;
    expect(last.as).toBe('bell');
    expect(Math.abs(last.x - GROUND.x) + Math.abs(last.y - GROUND.y)).toBeLessThan(4);
    expect(bellFalling(BELL_LANDS_AT_MS, STAR, GROUND)).toBeUndefined();
    // Nobody waits for it long: it is theirs for under three seconds.
    expect(BELL_LANDS_AT_MS - BELL_GOES_AT_MS).toBeLessThan(3000);
    expect(BELL_LANDS_AT_MS).toBeLessThan(4600);
  });

  it('never leaves the ground for a player who is short of time or being chased', () => {
    expect(timeToNearlyWin(BELL_NEEDS_MS, false)).toBe(true);
    expect(timeToNearlyWin(BELL_NEEDS_MS - 1, false)).toBe(false);
    expect(timeToNearlyWin(0, false)).toBe(false);
    expect(timeToNearlyWin(300_000, true)).toBe(false);
    // Whoever does wait for it still has most of that left to get out in.
    expect(BELL_NEEDS_MS - BELL_LANDS_AT_MS).toBeGreaterThan(25_000);
  });

  it('has MEOWTH on the spot and off it again before it lands', () => {
    expect(CAT_LOOKS_FOR_IT_AT_MS).toBeGreaterThan(BELL_GOES_AT_MS + AWAY_MS);
    expect(CAT_LOOKS_FOR_IT_AT_MS + CAT_STEP_MS).toBeLessThan(CAT_GETS_OFF_AT_MS);
    expect(bellShadow(CAT_GETS_OFF_AT_MS)).toBeGreaterThan(0);
    expect(CAT_GETS_OFF_AT_MS + CAT_STEP_MS).toBeLessThan(BELL_LANDS_AT_MS);
    expect(BELL_CAT_GOES_AT_MS).toBeGreaterThan(BELL_LANDS_AT_MS + BELL_RINGS_FOR_MS);
  });

  it('rings, and is still again', () => {
    expect(ringing(BELL_LANDS_AT_MS - 1)).toBeUndefined();
    expect(ringing(BELL_LANDS_AT_MS)?.swung).toBe(1);
    expect(ringing(BELL_LANDS_AT_MS + BELL_RINGS_FOR_MS - 1)?.swung).toBe(0);
    expect(ringing(BELL_LANDS_AT_MS + BELL_RINGS_FOR_MS)).toBeUndefined();
  });

  it('is never drawn at half a pixel, rope and all', () => {
    const whole = every(0, BELL_LANDS_AT_MS + 100).flatMap((ms) => [netHops(ms, STAR, GROUND), bellGoing(ms, GROUND, STAR), bellFalling(ms, STAR, GROUND)]).flatMap((at) => (at ? [at.x, at.y] : []));
    expect(whole.length).toBeGreaterThan(300);
    expect(whole.every(Number.isInteger)).toBe(true);
    for (const tight of [true, false]) {
      const rope = ropeFrom({ x: 200, y: 180 }, GROUND, tight);
      expect(rope.at(0)).toEqual({ x: 200, y: 180 });
      expect(rope.at(-1)).toEqual(GROUND);
      expect(rope.flatMap(({ x, y }) => [x, y]).every(Number.isInteger)).toBe(true);
    }
  });
});
