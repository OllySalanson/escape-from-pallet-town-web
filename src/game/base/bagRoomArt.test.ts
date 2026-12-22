import { describe, expect, it } from 'vitest';
import { bagRoom, FINGERTIP, paintBagRoom, type BagRoom, type BagRoomAsk, type Box } from './bagRoomArt';

const RAID_PACK = { width: 6, height: 3 };
const BIGGEST = { width: 6, height: 5 };
const LAPTOP = { width: 1200, height: 720, ratio: 1, world: 3, touch: false, pack: RAID_PACK, kinds: 18 };
/** 412x915 and 375x667 with the browser's bar and the home bar off them, and the smallest phone there is. */
const TALL = { width: 412, height: 855, ratio: 2.625, world: 2, touch: true, pack: RAID_PACK, kinds: 18 };
const SMALL = { width: 375, height: 607, ratio: 2, world: 2, touch: true, pack: RAID_PACK, kinds: 18 };
const LEAST = { width: 320, height: 508, ratio: 2, world: 1, touch: true, pack: RAID_PACK, kinds: 18 };
const SIDEWAYS = { width: 844, height: 390, ratio: 3, world: 2, touch: true, pack: RAID_PACK, kinds: 18 };
const EVERY: Readonly<Record<string, BagRoomAsk>> = {
  laptop: LAPTOP,
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': LEAST,
  'a phone on its side': SIDEWAYS,
};

const inside = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('where the bag and the chest stand', () => {
  it.each(Object.entries(EVERY).flatMap(([name, ask]) => [RAID_PACK, BIGGEST].map((pack) => [`${name}, a pack of ${pack.width}x${pack.height}`, { ...ask, pack }] as const)))(
    'is all on the glass, nothing over anything else: %s',
    (_, ask) => {
      const room: BagRoom = bagRoom(ask);
      const glass = { x: 0, y: 0, width: room.width, height: room.height };
      expect(room.width * room.unit).toBeLessThanOrEqual(ask.width);
      expect(room.height * room.unit).toBeLessThanOrEqual(ask.height);
      for (const box of [room.bag, room.chest, room.foot]) {
        expect(inside(box, glass), JSON.stringify(box)).toBe(true);
      }
      expect(inside(room.squares, room.bag)).toBe(true);
      expect(inside(room.inside, room.chest)).toBe(true);
      expect(room.squares).toMatchObject({ width: ask.pack.width * room.cell, height: ask.pack.height * room.cell });
      expect(meet(room.bag, room.chest) || meet(room.bag, room.foot) || meet(room.chest, room.foot)).toBe(false);
    },
  );

  it('gives a finger a whole fingertip for every square, and draws a game pixel in whole ones of the screen', () => {
    for (const [name, ask] of Object.entries(EVERY)) {
      const room = bagRoom(ask);
      if (ask.touch) {
        expect(room.cell * room.unit, name).toBeGreaterThanOrEqual(FINGERTIP - 0.01);
      }
      expect(room.unit * ask.ratio, name).toBeCloseTo(Math.round(room.unit * ask.ratio), 5);
    }
  });

  // The first film of 22 Dec 2026: on an upright phone the chest stood at the
  // far end of a stretch of bare wall.
  it('hangs the bag close over the chest on a phone', () => {
    for (const ask of [TALL, SMALL]) {
      const room = bagRoom(ask);
      expect(room.beside).toBe(false);
      expect(room.chest.y - (room.bag.y + room.bag.height)).toBeLessThanOrEqual(45);
    }
  });

  it('shows everything a raid could take on a laptop, on one page', () => {
    const room = bagRoom({ ...LAPTOP, kinds: 52 });
    expect(room.columns * room.rows).toBeGreaterThanOrEqual(52);
  });
});

describe('the room as it is painted', () => {
  it('fills the glass, each pack in its own cloth', () => {
    const room = bagRoom(LAPTOP);
    const cloth = (pack: Parameters<typeof paintBagRoom>[2]): string => {
      const picture = new Uint8ClampedArray(room.width * room.height * 4);
      paintBagRoom(picture, room, pack);
      expect(picture.every((value, at) => at % 4 !== 3 || value === 255)).toBe(true);
      const at = ((room.bag.y + 8) * room.width + Math.round(room.bag.x + room.bag.width / 2)) * 4;
      return [...picture.slice(at, at + 3)].join();
    };
    expect(new Set([cloth('raid-pack'), cloth('satchel'), cloth('hauler-frame')]).size).toBe(3);
  });
});
