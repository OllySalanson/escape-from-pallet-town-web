import { describe, expect, it } from 'vitest';
import { buildMinimap, type Minimap } from '../world/minimap';
import type { Material } from '../world/tileset/materials';
import { FLOORS_KEPT, keptPaints, paintPitFloor, paintedPitFloor, pitFloorKey } from './arenaPit';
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
