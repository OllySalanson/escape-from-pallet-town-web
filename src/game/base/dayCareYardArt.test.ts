import { describe, expect, it } from 'vitest';
import { dayCareYard, paintDayCareYard, paintNearFence, STAKE, type DayCareYardAsk } from './dayCareYardArt';
import { FINGERTIP, type Box } from './roomMeasures';
import { UNDERFOOT, type Stand } from './teamRoomArt';

const LAPTOP = { width: 1200, height: 720, ratio: 1, world: 3, touch: false, home: 12 };
const TALL = { width: 412, height: 855, ratio: 2.625, world: 2, touch: true, home: 12 };
const SMALL = { width: 375, height: 607, ratio: 2, world: 2, touch: true, home: 12 };
const EVERY: Readonly<Record<string, DayCareYardAsk>> = {
  laptop: LAPTOP,
  'a full HD screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': { width: 320, height: 508, ratio: 2, world: 1, touch: true, home: 12 },
  'a phone on its side': { width: 844, height: 390, ratio: 3, world: 2, touch: true, home: 12 },
};
/** How far into a place's own box its feet are from its middle. */
const boxOf = ({ x, y, tall }: Stand, wide: number): Box => ({ x: x - wide / 2, y: y - tall, width: wide, height: tall + UNDERFOOT });
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('where everybody stands at THE DAY-CARE', () => {
  it.each(Object.entries(EVERY).flatMap(([name, ask]) => [2, 5, 12, 60].map((home) => [`${name}, ${home} at home`, { ...ask, home }] as const)))(
    'has a place on the lawn for each of them, clear of one another and this side of the fence: %s',
    (_, ask) => {
      const yard = dayCareYard(ask);
      expect(yard.width * yard.unit).toBeLessThanOrEqual(ask.width);
      expect(yard.height * yard.unit).toBeLessThanOrEqual(ask.height);
      expect(yard.crowded || yard.places.length >= ask.home).toBe(true);
      const boxes = yard.places.map((stand) => boxOf(stand, yard.pitch - 4 - ((yard.pitch - 4) % 2)));
      for (const box of boxes) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(yard.width);
        expect(box.y + box.height).toBeLessThanOrEqual(yard.foot.y);
        if (ask.touch) {
          expect(Math.min(box.width, box.height) * yard.unit).toBeGreaterThanOrEqual(FINGERTIP - 0.6);
        }
      }
      expect(boxes.flatMap((box, index) => boxes.slice(index + 1).filter((other) => meet(box, other)))).toEqual([]);
      for (const stand of yard.places) {
        expect(stand.y).toBeGreaterThan(yard.nearFence.y + yard.nearFence.height);
      }
    },
  );

  it('has his own two and whoever comes over behind the near fence, in front of the far one, and apart', () => {
    for (const [name, ask] of Object.entries(EVERY)) {
      const yard = dayCareYard(ask);
      const [left, right] = yard.little;
      for (const { x, y } of [left, right, yard.lands]) {
        expect(y, name).toBeGreaterThan(yard.backFence);
        expect(y, name).toBeLessThan(yard.nearFence.y + STAKE.tall);
        // The most of them is over the top of it.
        expect(y - yard.nearFence.y, name).toBeLessThanOrEqual(STAKE.tall / 2);
        expect(x, name).toBeGreaterThanOrEqual(28);
        expect(x, name).toBeLessThanOrEqual(yard.width - 28);
      }
      expect(yard.lands.x - left.x, name).toBeGreaterThanOrEqual(48);
      expect(right.x - yard.lands.x, name).toBeGreaterThanOrEqual(48);
    }
  });

  it('gives an upright phone more wood and more pen, rather than a lawn with nobody on it', () => {
    expect(dayCareYard({ ...TALL, home: 4 }).nearFence.y).toBeGreaterThan(dayCareYard(LAPTOP).nearFence.y + 30);
  });

  it('draws a game pixel in whole ones of the screen', () => {
    for (const [name, ask] of Object.entries(EVERY)) {
      const { unit } = dayCareYard(ask);
      expect(unit * ask.ratio, name).toBeCloseTo(Math.round(unit * ask.ratio), 5);
    }
  });

  it('is painted all over, and its near fence from one side to the other', () => {
    const yard = dayCareYard(SMALL);
    const pixels = new Uint8ClampedArray(yard.width * yard.height * 4);
    paintDayCareYard(pixels, yard);
    const floor = yard.foot.y * yard.width;
    expect(Array.from({ length: floor }, (_, at) => pixels[at * 4 + 3]).filter((solid) => solid !== 255)).toHaveLength(0);
    const across = new Set<number>();
    paintNearFence((x) => across.add(x), yard);
    for (let x = 0; x < yard.width; x += STAKE.apart) {
      expect([...across].some((at) => at >= x && at < x + STAKE.apart)).toBe(true);
    }
  });
});
