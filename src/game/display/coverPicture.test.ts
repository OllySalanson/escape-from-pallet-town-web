import { describe, expect, it } from 'vitest';
import { coverPicture } from './coverPicture';

/** The edges a cover draws the picture to, as left, top, right and bottom. */
function edges(picture: { width: number; height: number }, stage: { width: number; height: number }): number[] {
  const { x, y, scale } = coverPicture(picture, stage);
  return [x - (picture.width * scale) / 2, y - (picture.height * scale) / 2, x + (picture.width * scale) / 2, y + (picture.height * scale) / 2];
}

describe('a picture covering the stage', () => {
  it('fills a stage of its own shape exactly, where it was drawn', () => {
    expect(edges({ width: 1080, height: 1086 }, { width: 360, height: 362 })).toEqual([0, 0, 360, 362]);
  });

  it('covers a stage grown taller under it, as a phone does when its address bar slides away', () => {
    const [left, top, right, bottom] = edges({ width: 1080, height: 1086 }, { width: 360, height: 422 });
    expect(left).toBeLessThanOrEqual(0);
    expect(top).toBeCloseTo(0);
    expect(right).toBeGreaterThanOrEqual(360);
    expect(bottom).toBeCloseTo(422);
    expect(left).toBeCloseTo(360 - right);
  });

  it('covers a stage grown wider under it, its overflow even top and bottom', () => {
    const [left, top, right, bottom] = edges({ width: 800, height: 520 }, { width: 900, height: 520 });
    expect([left, right]).toEqual([0, 900]);
    expect(top).toBeLessThan(0);
    expect(bottom).toBeCloseTo(520 - top);
  });

  it('keeps a picture with no size at its own scale', () => {
    expect(coverPicture({ width: 0, height: 0 }, { width: 360, height: 422 })).toEqual({ x: 180, y: 211, scale: 1 });
  });
});
