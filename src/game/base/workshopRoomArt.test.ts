import { describe, expect, it } from 'vitest';
import { WORKSHOP_UPGRADES } from '../hub/workshop';
import { fixtureArt } from '../ui/fixturePicture';
import { bagRoom, FINGERTIP, type Box } from './bagRoomArt';
import { NEAR, paintWorkshopRoom, workshopRoom, type WorkshopRoomAsk } from './workshopRoomArt';

const machines = WORKSHOP_UPGRADES.map(({ id }) => ({ id, width: fixtureArt(id)!.width, height: fixtureArt(id)!.height }));
const LAPTOP = { width: 1280, height: 720, ratio: 1, world: 3, touch: false, machines };
/** 412x915 and 375x667 with the browser's bar and the home bar off them. */
const TALL = { width: 412, height: 855, ratio: 2.625, world: 2, touch: true, machines };
const SMALL = { width: 375, height: 607, ratio: 2, world: 2, touch: true, machines };
/** What a window of 800x600 leaves of the stage. */
const NARROW = { ...LAPTOP, width: 768, height: 519, world: 2 };
const EVERY: Readonly<Record<string, WorkshopRoomAsk>> = {
  laptop: LAPTOP,
  'a full HD screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'a window as narrow as a phone': { ...LAPTOP, width: 412, height: 855, ratio: 2, world: 2 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a window of 800x600': NARROW,
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': { ...SMALL, width: 320, height: 508 },
  'a phone on its side': { width: 844, height: 390, ratio: 3, world: 2, touch: true, machines },
};
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("where everything stands in BROCK'S WORKSHOP", () => {
  it.each(Object.entries(EVERY))('has every machine whole on the wall, clear of the one on the floor and of each other: %s', (_, ask) => {
    const room = workshopRoom(ask);
    expect(room.width * room.unit).toBeLessThanOrEqual(ask.width);
    expect(room.height * room.unit).toBeLessThanOrEqual(ask.height);
    expect(room.hung.map(({ id }) => id).sort()).toEqual(machines.map(({ id }) => id).sort());
    for (const { id, box, by } of room.hung) {
      const drawn = machines.find((each) => each.id === id)!;
      expect(box.width, id).toBeGreaterThanOrEqual(drawn.width / by);
      expect(box.height, id).toBeGreaterThanOrEqual(drawn.height / by);
      expect(box.x, id).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, id).toBeLessThanOrEqual(room.width);
      if (ask.touch) {
        expect(Math.min(box.width, box.height) * room.unit, id).toBeGreaterThanOrEqual(FINGERTIP - 0.6);
      }
      // Whichever of them is the one on the floor.
      for (const near of machines) {
        const stood: Box = { x: room.middle - (near.width * NEAR) / 2, y: room.bay - near.height * NEAR, width: near.width * NEAR, height: near.height * NEAR };
        expect(meet(stood, { x: box.x, y: box.y + box.height - drawn.height / by, width: box.width, height: drawn.height / by }), `${near.id} over ${id}`).toBe(false);
      }
    }
    const crossed = room.hung.flatMap((one, index) => room.hung.slice(index + 1).filter((other) => meet(one.box, other.box)).map((other) => [one.id, other.id]));
    expect(crossed).toEqual([]);
    // Both of them on the glass, clear of the foot.
    expect(room.middle - room.apart).toBeGreaterThanOrEqual(16);
    expect(room.stood).toBeLessThanOrEqual(room.foot.y);
  });

  it('has its foot where BAG has its own, so a thumb on the big button need not move', () => {
    for (const ask of [LAPTOP, NARROW, TALL, SMALL]) {
      const { unit, foot } = workshopRoom(ask);
      const bag = bagRoom({ ...ask, pack: { width: 5, height: 4 }, kinds: 12 });
      expect({ unit: bag.unit, foot: bag.foot }).toEqual({ unit, foot });
    }
  });
});

describe('the picture behind it', () => {
  it.each([['a laptop', LAPTOP], ['a phone', SMALL]] as const)('has no hole in it on %s', (_, ask) => {
    const room = workshopRoom(ask);
    const into = new Uint8ClampedArray(room.width * room.height * 4);
    paintWorkshopRoom(into, room);
    expect(into.every((value, index) => index % 4 !== 3 || value === 255)).toBe(true);
  });
});
