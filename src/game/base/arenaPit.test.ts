import { describe, expect, it } from 'vitest';
import { buildMinimap, type Minimap } from '../world/minimap';
import type { Material } from '../world/tileset/materials';
import { FLOORS_KEPT, condensedFloor, keptPaints, paintPitFloor, paintedPitFloor, pitFloorKey, recondenseFloor } from './arenaPit';
import type { PitHeld } from './pitHeldCloud';

/** A small map, all open grass, walked within `walked` of its top-left. */
function picture(walked: number): Minimap {
  const size = 40;
  const surveyed = new Set<number>();
  for (let y = 0; y < walked; y += 1) {
    for (let x = 0; x < walked; x += 1) {
      surveyed.add(y * size + x);
    }
  }
  return buildMinimap({
    map: {
      width: size,
      height: size,
      terrain: Array.from({ length: size }, () => Array<Material>(size).fill('grass')),
      collision: Array.from({ length: size }, () => Array<boolean>(size).fill(false)),
    },
    surveyed,
  });
}

/** The portal's cloud over the floor's middle, named as the steps still over the vale are. */
const heldOver = (key: string): PitHeld => ({
  key,
  at: (x, y) => Math.abs(x - 512) < 40 && Math.abs(y - 512) < 40,
  depth: (x, y) => 40 - Math.max(Math.abs(x - 512), Math.abs(y - 512)),
  deepest: 40,
});

describe("the pit's floor, painted once for what it shows (the phone hunt, 9 Dec 2026)", () => {
  it('is named by everything it is painted from: the same for a picture redrawn the same, another for the ground walked, the hour, the held cloud or the ground under it', () => {
    const key = pitFloorKey(picture(10), 'day', { ground: picture(40), held: heldOver('mill+moor') });
    expect(pitFloorKey(picture(10), 'day', { ground: picture(40), held: heldOver('mill+moor') })).toBe(key);
    const others = [
      pitFloorKey(picture(12), 'day', { ground: picture(40), held: heldOver('mill+moor') }),
      pitFloorKey(picture(10), 'night', { ground: picture(40), held: heldOver('mill+moor') }),
      pitFloorKey(picture(10), 'day', { ground: picture(40), held: heldOver('mill') }),
      pitFloorKey(picture(10), 'day', { ground: picture(40), held: null }),
      pitFloorKey(picture(10), 'day', { ground: picture(30), held: heldOver('mill+moor') }),
      pitFloorKey(picture(10), 'day', { held: heldOver('mill+moor') }),
    ];
    expect(new Set([key, ...others]).size).toBe(others.length + 1);
  });

  it('keeps the floor from before the jump while the one now is painted, and lets the oldest go for a third', () => {
    expect(FLOORS_KEPT).toBe(2);
    let painted = 0;
    const kept = keptPaints<string>(FLOORS_KEPT);
    const paint = (name: string) => () => {
      painted += 1;
      return name;
    };
    kept('before the jump', paint('before'));
    kept('now', paint('now'));
    // A homecoming: the hall has just painted the floor now, and asks for both again.
    expect(kept('before the jump', paint('again'))).toBe('before');
    expect(kept('now', paint('again'))).toBe('now');
    expect(painted).toBe(2);
    kept('a third', paint('third'));
    expect(kept('now', paint('again'))).toBe('now');
    expect(painted).toBe(3);
    expect(kept('before the jump', paint('painted again'))).toBe('painted again');
    expect(painted).toBe(4);
  });

  it('is the floor paintPitFloor paints, pixel for pixel, handed back the same when asked again', () => {
    const floor = paintedPitFloor(picture(10), 'day');
    const painted = paintPitFloor(picture(10), 'day');
    const bytes = (data: Uint8ClampedArray) => Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    expect(bytes(floor.data).equals(bytes(painted.data))).toBe(true);
    expect(paintedPitFloor(picture(10), 'day')).toBe(floor);
  });
});

describe('a step of cloud lifting, condensed again where it lifted (recondenseFloor)', () => {
  /** A seeded floor of noise, so every pixel of a condensed picture is a different mean. */
  function noiseFloor(width: number, height: number, seed: number): { data: Uint8ClampedArray; width: number } {
    let state = seed;
    const next = (): number => {
      state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
      return state % 256;
    };
    const data = new Uint8ClampedArray(width * height * 4);
    for (let at = 0; at < data.length; at += 1) {
      data[at] = at % 4 === 3 ? 255 : next();
    }
    return { data, width };
  }

  // Whole and part squares, spans above and below a pixel and not whole, as the portal's zoom and its many hole sizes give.
  const cases = [
    { square: { left: 0, top: 0, width: 96, height: 96 }, size: { width: 41, height: 29 } },
    { square: { left: 7.25, top: 3.5, width: 61.5, height: 70.75 }, size: { width: 37, height: 53 } },
    { square: { left: 10, top: 12, width: 20, height: 18 }, size: { width: 47, height: 31 } },
    { square: { left: 0, top: 0, width: 96, height: 96 }, size: { width: 96, height: 96 } },
  ];

  it.each(cases)('draws what condensing the whole floor again draws, through $square.width x $square.height at $size.width x $size.height', ({ square, size }) => {
    const floor = noiseFloor(96, 96, 7);
    const picture = condensedFloor(floor, square, size);
    const lifted = noiseFloor(96, 96, 11);
    // A few steps, each clearing scattered pixels and a solid run, as the dithered roll does.
    for (let step = 0; step < 4; step += 1) {
      const changed: number[] = [];
      for (let at = step; at < 96 * 96; at += 37 + step * 13) {
        changed.push(at);
      }
      for (let at = 96 * (20 + step * 9) + 5; at < 96 * (20 + step * 9) + 60; at += 1) {
        changed.push(at);
      }
      for (const at of changed) {
        floor.data.set(lifted.data.subarray(at * 4, at * 4 + 3), at * 4);
      }
      recondenseFloor(floor, square, picture, changed);
      expect(picture.data).toEqual(condensedFloor(floor, square, size).data);
    }
  });
});

