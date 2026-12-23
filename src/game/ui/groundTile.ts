import type Phaser from 'phaser';
import { groundRoundHere } from '../base/packDownArt';
import { GROUND_TILE, type GroundTile } from '../base/roomGround';
import type { TileSource } from '../world/tileset/catalogue';

type Rows = readonly (readonly number[])[];

/**
 * The ground there is most of round somebody, sixteen pixels a side, as the map
 * draws it: what lies over the ground (a path, sand) on the ground it lies on.
 * Undefined where a tile's own picture cannot be read.
 */
export function groundTileRound(
  textures: Phaser.Textures.TextureManager | undefined,
  sources: readonly TileSource[],
  layers: { readonly ground: Rows; readonly overlay: Rows },
  at: { readonly x: number; readonly y: number },
  stands: (x: number, y: number) => boolean,
): GroundTile | undefined {
  if (!textures || typeof document === 'undefined') {
    return undefined;
  }
  // Both layers' numbers as one, so a path crossing a lawn is told from the lawn.
  const top = layers.ground.map((row, y) =>
    row.map((tile, x) => {
      const laid = layers.overlay[y]?.[x] ?? -1;
      return laid >= 0 ? laid : tile;
    }),
  );
  const tiles = [groundRoundHere(layers.ground, at, stands), groundRoundHere(top, at, stands)];
  const reader = Object.assign(document.createElement('canvas'), { width: GROUND_TILE, height: GROUND_TILE }).getContext('2d', { willReadFrequently: true });
  if (!reader) {
    return undefined;
  }
  reader.imageSmoothingEnabled = false;
  for (const tile of tiles) {
    const source = sources.find(({ firstIndex, columns, rows }) => tile >= firstIndex && tile < firstIndex + columns * rows);
    if (source && textures.exists(source.textureKey)) {
      const cell = tile - source.firstIndex;
      const sheet = textures.get(source.textureKey).getSourceImage() as CanvasImageSource;
      reader.drawImage(sheet, (cell % source.columns) * GROUND_TILE, Math.floor(cell / source.columns) * GROUND_TILE, GROUND_TILE, GROUND_TILE, 0, 0, GROUND_TILE, GROUND_TILE);
    }
  }
  const { data } = reader.getImageData(0, 0, GROUND_TILE, GROUND_TILE);
  return data.some((value, index) => index % 4 === 3 && value < 255) ? undefined : data;
}
