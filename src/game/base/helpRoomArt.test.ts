import { describe, expect, it } from 'vitest';
import { BOARD, FLOOR_KEYS, helpRoom, KEY_FACE, KEY_FRONT, onKey, paintHelpRoom, paintKey, paintSign, SIGN, type HelpRoomAsk, type KeyLook, type KeySign } from './helpRoomArt';
import { floorboards } from './roomGround';

const LAPTOP: HelpRoomAsk = { width: 1280, height: 720, ratio: 1, world: 3 };
const WINDOWS: Readonly<Record<string, HelpRoomAsk>> = {
  laptop: LAPTOP,
  'a wide laptop': { ...LAPTOP, width: 1366, height: 768 },
  'a big screen': { ...LAPTOP, width: 1920, height: 1000, world: 4 },
  'an old screen': { ...LAPTOP, width: 1024, height: 768, world: 2 },
  'a small window': { ...LAPTOP, width: 800, height: 600, world: 2 },
  'a low window': { ...LAPTOP, width: 640, height: 360, world: 1 },
  'a sharp screen': { ...LAPTOP, width: 1440, height: 900, ratio: 2 },
};

describe('the keyboard on the floor', () => {
  it('is on the glass in every window with you in front of it, clear of the foot', () => {
    for (const [name, ask] of Object.entries(WINDOWS)) {
      const room = helpRoom(ask);
      expect(room.width * room.unit, name).toBeLessThanOrEqual(ask.width);
      expect(room.height * room.unit, name).toBeLessThanOrEqual(ask.height);
      expect(room.board.x, name).toBeGreaterThanOrEqual(5);
      expect(room.board.x + BOARD.wide, name).toBeLessThanOrEqual(room.width - 5);
      // What is caught on somebody's head on the back row is still on the glass.
      expect(room.board.y, name).toBeGreaterThanOrEqual(24);
      expect(room.you.y - 21, name).toBeGreaterThan(room.board.y + BOARD.tall);
      expect(room.you.y, name).toBeLessThan(room.foot.y);
      expect(Number.isInteger(room.unit * ask.ratio), name).toBe(true);
    }
    expect(helpRoom(LAPTOP).unit).toBe(3);
  });

  it('is laid as the one under your hands is, with no key over another', () => {
    expect(new Set(FLOOR_KEYS.map(({ code }) => code)).size).toBe(FLOOR_KEYS.length);
    for (const row of [0, 28, 56, 84]) {
      const keys = FLOOR_KEYS.filter(({ y }) => y === row).sort((a, b) => a.x - b.x);
      keys.slice(1).forEach((key, at) => expect(key.x, key.code).toBe(keys[at].x + keys[at].wide + 2));
      expect(keys[0].x).toBe(0);
      expect(keys[keys.length - 1].x + keys[keys.length - 1].wide).toBe(BOARD.wide);
    }
    const letters = (y: number): string => FLOOR_KEYS.filter((key) => key.y === y && key.cap.length === 1).map(({ cap }) => cap).join('');
    expect([letters(0), letters(28), letters(56)]).toEqual(['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']);
  });

  it('has room on every key for somebody to stand on it', () => {
    const room = helpRoom(LAPTOP);
    for (const key of FLOOR_KEYS) {
      const feet = onKey(room, key);
      expect(feet.x).toBeGreaterThan(room.board.x + key.x);
      expect(feet.x).toBeLessThan(room.board.x + key.x + key.wide);
      expect(feet.y).toBeLessThan(room.board.y + key.y + KEY_FACE);
    }
  });
});

const painted = (look: Partial<KeyLook>): Uint8ClampedArray => {
  const into = new Uint8ClampedArray(24 * (KEY_FACE + KEY_FRONT) * 4);
  paintKey(into, 24, { live: true, down: false, looked: false, ...look });
  return into;
};
const top = (picture: Uint8ClampedArray): number => Array.from({ length: KEY_FACE + KEY_FRONT }, (_row, y) => y).find((y) => picture[(y * 24 + 12) * 4 + 3] > 0) ?? -1;

describe('a key', () => {
  it('stands up when it does something here, goes down when it is jumped on, and lies flat when it does nothing', () => {
    expect([painted({}), painted({ down: true }), painted({ live: false }), painted({ live: false, down: true })].map(top)).toEqual([0, 3, 3, 4]);
  });

  it('is brighter by far than one that does nothing', () => {
    const face = (picture: Uint8ClampedArray): number => picture[(12 * 24 + 12) * 4];
    expect(face(painted({})) - face(painted({ live: false }))).toBeGreaterThan(100);
  });

  it('is edged in gold when the foot is about it, and points when it is one of the four', () => {
    const differ = (one: Uint8ClampedArray, other: Uint8ClampedArray): number => one.filter((byte, at) => byte !== other[at]).length;
    expect(differ(painted({ looked: true }), painted({}))).toBeGreaterThan(60);
    const ways = (['up', 'down', 'left', 'right'] as const).map((points) => painted({ points }));
    ways.forEach((one, at) => ways.slice(at + 1).forEach((other) => expect(differ(one, other)).toBeGreaterThan(0)));
  });
});

it('draws everything that sits on a key whole, with a dark edge it is read by', () => {
  for (const sign of ['talk', 'dex', 'look', 'sound', 'letter', 'full'] as KeySign[]) {
    const drawn: string[] = [];
    paintSign((x, y, ink) => {
      expect(x >= 0 && x < SIGN && y >= 0 && y < SIGN, sign).toBe(true);
      drawn.push(ink.join());
    }, sign);
    expect(drawn.length, sign).toBeGreaterThan(50);
    expect(drawn.filter((ink) => ink === '38,32,40').length, sign).toBeGreaterThan(20);
  }
});

it('lays the tray on the ground, and leaves the corners of the glass to the place it is opened over', () => {
  const room = helpRoom(LAPTOP);
  const into = new Uint8ClampedArray(room.width * room.height * 4);
  paintHelpRoom(into, room, floorboards());
  const seen = (x: number, y: number): number => into[(Math.round(y) * room.width + Math.round(x)) * 4 + 3];
  expect(seen(room.board.x + 10, room.board.y + 10)).toBe(255);
  expect(seen(room.you.x, room.you.y)).toBe(255);
  expect(seen(0, 0)).toBe(0);
});
