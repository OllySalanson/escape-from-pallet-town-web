import { describe, expect, it } from 'vitest';
import { FINGERTIP, type Box } from './bagRoomArt';
import { UNDERFOOT } from './teamRoomArt';
import { paintTippedBag, paintTippedOut, spreadOut, TIPPED, tippedOut, type TippedOutAsk } from './tippedOutArt';

/** So many things, the first of them stamped and the last of them money. */
const heap = (things: number): readonly boolean[] => Array.from({ length: things }, (_, at) => at === 0 || at === things - 1);
const LAPTOP: TippedOutAsk = { width: 1280, height: 720, ratio: 1, world: 3, touch: false, things: heap(7), team: 1, caught: 1 };
/** 412x915 and 375x667 with the browser's bar and the home bar off them, the smallest phone there is, and one on its side. */
const TALL = { ...LAPTOP, width: 412, height: 855, ratio: 2.625, world: 2, touch: true };
const WINDOWS: Readonly<Record<string, TippedOutAsk>> = {
  laptop: LAPTOP,
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': { ...TALL, width: 375, height: 607, ratio: 2 },
  'the smallest phone': { ...TALL, width: 320, height: 508, ratio: 2, world: 1 },
  'a phone on its side': { ...TALL, width: 844, height: 390, ratio: 3 },
};
const EVERY = Object.entries(WINDOWS).flatMap(([name, ask]) =>
  [0, 1, 3, 5, 7, 10, 14].flatMap((things) =>
    [1, 2, 3, 4, 6].flatMap((team) => [0, 1, 2, 3].map((caught) => [`${name}, ${things} things, ${team} on the raid, ${caught} caught`, { ...ask, things: heap(things), team, caught }] as const)),
  ),
);

const inside = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the bag tipped out', () => {
  it('has everything and everybody on the glass, a fingertip big, and nothing to press over anything else to press', () => {
    const faults: string[] = [];
    for (const [name, ask] of EVERY) {
      const room = tippedOut(ask);
      const glass = { x: 0, y: 0, width: room.width, height: room.height };
      const wide = room.pitch - 4 - (room.pitch % 2);
      const presses: readonly (readonly [string, Box])[] = [
        ['the foot', room.foot],
        ...room.things.map((box, at) => [`thing ${at}`, box] as const),
        ...[...room.team, ...room.caught].map(({ x, y, tall }, at) => [`mate ${at}`, { x: x - wide / 2, y: y - tall, width: wide, height: tall + UNDERFOOT }] as const),
      ];
      if (room.things.length !== ask.things.length || room.team.length !== ask.team || room.caught.length !== ask.caught) {
        faults.push(`${name}: somebody or something has nowhere to be`);
      }
      if (room.width * room.unit > ask.width + 0.01 || room.height * room.unit > ask.height + 0.01) {
        faults.push(`${name}: does not fit its window`);
      }
      for (const [what, box] of presses) {
        if (!inside(box, glass)) {
          faults.push(`${name}: ${what} is off the glass`);
        }
        if (ask.touch && what.startsWith('thing') && Math.min(box.width, box.height) * room.unit < FINGERTIP - 0.5) {
          faults.push(`${name}: ${what} is ${Math.round(box.width * room.unit)} pixels`);
        }
      }
      presses.forEach(([one, a], at) => presses.slice(at + 1).forEach(([other, b]) => meet(a, b) && faults.push(`${name}: ${one} is over ${other}`)));
    }
    expect(faults).toEqual([]);
  });

  it('spreads as it comes, and never leaves one lying in a row by itself', () => {
    const rows = (things: number, most: number): readonly number[] => spreadOut(Array<number>(things).fill(22), 22, most * 22).map((row) => row.length);
    expect(rows(0, 9)).toEqual([]);
    expect(rows(4, 9)).toEqual([4]);
    expect(rows(6, 9)).toEqual([3, 3]);
    for (let things = 6; things < 40; things += 1) {
      for (const most of [5, 7, 9]) {
        const lie = rows(things, most);
        expect(lie.reduce((sum, row) => sum + row, 0)).toBe(things);
        expect(Math.min(...lie)).toBeGreaterThan(1);
        expect(Math.max(...lie)).toBeLessThanOrEqual(most);
      }
    }
    // Every one of them once, in the order they fell, whatever shares a row.
    expect(spreadOut([60, 22, 22, 22, 22, 22, 60], 22, 180).flat()).toEqual([60, 22, 22, 22, 22, 22, 60]);
  });

  it('lights whoever was caught, and draws the bag on nothing, so it can be seen to land', () => {
    const room = tippedOut(LAPTOP);
    const floor = new Uint8ClampedArray(room.width * room.height * 4);
    paintTippedOut(floor, room);
    const nobody = new Uint8ClampedArray(floor.length);
    paintTippedOut(nobody, { ...room, caught: [] });
    const [caught] = room.caught;
    const under = (picture: Uint8ClampedArray): number => {
      let light = 0;
      for (let x = caught.x - 8; x < caught.x + 8; x += 1) {
        light += picture[(caught.y * room.width + x) * 4];
      }
      return light;
    };
    expect(under(floor)).toBeGreaterThan(under(nobody));

    const bag = new Uint8ClampedArray(floor.length);
    paintTippedBag(bag, room, 'raid-pack');
    const clear = (x: number, y: number): boolean => bag[(y * room.width + x) * 4 + 3] === 0;
    expect(clear(2, room.height - 2)).toBe(true);
    expect(clear(room.bag.x + TIPPED.width / 2, room.bag.y + TIPPED.height / 2)).toBe(false);
  });
});
