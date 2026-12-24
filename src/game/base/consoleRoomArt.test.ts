import { describe, expect, it } from 'vitest';
import { blocksDemo } from '../console/blocksDemo';
import { consoleRoom, eyesOn, lightConsoleRoom, paintConsoleRoom, paintTelly, TELLY, tellyGlow, tellyLit, tellyRings, type ConsoleRoomAsk } from './consoleRoomArt';
import { FINGERTIP, type Box } from './roomMeasures';

const LAPTOP: ConsoleRoomAsk = { width: 1280, height: 720, ratio: 1, world: 3, touch: false };
const PHONE: ConsoleRoomAsk = { ...LAPTOP, width: 412, height: 855, ratio: 2.625, world: 2, touch: true };
const WINDOWS: Readonly<Record<string, ConsoleRoomAsk>> = {
  laptop: LAPTOP,
  'a big screen': { ...LAPTOP, width: 1920, height: 1080, world: 4 },
  'a small window': { ...LAPTOP, width: 640, height: 480, world: 1 },
  'a tall window': { ...LAPTOP, width: 600, height: 800, world: 2 },
  'the smallest window': { ...LAPTOP, width: 480, height: 360, world: 1 },
  'a tall phone': PHONE,
  'a small phone': { ...PHONE, width: 375, height: 607, ratio: 2 },
  'the smallest phone': { ...PHONE, width: 320, height: 508, ratio: 2, world: 1 },
  'a narrow phone': { ...PHONE, width: 360, height: 680, ratio: 3 },
  'a phone on its side': { ...PHONE, width: 915, height: 360 },
  'the lowest window there is': { ...PHONE, width: 740, height: 308, ratio: 3 },
  'a small phone on its side': { ...PHONE, width: 667, height: 375, ratio: 2 },
  'a tablet': { ...PHONE, width: 768, height: 1024, ratio: 2 },
};
const EVERY = Object.entries(WINDOWS);

const meet = (a: Box, b: Box): boolean => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const body = ({ x, y }: { readonly x: number; readonly y: number }): Box => ({ x: x - 8, y: y - 21, width: 16, height: 22 });

describe('where everything in THE CONSOLE is', () => {
  it('has all of it on the glass, with the sheet, the telly and the two of you clear of each other', () => {
    const faults: string[] = [];
    for (const [name, ask] of EVERY) {
      const room = consoleRoom(ask);
      if (room.width * room.unit > ask.width || room.height * room.unit > ask.height) {
        faults.push(`${name}: does not fit its window`);
      }
      const all: Record<string, Box> = { telly: room.telly, sheet: room.sheet, you: body(room.you), partner: body(room.partner) };
      for (const [what, { x, y, width, height }] of Object.entries(all)) {
        if (x < 0 || y < 0 || x + width > room.width || y + height > room.foot.y) {
          faults.push(`${name}: ${what} is off the glass`);
        }
      }
      Object.entries(all).forEach(([what, one], at) =>
        Object.entries(all).slice(at + 1).forEach(([other, two]) => meet(one, two) && faults.push(`${name}: ${other} is over ${what}`)),
      );
      // The X, in the corner.
      const tip = ask.touch ? Math.ceil(FINGERTIP / room.unit - 0.01) : 17;
      if (meet({ x: 3, y: 3, width: tip, height: tip }, room.sheet) || meet({ x: 3, y: 3, width: tip, height: tip }, room.telly)) {
        faults.push(`${name}: the X is over something`);
      }
    }
    expect(faults).toEqual([]);
  });

  it('is drawn at the size the game is on a laptop, and one over the other on an upright phone', () => {
    const [laptop, phone] = [consoleRoom(LAPTOP), consoleRoom(WINDOWS['a small phone'])];
    expect(laptop.unit).toBe(3);
    expect(laptop.sheet.x).toBeGreaterThan(laptop.telly.x + laptop.telly.width);
    expect(phone.unit).toBeGreaterThanOrEqual(1.5);
    expect(phone.telly.y).toBeGreaterThan(phone.sheet.y + phone.sheet.height);
  });
});

describe('the light of it', () => {
  const room = consoleRoom(LAPTOP);
  const lit = (glow: ReturnType<typeof tellyGlow>, on = 1): Uint8ClampedArray => {
    const day = new Uint8ClampedArray(room.width * room.height * 4);
    paintConsoleRoom(day, room, { rug: 'red', hour: 'night' });
    const into = new Uint8ClampedArray(day.length);
    lightConsoleRoom(into, day, tellyRings(room), glow, on);
    return into;
  };
  const bright = (picture: Uint8ClampedArray, x: number, y: number): number => [0, 1, 2].reduce((sum, c) => sum + picture[(y * room.width + x) * 4 + c], 0);

  it('is on the rug in front of the telly and not in the far corners', () => {
    const picture = lit([255, 255, 255]);
    expect(bright(picture, room.partner.x + 24, room.partner.y - 12)).toBeGreaterThan(3 * bright(picture, room.width - 8, room.height - 8));
  });

  it('comes up with the telly, and is the colour of what is coming down it', () => {
    expect([0, 1, 2, 3, 4, 5].map((beat) => tellyLit({ beat, still: false }))).toEqual([0, 0.1, 0.24, 0.5, 0.8, 1]);
    expect(tellyLit({ beat: 0, still: true })).toBe(1);
    const spot = [room.partner.x + 24, room.partner.y - 12] as const;
    expect(bright(lit([255, 255, 255], 0), ...spot)).toBeLessThan(bright(lit([255, 255, 255]), ...spot) / 2);
    const colours = new Map(Array.from({ length: 300 }, (_, beat) => [blocksDemo(beat).falling?.kind, tellyGlow(beat).join()] as const));
    expect(new Set([...colours].filter(([kind]) => kind).map(([, glow]) => glow)).size).toBe(7);
  });
});

describe('whoever is sat by you', () => {
  it('watches the piece come down, and turns round to you when a row goes', () => {
    const seen = Array.from({ length: 900 }, (_, beat) => ({ eyes: eyesOn(beat), gone: blocksDemo(beat).clearing.length > 0 }));
    expect(seen.filter(({ eyes, gone }) => (eyes === 'down') !== gone)).toEqual([]);
    const sideOn = seen.filter(({ eyes }) => eyes === 'left').length;
    expect(sideOn).toBeGreaterThan(seen.length / 2);
    expect(seen.some(({ eyes }) => eyes === 'up')).toBe(true);
  });
});

describe('the telly', () => {
  const painted = (look: Partial<Parameters<typeof paintTelly>[1]>): Uint8ClampedArray => {
    const into = new Uint8ClampedArray(TELLY.wide * TELLY.tall * 4);
    paintTelly(into, { beat: 20, looked: false, still: false, ...look });
    return into;
  };
  const same = (one: Uint8ClampedArray, other: Uint8ClampedArray): boolean => one.every((byte, at) => byte === other[at]);

  it('has the best score on it once that is known', () => {
    expect(same(painted({}), painted({ top: 12_340 }))).toBe(false);
  });

  it('is dark as it is switched on, and plays a moment later', () => {
    expect(same(painted({ beat: 0 }), painted({ beat: 6 }))).toBe(false);
    expect(same(painted({ beat: 6 }), painted({ beat: 9 }))).toBe(false);
  });

  it('has the gold round it, and nowhere cut off, while the cursor is on it', () => {
    const [bare, lit] = [painted({}), painted({ looked: true })];
    const edge = (picture: Uint8ClampedArray): number => {
      let there = 0;
      for (let y = 0; y < TELLY.tall; y += 1) {
        for (let x = 0; x < TELLY.wide; x += 1) {
          there += (x === 0 || y === 0 || x === TELLY.wide - 1 || y === TELLY.tall - 1) && picture[(y * TELLY.wide + x) * 4 + 3] > 0 ? 1 : 0;
        }
      }
      return there;
    };
    expect(edge(bare)).toBe(0);
    expect(edge(lit)).toBeGreaterThan(100);
  });
});
