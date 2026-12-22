import { describe, expect, it } from 'vitest';
import { bagRoom, FINGERTIP, type Box } from './bagRoomArt';
import { inTheArch } from './kitRoomArt';
import { bagStands, HAIR, onTheCap, paintRescueRoom, rescueRoom, type RescueRoomAsk } from './rescueRoomArt';
import { teamRoom, UNDERFOOT, type Stand } from './teamRoomArt';

const LAPTOP = { width: 1280, height: 720, ratio: 1, world: 3, touch: false, friends: 6 };
/** 412x915 and 375x667 with the browser's bar and the home bar off them. */
const TALL = { width: 412, height: 855, ratio: 2.625, world: 2, touch: true, friends: 6 };
const SMALL = { width: 375, height: 607, ratio: 2, world: 2, touch: true, friends: 6 };
const EVERY: Readonly<Record<string, RescueRoomAsk>> = {
  laptop: LAPTOP,
  'a full HD screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'a window as narrow as a phone': { ...LAPTOP, width: 412, height: 855, ratio: 2, world: 2 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': { ...SMALL, width: 320, height: 508 },
  'a phone on its side': { width: 844, height: 390, ratio: 3, world: 2, touch: true, friends: 6 },
};

const boxOf = ({ x, y, tall }: Stand, wide: number): Box => ({ x: x - wide / 2, y: y - tall, width: wide, height: tall + UNDERFOOT });
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('where everybody stands at RESCUE', () => {
  it.each(Object.entries(EVERY).flatMap(([name, ask]) => [1, 2, 3, 6].map((friends) => [`${name}, ${friends} going`, { ...ask, friends }] as const)))(
    'is all on the glass, and nobody is in front of what presses somebody else: %s',
    (_, ask) => {
      const room = rescueRoom(ask);
      expect(room.width * room.unit).toBeLessThanOrEqual(ask.width);
      expect(room.height * room.unit).toBeLessThanOrEqual(ask.height);
      expect(room.stands).toHaveLength(ask.friends);
      const boxes = [...room.stands.map((stand) => boxOf(stand, room.wide)), boxOf(onTheCap(room), 50), boxOf(bagStands(room), 46)];
      for (const box of boxes) {
        expect(box.x, JSON.stringify(box)).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(room.width);
        expect(box.y).toBeGreaterThan(0);
        expect(box.y + box.height).toBeLessThanOrEqual(room.foot.y);
        if (ask.touch) {
          expect(Math.min(box.width, box.height) * room.unit).toBeGreaterThanOrEqual(FINGERTIP - 0.6);
        }
      }
      const crossed = boxes.flatMap((box, index) => boxes.slice(index + 1).filter((other) => meet(box, other)).map((other) => [box, other]));
      expect(crossed).toEqual([]);
    },
  );

  it('has its foot where BAG and TEAM have theirs, so a thumb on the big button need not move', () => {
    for (const ask of [LAPTOP, TALL, SMALL]) {
      const { unit, foot } = rescueRoom(ask);
      // However many are at home: with five of them there TEAM was drawn smaller than the other two on a small phone.
      const lawns = [0, 3, 8, 20].map((others) => teamRoom({ ...ask, others }));
      for (const other of [...lawns, bagRoom({ ...ask, pack: { width: 5, height: 4 }, kinds: 12 })]) {
        expect({ unit: other.unit, foot: other.foot }).toEqual({ unit, foot });
      }
    }
  });

  it('leaves room for whoever is on the cap under the sign', () => {
    for (const [name, ask] of Object.entries(EVERY)) {
      const cap = onTheCap(rescueRoom(ask));
      expect(cap.y - cap.tall, name).toBeGreaterThan(21);
    }
    const room = rescueRoom(LAPTOP);
    expect(onTheCap(room).y).toBe(room.kit.stood - HAIR);
  });
});

describe('the picture behind them', () => {
  it.each([['a laptop', { ...LAPTOP, ratio: 1 }], ['a phone', SMALL]] as const)('has no hole in it on %s, whether or not the pit has been painted yet', (_, ask) => {
    const room = rescueRoom(ask);
    const pixels = new Uint8ClampedArray(room.width * room.height * 4);
    paintRescueRoom(pixels, room, null, 'day');
    expect(pixels.filter((value, index) => index % 4 === 3 && value !== 255)).toHaveLength(0);
    const { arch, middle, wallFoot } = room.kit;
    expect(inTheArch(room.kit, middle, wallFoot - 1)).toBe(true);
    expect(arch.top).toBeGreaterThan(0);
  });
});
