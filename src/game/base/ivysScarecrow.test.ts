import { describe, expect, it } from 'vitest';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { getBaseMapFor } from './baseMap';
import { cloudBankIndex, cloudBankIndexAt } from './harbourCloud';
import { HARBOUR_LIFE } from './harbourLife';
import { IVYS_SCARECROW, IVYS_SCARECROW_BANK } from './ivysScarecrow';

describe("GARDENER IVY's scarecrow, which was TEAM PLANET's", () => {
  it('stands in the hedge at her side, where nobody walks, and is never seen before her cloud has gone', () => {
    const { collision } = getBaseMapFor(DEFAULT_RAID_PROGRESS);
    const ivy = HARBOUR_LIFE.find(({ id }) => id === 'green-gardener')!;
    expect(ivy.position).toEqual({ x: IVYS_SCARECROW.x - 1, y: IVYS_SCARECROW.y });
    for (const across of [0, 1]) {
      expect(collision[IVYS_SCARECROW.y][IVYS_SCARECROW.x + across]).toBe(true);
      // Three tiles high, hat and all.
      for (const up of [0, 1, 2]) {
        expect(cloudBankIndexAt({ x: IVYS_SCARECROW.x + across, y: IVYS_SCARECROW.y - up })).toBe(cloudBankIndex(IVYS_SCARECROW_BANK));
      }
    }
  });
});
