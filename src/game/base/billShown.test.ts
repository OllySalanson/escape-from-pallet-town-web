import { describe, expect, it } from 'vitest';
import { TRADER_CURRENCY_ITEM_ID, type TraderCounter, type TraderProgress } from '../hub/trader';
import { Stash } from '../stash';
import { goodsOnShow } from './billGoods';
import { billShown, goodId, goodPress } from './billShown';

const STRANGER: TraderProgress = { completedContracts: [], standingContractsBanked: 0, defeatedBosses: [], traderMoneySpent: 0, traderBarters: [] };
/** Somebody he deals with in everything. */
const PARTNER: TraderProgress = { ...STRANGER, traderMoneySpent: 1_000_000 };

const CUT = 'barter-hm01';

const counter = (stock: Readonly<Record<string, number>>, more: Partial<TraderCounter> = {}): TraderCounter => {
  const stash = new Stash();
  Object.entries(stock).forEach(([itemId, count]) => stash.addItem(itemId, count));
  return { stash, progress: STRANGER, rationUsed: 0, berthPaid: false, ...more };
};
const press = (stock: Readonly<Record<string, number>>, id: string, heldOut = false, more?: Partial<TraderCounter>) =>
  goodPress(billShown(counter(stock, more)).goods.find((good) => good.id === id)!, heldOut);

describe("what stands on BILL'S counter", () => {
  it('is what is on his shelves, in the same order, and nothing he keeps back', () => {
    const his = counter({ [TRADER_CURRENCY_ITEM_ID]: 500, 'lamp-oil': 1 });
    const { goods, money } = billShown(his);
    expect(goods.map(({ id }) => id)).toEqual(goodsOnShow(his).map(goodId));
    expect(goods.slice(0, 2).map(({ name, price }) => [name, price])).toEqual([['POKé BALL', 90], ['POTION', 120]]);
    expect(goods.map(({ id }) => id)).not.toContain('great-ball');
    expect(money).toBe(500);
  });

  it('says what each does for them in one line', () => {
    const [ball, potion] = billShown(counter({})).goods;
    expect(potion.does).toBe('Restores 20 HP.');
    expect(ball.does.match(/[.!?](\s|$)/g)).toHaveLength(1);
  });
});

describe('the one press for a thing', () => {
  it('asks and then pays, and is never both', () => {
    expect(press({ [TRADER_CURRENCY_ITEM_ID]: 120 }, 'potion')).toEqual({ word: 'Buy', does: 'hold-out' });
    expect(press({ [TRADER_CURRENCY_ITEM_ID]: 120 }, 'potion', true)).toEqual({ word: 'Pay ₽120', does: 'pay' });
  });

  it('is no press at all short of the money, held out or not, and fills as the money comes in', () => {
    expect(press({ [TRADER_CURRENCY_ITEM_ID]: 60 }, 'potion')).toEqual({ word: 'Buy', does: null });
    expect(press({ [TRADER_CURRENCY_ITEM_ID]: 60 }, 'potion', true)).toEqual({ word: 'Buy', does: null });
    expect(billShown(counter({ [TRADER_CURRENCY_ITEM_ID]: 60 })).goods.find(({ id }) => id === 'potion')!.share).toBe(0.5);
  });

  it('hands over what he takes for a trade, once every part of it is there', () => {
    const his = { progress: PARTNER };
    const cut = billShown(counter({ 'linen-roll': 1 }, his)).goods.find(({ id }) => id === CUT)!;
    expect([cut.name, cut.price, cut.share]).toEqual(['HM01 CUT', undefined, 0.5]);
    expect(cut.parts).toEqual([
      { itemId: 'linen-roll', quantity: 1, held: 1 },
      { itemId: 'parts-crate', quantity: 1, held: 0 },
    ]);
    expect(press({ 'linen-roll': 1 }, CUT, true, his)).toEqual({ word: 'Trade', does: null });
    const all = { 'linen-roll': 1, 'parts-crate': 9 };
    expect(press(all, CUT, false, his)).toEqual({ word: 'Trade', does: 'hold-out' });
    expect(press(all, CUT, true, his)).toEqual({ word: 'Hand over', does: 'pay' });
  });
});
