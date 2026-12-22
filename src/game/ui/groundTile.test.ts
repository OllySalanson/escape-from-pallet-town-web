import type Phaser from 'phaser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GROUND_TILE } from '../base/packDownArt';
import type { TileSource } from '../world/tileset/catalogue';
import { groundTileRound } from './groundTile';

const BYTES = GROUND_TILE * GROUND_TILE * 4;
/** Two sheets: grass and path are 0 and 1 on the first, sand is 5 on the second, which starts at 4. */
const SOURCES = [
  { textureKey: 'lawn', firstIndex: 0, columns: 2, rows: 2 },
  { textureKey: 'beach', firstIndex: 4, columns: 2, rows: 2 },
] as unknown as readonly TileSource[];
const NOTHING = [
  [-1, -1, -1],
  [-1, -1, -1],
  [-1, -1, -1],
];

/** A canvas that says what was drawn on it, and reads back as solid or as holed. */
function canvasThatReads(alpha: number): { readonly drawn: string[] } {
  const drawn: string[] = [];
  const data = new Uint8ClampedArray(BYTES).fill(alpha);
  vi.stubGlobal('document', {
    createElement: () => ({
      getContext: () => ({
        drawImage: (sheet: string, x: number, y: number) => drawn.push(`${sheet} ${x},${y}`),
        getImageData: () => ({ data }),
      }),
    }),
  });
  return { drawn };
}

const textures = {
  exists: (key: string) => key !== 'missing',
  get: (key: string) => ({ getSourceImage: () => key }),
} as unknown as Phaser.Textures.TextureManager;

const round = (ground: readonly (readonly number[])[], overlay = NOTHING, sources = SOURCES) =>
  groundTileRound(textures, sources, { ground, overlay }, { x: 1, y: 1 }, () => true);

describe('the ground a pack is put down on', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is the tile there is most of round the player, off its own sheet', () => {
    const { drawn } = canvasThatReads(255);

    expect(
      round([
        [1, 1, 1],
        [1, 0, 1],
        [1, 1, 1],
      ]),
    ).toHaveLength(BYTES);
    expect(new Set(drawn)).toEqual(new Set([`lawn ${GROUND_TILE},0`]));
  });

  it('has what is laid over the ground drawn on the ground it lies on', () => {
    const { drawn } = canvasThatReads(255);
    round(
      [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ],
      [
        [5, 5, 5],
        [5, 5, 5],
        [5, 5, 5],
      ],
    );

    expect(drawn).toEqual(['lawn 0,0', `beach ${GROUND_TILE},0`]);
  });

  it('is nothing rather than a tile with a hole in it, or one with no picture', () => {
    const grass = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    canvasThatReads(0);
    expect(round(grass)).toBeUndefined();
    expect(round(grass, NOTHING, [{ ...SOURCES[0], textureKey: 'missing' }])).toBeUndefined();
    vi.unstubAllGlobals();
    expect(round(grass)).toBeUndefined();
  });
});
