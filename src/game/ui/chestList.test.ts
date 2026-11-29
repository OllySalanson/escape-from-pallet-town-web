import { describe, expect, it } from 'vitest';
import { CHEST_MORE_STRIP, CHEST_TILE_HEIGHT, planChestList } from './chestList';

describe("YOUR TEAM's chest list is whole rows (the cynic's menu teardown, row 4)", () => {
  it('shows a list that fits whole, with no band for a strip', () => {
    expect(planChestList(200, 2)).toEqual({ rows: 2, overflows: false, height: 2 * CHEST_TILE_HEIGHT });
  });

  it('gives the strip a band of its own under the last whole row, so it covers no tile', () => {
    // 1280x800: room for two rows and the strip; the fixed 62 it replaced cut the one row it showed.
    const plan = planChestList(136, 3);
    expect(plan).toEqual({ rows: 2, overflows: true, height: 2 * CHEST_TILE_HEIGHT + CHEST_MORE_STRIP });
    expect(plan.height).toBeLessThanOrEqual(136);
  });

  it('never takes more than it is allowed from the stage, nor shows fewer than one row', () => {
    expect(planChestList(400, 5, 2).rows).toBe(2);
    expect(planChestList(20, 5).rows).toBe(1);
  });

  it('never leaves a band for one row it could have shown instead', () => {
    // Three rows in room for three: no strip, nothing below.
    expect(planChestList(3 * CHEST_TILE_HEIGHT, 3)).toMatchObject({ rows: 3, overflows: false });
  });
});
