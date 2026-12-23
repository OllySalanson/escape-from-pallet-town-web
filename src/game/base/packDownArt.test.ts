import { describe, expect, it } from 'vitest';
import { FINGERTIP, type Box } from './bagRoomArt';
import { bubbleAside, groundRoundHere, packDown, paintPackDown, type PackDownAsk } from './packDownArt';
import { GROUND_TILE } from './roomGround';
import { UNDERFOOT } from './teamRoomArt';

const PACKS = [{ width: 4, height: 3 }, { width: 6, height: 3 }, { width: 6, height: 5 }];
const LAPTOP: PackDownAsk = { width: 1280, height: 720, ratio: 1, world: 3, touch: false, pack: PACKS[1], team: 1 };
/** 412x915 and 375x667 with the browser's bar and the home bar off them, the smallest phone there is, and one on its side. */
const TALL = { ...LAPTOP, width: 412, height: 855, ratio: 2.625, world: 2, touch: true };
const SMALL = { ...TALL, width: 375, height: 607, ratio: 2 };
const LEAST = { ...TALL, width: 320, height: 508, ratio: 2, world: 1 };
const SIDEWAYS = { ...TALL, width: 844, height: 390, ratio: 3 };
const WINDOWS: Readonly<Record<string, PackDownAsk>> = {
  laptop: LAPTOP,
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': LEAST,
  'a phone on its side': SIDEWAYS,
};
const EVERY = Object.entries(WINDOWS).flatMap(([name, ask]) =>
  PACKS.flatMap((pack) => [1, 2, 3, 4, 5, 6].map((team) => [`${name}, a pack of ${pack.width}x${pack.height}, ${team} on the raid`, { ...ask, pack, team }] as const)),
);

const inside = (inner: Box, outer: Box): boolean =>
  inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('the pack put down on a raid', () => {
  it('has everybody and everything on the glass, and nothing to press over anything else to press', () => {
    const faults: string[] = [];
    for (const [name, ask] of EVERY) {
      const room = packDown(ask);
      const glass = { x: 0, y: 0, width: room.width, height: room.height };
      const wide = room.pitch - 4;
      const presses: readonly (readonly [string, Box])[] = [
        ['the squares', room.squares],
        ['the foot', room.foot],
        ['the ground', room.ground],
        ...room.places.map(({ x, y, tall }, at) => [`place ${at}`, { x: x - wide / 2, y: y - tall, width: wide, height: tall + UNDERFOOT }] as const),
      ];
      if (room.places.length !== ask.team || room.width * room.unit > ask.width || room.height * room.unit > ask.height) {
        faults.push(`${name}: does not fit its window`);
      }
      for (const [what, box] of presses) {
        if (!inside(box, glass)) {
          faults.push(`${name}: ${what} is off the glass`);
        }
      }
      presses.forEach(([one, a], at) => presses.slice(at + 1).forEach(([other, b]) => meet(a, b) && faults.push(`${name}: ${one} is over ${other}`)));
    }
    expect(faults).toEqual([]);
  });

  it('gives a finger a whole fingertip for everything', () => {
    for (const [name, ask] of EVERY.filter(([, { touch }]) => touch)) {
      const room = packDown(ask);
      expect(room.cell * room.unit, name).toBeGreaterThanOrEqual(FINGERTIP - 0.01);
      expect((room.pitch - 4) * room.unit, name).toBeGreaterThanOrEqual(FINGERTIP - 0.01);
      for (const { tall } of room.places) {
        expect((tall + UNDERFOOT) * room.unit, name).toBeGreaterThanOrEqual(FINGERTIP - 0.01);
      }
    }
  });

  it('always keeps a row up against the front of the bag, so a thing put down makes nothing else smaller', () => {
    // The first film of it, 22 Dec 2026: one POKé BALL put down took the whole picture from three times to twice its size.
    for (const [name, ask] of EVERY) {
      const { ground, squares, columns, cell } = packDown(ask);
      expect(ground.y, name).toBeGreaterThanOrEqual(squares.y + squares.height);
      expect(ground.height, name).toBe(cell);
      expect(columns, name).toBeGreaterThanOrEqual(4);
    }
  });

  it('stands the back row clear of the front one where a phone is tall enough', () => {
    const back = (ask: PackDownAsk): number => {
      const { bag, places } = packDown({ ...ask, team: 6 });
      return bag.y - places[3].y;
    };
    expect(back(TALL)).toBeGreaterThan(back(SMALL) + 20);
  });

  it('holds a thing out over somebody without hiding whoever is behind them, however small the phone', () => {
    for (const [name, ask] of EVERY) {
      const room = packDown(ask);
      room.places.forEach(({ x, y }, index) => {
        for (const head of [30, 44, 58]) {
          const aside = bubbleAside(room, index, head);
          const bubble = { x: x + aside - 16, y: y - head - 32, width: 32, height: 28 };
          expect(aside === 0 || (bubble.x >= 0 && bubble.x + bubble.width <= room.width), `${name}: off the glass over ${index}`).toBe(true);
          room.places.forEach((other, at) => {
            const face = { x: other.x - 6, y: other.y - 40, width: 12, height: 24 };
            expect(at !== index && meet(bubble, face), `${name}: ${head} tall, over ${index} hides ${at}`).toBe(false);
          });
        }
      });
    }
    // With nobody behind them it is straight over their head.
    expect(bubbleAside(packDown({ ...SMALL, team: 3 }), 1, 44)).toBe(0);
  });

  it('is drawn as big as the raid is on a laptop, with six of them and the pack most are wearing', () => {
    for (const pack of PACKS.slice(0, 2)) {
      for (const team of [1, 6]) {
        expect(packDown({ ...LAPTOP, pack, team }).unit).toBe(3);
      }
    }
    expect(packDown({ ...SMALL, team: 6 }).unit).toBe(2);
  });

  it('leaves the raid to be seen round it on a laptop, and is ground from edge to edge on a phone', () => {
    const corners = (ask: PackDownAsk): readonly number[] => {
      const room = packDown(ask);
      const into = new Uint8ClampedArray(room.width * room.height * 4);
      paintPackDown(into, room);
      return [0, room.width - 1, (room.height - 1) * room.width, room.width * room.height - 1].map((at) => into[at * 4 + 3]);
    };
    expect(corners({ ...LAPTOP, team: 6 })).toEqual([0, 0, 0, 0]);
    expect(corners({ ...SMALL, team: 6 })).toEqual([255, 255, 255, 255]);
  });

  it('is made of the ground the player is on', () => {
    const room = packDown(LAPTOP);
    const red = new Uint8ClampedArray(GROUND_TILE * GROUND_TILE * 4).map((_, at) => [200, 40, 40, 255][at % 4]);
    const into = new Uint8ClampedArray(room.width * room.height * 4);
    paintPackDown(into, room, red);
    const at = ((room.bag.y + 30) * room.width + room.bag.x + room.bag.width + 20) * 4;
    expect(into[at]).toBeGreaterThan(into[at + 1] * 2);
  });

  it('takes the ground there is most of round them, not the doorstep they are on', () => {
    const tiles = Array.from({ length: 9 }, (_, y) => Array.from({ length: 9 }, (__, x) => (x === 4 && y === 4 ? 7 : x === 0 ? -1 : 3)));
    expect(groundRoundHere(tiles, { x: 4, y: 4 })).toBe(3);
    expect(groundRoundHere([[-1]], { x: 0, y: 0 })).toBe(-1);
    // A pier: what nobody could stand on is not what they are standing on.
    expect(groundRoundHere(tiles, { x: 4, y: 4 }, (x, y) => x === 4 && y === 4)).toBe(7);
  });
});
