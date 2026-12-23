import { describe, expect, it } from 'vitest';
import { arenaMat, paintArenaMat, paintWhoGoes, sideOn, STEPS_OUT, whoGoesRoom, type ArenaAsk } from './arenaMatArt';
import { FINGERTIP, type Box, type Feet } from './roomMeasures';

const LAPTOP: ArenaAsk = { width: 1200, height: 720, ratio: 1, world: 3, touch: false };
const TALL: ArenaAsk = { width: 412, height: 855, ratio: 2.625, world: 2, touch: true };
const EVERY: Readonly<Record<string, ArenaAsk>> = {
  laptop: LAPTOP,
  'a full HD screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'an old square screen': { ...LAPTOP, width: 1024, height: 768 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': { width: 375, height: 607, ratio: 2, world: 2, touch: true },
  'the smallest phone': { width: 320, height: 508, ratio: 2, world: 1, touch: true },
  'a phone on its side': { width: 844, height: 390, ratio: 3, world: 2, touch: true },
  'a small phone on its side': { width: 667, height: 315, ratio: 2, world: 2, touch: true },
};
/** Six in today, and the BLACK BELT. */
const REGULARS = 7;
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const reached = ({ x, y }: Feet, wide: number, tall: number): Box => ({ x: x - wide / 2, y: y + 5 - tall, width: wide, height: tall });

describe("where everybody is at THE BATTLE ARENA's mat", () => {
  it.each(Object.entries(EVERY))('stands them along the wall, clear of one another and of what hangs on it, and a fingertip across: %s', (_, ask) => {
    const room = arenaMat({ ...ask, regulars: REGULARS });
    expect(room.width * room.unit).toBeLessThanOrEqual(ask.width);
    expect(room.height * room.unit).toBeLessThanOrEqual(ask.height);
    expect(room.unit * ask.ratio).toBeCloseTo(Math.round(room.unit * ask.ratio), 5);
    expect(room.row).toHaveLength(REGULARS);
    const along = room.row.map((feet) => reached(feet, room.place.width, room.place.height));
    const pressed = [...along, room.rack, room.cupBoard];
    expect(pressed.flatMap((box, at) => pressed.slice(at + 1).filter((other) => meet(box, other)))).toEqual([]);
    for (const box of [...pressed, ...(room.classBoard ? [room.classBoard] : [])]) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(room.width);
      if (ask.touch) {
        expect(Math.min(box.width, box.height) * room.unit).toBeGreaterThanOrEqual(FINGERTIP - 0.6);
      }
    }
    // The X has the corner of a phone's glass to itself.
    if (ask.touch) {
      const tip = FINGERTIP / room.unit + 3;
      expect(pressed.filter((box) => meet(box, { x: 0, y: 0, width: tip, height: tip }))).toEqual([]);
    }
  });

  it.each(Object.entries(EVERY))('has both sides on the glass, theirs clear of yours and of whoever has stepped out: %s', (_, ask) => {
    const room = arenaMat({ ...ask, regulars: REGULARS });
    for (const count of [1, 2, 3]) {
      const [theirs, yours] = [sideOn(room, 'theirs', count), sideOn(room, 'yours', count)];
      expect(theirs).toHaveLength(count);
      for (const { x, y } of [...theirs, ...yours]) {
        expect(x - 32).toBeGreaterThanOrEqual(-3);
        expect(x + 32).toBeLessThanOrEqual(room.width + 3);
        expect(y).toBeLessThan(room.foot.y);
        // Nobody has a foot off the mat: a phone on its side had GROWLITHE and ONIX stood on the boards (23 Dec 2026).
        expect(x - 16).toBeGreaterThanOrEqual(room.mat.x);
        expect(x + 16).toBeLessThanOrEqual(room.mat.x + room.mat.width);
      }
      const across = theirs.every((one) => yours.every((other) => one.y <= other.y - 50 || Math.abs(one.x - other.x) >= 60));
      expect(across, `${count} a side`).toBe(true);
    }
    // Their faces are seen under the feet of the one who has stepped out to face you.
    expect(room.theirs.y - (room.row[0].y + STEPS_OUT)).toBeGreaterThan(room.theirs.x > room.row[REGULARS - 1].x ? 0 : 40);
  });

  it('puts the first to fight in the middle and nearest the other side', () => {
    const room = arenaMat({ ...LAPTOP, regulars: REGULARS });
    const [first, left, right] = sideOn(room, 'theirs', 3);
    expect(left.x).toBeLessThan(first.x);
    expect(right.x).toBeGreaterThan(first.x);
    expect(first.y).toBeGreaterThan(left.y);
  });

  it('gives an upright phone more wall and more mat, and not a bare floor', () => {
    const [phone, laptop] = [TALL, LAPTOP].map((ask) => arenaMat({ ...ask, regulars: REGULARS }));
    expect(phone.wallFoot).toBeGreaterThan(laptop.wallFoot + 20);
    expect(phone.yours.y - phone.theirs.y).toBeGreaterThan(laptop.yours.y - laptop.theirs.y + 20);
  });

  it('has no board of your class rather than two boards on top of each other', () => {
    expect(arenaMat({ ...LAPTOP, regulars: REGULARS }).classBoard).not.toBeNull();
    const narrow = arenaMat({ ...EVERY['the smallest phone'], regulars: REGULARS });
    const hung = [narrow.classBoard, narrow.rack, narrow.cupBoard].filter((box): box is Box => box !== null);
    expect(hung.flatMap((box, at) => hung.slice(at + 1).filter((other) => meet(box, other)))).toEqual([]);
  });
});

describe('the room where who goes is chosen', () => {
  it.each(Object.entries(EVERY).flatMap(([name, ask]) => [1, 4, 9, 22, 60].map((home) => [`${name}, ${home} of them`, { ...ask, home }] as const)))(
    'has three rings on the mat, and a place on the boards for everybody or an arrow on to them: %s',
    (_, ask) => {
      const room = whoGoesRoom(ask);
      expect(room.rings).toHaveLength(3);
      const rings = room.rings.map((ring) => reached(ring, room.ring - 4, ring.tall + 5));
      const places = room.places.map((place) => reached(place, room.pitch - 4, place.tall + 5));
      const all = [...rings, ...places];
      expect(all.flatMap((box, at) => all.slice(at + 1).filter((other) => meet(box, other)))).toEqual([]);
      for (const box of all) {
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(room.width);
        expect(box.y + box.height).toBeLessThanOrEqual(room.foot.y);
        if (ask.touch) {
          expect(Math.min(box.width, box.height) * room.unit).toBeGreaterThanOrEqual(FINGERTIP - 0.6);
        }
      }
      expect(room.crowded || room.places.length >= ask.home).toBe(true);
      expect(room.places.every(({ y }) => y > room.mat.height)).toBe(true);
    },
  );
});

describe('painting them', () => {
  it.each(Object.entries(EVERY))('paints every pixel over the foot, whatever could not be read: %s', (_, ask) => {
    const [mat, boards] = [arenaMat({ ...ask, regulars: REGULARS }), whoGoesRoom({ ...ask, home: 12 })];
    for (const [room, paint] of [
      [mat, (into: Uint8ClampedArray) => paintArenaMat(into, mat, mat)],
      [boards, (into: Uint8ClampedArray) => paintWhoGoes(into, boards, boards)],
    ] as const) {
      const into = new Uint8ClampedArray(room.width * room.height * 4);
      paint(into);
      const bare = [];
      for (let at = 0; at < room.width * (room.foot.y - 4); at += 1) {
        if (into[at * 4 + 3] !== 255) {
          bare.push(at);
        }
      }
      expect(bare).toEqual([]);
    }
  });
});
