import { describe, expect, it } from 'vitest';
import { FINGERTIP, type Box } from './bagRoomArt';
import { billCounter, GOOD, HELD, HIDDEN_FROM, OVERHEAD, OVER_THE_BAG, paintBillCounter, type BillCounterAsk } from './billCounterArt';
import { ON_SHOW_AT_MOST } from './billGoods';

const LAPTOP = { width: 1204, height: 720, ratio: 1, world: 3, touch: false };
/** 412x915 and 375x667 with the browser's bar and the home bar off them. */
const TALL = { width: 412, height: 855, ratio: 2.625, world: 2, touch: true };
const SMALL = { width: 375, height: 607, ratio: 2, world: 2, touch: true };
const EVERY: Readonly<Record<string, Omit<BillCounterAsk, 'goods'>>> = {
  laptop: LAPTOP,
  'a full HD screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': { ...SMALL, width: 320, height: 508 },
  'a phone on its side': { width: 844, height: 390, ratio: 3, world: 2, touch: true },
};
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
/** From what he starts everybody with to as many as he ever has out. */
const COUNTS = Array.from({ length: ON_SHOW_AT_MOST }, (_, index) => index + 1);

describe("where everything stands on BILL'S counter", () => {
  it.each(Object.entries(EVERY))('has every thing whole on it, clear of the bag and of each other, however many: %s', (_, ask) => {
    for (const goods of COUNTS) {
      const room = billCounter({ ...ask, goods });
      expect(room.width * room.unit).toBeLessThanOrEqual(ask.width);
      expect(room.height * room.unit).toBeLessThanOrEqual(ask.height);
      expect(room.places).toHaveLength(goods);
      room.places.forEach((place, index) => {
        expect(place.x).toBeGreaterThanOrEqual(0);
        expect(place.x + place.width).toBeLessThanOrEqual(room.width);
        expect(place.y).toBeGreaterThan(room.back);
        expect(place.y + place.height).toBeLessThanOrEqual(room.front);
        expect(place.stands - GOOD).toBeGreaterThanOrEqual(place.y - 1);
        expect(meet(place, room.bag), `${index} of ${goods} in the bag`).toBe(false);
        if (ask.touch) {
          expect(Math.min(place.width + 2, place.height + 1) * room.unit).toBeGreaterThanOrEqual(FINGERTIP - 0.6);
        }
        expect(room.places.slice(index + 1).some((other) => meet(place, other))).toBe(false);
      });
    }
  });

  it.each(Object.entries(EVERY))('has room over his head for what he holds up, and lets go of it above the bag: %s', (_, ask) => {
    for (const goods of COUNTS) {
      const room = billCounter({ ...ask, goods });
      expect(room.him + OVERHEAD - GOOD * HELD).toBeGreaterThanOrEqual(room.rail);
      expect(room.back).toBe(room.him + HIDDEN_FROM);
      const heldOver = room.him + OVER_THE_BAG;
      expect(heldOver).toBeLessThanOrEqual(room.lip + 4);
      expect(room.bag.y + room.bag.height).toBeLessThanOrEqual(room.front);
      expect(room.parts).toBeGreaterThan(room.front);
      expect(room.parts + 9).toBeLessThanOrEqual(room.foot.y);
      expect(room.foot.y + room.foot.height).toBeLessThanOrEqual(room.height);
    }
  });
});

describe('the picture behind it', () => {
  it.each([['a laptop', LAPTOP], ['a phone', SMALL]] as const)("has no hole in it on %s, and the player's own bag", (_, ask) => {
    const room = billCounter({ ...ask, goods: 5 });
    const paint = (pack: string): Uint8ClampedArray => {
      const into = new Uint8ClampedArray(room.width * room.height * 4);
      paintBillCounter(into, room, pack);
      return into;
    };
    const [small, big] = [paint('raid-pack'), paint('hauler-frame')];
    expect(small.every((value, index) => index % 4 !== 3 || value === 255)).toBe(true);
    // Only the bag is another.
    const other = [...small.keys()].filter((index) => small[index] !== big[index]).map((index) => Math.floor(index / 4));
    expect(other.length).toBeGreaterThan(100);
    const outside = other.filter((at) => {
      const [x, y] = [at % room.width, Math.floor(at / room.width)];
      return x < room.bag.x - 2 || x > room.bag.x + room.bag.width + 2 || y < room.bag.y - 12 || y > room.bag.y + room.bag.height + 6;
    });
    expect(outside).toEqual([]);
  });
});
