import { GOOD, HELD, OVER_THE_BAG, OVERHEAD, type BillCounter } from '../base/billCounterArt';
import { goodPress, type BillShown, type GoodShown } from '../base/billShown';
import { CURRENCY_ITEM_ID, formatMoney } from '../items';
import { BILL_POSES } from './billAtWork';
import { iconMarkup, itemIcon } from './icons';
import { boxAt, kitFoot, kitRoomScreen, kitSaid } from './kitRoomView';
import { escapeAttribute } from './pixelUi';
import type { NearPicture } from './rescueScreen';
import { partTag } from './partTag';

/**
 * BILL'S counter as it is laid over its painted room
 * (`base/billCounterArt.ts`): his goods on it with their prices, him behind it
 * with the one the cursor is on over his head or held out over the bag, what a
 * trade takes lying against its edge, and along the foot what the thing does
 * with the one press for it. The words and the shapes only, so they are tested
 * without a browser; `scenes/BillScene.ts` answers a press.
 */

export interface BillCounterScreen {
  readonly room: BillCounter;
  readonly shown: BillShown;
  /** Played by finger: nothing is said of keys. */
  readonly touch: boolean;
  /** BILL behind his counter, his two poses side by side (`ui/billAtWork.ts`). */
  readonly bill: NearPicture;
}

function goodMarkup({ id, name, icon, price, share }: GoodShown, place: BillCounter['places'][number]): string {
  const spoken = `${name}${price === undefined ? '' : `, ${formatMoney(price)}`}`;
  const tag = price === undefined ? '' : `<span class="price-tag${share < 1 ? ' is-off' : ''}">${formatMoney(price)}</span>`;
  return `<button type="button" class="bill-good" data-good="${escapeAttribute(id)}" aria-label="${escapeAttribute(spoken)}" style="${boxAt(place)};--stands:${place.stands - place.y}"><span class="bill-thing">${iconMarkup(icon, '')}</span>${tag}</button>`;
}

/** The whole screen: his goods, him, and room for what he holds, what he wants for it and what it does. */
export function billCounterScreen({ room, shown, touch, bill }: BillCounterScreen): string {
  const { middle, him, lip, bag } = room;
  const goods = shown.goods.map((good, index) => (room.places[index] ? goodMarkup(good, room.places[index]) : '')).join('');
  const wide = bill.width / BILL_POSES;
  const figure = `<span class="bill-him" style="${boxAt({ x: middle - wide / 2, y: him, width: wide, height: bill.height })}"><img src="${bill.src}" alt="" style="--poses:${BILL_POSES}"></span>`;
  // What he holds is cut off at the near lip of the bag, which is where it goes down behind.
  const size = GOOD * HELD;
  const near = `<div class="bill-near" data-near style="${boxAt({ x: bag.x, y: 0, width: bag.width, height: lip })};--over-his-head:${him + OVERHEAD - size};--over-the-bag:${him + OVER_THE_BAG - size}"></div>`;
  return kitRoomScreen(
    room,
    { title: 'Bill’s Shop', touch, boards: [], aside: moneyWide(shown.money) },
    `<p class="bill-money">${itemIcon(CURRENCY_ITEM_ID)}<b data-money-roll>${formatMoney(shown.money)}</b></p>${figure}${goods}<div class="works-mark" data-mark></div>${near}<div class="works-floor" data-parts style="--y:${room.parts}"></div>`,
  );
}

/** How much of the rail the money takes. */
const moneyWide = (money: number): number => formatMoney(money).length * 6 + 24;

/** What he is holding, at the size it is seen this near. */
export const heldGood = ({ icon }: GoodShown): string => `<span class="bill-held">${iconMarkup(icon, '')}</span>`;

/** What he takes for it, lying against the counter. */
export function partsForIt({ parts }: GoodShown): string {
  return parts.length === 0 ? '' : `<span class="part-tags">${parts.map(({ itemId, quantity, held }) => partTag(itemIcon(itemId), quantity, held)).join('')}</span>`;
}

/** Along the foot: its name, what it does or what has just come of it, and the press for it. */
export function billFoot(good: GoodShown, { heldOut, said, pleased = false, touch }: { readonly heldOut: boolean; readonly said?: string; readonly pleased?: boolean; readonly touch: boolean }): string {
  const { word, does } = goodPress(good, heldOut);
  return kitFoot(
    good.name,
    said === undefined ? escapeAttribute(good.does) : kitSaid(said, pleased),
    [
      { deed: 'act', key: 'ENTER', word, off: does === null, ...(does === null && good.share > 0 ? { filled: good.share } : {}) },
      ...(heldOut ? [{ deed: 'back', key: 'ESC', word: 'Back', quiet: true }] : []),
    ],
    touch,
  );
}

/** How it falls from his hands to behind the near lip of the bag: slowly off them and then faster, a whole game pixel at a time. */
export function letGoSteps({ unit, him, lip }: BillCounter): { readonly frames: { readonly translate: string; readonly easing: string }[]; readonly ms: number } {
  const down = lip - (him + OVER_THE_BAG - GOOD * HELD);
  const steps = 6;
  const frames = Array.from({ length: steps + 1 }, (_, step) => ({ translate: `0 ${Math.round(down * (step / steps) ** 2) * unit}px`, easing: 'steps(1, end)' }));
  return { frames, ms: 190 };
}
