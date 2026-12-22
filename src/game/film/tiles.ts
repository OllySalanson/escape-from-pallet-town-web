import type { TileLayer } from '../world/tiles';
import type { FilmSetting } from './film';
import { blank, type Picture } from './pixels';

/** A piece of one of the game's own maps as a picture: the tiles, tints and turns the map itself is drawn with. */

export const TILE = 16;

export interface TileSheetSpan {
  readonly textureKey: string;
  readonly firstIndex: number;
}

type DrawnLayer = Pick<TileLayer, 'tiles' | 'tints'> & Partial<Pick<TileLayer, 'flips'>>;

/** The tiles from `left`, `top`, `width` by `height` of them, a layer over a layer. */
export function drawTiles(
  sheet: FilmSetting['sheet'],
  sources: readonly TileSheetSpan[],
  layers: readonly DrawnLayer[],
  { left, top, width, height }: { readonly left: number; readonly top: number; readonly width: number; readonly height: number },
): Picture {
  const picture = blank(width * TILE, height * TILE);
  // The last sheet that starts at or before a tile is the one it is on.
  const spans = [...sources].sort((a, b) => b.firstIndex - a.firstIndex);
  for (const layer of layers) {
    for (let row = 0; row < height; row += 1) {
      const tiles = layer.tiles[top + row];
      for (let column = 0; column < width; column += 1) {
        const tile = tiles?.[left + column] ?? -1;
        if (tile < 0) {
          continue;
        }
        const span = spans.find(({ firstIndex }) => firstIndex <= tile)!;
        layTile(picture, sheet({ kind: 'tiles', textureKey: span.textureKey }), tile - span.firstIndex, column * TILE, row * TILE, layer.tints[top + row]?.[left + column] ?? -1, layer.flips?.[top + row]?.[left + column] === true);
      }
    }
  }
  return picture;
}

function layTile(to: Picture, from: Picture, index: number, x: number, y: number, tint: number, flip: boolean): void {
  const columns = from.width / TILE;
  const cutX = (index % columns) * TILE;
  const cutY = Math.floor(index / columns) * TILE;
  const red = (tint >> 16) & 0xff;
  const green = (tint >> 8) & 0xff;
  const blue = tint & 0xff;
  for (let row = 0; row < TILE; row += 1) {
    const source = (cutY + row) * from.width + cutX;
    const target = (y + row) * to.width + x;
    for (let column = 0; column < TILE; column += 1) {
      const pixel = from.data[source + (flip ? TILE - 1 - column : column)];
      if (pixel === 0) {
        continue;
      }
      to.data[target + column] =
        tint < 0
          ? pixel
          : (0xff000000 |
              (Math.round((((pixel >> 16) & 0xff) * blue) / 255) << 16) |
              (Math.round((((pixel >> 8) & 0xff) * green) / 255) << 8) |
              Math.round(((pixel & 0xff) * red) / 255)) >>>
            0;
    }
  }
}

/** A picture seen from further off: each pixel the middle of the `times` by `times` it stands for. */
export function furtherOff(from: Picture, times: number): Picture {
  const picture = blank(Math.floor(from.width / times), Math.floor(from.height / times));
  const every = times * times;
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      let red = 0;
      let green = 0;
      let blue = 0;
      for (let row = 0; row < times; row += 1) {
        let at = (y * times + row) * from.width + x * times;
        for (let column = 0; column < times; column += 1, at += 1) {
          const pixel = from.data[at];
          red += pixel & 0xff;
          green += (pixel >> 8) & 0xff;
          blue += (pixel >> 16) & 0xff;
        }
      }
      picture.data[y * picture.width + x] = (0xff000000 | (Math.round(blue / every) << 16) | (Math.round(green / every) << 8) | Math.round(red / every)) >>> 0;
    }
  }
  return picture;
}
