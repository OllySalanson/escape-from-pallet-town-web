import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { withErrandAsked } from '../hub/errands';
import { BANK_MISSIONS } from './bankMissions';
import { CLOUD_BANK_COUNT, cloudBankIndex } from './harbourCloud';
import { besideYouAtTheRail, whoMeetsYouAtTheRail } from './railMeeting';

/** Home with this mission's thing, its piece of the harbour not yet watched waking. */
function homeWith(bank: (typeof BANK_MISSIONS)[number]['bank']) {
  const lifted = cloudBankIndex(bank);
  const errands = BANK_MISSIONS.filter((mission) => cloudBankIndex(mission.bank) <= lifted).reduce<ReturnType<typeof withErrandAsked> | undefined>(
    (records, mission) => withErrandAsked(records, mission.errand.id),
    undefined,
  );
  return { cloudEarned: lifted + 1, cloudLifted: lifted, errands };
}

describe('who is waiting at the rail', () => {
  it("walks the first three missions as they always were, and meets every one after them but the last, whose thing it is", () => {
    const met = BANK_MISSIONS.map(({ bank }) => whoMeetsYouAtTheRail(homeWith(bank))?.bank ?? null);
    const banks = BANK_MISSIONS.map(({ bank }) => bank);
    expect(banks).toHaveLength(CLOUD_BANK_COUNT);
    expect(met.slice(0, 3)).toEqual([null, null, null]);
    expect(met.slice(3, -1)).toEqual(banks.slice(3, -1));
    expect(met.at(-1)).toBeNull();
  });

  it('is nobody home from a raid that brought nothing back', () => {
    expect(whoMeetsYouAtTheRail({ ...homeWith('cove'), cloudEarned: cloudBankIndex('cove') })).toBeNull();
  });

  it('is nobody where the thing has been handed over already, or two pieces are waiting to wake', () => {
    expect(whoMeetsYouAtTheRail({ ...homeWith('cove'), errands: [] })).toBeNull();
    expect(whoMeetsYouAtTheRail({ ...homeWith('cove'), cloudEarned: cloudBankIndex('cove') + 2 })).toBeNull();
  });
});

describe('where they stand', () => {
  const at = { x: 10, y: 10 };
  const but = (...taken: readonly GridPosition[]) => (tile: GridPosition) => !taken.some(({ x, y }) => x === tile.x && y === tile.y);

  it('is beside the player and never between them and the pit', () => {
    for (const [facing, first, pit] of [
      ['up', { x: 11, y: 10 }, { x: 10, y: 9 }],
      ['down', { x: 11, y: 10 }, { x: 10, y: 11 }],
      ['left', { x: 10, y: 11 }, { x: 9, y: 10 }],
      ['right', { x: 10, y: 11 }, { x: 11, y: 10 }],
    ] as const) {
      expect(besideYouAtTheRail(at, facing, but())).toEqual(first);
      const around = [{ x: 11, y: 10 }, { x: 9, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 9 }];
      const onlyThePit = around.filter(({ x, y }) => x !== pit.x || y !== pit.y);
      expect(besideYouAtTheRail(at, facing, but(...onlyThePit))).toBeNull();
    }
  });

  it('is the other side with somebody on the first, and behind them with both sides taken', () => {
    expect(besideYouAtTheRail(at, 'up', but({ x: 11, y: 10 }))).toEqual({ x: 9, y: 10 });
    expect(besideYouAtTheRail(at, 'up', but({ x: 11, y: 10 }, { x: 9, y: 10 }))).toEqual({ x: 10, y: 11 });
  });
});
