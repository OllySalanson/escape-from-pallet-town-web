import { describe, expect, it } from 'vitest';
import { FINGERTIP, type Box } from './roomMeasures';
import { paintTradingMat, tradingMat, type TradingMat, type TradingMatAsk } from './tradingMatArt';

const LAPTOP = { width: 1200, height: 720, ratio: 1, world: 3, touch: false, seats: 9 };
const TALL = { width: 412, height: 855, ratio: 2.625, world: 2, touch: true, seats: 9 };
const SMALL = { width: 375, height: 607, ratio: 2, world: 2, touch: true, seats: 9 };
const EVERY: Readonly<Record<string, TradingMatAsk>> = {
  laptop: LAPTOP,
  'a full HD screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'an old square screen': { ...LAPTOP, width: 1024, height: 768 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': { width: 320, height: 508, ratio: 2, world: 1, touch: true, seats: 9 },
  'a phone on its side': { width: 844, height: 390, ratio: 3, world: 2, touch: true, seats: 9 },
  'a small phone on its side': { width: 667, height: 315, ratio: 2, world: 2, touch: true, seats: 9 },
};
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
/** Where the page puts a seat's press (`ui/tradingMat.ts`), and the picture of one of the two in front. */
const seatBoxes = ({ seats, seat }: TradingMat): readonly Box[] => seats.map(({ x, y }) => ({ x: x - Math.floor(seat.width / 2), y: y + 5 - seat.height, ...seat }));
const picture = ({ x, y }: { x: number; y: number }): Box => ({ x: x - 32, y: y - 60, width: 64, height: 60 });

describe("where everybody is at THE TRADER's mat", () => {
  it.each(Object.entries(EVERY).flatMap(([name, ask]) => [9, 11, 13].map((seats) => [`${name}, ${seats} on it`, { ...ask, seats }] as const)))(
    'has a place on it for each of his, clear of one another and of the two in front: %s',
    (_, ask) => {
      const room = tradingMat(ask);
      expect(room.width * room.unit).toBeLessThanOrEqual(ask.width);
      expect(room.height * room.unit).toBeLessThanOrEqual(ask.height);
      expect(room.unit * ask.ratio).toBeCloseTo(Math.round(room.unit * ask.ratio), 5);
      expect(room.seats).toHaveLength(ask.seats);
      const boxes = seatBoxes(room);
      for (const [at, box] of boxes.entries()) {
        expect(box.x).toBeGreaterThanOrEqual(room.mat.x);
        expect(box.x + box.width).toBeLessThanOrEqual(room.mat.x + room.mat.width);
        expect(room.seats[at].y).toBeGreaterThan(room.mat.y);
        expect(room.seats[at].y).toBeLessThan(room.mat.y + room.mat.height);
        if (ask.touch) {
          expect(Math.min(box.width, box.height) * room.unit).toBeGreaterThanOrEqual(FINGERTIP - 0.6);
        }
      }
      const pair = [picture(room.yours), picture(room.his)];
      const all = [...boxes, ...pair, room.foot];
      expect(all.flatMap((box, at) => all.slice(at + 1).filter((other) => meet(box, other)))).toEqual([]);
      for (const box of pair) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(room.width);
      }
      expect(room.waiting.every(({ x }) => x < room.yours.x)).toBe(true);
    },
  );

  it.each(Object.entries(EVERY))('moves over for a second one of yours, who is on the glass and has a fingertip of their own: %s', (_, ask) => {
    const room = tradingMat({ ...ask, waits: true });
    const [next] = room.waiting;
    expect(next.x - 32).toBeGreaterThanOrEqual(-4);
    expect(room.his.x + 32).toBeLessThanOrEqual(room.width);
    expect(room.yours.x - next.x).toBeGreaterThanOrEqual((room.pressed.first + room.pressed.waiting) / 2);
    if (ask.touch) {
      expect(Math.min(room.pressed.first, room.pressed.waiting) * room.unit).toBeGreaterThanOrEqual(FINGERTIP - 0.6);
    }
  });

  it('has him behind the mat, stood on his own spot in the harbour between the buildings', () => {
    for (const [name, ask] of Object.entries(EVERY)) {
      const { him, mat, behind } = tradingMat(ask);
      expect(him.y, name).toBeLessThan(mat.y);
      expect(him.y - 30, name).toBeGreaterThanOrEqual(0);
      // His own tile is the fourteenth across.
      expect(behind.x + him.x, name).toBe(14 * 16 + 8);
      expect(behind.tall, name).toBeGreaterThanOrEqual(54);
    }
  });

  it('gives an upright phone more of the harbour, and not a bare lawn', () => {
    expect(tradingMat(TALL).behind.tall).toBeGreaterThan(tradingMat(LAPTOP).behind.tall + 30);
  });

  it('is painted all over, whatever could not be read, and in the light there is', () => {
    const room = tradingMat(SMALL);
    const painted = (hour: Parameters<typeof paintTradingMat>[3]): Uint8ClampedArray => {
      const pixels = new Uint8ClampedArray(room.width * room.height * 4);
      paintTradingMat(pixels, room, room, hour);
      return pixels;
    };
    const day = painted({});
    const floor = (room.foot.y - 4) * room.width;
    expect(Array.from({ length: floor }, (_, at) => day[at * 4 + 3]).filter((solid) => solid !== 255)).toHaveLength(0);
    const night = painted({ hour: { colour: 0x08103a, alpha: 0.64 } });
    const bright = (pixels: Uint8ClampedArray): number => pixels.reduce((sum, ink, at) => (at % 4 === 3 ? sum : sum + ink), 0);
    expect(bright(night)).toBeLessThan(bright(day) * 0.7);
  });
});
