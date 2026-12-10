import type Phaser from 'phaser';
import { describe, expect, it, vi } from 'vitest';
import { addPaintedSparsePicture, inkedCells } from './sparsePicture';

/** An RGBA picture with one opaque pixel at each of `inked`. */
function picture(width: number, height: number, inked: readonly (readonly [number, number])[]): Uint8ClampedArray<ArrayBuffer> {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y] of inked) {
    data[(y * width + x) * 4 + 3] = 255;
  }
  return data;
}

describe('the squares of a mostly empty picture', () => {
  it('finds nothing in nothing', () => {
    expect(inkedCells(picture(64, 64, []), 64, 64, 32)).toEqual([]);
  });

  it('keeps the square of every inked pixel, and no other', () => {
    expect(inkedCells(picture(64, 64, [[0, 0], [63, 63]]), 64, 64, 32)).toEqual([
      { x: 0, y: 0 },
      { x: 32, y: 32 },
    ]);
  });

  it('counts a faint pixel as ink, because it is drawn', () => {
    const data = picture(32, 32, []);
    data[3] = 1;
    expect(inkedCells(data, 32, 32, 32)).toEqual([{ x: 0, y: 0 }]);
  });

  it('reaches the last, short squares of a picture that does not divide evenly', () => {
    expect(inkedCells(picture(40, 40, [[39, 39]]), 40, 40, 32)).toEqual([{ x: 32, y: 32 }]);
  });
});

describe('a picture painted here, drawn as its squares', () => {
  /** A scene with just the textures and blitters a sparse picture uses; reading a canvas back fails the test. */
  function sceneOfTextures() {
    // One texture object per key, as Phaser keeps: what a picture's squares are remembered by.
    const textures = new Map<string, object>();
    const placed: string[] = [];
    const scene = {
      textures: {
        exists: (key: string) => textures.has(key),
        createCanvas: (key: string, width: number, height: number) => {
          textures.set(key, {
            getSourceImage: () => ({
              width,
              height,
              getContext: () => {
                throw new Error('read back off the canvas');
              },
            }),
            add: () => undefined,
          });
          return { context: { putImageData: () => undefined }, refresh: () => undefined };
        },
        get: (key: string) => textures.get(key),
      },
      add: {
        blitter: () => ({
          setDepth() {
            return this;
          },
          create: (_x: number, _y: number, frame: string) => placed.push(frame),
        }),
      },
    };
    return { scene: scene as unknown as Phaser.Scene, placed };
  }

  it('finds its squares in the pixels it was painted as, never reading them back off the canvas', () => {
    const { scene, placed } = sceneOfTextures();
    vi.stubGlobal('ImageData', class {});
    const paint = vi.fn(() => ({ width: 64, height: 64, data: picture(64, 64, [[0, 0], [63, 63]]) }));
    addPaintedSparsePicture(scene, 'crowd', paint, 0, 0, 1);
    expect(placed).toEqual(['sparse:0,0', 'sparse:32,32']);
    // Asked again, it is the same texture and the same squares, painted once.
    addPaintedSparsePicture(scene, 'crowd', paint, 0, 0, 1);
    expect(placed).toEqual(['sparse:0,0', 'sparse:32,32', 'sparse:0,0', 'sparse:32,32']);
    expect(paint).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
