import { describe, expect, it } from 'vitest';
import { ARRIVAL_SETTLE_MS, ARRIVAL_MS, TOUCH_DOWN_MS, arrivalPose } from '../world/raidArrival';
import { LANDING_DROP_MS, PARTNER_DUST_MS, landingDrop, partnerDustAt } from './landingDrop';

const everyMs = (ms: number): number[] => Array.from({ length: ms }, (_, at) => at);

describe('the view dropping with a landing', () => {
  it('goes down first, comes up past its place and settles on it', () => {
    const drops = everyMs(LANDING_DROP_MS).map(landingDrop);
    const lowest = drops.indexOf(Math.max(...drops));
    const highest = drops.indexOf(Math.min(...drops));
    expect(Math.max(...drops)).toBeGreaterThanOrEqual(4);
    expect(Math.min(...drops)).toBeLessThan(0);
    expect(lowest).toBeLessThan(highest);
    expect(landingDrop(LANDING_DROP_MS)).toBe(0);
    expect(landingDrop(-1)).toBe(0);
  });

  it('is only ever whole pixels', () => {
    for (const ms of everyMs(LANDING_DROP_MS)) {
      expect(Number.isInteger(landingDrop(ms))).toBe(true);
    }
  });

  it('is over before the raid is the player\'s, so it costs them nothing', () => {
    expect(LANDING_DROP_MS).toBeLessThanOrEqual(ARRIVAL_SETTLE_MS);
  });
});

describe('the partner\'s own dust', () => {
  it('spreads from where it came down, and is gone inside the landing', () => {
    const reach = (ms: number): number => Math.max(...partnerDustAt(ms).map((puff) => Math.abs(puff.x)));
    expect(reach(150)).toBeGreaterThan(reach(20));
    expect(partnerDustAt(-1)).toEqual([]);
    expect(partnerDustAt(PARTNER_DUST_MS)).toEqual([]);
    const down = everyMs(ARRIVAL_MS).find((ms) => arrivalPose(ms).partnerLanded)!;
    expect(down).toBeGreaterThan(TOUCH_DOWN_MS);
    // What is left of it as the landing ends is a last wisp, never a full puff.
    expect(partnerDustAt(ARRIVAL_MS - down).every((puff) => puff.size === 1)).toBe(true);
  });
});
