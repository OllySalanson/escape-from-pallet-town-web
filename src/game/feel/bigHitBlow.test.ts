import { describe, expect, it } from 'vitest';
import { BIG_HIT_BLOW, BLOW_STRENGTHS, KNOCK_MS, SHOVED, blowOn, hurtRed, knockShare, lungeShare, starFrame, starInkAt } from './bigHitBlow';

const LANDS = 420;
const HOME = 140;

describe('a big blow', () => {
  it('is on', () => {
    expect(BIG_HIT_BLOW).toBe(true);
  });

  it.each(BLOW_STRENGTHS)('draws back, is all the way out as it lands, and comes home', (blow) => {
    const at = (ms: number) => lungeShare(ms, LANDS, HOME, blow);
    expect(at(0)).toBe(0);
    expect(at(250) * blow.lungePx).toBeCloseTo(-blow.backPx, 5);
    // A frame either side of the blow, so the stop finds it there whatever the frames.
    for (let ms = LANDS - 16; ms <= LANDS + 16; ms += 1) {
      expect(at(ms)).toBe(1);
    }
    expect(at(LANDS + HOME)).toBe(0);
  });

  it.each(BLOW_STRENGTHS)('is over in under a quarter of a second from landing', (blow) => {
    expect(blow.holdMs + KNOCK_MS).toBeLessThan(250);
    expect(blowOn('player', blow).holdMs).toBe(blow.holdMs);
  });

  it('throws its target out at once and lets it home gently, never past its spot', () => {
    expect(knockShare(0)).toBe(SHOVED);
    expect(knockShare(0.25)).toBe(1);
    expect(knockShare(1)).toBe(0);
    for (let through = 0.3; through < 1; through += 0.05) {
      expect(knockShare(through)).toBeLessThan(knockShare(through - 0.05));
      expect(knockShare(through)).toBeGreaterThanOrEqual(0);
    }
  });

  it.each(BLOW_STRENGTHS)('is worse to be hit by than to land', (blow) => {
    const taken = blowOn('player', blow);
    expect(taken.knockPx).toBeGreaterThan(blow.knockPx);
    expect(taken.starPx).toBeGreaterThan(blow.starPx);
    expect(taken.shake.strength).toBeGreaterThan(blow.shake.strength);
    expect(blowOn('enemy', blow)).toBe(blow);
    expect(hurtRed(0)).toBeGreaterThan(0.3);
    expect(hurtRed(KNOCK_MS)).toBe(0);
  });
});

describe('the star it lands in', () => {
  it('is whole while the picture is stopped, bursts open, and is gone with the knock', () => {
    expect(starFrame(0)).toBe(0);
    expect(starFrame(30)).toBe(1);
    expect(starFrame(80)).toBe(2);
    expect(starFrame(KNOCK_MS)).toBeNull();
    expect(starInkAt(0, 0, 0, 18)).toBe('heart');
    expect(starInkAt(0, 0, 1, 18)).toBeNull();
  });

  it('has a dark line round all of it', () => {
    const radius = 18;
    for (let y = -radius - 1; y <= radius + 1; y += 1) {
      for (let x = -radius - 1; x <= radius + 1; x += 1) {
        const ink = starInkAt(x, y, 0, radius);
        if (ink !== null && ink !== 'line') {
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            expect(starInkAt(x + dx, y + dy, 0, radius)).not.toBeNull();
          }
        }
      }
    }
  });
});
