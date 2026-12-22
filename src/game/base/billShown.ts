import type { BillGood } from '../hub/billTalk';
import { TRADER_BARTERS, TRADER_BERTH_PRICE, TRADER_STOCK, moneyHeld, type TraderCounter, type TraderStack } from '../hub/trader';
import { formatMoney, getItemById } from '../items';
import { whatItDoes } from '../ui/bagView';
import { fireRedCaps } from '../ui/fireRedCaps';
import { goodIcon, goodName, goodsOnShow } from './billGoods';

/**
 * What stands on BILL'S counter (`base/billCounterArt.ts` is the room,
 * `ui/billCounterScreen.ts` what stands in it, `scenes/BillScene.ts` what
 * answers a press): each thing he has out, what he wants for it and how much of
 * that there is, and the one press there is for it. What he has out is
 * `billGoods.ts`'s to say, and what he deals in `hub/trader.ts`'s. Phaser-free.
 */

export interface PartAsked {
  readonly itemId: string;
  readonly quantity: number;
  /** How many of them there are, and never more than he asks. */
  readonly held: number;
}

export interface GoodShown {
  readonly id: string;
  readonly good: BillGood;
  readonly icon: string;
  /** In capitals, as every name is. */
  readonly name: string;
  /** What it does for them, in one line. */
  readonly does: string;
  /** What it costs, for one sold for money. */
  readonly price?: number;
  /** What he takes for one that is not. */
  readonly parts: readonly PartAsked[];
  /** How much of what he wants there is, 0 to 1. */
  readonly share: number;
  /** What goes into the bag for it: nothing for a shelf, which is put up in RESCUE. */
  readonly gives?: TraderStack;
}

export interface BillShown {
  readonly money: number;
  readonly goods: readonly GoodShown[];
}

const BERTH = 'berth';

/** What a good is called on the page. */
export const goodId = (good: BillGood): string => (good.kind === 'stock' ? good.itemId : good.kind === 'barter' ? good.barterId : BERTH);

export function billShown(counter: TraderCounter): BillShown {
  const money = moneyHeld(counter.stash);
  const goods = goodsOnShow(counter).map((good): GoodShown => {
    const common = { id: goodId(good), good, icon: goodIcon(good) };
    if (good.kind === 'berth') {
      return {
        ...common,
        name: 'RESCUE SHELF',
        does: 'Two more safe squares in RESCUE, for one raid.',
        price: TRADER_BERTH_PRICE,
        parts: [],
        share: Math.min(1, money / TRADER_BERTH_PRICE),
      };
    }
    const deal = good.kind === 'barter' ? TRADER_BARTERS.find(({ id }) => id === good.barterId) : undefined;
    const stocked = good.kind === 'stock' ? TRADER_STOCK.find(({ itemId }) => itemId === good.itemId) : undefined;
    const gives = deal?.gives ?? (stocked ? { itemId: stocked.itemId, quantity: 1 } : undefined);
    const item = gives && getItemById(gives.itemId);
    const price = stocked?.price;
    const parts = (deal?.takes ?? []).map(({ itemId, quantity }) => ({ itemId, quantity, held: Math.min(quantity, counter.stash.itemCount(itemId)) }));
    const asked = parts.reduce((sum, { quantity }) => sum + quantity, 0);
    return {
      ...common,
      name: fireRedCaps(goodName(good)),
      does: item ? whatItDoes(item) : '',
      ...(price === undefined ? {} : { price }),
      parts,
      share: price === undefined ? parts.reduce((sum, { held }) => sum + held, 0) / Math.max(1, asked) : Math.min(1, money / price),
      gives,
    };
  });
  return { money, goods };
}

export interface GoodPress {
  /** What the big button says. */
  readonly word: string;
  /** He holds it out over the bag; it is paid for and he lets go; or nothing, short of what he wants. */
  readonly does: 'hold-out' | 'pay' | null;
}

/** The one press there is for a good, over his head or held out over the bag. */
export function goodPress({ share, price }: GoodShown, heldOut: boolean): GoodPress {
  const [ask, pay] = price === undefined ? ['Trade', 'Hand over'] : ['Buy', `Pay ${formatMoney(price)}`];
  return share < 1 ? { word: ask, does: null } : heldOut ? { word: pay, does: 'pay' } : { word: ask, does: 'hold-out' };
}
