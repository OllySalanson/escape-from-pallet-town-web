import { describe, expect, it } from 'vitest';
import {
  AWAY_MS,
  CAT_GOES_AT_MS,
  CAT_LOOKS_AT_MS,
  LAUNCHED_MS,
  LETS_GO_AT_MS,
  HIS_STAR,
  STAR_MS,
  WOBBLE_MS,
  WORDS_AT_MS,
  flungAt,
  ringDots,
  starFor,
  starPoints,
  starSeat,
  trailBehind,
  wordsUnder,
  type Flung,
  type Spot,
} from './planetLaunch';
import { TILE_SIZE } from '../worldMap';

const STAR: Spot = { x: 60, y: -110 };
/** Side by side, and one behind the other: the two ways a pair is ever stood. */
const STOOD: readonly (readonly [Spot, Spot])[] = [
  [{ x: 8, y: 0 }, { x: -8, y: 0 }],
  [{ x: 0, y: -8 }, { x: 0, y: 8 }],
];
const FRAME = 1000 / 60;
const watch = (who: 0 | 1, from: Spot): { readonly ms: number; readonly at: Flung }[] => {
  const seen: { ms: number; at: Flung }[] = [];
  for (let ms = 0; ms < LAUNCHED_MS; ms += FRAME) {
    const at = flungAt(ms, who, from, STAR);
    if (at) seen.push({ ms, at });
  }
  return seen;
};

describe('TEAM PLANET, beaten, leaving orbit (Olly, 22 Dec 2026)', () => {
  it('wobbles, goes round, is let go of and is a star, in that order and in under three and a half seconds', () => {
    for (const stood of STOOD) {
      for (const who of [0, 1] as const) {
        const order = watch(who, stood[who]).map(({ at }) => at.as);
        expect(order.filter((as, at) => as !== order[at - 1])).toEqual(['standing', 'near', 'close', 'closest', 'close', 'near', 'further', 'far', 'star']);
      }
    }
    expect(LAUNCHED_MS).toBeLessThan(3500);
  });

  it('never jumps: every frame is a step on from the last, off the ground and on to the ring from wherever they stood', () => {
    for (const stood of STOOD) {
      for (const who of [0, 1] as const) {
        const seen = watch(who, stood[who]);
        for (let at = 1; at < seen.length; at += 1) {
          const [was, is] = [seen[at - 1].at, seen[at].at];
          expect(Math.hypot(is.x - was.x, is.y - was.y), `${who} at ${Math.round(seen[at].ms)}ms`).toBeLessThan(TILE_SIZE * 1.25);
        }
      }
    }
  });

  it('is only ever on a whole pixel and a quarter turn', () => {
    for (const { at } of [...watch(0, STOOD[0][0]), ...watch(1, STOOD[1][1])]) {
      expect(Number.isInteger(at.x) && Number.isInteger(at.y)).toBe(true);
      expect([0, 1, 2, 3]).toContain(at.turn);
    }
  });

  it('goes faster the longer it goes round', () => {
    const moved = (from: number): number => {
      let far = 0;
      for (let ms = from; ms < from + 200; ms += FRAME) {
        const [was, is] = [flungAt(ms, 0, STOOD[0][0], STAR)!, flungAt(ms + FRAME, 0, STOOD[0][0], STAR)!];
        far += Math.hypot(is.x - was.x, is.y - was.y);
      }
      return far;
    };
    expect(moved(LETS_GO_AT_MS - 220)).toBeGreaterThan(3 * moved(WOBBLE_MS + 250));
  });

  it('ends as a star each, side by side, that opens and is gone', () => {
    const her = flungAt(LETS_GO_AT_MS + AWAY_MS + 10, 0, STOOD[0][0], STAR)!;
    expect(her).toMatchObject({ ...STAR, as: 'star' });
    const points = Array.from({ length: 24 }, (_each, at) => starPoints((at / 24) * STAR_MS));
    expect(Math.max(...points)).toBeGreaterThanOrEqual(10);
    expect(starPoints(STAR_MS)).toBe(0);
    expect(starFor(LAUNCHED_MS, 1)).toBe(STAR_MS);
    expect(flungAt(LAUNCHED_MS, 1, STOOD[0][1], STAR)).toBeUndefined();
  });

  it('draws their ring only while they are on it, and breaks it up as it lets go', () => {
    expect(ringDots(WOBBLE_MS)).toEqual([]);
    const whole = ringDots(LETS_GO_AT_MS - 50).length;
    expect(ringDots(LETS_GO_AT_MS + 60).length).toBeLessThan(whole);
    expect(ringDots(LETS_GO_AT_MS + 400)).toEqual([]);
  });

  it('is heard from the stars they went out as, and never from where the player is stood', () => {
    expect(flungAt(WORDS_AT_MS, 0, STOOD[0][0], STAR)).toMatchObject({ ...STAR, as: 'star' });
    const words = wordsUnder(STAR);
    // Under both of the stars, however long their points are, and between the two of them.
    expect(words.y).toBeGreaterThan(STAR.y + HIS_STAR.y + 11);
    expect(words.x).toBeGreaterThan(STAR.x);
    expect(words.x).toBeLessThan(STAR.x + HIS_STAR.x);
  });

  it('leaves gold from their ring to their star, thickest at them, and none before or long after', () => {
    for (const who of [0, 1] as const) {
      expect(trailBehind(LETS_GO_AT_MS, who, STOOD[0][who], STAR)).toEqual([]);
      const midway = trailBehind(LETS_GO_AT_MS + 400, who, STOOD[0][who], STAR);
      expect(midway.length).toBeGreaterThan(10);
      expect(midway.at(-1)!.wide).toBeGreaterThan(midway[0].wide);
      expect(trailBehind(LAUNCHED_MS, who, STOOD[0][who], STAR)).toEqual([]);
    }
  });

  it('has MEOWTH look at the player once they are out of sight, and only then go', () => {
    expect(CAT_LOOKS_AT_MS).toBeGreaterThan(LETS_GO_AT_MS + AWAY_MS);
    expect(CAT_GOES_AT_MS).toBeGreaterThan(CAT_LOOKS_AT_MS + 500);
  });

  it('goes out on the screen, over on the other side of it from where they stood', () => {
    for (const view of [{ left: 100, right: 500, top: 200, bottom: 440 }, { left: 0, right: 190, top: 0, bottom: 420 }]) {
      const middle = { x: Math.floor((view.left + view.right) / 32), y: Math.floor((view.top + view.bottom) / 32) };
      for (const from of [{ ...middle, x: middle.x - 3 }, { ...middle, x: middle.x + 3 }]) {
        const star = starSeat(from, view);
        expect(star.x).toBeGreaterThan(view.left + 12);
        expect(star.x + HIS_STAR.x).toBeLessThan(view.right - 12);
        expect(star.y).toBeGreaterThan(view.top + 12);
        expect(star.y).toBeLessThan(from.y * 16);
      }
    }
  });
});
