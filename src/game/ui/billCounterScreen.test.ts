import { describe, expect, it } from 'vitest';
import { billCounter } from '../base/billCounterArt';
import type { BillShown, GoodShown } from '../base/billShown';
import { billCounterScreen, billFoot, heldGood, letGoSteps, partsForIt } from './billCounterScreen';

const POTION: GoodShown = { id: 'potion', good: { kind: 'stock', itemId: 'potion' }, icon: 'potion', name: 'POTION', does: 'Restores 20 HP.', price: 120, parts: [], share: 1, gives: { itemId: 'potion', quantity: 1 } };
const DEAR: GoodShown = { ...POTION, id: 'super-potion', good: { kind: 'stock', itemId: 'super-potion' }, name: 'SUPER POTION', price: 260, share: 0.5 };
const CLAW: GoodShown = {
  id: 'barter-quick-claw',
  good: { kind: 'barter', barterId: 'barter-quick-claw' },
  icon: 'quick-claw',
  name: 'QUICK CLAW',
  does: 'Held, it may strike first.',
  parts: [
    { itemId: 'parts-crate', quantity: 2, held: 1 },
    { itemId: 'cable-coil', quantity: 1, held: 1 },
  ],
  share: 2 / 3,
};
const SHOWN: BillShown = { money: 130, goods: [POTION, DEAR, CLAW] };
const roomFor = (touch: boolean) => billCounter({ ...(touch ? { width: 375, height: 607, ratio: 2, world: 2 } : { width: 1200, height: 720, ratio: 1, world: 3 }), touch, goods: SHOWN.goods.length });
const screenOf = (touch = false): string => billCounterScreen({ room: roomFor(touch), shown: SHOWN, touch, bill: { src: 'bill', width: 96, height: 80, foot: 0 } });
const words = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

describe("BILL'S shop on the page", () => {
  it('has each thing on the counter once, with its price, and none on what is not for money', () => {
    const markup = screenOf();
    expect([...markup.matchAll(/data-good="([^"]*)" aria-label="([^"]*)"/g)].map(([, id, spoken]) => [id, spoken])).toEqual([
      ['potion', 'POTION, ₽120'],
      ['super-potion', 'SUPER POTION, ₽260'],
      ['barter-quick-claw', 'QUICK CLAW'],
    ]);
    expect(markup.match(/class="price-tag[^"]*"/g)).toEqual(['class="price-tag"', 'class="price-tag is-off"']);
  });

  it('says what the place is and what money there is, and nothing else over the counter', () => {
    expect(words(screenOf())).toBe('Bill’s Shop ₽130 ₽120 ₽260');
    expect(screenOf()).toContain('data-money-roll');
    expect(screenOf(true)).toContain('is-touch');
  });

  it('has the sign clear of the money on a phone', () => {
    const markup = screenOf(true);
    const [, wide, left] = /class="kit-sign" style="--wide:(\d+);--left:(\d+)"/.exec(markup)!.map(Number);
    expect(left + wide).toBeLessThanOrEqual(roomFor(true).width - '₽130'.length * 6 - 20);
  });

  it('lays what a trade takes against the counter, how many there are of what is short', () => {
    expect(words(partsForIt(CLAW))).toBe('1 of 2 ×1');
    expect(partsForIt(POTION)).toBe('');
  });
});

describe('along the foot', () => {
  it('offers BUY, and PAY only once it is held out, with the way back beside it', () => {
    expect(words(billFoot(POTION, { heldOut: false, touch: false }))).toBe('POTION Restores 20 HP. ENTER Buy');
    expect(words(billFoot(POTION, { heldOut: true, touch: false }))).toBe('POTION Restores 20 HP. ENTER Pay ₽120 ESC Back');
    expect(words(billFoot(POTION, { heldOut: true, touch: true }))).toBe('POTION Restores 20 HP. Pay ₽120 Back');
  });

  it('is filled as far as there is money or parts for what cannot be had yet', () => {
    for (const [good, filled] of [[DEAR, '50%'], [CLAW, '67%']] as const) {
      const foot = billFoot(good, { heldOut: false, touch: false });
      expect(foot).toContain('aria-disabled="true"');
      expect(foot).toContain(`--filled:${filled}`);
    }
  });

  it('says what came of the last deal in place of what it does', () => {
    expect(words(billFoot(POTION, { heldOut: true, said: '3 in your bag.', touch: true }))).toContain('POTION 3 in your bag.');
    expect(billFoot(POTION, { heldOut: true, said: '3 in your bag.', pleased: true, touch: true })).toContain('px-status-line is-good');
    expect(billFoot(POTION, { heldOut: false, said: 'No.', touch: true })).not.toContain('is-good');
  });
});

describe('what he holds', () => {
  it('falls the whole way behind the lip of the bag, and never up', () => {
    const room = roomFor(false);
    const { frames } = letGoSteps(room);
    const falls = frames.map(({ translate }) => Number(translate.split(' ')[1].replace('px', '')));
    expect(falls[0]).toBe(0);
    expect(falls.every((at, index) => index === 0 || at >= falls[index - 1])).toBe(true);
    expect(falls.every((at) => at % room.unit === 0)).toBe(true);
    expect(room.him + 84 - 32 + falls.at(-1)! / room.unit).toBe(room.lip);
  });

  it('is the picture of it and no words', () => {
    expect(words(heldGood(CLAW))).toBe('');
  });
});
