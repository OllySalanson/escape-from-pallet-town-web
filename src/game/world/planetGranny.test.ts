import { describe, expect, it } from 'vitest';
import { APPROACH_ALERT_MS } from './cutscenes';
import { CAUGHT_AT_MS, COMES_IN_TWO_MS, DRESS_FALLS_MS, GRANNY_NAME, GRANNY_SAYS, dressAt, dressFalling, grannyStands, shuffle } from './planetGranny';
import { CAT_LOOKS_AT_MS, DRESSED_CAT_GOES_AT_MS, DRESS_FALLS_AT_MS, DRESS_LANDS_AT_MS, LAUNCHED_MS } from './planetLaunch';

describe("TEAM PLANET as one old lady with four feet (Olly, 22 Dec 2026: 'start implementing Team Planet')", () => {
  it('says she is an old lady, and nothing of who is in her', () => {
    expect(GRANNY_SAYS).toBe(`${GRANNY_NAME}: "I am ONE old lady, dear!"`);
    expect(GRANNY_SAYS).not.toMatch(/VENUS|PLUTO|PLANET/);
  });

  it('is never on the same feet for long', () => {
    const feet = Array.from({ length: 100 }, (_each, at) => shuffle(at * 50));
    expect(new Set(feet)).toEqual(new Set([0, 1]));
    expect(feet.join('')).not.toMatch(/0{14}|1{16}/);
  });

  it('comes in two before the pair of them set off, and the dress is out of sight before anybody reads', () => {
    expect(COMES_IN_TWO_MS).toBeLessThan(APPROACH_ALERT_MS);
    expect(dressAt(COMES_IN_TWO_MS - 1)).toBeUndefined();
    expect(dressAt(COMES_IN_TWO_MS)).toMatchObject({ x: 0 });
    expect(dressAt(COMES_IN_TWO_MS + 600)!.y).toBeLessThan(-380);
    expect(dressAt(COMES_IN_TWO_MS + 700)).toBeUndefined();
    // Run for, it goes over to MEOWTH, up and down again.
    const cat = { x: -40, y: 16 };
    expect(dressAt((COMES_IN_TWO_MS + CAUGHT_AT_MS) / 2, cat)!.y).toBeLessThan(-10);
    expect(dressAt(CAUGHT_AT_MS - 1, cat)!.x).toBeLessThan(-38);
    expect(dressAt(CAUGHT_AT_MS, cat)).toBeUndefined();
  });

  it('comes down again on MEOWTH once they are stars, side to side and never through the ground', () => {
    const fall = Array.from({ length: DRESS_FALLS_MS / 10 + 1 }, (_each, at) => dressFalling(at * 10, 200));
    expect(fall[0]).toEqual({ x: 0, y: -200, landed: false });
    expect(fall.at(-1)).toMatchObject({ landed: true });
    expect(fall.every(({ y }, at) => y <= 0 && (at === 0 || y >= fall[at - 1].y))).toBe(true);
    expect(Math.min(...fall.map(({ x }) => x))).toBeLessThan(-5);
    expect(Math.max(...fall.map(({ x }) => x))).toBeGreaterThan(5);
    expect(DRESS_FALLS_AT_MS).toBeGreaterThan(LAUNCHED_MS - 700);
    expect(CAT_LOOKS_AT_MS).toBeLessThan(DRESS_LANDS_AT_MS);
    expect(DRESSED_CAT_GOES_AT_MS - DRESS_LANDS_AT_MS).toBeGreaterThanOrEqual(900);
  });

  it('is drawn over the two tiles they stand on, hers the end that comes at the player', () => {
    expect(grannyStands([{ x: 5, y: 8 }, { x: 4, y: 8 }])).toEqual({ x: 80, y: 144, turned: true });
    expect(grannyStands([{ x: 4, y: 8 }, { x: 5, y: 8 }])).toEqual({ x: 80, y: 144, turned: false });
  });
});
