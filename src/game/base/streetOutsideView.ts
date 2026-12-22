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
import { cutRoomOut, doorwayOf, streetReach, WALL_THICK } from './streetOutside';

/** Over the room's own tiles, which it lies round and in the cut corners of, and under everything that stands in it. */
const STREET_DEPTH = TERRAIN_DEPTH + 0.005;
const STREET_TEXTURE = 'street-outside';

/** Out of the light of the room: enough that nobody takes it for more floor, and it can still be told what is out there. */
const OUT_OF_THE_LIGHT = 'rgba(8, 12, 32, 0.46)';
const WALL_COLOURS: readonly (readonly [number, number, number])[] = [[0, 0, 0], [232, 232, 240], [48, 48, 72]];

type Layers = { readonly [name in 'ground' | 'overlay' | 'detail' | 'canopy' | 'brim']: TileLayer };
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

function drawTile(context: CanvasRenderingContext2D, layer: TileLayer, from: GridPosition, to: GridPosition, sources: readonly TileSource[], image: Image): void {
  const tile = layer.tiles[from.y]?.[from.x] ?? -1;
  const source = tile < 0 ? undefined : sourceOfTile(tile, sources);
  const sheet = source && image(source.textureKey);
  if (!source || !sheet) {
    return;
  }
  const local = tile - source.firstIndex;
  const [sx, sy] = [(local % source.columns) * TILE_SIZE, Math.floor(local / source.columns) * TILE_SIZE];
  const flipped = layer.flips[from.y]?.[from.x] === true;
  context.save();
  context.translate(to.x * TILE_SIZE + (flipped ? TILE_SIZE : 0), to.y * TILE_SIZE);
  context.scale(flipped ? -1 : 1, 1);
  context.drawImage(sheet, sx, sy, TILE_SIZE, TILE_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
  context.restore();
}

/** The street round a room (`streetOutside.ts`), one picture with the shape of the room cut out of it. */
export class StreetOutsideView {
  private readonly image: Phaser.GameObjects.Image | null;
  private readonly scene: Phaser.Scene;

  public constructor(scene: Phaser.Scene, asked: StreetAsked) {
    this.scene = scene;
    this.image = null;
    if (scene.textures.exists(STREET_TEXTURE)) {
      scene.textures.remove(STREET_TEXTURE);
    }
    const { room } = asked.room;
    const { across, up, down } = streetReach(asked.room.home !== undefined);
    const texture = scene.textures.createCanvas(STREET_TEXTURE, (room.width + across * 2) * TILE_SIZE, (room.height + up + down) * TILE_SIZE);
    if (!texture) {
      return;
    }
    paintStreet(texture.getContext(), asked, (key) => (scene.textures.exists(key) ? (scene.textures.get(key).getSourceImage() as CanvasImageSource) : undefined));
    texture.refresh();
    this.image = scene.add.image(-across * TILE_SIZE, -up * TILE_SIZE, STREET_TEXTURE).setOrigin(0, 0).setDepth(STREET_DEPTH);
  }

  public destroy(): void {
    this.image?.destroy();
    this.scene.textures.remove(STREET_TEXTURE);
  }
}

/** Paints it: the harbour's own tiles, the hour, the dark of being out of the light, and then the room out of the middle of it. */
export function paintStreet(context: CanvasRenderingContext2D, { room: built, under, harbour, cloudOver, wash }: StreetAsked, image: Image): void {
  const { room, layers, sources } = built;
  const { across, up, down } = streetReach(built.home !== undefined);
  const [columns, rows] = [room.width + across * 2, room.height + up + down];
  context.imageSmoothingEnabled = false;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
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
    context.fillStyle = `#${wash.colour.toString(16).padStart(6, '0')}`;
    context.fillRect(0, 0, columns * TILE_SIZE, rows * TILE_SIZE);
    context.restore();
  }
  context.fillStyle = OUT_OF_THE_LIGHT;
  context.fillRect(0, 0, columns * TILE_SIZE, rows * TILE_SIZE);

  const [width, height] = [room.width * TILE_SIZE, room.height * TILE_SIZE];
  const own = document.createElement('canvas');
  own.width = width;
  own.height = height;
  const ownContext = own.getContext('2d', { willReadFrequently: true });
  if (!ownContext) {
    context.clearRect(across * TILE_SIZE, up * TILE_SIZE, width, height);
    return;
  }
  for (const layer of [layers.ground, layers.overlay, layers.detail]) {
    layer.tiles.forEach((row, y) => row.forEach((_tile, x) => drawTile(ownContext, layer, { x, y }, { x, y }, sources, image)));
  }
  const cut = cutRoomOut(ownContext.getImageData(0, 0, width, height).data, width, height, doorwayOf(room));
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
