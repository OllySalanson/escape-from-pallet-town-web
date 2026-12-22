import { describe, expect, it } from 'vitest';
import { FINGERTIP, type Box } from './bagRoomArt';
import { paintTeamRoom, SEATS, teamRoom, UNDERFOOT, type Stand, type TeamRoomAsk } from './teamRoomArt';

const LAPTOP = { width: 1200, height: 720, ratio: 1, world: 3, touch: false, others: 12 };
/** 412x915 and 375x667 with the browser's bar and the home bar off them, and the smallest phone there is. */
const TALL = { width: 412, height: 855, ratio: 2.625, world: 2, touch: true, others: 12 };
const SMALL = { width: 375, height: 607, ratio: 2, world: 2, touch: true, others: 12 };
const EVERY: Readonly<Record<string, TeamRoomAsk>> = {
  laptop: LAPTOP,
  'a full HD screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': { width: 320, height: 508, ratio: 2, world: 1, touch: true, others: 12 },
  'a phone on its side': { width: 844, height: 390, ratio: 3, world: 2, touch: true, others: 12 },
};

/** The box somebody on a place is pressed in, as `ui/teamView.ts` draws it. */
const boxOf = ({ x, y, tall }: Stand, wide: number): Box => {
  const even = wide - (wide % 2);
  return { x: x - even / 2, y: y - tall, width: even, height: tall + UNDERFOOT };
};
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('where everybody on TEAM stands', () => {
  it.each(Object.entries(EVERY).flatMap(([name, ask]) => [0, 3, 12, 60].map((others) => [`${name}, ${others} at home`, { ...ask, others }] as const)))(
    'is all on the glass, and nobody is in front of what presses somebody else: %s',
    (_, ask) => {
      const room = teamRoom(ask);
      expect(room.width * room.unit).toBeLessThanOrEqual(ask.width);
      expect(room.height * room.unit).toBeLessThanOrEqual(ask.height);
      expect(room.seats).toHaveLength(SEATS);
      const boxes = [...room.seats.map((stand) => boxOf(stand, room.seat - 2)), ...room.places.map((stand) => boxOf(stand, room.pitch - 4))];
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

  it('draws a game pixel in whole ones of the screen', () => {
    for (const [name, ask] of Object.entries(EVERY)) {
      const { unit } = teamRoom(ask);
      expect(unit * ask.ratio, name).toBeCloseTo(Math.round(unit * ask.ratio), 5);
    }
  });

  it('halves the bench on an upright phone, and has the gate beside it where there is room', () => {
    expect(teamRoom(LAPTOP).benches).toHaveLength(1);
    expect(teamRoom(LAPTOP).gate).not.toBeNull();
    expect(teamRoom(TALL).benches).toHaveLength(2);
  });

  it('has room on a laptop for a long lawn of them', () => {
    expect(teamRoom(LAPTOP).places.length).toBeGreaterThanOrEqual(8);
  });

  it('is the same room however many of them are at home, with only its rows further apart for fewer', () => {
    for (const [name, ask] of Object.entries(EVERY)) {
      const all = teamRoom({ ...ask, others: 16 });
      for (const home of [1, 5, 9, 13, 16]) {
        const some = teamRoom({ ...ask, others: 16, home });
        expect({ ...some, rows: 0, places: 0, crowded: 0 }, `${name}, ${home} at home`).toEqual({ ...all, rows: 0, places: 0, crowded: 0 });
        expect(some.rows, name).toBe(Math.min(all.rows, Math.ceil(home / all.columns)));
      }
    }
  });

  it('is crowded only once it has every row it can and there could still be more', () => {
    expect(teamRoom({ ...TALL, others: 60 }).crowded).toBe(true);
    expect(teamRoom({ ...TALL, others: 60, home: 4 }).crowded).toBe(false);
    expect(teamRoom({ ...TALL, others: 4 }).crowded).toBe(false);
  });
});

describe('the room as it is painted', () => {
  it.each(Object.entries(EVERY))('fills the glass: %s', (_, ask) => {
    const room = teamRoom(ask);
    const picture = new Uint8ClampedArray(room.width * room.height * 4);
    paintTeamRoom(picture, room);
    expect(picture.every((value, at) => at % 4 !== 3 || value === 255)).toBe(true);
  });
});
