import { describe, expect, it } from 'vitest';
import { silhouetteFromMask, silhouettesCover } from './figureSilhouette';

// A 4x2 frame whose ink is its left column and its bottom-right pixel.
const MASK = { width: 4, height: 2, opaque: Uint8Array.of(1, 0, 0, 0, 1, 0, 0, 1) };

describe('a figure as the raid corner sees it', () => {
  it('is its own ink, not the clear round it', () => {
    const figure = silhouetteFromMask({ x: 10, y: 20, width: 4, height: 2 }, MASK);
    expect(figure.opaqueAt(10, 20)).toBe(true);
    expect(figure.opaqueAt(11, 20)).toBe(false);
    expect(figure.opaqueAt(13, 21)).toBe(true);
    expect(figure.opaqueAt(9, 20)).toBe(false);
    expect(figure.opaqueAt(10, 22)).toBe(false);
  });

  it('is mirrored when it is drawn facing the other way', () => {
    const figure = silhouetteFromMask({ x: 0, y: 0, width: 4, height: 2 }, MASK, true);
    expect(figure.opaqueAt(3, 0)).toBe(true);
    expect(figure.opaqueAt(0, 0)).toBe(false);
    expect(figure.opaqueAt(0, 1)).toBe(true);
  });

  it('is stretched with the sprite it is drawn as', () => {
    const figure = silhouetteFromMask({ x: 0, y: 0, width: 8, height: 4 }, MASK);
    expect(figure.opaqueAt(1, 1)).toBe(true);
    expect(figure.opaqueAt(2, 1)).toBe(false);
    expect(figure.opaqueAt(7, 3)).toBe(true);
  });

  it('covers a rectangle only where its ink is in it', () => {
    const figure = silhouetteFromMask({ x: 10, y: 20, width: 4, height: 2 }, MASK);
    expect(silhouettesCover([figure], { x: 11, y: 20, width: 2, height: 1 })).toBe(false);
    expect(silhouettesCover([figure], { x: 11, y: 20, width: 3, height: 2 })).toBe(true);
    expect(silhouettesCover([figure], { x: 40, y: 40, width: 9, height: 9 })).toBe(false);
    expect(silhouettesCover([], { x: 10, y: 20, width: 4, height: 2 })).toBe(false);
  });
});
