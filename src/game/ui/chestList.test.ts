import { describe, expect, it } from 'vitest';
import { CHEST_MORE_STRIP, CHEST_TILE_HEIGHT, chestListRows, planChestList } from './chestList';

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

describe("YOUR TEAM's chest list is one height whoever is going (the captain, 29 Nov 2026)", () => {
  it('plans its rows for everybody who could be in it, not for who is in it now', () => {
    // Six kept: five could be in the chest. One going or all six, one row is planned.
    expect(chestListRows(5, 5, 10)).toEqual({ needed: 1, filled: 1 });
    expect(chestListRows(0, 5, 10)).toEqual({ needed: 1, filled: 0 });
    // Twenty-four kept at ten across: three rows planned, whether eighteen or twenty-three are in it.
    expect(chestListRows(18, 23, 10).needed).toBe(chestListRows(23, 23, 10).needed);
    // A FIND that hides tiles never shrinks it either.
    expect(chestListRows(2, 23, 10)).toEqual({ needed: 3, filled: 1 });
  });

  it('so an empty chest keeps the room of a full one', () => {
    const empty = planChestList(136, chestListRows(0, 5, 10).needed, 2);
    const full = planChestList(136, chestListRows(5, 5, 10).needed, 2);
    expect(empty).toEqual(full);
    expect(empty.height).toBe(CHEST_TILE_HEIGHT);
  });

  it('never plans fewer rows than are shown, nor counts no columns as none', () => {
    expect(chestListRows(7, 0, 0)).toEqual({ needed: 7, filled: 7 });
  });
});
