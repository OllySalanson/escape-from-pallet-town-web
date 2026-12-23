import { describe, expect, it } from 'vitest';
import { FINGERTIP, type Box } from './bagRoomArt';
import { favourRoom, HELD, paintFavourRoom, THOUGHT, THOUGHT_UP, type FavourRoomAsk } from './favourRoomArt';
import { floorboards } from './roomGround';
import { type Feet, nextOne } from './roomMeasures';

const LAPTOP: FavourRoomAsk = { width: 1280, height: 720, ratio: 1, world: 3, touch: false, asking: 1, helped: 0 };
/** 412x915 and 375x667 as the game has the whole glass of them. */
const TALL = { ...LAPTOP, width: 412, height: 855, ratio: 2.625, world: 2, touch: true };
const SMALL = { ...TALL, width: 375, height: 607, ratio: 2 };
const WINDOWS: Readonly<Record<string, FavourRoomAsk>> = {
  laptop: LAPTOP,
  'a big screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': { ...TALL, width: 320, height: 508, ratio: 2, world: 1 },
  'a narrow phone': { ...TALL, width: 360, height: 680, ratio: 3 },
  'a phone on its side': { ...TALL, width: 915, height: 360 },
  'the lowest window there is': { ...TALL, width: 740, height: 308, ratio: 3 },
  'a small phone on its side': { ...TALL, width: 667, height: 375, ratio: 2 },
  'a tablet': { ...TALL, width: 768, height: 1024, ratio: 2 },
};
/** Every crowd there can be: five waiting at once is an old save's, and there are sixteen of them all told. */
const CROWDS = Array.from({ length: 6 }, (_some, asking) => Array.from({ length: 17 - asking }, (_more, helped) => ({ asking, helped }))).flat();
const EVERY = Object.entries(WINDOWS).flatMap(([name, ask]) => CROWDS.map((crowd) => [`${name}, ${crowd.asking} waiting and ${crowd.helped} helped`, { ...ask, ...crowd }] as const));

/** Somebody's own sixteen pixels across, and as tall as they are. */
const body = ({ x, y }: Feet): Box => ({ x: x - 8, y: y - 21, width: 16, height: 21 });
const over = ({ x, y }: Feet): Box => ({ x: x - THOUGHT / 2, y: y - THOUGHT_UP - THOUGHT / 2, width: THOUGHT, height: THOUGHT });
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('where everybody stands round you', () => {
  it('has all of them on the glass and clear of the foot, nobody over anybody else, and no thought over a face', () => {
    const faults: string[] = [];
    for (const [name, ask] of EVERY) {
      const room = favourRoom(ask);
      if (room.asking.length !== ask.asking || room.helped.length !== ask.helped || room.width * room.unit > ask.width || room.height * room.unit > ask.height) {
        faults.push(`${name}: does not fit its window`);
      }
      const people = [...room.asking, ...room.helped, room.you, room.partner].map(body);
      const thoughts = room.asking.map(over);
      const held = room.helped.map(({ x, y }): Box => ({ x: x - 8, y: y - 21 - HELD, width: 16, height: 16 }));
      for (const { x, y, width, height } of [...people, ...thoughts, ...held]) {
        if (x < 0 || y < 0 || x + width > room.width || y + height > room.foot.y) {
          faults.push(`${name}: somebody is off the glass at ${x}, ${y}`);
        }
      }
      people.forEach((one, at) => people.slice(at + 1).forEach((other) => meet(one, other) && faults.push(`${name}: two of them stand in each other at ${other.x}, ${other.y}`)));
      thoughts.forEach((thought, at) =>
        [...people, ...thoughts.slice(at + 1)].forEach((other) => meet(thought, other) && faults.push(`${name}: a thought is over ${other.x}, ${other.y}`)),
      );
    }
    expect(faults).toEqual([]);
  });

  it('gives a finger a whole fingertip for each of them, and nobody else under it', () => {
    const faults: string[] = [];
    for (const [name, ask] of EVERY.filter(([, { touch }]) => touch)) {
      const { unit, asking, helped } = favourRoom(ask);
      const all = [...asking, ...helped];
      all.forEach((one, at) =>
        all.slice(at + 1).forEach((other) => {
          if (Math.max(Math.abs(one.x - other.x), Math.abs(one.y - other.y)) * unit < FINGERTIP - 0.01) {
            faults.push(`${name}: ${one.x}, ${one.y} and ${other.x}, ${other.y}`);
          }
        }),
      );
    }
    expect(faults).toEqual([]);
  });

  it('has what somebody holds up over nobody’s face on either phone, however many there are', () => {
    const faults: string[] = [];
    for (const [name, ask] of EVERY.filter(([window]) => /^a (tall|small) phone,/.test(window))) {
      const { helped } = favourRoom(ask);
      for (const { x, y } of helped) {
        const held: Box = { x: x - 8, y: y - 21 - HELD, width: 16, height: 16 };
        helped.filter((other) => other.y < y && meet(held, { ...body(other), height: 13 })).forEach((other) => faults.push(`${name}: ${x}, ${y} over ${other.x}, ${other.y}`));
      }
    }
    expect(faults).toEqual([]);
  });

  it('draws them all as big as the harbour does on a laptop and on either phone, however many there are', () => {
    for (const crowd of CROWDS) {
      expect(favourRoom({ ...LAPTOP, ...crowd }).unit).toBe(3);
      expect(favourRoom({ ...TALL, ...crowd }).unit).toBeGreaterThanOrEqual(2);
      expect(favourRoom({ ...SMALL, ...crowd }).unit).toBe(2);
    }
  });

  it('stands whoever is waiting right in front of you, and everybody else no nearer the middle', () => {
    for (const [name, ask] of EVERY.filter(([, { asking }]) => asking > 0)) {
      const room = favourRoom(ask);
      const middle = room.width / 2;
      expect(room.asking.reduce((sum, { x }) => sum + x - middle, 0), name).toBe(0);
      expect(room.you.y, name).toBeGreaterThan(Math.max(...[...room.asking, ...room.helped].map(({ y }) => y)));
    }
  });

  it('is somewhere an arrow can go from every one of them to every other', () => {
    const stranded: string[] = [];
    for (const [name, ask] of EVERY) {
      const room = favourRoom(ask);
      const all = [...room.asking, ...room.helped];
      const seen = new Set(all.length ? [0] : []);
      for (const from of seen) {
        for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
          const next = nextOne(all, from, key);
          if (next !== undefined) seen.add(next);
        }
      }
      if (seen.size !== all.length) stranded.push(`${name}: ${all.length - seen.size}`);
    }
    expect(stranded).toEqual([]);
    expect(nextOne([{ x: 0, y: 0 }], 0, 'ArrowLeft')).toBeUndefined();
    expect(nextOne([{ x: 0, y: 0 }], 0, 'x')).toBeUndefined();
  });
});

describe('the ground they stand on', () => {
  const painted = (ask: FavourRoomAsk, withPartner = true) => {
    const room = favourRoom(ask);
    const pixels = new Uint8ClampedArray(room.width * room.height * 4);
    paintFavourRoom(pixels, room, floorboards(), withPartner);
    return { room, at: (x: number, y: number) => [...pixels.slice((y * room.width + x) * 4, (y * room.width + x) * 4 + 4)] };
  };

  it('is lit under them, with the harbour still seen in the corners on a laptop and none of it on a phone', () => {
    for (const [ask, corner] of [[LAPTOP, 0], [TALL, 255]] as const) {
      const { room, at } = painted({ ...ask, asking: 2, helped: 5 });
      expect(at(0, 0)[3]).toBe(corner);
      expect(at(room.asking[0].x, room.asking[0].y)[3]).toBe(255);
    }
  });

  it('has a shade under each of you, and none where nobody is at your heel', () => {
    const [both, alone] = [painted(LAPTOP), painted(LAPTOP, false)];
    const { partner } = both.room;
    expect(both.at(partner.x, partner.y - 1)[0]).toBeLessThan(alone.at(partner.x, partner.y - 1)[0]);
  });
});
