import { describe, expect, it } from 'vitest';
import { buildMinimap, type Minimap } from '../world/minimap';
import type { Material } from '../world/tileset/materials';
import {
  FLOORS_KEPT,
  PIT_EDGE_DRIFT,
  PIT_EDGE_SOFTNESS,
  PIT_FLOOR_SIZE,
  condensedFloor,
  isGroundKnown,
  keptPaints,
  knownEdgeField,
  paintPitFloor,
  paintedPitFloor,
  pitFloorKey,
  recondenseFloor,
} from './arenaPit';
import { pitFrameFor } from './arenaHall';
import { cloudEdgeField } from './cloudEdge';
import { cloudEdgeDrifted } from './harbourCloudPaint';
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

describe("the pit floor's cloud edge, made only round the known ground (the phone hunt, 9 Dec 2026)", () => {
  /** A picture `width` by `height` whose known tiles are those `known` says, the rest unwalked. */
  function walked(width: number, height: number, known: (x: number, y: number) => string | null): Minimap {
    const rows = Array.from({ length: height }, (_row, y) =>
      Array.from({ length: width }, (_column, x) => known(x, y) ?? ' ').join(''),
    );
    return { width, height, rows } as unknown as Minimap;
  }

  /** Seeded lumps of walked ground, roads and marks, as a save that has raided a while draws. */
  function lumps(seed: number): (x: number, y: number) => string | null {
    const hash = (x: number, y: number): number => {
      const value = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43_758.5453;
      return value - Math.floor(value);
    };
    return (x, y) => {
      const blob = Math.sin(x / 5 + seed) + Math.cos(y / 4 - seed) > 1.1;
      if (!blob) return null;
      const roll = hash(x, y);
      return roll < 0.02 ? 'X' : roll < 0.3 ? 'T' : roll < 0.5 ? ',' : 'g';
    };
  }

  const pictures: readonly (readonly [string, Minimap])[] = [
    ['a new save: one patch of a square walked', walked(96, 80, (x, y) => (x >= 40 && x < 46 && y >= 30 && y < 35 ? 'g' : null))],
    ['one tile', walked(96, 80, (x, y) => (x === 7 && y === 70 ? '.' : null))],
    ['lumps all over, an odd width so the map sits half a pixel in', walked(97, 61, lumps(3))],
    ['lumps on a small map drawn large', walked(23, 31, lumps(8))],
    ['all of it walked, out to every edge', walked(48, 48, (x, y) => ((x + y) % 7 === 0 ? 'T' : 'g'))],
  ];

  it.each(pictures)('reads on every known pixel what the field over the whole floor reads: %s', (_name, picture) => {
    const size = PIT_FLOOR_SIZE;
    const frame = pitFrameFor(picture.width, picture.height);
    const offsetX = (size - frame.width * frame.scale) / 2;
    const offsetY = (size - frame.height * frame.scale) / 2;
    const known = (x: number, y: number): boolean =>
      isGroundKnown(picture.rows[Math.floor((y - offsetY) / frame.scale)]?.[Math.floor((x - offsetX) / frame.scale)]);
    const whole = cloudEdgeField(size, size, 1, (x, y) => !known(x, y), PIT_EDGE_SOFTNESS);
    const round = knownEdgeField(picture, size, offsetX, offsetY, frame.scale)!;
    expect(round.field.columns * round.field.rows).toBeLessThan(whole.columns * whole.rows);
    let read = 0;
    let differ = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        // Every pixel the painter reads the field on (known by its own corner, as it asks), and every pixel known by its middle.
        if (!known(x, y) && !known(x + 0.5, y + 0.5)) continue;
        read += 1;
        if (cloudEdgeDrifted(round.field, x, y, PIT_EDGE_DRIFT, round.origin) !== cloudEdgeDrifted(whole, x, y, PIT_EDGE_DRIFT)) differ += 1;
      }
    }
    expect(read).toBeGreaterThan(0);
    expect(differ).toBe(0);
  });

  it('is not made at all with nothing known, where it is never read', () => {
    expect(knownEdgeField(walked(40, 40, () => null), PIT_FLOOR_SIZE, 320, 320, 9)).toBeNull();
  });
});

