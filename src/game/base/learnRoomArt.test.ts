import { describe, expect, it } from 'vitest';
import { PokemonType } from '../pokemon/PokemonType';
import { FINGERTIP, type Box } from './bagRoomArt';
import { BUBBLE, floorboards, learnRoom, NAMED, paintBubble, paintLearnRoom, paintShine, SHINES, TYPE_INK, type LearnRoomAsk } from './learnRoomArt';
import { GROUND_TILE } from './packDownArt';
import { UNDERFOOT } from './teamRoomArt';

const LAPTOP: LearnRoomAsk = { width: 1280, height: 720, ratio: 1, world: 3, touch: false, head: 40 };
/** 412x915 and 375x667 as the game has the whole glass of them, the smallest phone there is, and one on its side. */
const TALL = { ...LAPTOP, width: 412, height: 915, ratio: 2.625, world: 2, touch: true };
const SMALL = { ...TALL, width: 375, height: 667, ratio: 2 };
const WINDOWS: Readonly<Record<string, LearnRoomAsk>> = {
  laptop: LAPTOP,
  'a big screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall phone': TALL,
  'a small phone': SMALL,
  'the smallest phone': { ...TALL, width: 320, height: 568, ratio: 2, world: 1 },
  'a phone on its side': { ...TALL, width: 844, height: 390, ratio: 3 },
  'a small phone on its side': { ...TALL, width: 667, height: 375, ratio: 2 },
  'the lowest window there is': { ...TALL, width: 740, height: 308, ratio: 3 },
  'a narrow phone': { ...TALL, width: 360, height: 740, ratio: 3 },
  'a tablet': { ...TALL, width: 768, height: 1024, ratio: 2 },
};
/** Nobody at all, a small one, and the tallest there is. */
const EVERY = Object.entries(WINDOWS).flatMap(([name, ask]) => [16, 40, 64].map((head) => [`${name}, somebody ${head} tall`, { ...ask, head }] as const));
/** The longest name a move has, and a pixel of its outline each side (`moveChooser.test.ts` measures them). */
const LONGEST_NAME = 74;

const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe('where four moves and a fifth hang', () => {
  it('has all of it on the glass, and no bubble or name over another, over them, or over the foot', () => {
    const faults: string[] = [];
    for (const [name, ask] of EVERY) {
      const room = learnRoom(ask);
      if (room.width * room.unit > ask.width || room.height * room.unit > ask.height || room.places.length !== 4) {
        faults.push(`${name}: does not fit its window`);
      }
      const hung = [['the new one', room.incoming] as const, ...room.places.map((place, at) => [`move ${at}`, place] as const)];
      const boxes: (readonly [string, Box])[] = [
        ['the foot', room.foot],
        ['them', { x: room.stand.x - 32, y: room.stand.y - room.stand.tall, width: 64, height: room.stand.tall + UNDERFOOT }],
        ...hung.flatMap(([what, { x, y }]) => [
          [what, { x: x - BUBBLE / 2, y: y - BUBBLE / 2, width: BUBBLE, height: BUBBLE }] as const,
          [`the name of ${what}`, { x: x - LONGEST_NAME / 2, y: y + BUBBLE / 2, width: LONGEST_NAME, height: NAMED }] as const,
        ]),
      ];
      for (const [what, box] of boxes) {
        if (box.x < 0 || box.y < 0 || box.x + box.width > room.width || box.y + box.height > room.height) {
          faults.push(`${name}: ${what} is off the glass`);
        }
      }
      boxes.forEach(([one, a], at) => boxes.slice(at + 1).forEach(([other, b]) => meet(a, b) && faults.push(`${name}: ${one} is over ${other}`)));
    }
    expect(faults).toEqual([]);
  });

  it('hangs the new one right over their head, higher than any other on a wide screen', () => {
    for (const [name, ask] of EVERY) {
      const room = learnRoom(ask);
      expect(room.incoming.x, name).toBe(room.stand.x);
      expect(room.incoming.y, name).toBeLessThan(room.stand.y - room.stand.tall);
      if (!room.stackedFoot) {
        expect(Math.min(...room.places.map(({ y }) => y)), name).toBeGreaterThan(room.incoming.y);
      }
    }
  });

  it('gives a finger a whole fingertip for each of them, two game pixels to a CSS one on either phone', () => {
    for (const [name, ask] of EVERY.filter(([, { touch }]) => touch)) {
      expect(BUBBLE * learnRoom(ask).unit, name).toBeGreaterThanOrEqual(FINGERTIP - 0.01);
    }
    for (const ask of [TALL, SMALL]) {
      expect(learnRoom({ ...ask, head: 64 }).unit).toBeGreaterThanOrEqual(2);
    }
  });

  it('is drawn as big as the game round it on a laptop', () => {
    expect(learnRoom({ ...LAPTOP, head: 64 }).unit).toBe(3);
  });

  it('draws one pixel as a whole number of the screen’s, wherever the window lets it', () => {
    for (const [name, ask] of EVERY) {
      const device = learnRoom(ask).unit * ask.ratio;
      expect(Math.abs(device - Math.round(device)), name).toBeLessThan(0.001);
    }
  });
});

describe('what it is painted as', () => {
  const pixelsOf = (width: number, height: number, paint: (put: (x: number, y: number, ink: readonly number[]) => void) => void) => {
    const seen = new Map<string, string>();
    paint((x, y, ink) => {
      expect(x >= 0 && y >= 0 && x < width && y < height, `${x}, ${y}`).toBe(true);
      seen.set(`${x},${y}`, ink.join());
    });
    return seen;
  };

  it('is lit where they stand, with the fight still seen in its corners on a laptop and none of it on a phone', () => {
    for (const [ask, corner] of [[LAPTOP, 0], [TALL, 255]] as const) {
      const room = learnRoom(ask);
      const pixels = new Uint8ClampedArray(room.width * room.height * 4);
      paintLearnRoom(pixels, room, floorboards());
      const alphaAt = (x: number, y: number) => pixels[(y * room.width + x) * 4 + 3];
      expect(alphaAt(room.stand.x, room.stand.y)).toBe(255);
      expect(alphaAt(0, 0)).toBe(corner);
    }
  });

  it('gives every type a bubble of its own colour, and one that is looked at a gold rim', () => {
    const bubbles = Object.values(PokemonType).map((type) => [...pixelsOf(BUBBLE, BUBBLE, (put) => paintBubble(put, TYPE_INK[type], false))].join('|'));
    expect(new Set(bubbles).size).toBe(Object.keys(TYPE_INK).length);
    const [plain, lit] = [false, true].map((looked) => pixelsOf(BUBBLE, BUBBLE, (put) => paintBubble(put, TYPE_INK[PokemonType.Fire], looked)));
    expect(plain.get('18,0')).not.toBe(lit.get('18,0'));
    // The same shape, so nothing jumps as the cursor comes to it.
    expect([...plain.keys()]).toEqual([...lit.keys()]);
  });

  it('shines two ways by turns, and only out from behind the bubble', () => {
    const shine = pixelsOf(SHINES * 2, SHINES, (put) => paintShine(put));
    const beats = [0, 1].map((beat) => [...shine.keys()].map((at) => at.split(',').map(Number)).filter(([x]) => Math.floor(x / SHINES) === beat).map(([x, y]) => `${x % SHINES},${y}`));
    expect(beats[0]).not.toEqual(beats[1]);
    expect(beats[0].length).toBeGreaterThan(100);
  });

  it('has boards to stand on in a room, whole and with no hole in them', () => {
    const boards = floorboards();
    expect(boards).toHaveLength(GROUND_TILE * GROUND_TILE * 4);
    expect(boards.every((value, at) => at % 4 !== 3 || value === 255)).toBe(true);
  });
});
