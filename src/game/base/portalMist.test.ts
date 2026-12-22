import { describe, expect, it } from 'vitest';
import { layMist, type MistPixels } from './portalMist';

/** Pixels from a seeded stream, a share of them with no alpha at all. */
function pixels(width: number, height: number, seed: number, clear: number): MistPixels {
  let state = seed >>> 0;
  const next = (): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
  const data = new Uint8ClampedArray(width * height * 4);
  for (let at = 0; at < data.length; at += 4) {
    data[at] = Math.floor(next() * 256);
    data[at + 1] = Math.floor(next() * 256);
    data[at + 2] = Math.floor(next() * 256);
    data[at + 3] = next() < clear ? 0 : 1 + Math.floor(next() * 255);
  }
  return { data, width, height };
}

/** The mist as `ArenaPortalView.drawFloor` laid it before the tables, word for word. */
function mistTheOldWay(base: MistPixels, mist: MistPixels, [r, g, b]: readonly [number, number, number], step: number, share: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(base.data);
  const shiftX = step;
  const shiftY = Math.floor(step / 3);
  for (let y = 0; y < base.height; y += 1) {
    const mistY = (((y + shiftY) % mist.height) + mist.height) % mist.height;
    for (let x = 0; x < base.width; x += 1) {
      const at = (y * base.width + x) * 4;
      if (out[at + 3] === 0) {
        continue;
      }
      const mistAt = (mistY * mist.width + ((((x + shiftX) % mist.width) + mist.width) % mist.width)) * 4;
      if (mist.data[mistAt + 3] === 0) {
        continue;
      }
      out[at] += (r - out[at]) * share;
      out[at + 1] += (g - out[at + 1]) * share;
      out[at + 2] += (b - out[at + 2]) * share;
    }
  }
  return out;
}

describe("the portal's mist (the phone hunt, 9 Dec 2026)", () => {
  it('lays exactly the pixels it laid worked out a pixel at a time, at every step, ink and share', () => {
    const base = pixels(97, 61, 7, 0.3);
    const mist = pixels(40, 23, 11, 0.5);
    const inks: readonly (readonly [number, number, number])[] = [[255, 255, 255], [0, 0, 0], [120, 133, 158], [255, 244, 176]];
    for (const ink of inks) {
      for (const step of [0, 1, 2, 3, 39, 40, 41, 299, 4000]) {
        for (const share of [0.38, 0.5, 0.123]) {
          const floor = { ...base, data: new Uint8ClampedArray(base.data) };
          layMist(floor, mist, ink, step, share);
          const expected = mistTheOldWay(base, mist, ink, step, share);
          expect(Buffer.from(floor.data).equals(Buffer.from(expected)), `ink ${ink.join(',')} step ${step} share ${share}`).toBe(true);
        }
      }
    }
  });

  it('leaves a pixel with no alpha, and one the mist is not over, as it was', () => {
    const floor = { data: new Uint8ClampedArray([10, 20, 30, 0, 10, 20, 30, 255]), width: 2, height: 1 };
    const mist = { data: new Uint8ClampedArray([0, 0, 0, 255, 0, 0, 0, 0]), width: 2, height: 1 };
    layMist(floor, mist, [255, 255, 255], 0, 0.38);
    expect([...floor.data]).toEqual([10, 20, 30, 0, 10, 20, 30, 255]);
    layMist(floor, mist, [255, 255, 255], 1, 0.38);
    expect([...floor.data.subarray(4)]).toEqual([103, 109, 116, 255]);
  });
});
