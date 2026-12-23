import type Phaser from 'phaser';
import type { TileRect } from '../base/harbourCloud';
import type { CloudPicture } from '../base/harbourCloudPaint';
import { drawTile, type Layers } from '../base/streetOutsideView';
import type { HarbourBehind } from '../base/tradingMatArt';
import type { TileSource } from '../world/tileset/catalogue';
import { TILE_SIZE } from '../worldMap';

/** The harbour as it stands in this save. */
export interface HarbourMap {
  readonly width: number;
  readonly height: number;
  readonly layers: Layers;
  readonly sources: readonly TileSource[];
  /** The portal's cloud, where it still lies over these tiles. */
  readonly cloudOver: (area: TileRect) => CloudPicture | null;
}

/**
 * So much of the harbour, from this pixel of it, drawn from its own tiles for a
 * screen that stands somewhere in it. Undefined where no picture can be read.
 */
export function harbourBehind(textures: Phaser.Textures.TextureManager | undefined, harbour: HarbourMap, from: { readonly x: number; readonly y: number }, width: number, height: number): HarbourBehind | undefined {
  if (!textures || typeof document === 'undefined' || width <= 0 || height <= 0) {
    return undefined;
  }
  const canvas = Object.assign(document.createElement('canvas'), { width, height });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    return undefined;
  }
  context.imageSmoothingEnabled = false;
  const first = { x: Math.floor(from.x / TILE_SIZE), y: Math.floor(from.y / TILE_SIZE) };
  const [columns, rows] = [Math.ceil((from.x + width) / TILE_SIZE) - first.x, Math.ceil((from.y + height) / TILE_SIZE) - first.y];
  context.translate(first.x * TILE_SIZE - from.x, first.y * TILE_SIZE - from.y);
  const held = (at: number, most: number): number => Math.max(0, Math.min(most - 1, at));
  const { ground, overlay, detail, canopy, brim } = harbour.layers;
  for (const layer of [ground, overlay, detail, canopy, brim]) {
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < columns; x += 1) {
        // Past the edge of the harbour's own map its last tile goes on.
        const tile = { x: held(first.x + x, harbour.width), y: held(first.y + y, harbour.height) };
        drawTile(context, layer, tile, { x, y }, harbour.sources, (key) => (textures.exists(key) ? (textures.get(key).getSourceImage() as CanvasImageSource) : undefined));
      }
    }
  }
  const cloud = harbour.cloudOver({ ...first, width: columns, height: rows });
  if (cloud) {
    const sheet = Object.assign(document.createElement('canvas'), { width: cloud.width, height: cloud.height });
    sheet.getContext('2d')?.putImageData(new ImageData(cloud.data, cloud.width, cloud.height), 0, 0);
    context.drawImage(sheet, 0, 0);
  }
  return { width, height, data: context.getImageData(0, 0, width, height).data };
}
