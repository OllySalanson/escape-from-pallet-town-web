import { describe, expect, it } from 'vitest';
import { BROCKS_FIRST, WORKSHOP_UPGRADES } from '../hub/workshop';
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
  // With OK and BACK left on the glass, as they are (`display/wholePhone.ts`).
  'a tall phone, OK and BACK on it': { ...TALL, keys: { width: 189, height: 173 } },
  'a small phone, OK and BACK on it': { ...SMALL, keys: { width: 188, height: 172 } },
  'the smallest phone, OK and BACK on it': { ...SMALL, width: 320, height: 508, keys: { width: 145, height: 133 } },
  'a small phone on its side, OK and BACK on it': { ...SMALL, width: 667, height: 375, keys: { width: 160, height: 157 } },
  'a phone on its side, OK and BACK on it': { width: 915, height: 360, ratio: 2.625, world: 2, touch: true, machines, keys: { width: 199, height: 175 } },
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

  it.each(Object.entries(EVERY).filter(([, { keys }]) => keys))('leaves OK and BACK their corner of the glass, with nothing under them: %s', (_, ask) => {
    const room = workshopRoom(ask);
    const corner: Box = { x: ask.width / room.unit - ask.keys!.width / room.unit, y: ask.height / room.unit - ask.keys!.height / room.unit, width: ask.keys!.width / room.unit, height: ask.keys!.height / room.unit };
    for (const { id, box } of room.hung) {
      expect(meet(box, corner), id).toBe(false);
    }
    // Upright the foot goes round them: its words over them, and BUILD beside them, wide enough for a thumb.
    if (room.keys) {
      const words = room.foot.y + room.foot.height - room.keys.height;
      expect(words).toBeLessThanOrEqual(corner.y);
      expect(words - room.foot.y).toBeGreaterThanOrEqual(44);
      expect((room.width - room.keys.width - 8) * room.unit).toBeGreaterThanOrEqual(FINGERTIP * 2);
    } else {
      expect(meet(room.foot, corner)).toBe(false);
    }
  });

  it('is drawn as big on a tall phone with OK and BACK on it as without, and on a small one its words are half as big again as the harbour\'s', () => {
    expect(workshopRoom(EVERY['a tall phone, OK and BACK on it']).unit).toBe(workshopRoom(TALL).unit);
    expect(workshopRoom(EVERY['a small phone, OK and BACK on it']).unit).toBe(1.5);
  });

  // It is the first any newcomer sees of it, and his slate is clean but for the one: no taller than that, there is room for all of it at full size.
  it('is as big as ever on a small phone the first time, with the one machine on his slate', () => {
    const ask = { ...EVERY['a small phone, OK and BACK on it'], machines: machines.filter(({ id }) => id === BROCKS_FIRST) };
    const room = workshopRoom(ask);
    expect(room.unit).toBe(workshopRoom(SMALL).unit);
    expect(room.hung.map(({ id }) => id)).toEqual([BROCKS_FIRST]);
    const [{ height }] = ask.machines;
    expect(room.bay - height * NEAR, 'its head is under the sign and the X').toBeGreaterThanOrEqual(room.slate.y);
    expect(workshopRoom({ ...LAPTOP, machines: ask.machines }).unit).toBe(workshopRoom(LAPTOP).unit);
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
