import Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';
import { sourceOfTile } from '../ui/fixturePicture';
import type { TileLayer } from '../world/tiles';
import type { TileSource } from '../world/tileset/catalogue';
import { TERRAIN_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import type { TileRect } from './harbourCloud';
import type { CloudPicture } from './harbourCloudPaint';
import type { HarbourWash } from './harbourLight';
import type { BuiltRoom } from './rooms';
import { cutRoomOut, doorwayOf, furtherOut, streetReach, WALL_THICK, type StreetReach } from './streetOutside';

/** Over the room's own tiles, which it lies round and in the cut corners of, and under everything that stands in it. */
const STREET_DEPTH = TERRAIN_DEPTH + 0.005;
const STREET_TEXTURE = 'street-outside';

/** Out of the light of the room: enough that nobody takes it for more floor, and it can still be told what is out there. */
const OUT_OF_THE_LIGHT = 'rgba(8, 12, 32, 0.46)';
const WALL_COLOURS: readonly (readonly [number, number, number])[] = [[0, 0, 0], [232, 232, 240], [48, 48, 72]];

export type Layers = { readonly [name in 'ground' | 'overlay' | 'detail' | 'canopy' | 'brim']: TileLayer };
type Image = (textureKey: string) => CanvasImageSource | undefined;

export interface StreetAsked {
  readonly room: BuiltRoom;
  /** The tile of the harbour under the room's top left corner (`streetUnder`). */
  readonly under: GridPosition;
  readonly harbour: { readonly width: number; readonly height: number; readonly layers: Layers; readonly sources: readonly TileSource[] };
  /** The portal's cloud, where it still lies over these tiles of the harbour. */
  readonly cloudOver: (area: TileRect) => CloudPicture | null;
  /** The hour out there. */
  readonly wash: HarbourWash | null;
}

/** One tile of a map's layer, turned round if it lies that way, at a tile of the picture. */
export function drawTile(context: CanvasRenderingContext2D, layer: TileLayer, from: GridPosition, to: GridPosition, sources: readonly TileSource[], image: Image): void {
  const tile = layer.tiles[from.y]?.[from.x] ?? -1;
  const source = tile < 0 ? undefined : sourceOfTile(tile, sources);
  const sheet = source && image(source.textureKey);
  if (!source || !sheet) {
    return;
  }
  const local = tile - source.firstIndex;
  const [sx, sy] = [(local % source.columns) * TILE_SIZE, Math.floor(local / source.columns) * TILE_SIZE];
  if (layer.flips[from.y]?.[from.x] !== true) {
    context.drawImage(sheet, sx, sy, TILE_SIZE, TILE_SIZE, to.x * TILE_SIZE, to.y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    return;
  }
  context.save();
  context.translate((to.x + 1) * TILE_SIZE, to.y * TILE_SIZE);
  context.scale(-1, 1);
  context.drawImage(sheet, sx, sy, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
  context.restore();
}

/** How far a panel over the right of the screen can lean the camera out past the room (`PanelLean`), in tiles. */
const LEANT = 14;

/** The street round a room (`streetOutside.ts`), one picture with the shape of the room cut out of it, painted as far as the camera has yet been able to see. */
export class StreetOutsideView {
  private image: Phaser.GameObjects.Image | null = null;
  private painted: StreetReach | null = null;
  private readonly scene: Phaser.Scene;
  private readonly asked: StreetAsked;

  public constructor(scene: Phaser.Scene, asked: StreetAsked) {
    this.scene = scene;
    this.asked = asked;
  }

  /** The camera is held to these bounds now, in the room's pixels: painted further out if it can see further than it could. */
  public look(seen: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }): void {
    this.reach(streetReach(this.asked.room.room, seen));
  }

  /** A panel is over the right of the screen, and the camera leans out from under it. */
  public leanOut(): void {
    if (this.painted) {
      this.reach({ ...this.painted, right: LEANT });
    }
  }

  public destroy(): void {
    this.image?.destroy();
    this.image = null;
    this.painted = null;
    if (this.scene.textures.exists(STREET_TEXTURE)) {
      this.scene.textures.remove(STREET_TEXTURE);
    }
  }

  private reach(asked: StreetReach): void {
    const reach = this.painted ? furtherOut(this.painted, asked) : asked;
    const { painted } = this;
    if (painted && painted.left === reach.left && painted.right === reach.right && painted.up === reach.up && painted.down === reach.down) {
      return;
    }
    this.destroy();
    const { scene } = this;
    const { room } = this.asked.room;
    const texture = scene.textures.createCanvas(STREET_TEXTURE, (room.width + reach.left + reach.right) * TILE_SIZE, (room.height + reach.up + reach.down) * TILE_SIZE);
    if (!texture) {
      return;
    }
    paintStreet(texture.getContext(), this.asked, reach, (key) => (scene.textures.exists(key) ? (scene.textures.get(key).getSourceImage() as CanvasImageSource) : undefined));
    texture.refresh();
    this.image = scene.add.image(-reach.left * TILE_SIZE, -reach.up * TILE_SIZE, STREET_TEXTURE).setOrigin(0, 0).setDepth(STREET_DEPTH);
    this.painted = reach;
  }
}

/** Paints it: the harbour's own tiles, the hour, the dark of being out of the light, and then the room out of the middle of it. */
export function paintStreet(context: CanvasRenderingContext2D, { room: built, under, harbour, cloudOver, wash }: StreetAsked, reach: StreetReach, image: Image): void {
  const { room, layers, sources } = built;
  const { left: across, up } = reach;
  const [columns, rows] = [room.width + across + reach.right, room.height + up + reach.down];
  const [width, height] = [room.width * TILE_SIZE, room.height * TILE_SIZE];
  const own = document.createElement('canvas');
  own.width = width;
  own.height = height;
  const ownContext = own.getContext('2d', { willReadFrequently: true });
  if (!ownContext) {
    return;
  }
  for (const layer of [layers.ground, layers.overlay, layers.detail]) {
    layer.tiles.forEach((row, y) => row.forEach((_tile, x) => drawTile(ownContext, layer, { x, y }, { x, y }, sources, image)));
  }
  const cut = cutRoomOut(ownContext.getImageData(0, 0, width, height).data, width, height, doorwayOf(room));
  /** Whether any of this tile of the room is no part of it: the street is behind none of the rest. */
  const cutInto = (tx: number, ty: number): boolean => {
    for (let y = ty * TILE_SIZE; y < (ty + 1) * TILE_SIZE; y += 1) {
      for (let x = tx * TILE_SIZE; x < (tx + 1) * TILE_SIZE; x += 1) {
        if (cut.outside[y * width + x] === 1) return true;
      }
    }
    return false;
  };
  context.imageSmoothingEnabled = false;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const [tx, ty] = [x - across, y - up];
      if (tx >= 0 && ty >= 0 && tx < room.width && ty < room.height && !cutInto(tx, ty)) {
        continue;
      }
      // Past the edge of the harbour's own map its last tile goes on.
      const from = { x: Phaser.Math.Clamp(under.x + x - across, 0, harbour.width - 1), y: Phaser.Math.Clamp(under.y + y - up, 0, harbour.height - 1) };
      for (const layer of [harbour.layers.ground, harbour.layers.overlay, harbour.layers.detail, harbour.layers.canopy, harbour.layers.brim]) {
        drawTile(context, layer, from, { x, y }, harbour.sources, image);
      }
    }
  }
  const cloud = cloudOver({ x: under.x - across, y: under.y - up, width: columns, height: rows });
  if (cloud) {
    const sheet = document.createElement('canvas');
    sheet.width = cloud.width;
    sheet.height = cloud.height;
    sheet.getContext('2d')?.putImageData(new ImageData(cloud.data, cloud.width, cloud.height), 0, 0);
    context.drawImage(sheet, 0, 0);
  }
  if (wash) {
    context.save();
    context.globalAlpha = wash.alpha;
    context.globalCompositeOperation = wash.light ? 'multiply' : 'source-over';
    context.fillStyle = `#${wash.colour.toString(16).padStart(6, '0')}`;
    context.fillRect(0, 0, columns * TILE_SIZE, rows * TILE_SIZE);
    context.restore();
  }
  context.fillStyle = OUT_OF_THE_LIGHT;
  context.fillRect(0, 0, columns * TILE_SIZE, rows * TILE_SIZE);

  const [wide, tall] = [width + WALL_THICK * 2, height + WALL_THICK * 2];
  const [left, top] = [across * TILE_SIZE - WALL_THICK, up * TILE_SIZE - WALL_THICK];
  const middle = context.getImageData(left, top, wide, tall);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const at = y * wide + x;
      const [rx, ry] = [x - WALL_THICK, y - WALL_THICK];
      if (cut.wall[at] > 0) {
        middle.data.set(WALL_COLOURS[cut.wall[at]], at * 4);
      } else if (rx >= 0 && ry >= 0 && rx < width && ry < height && cut.outside[ry * width + rx] === 0) {
        middle.data[at * 4 + 3] = 0;
      }
    }
  }
  context.putImageData(middle, left, top);
}
