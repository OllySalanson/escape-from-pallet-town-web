import type Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';
import { NIGHT_WASH_OVER, RAID_CLOUD_DEPTH, RAID_CLOUD_SPILL_DEPTH } from './depths';
import { washBlend, type HarbourWash } from '../base/harbourLight';
import type { CloudPicture } from '../base/harbourCloudPaint';
import type { TileRect } from '../base/harbourCloud';
import { paintRaidCloud, type RaidCloud } from './raidCloud';

/** How long the cloud gives when somebody walks into it, as the harbour's does (`HarbourCloudView.bumped`). */
const WOBBLE_MS = 360;

/** Where each painted layer's picture stands, in world pixels: cropped to what it holds. */
const ORIGINS = new Map<string, { readonly x: number; readonly y: number }>();

/** One painted piece of the cloud, in its two layers. */
interface Piece {
  readonly chunk: TileRect;
  readonly images: { readonly image: Phaser.GameObjects.Image; readonly x: number }[];
}

/**
 * The portal's cloud over a raid on the vale (`raidCloud.ts`), on the screen:
 * a picture over each piece of it anybody can see, the nearest painted as the
 * raid is made and the rest a piece a frame, nearest the player first, so a
 * raid starts at once and the cloud is whole long before anybody could walk
 * to its edge. A piece once painted is kept
 * with the game's textures, under the cloud's state, so the next raid under
 * the same cloud paints nothing.
 *
 * It lies still, as the harbour's does; walked into, it gives a pixel each way
 * and settles, which is what says it is cloud and not a wall.
 */
export class RaidCloudView {
  private readonly scene: Phaser.Scene;
  private readonly cloud: RaidCloud;
  private readonly state: string;
  private readonly waiting: TileRect[];
  private readonly pieces: Piece[] = [];
  /** A raid at dusk or after dark: the cloud takes the night's wash, as the harbour's does (`HarbourCloudView`). */
  private readonly wash: HarbourWash | null;
  private wobbleMs = 0;

  public constructor(scene: Phaser.Scene, cloud: RaidCloud, state: string, from: GridPosition, wash: HarbourWash | null = null) {
    this.scene = scene;
    this.cloud = cloud;
    this.state = state;
    this.wash = wash;
    this.forgetOtherStates();
    const away = (chunk: TileRect): number =>
      Math.hypot(chunk.x + chunk.width / 2 - from.x, chunk.y + chunk.height / 2 - from.y);
    this.waiting = [...cloud.chunks].sort((a, b) => away(a) - away(b));
    // What is already painted goes up at once; the rest a piece a frame.
    for (const chunk of [...this.waiting]) {
      if (this.scene.textures.exists(this.key(chunk, 'body'))) {
        this.show(chunk);
        this.waiting.splice(this.waiting.indexOf(chunk), 1);
      }
    }
    // With anything still to paint, the cloud's edge field (`raidCloud.ts`),
    // the dearest thing it does, and the nearest piece are made now, while
    // the scene is being made, rather than on one of the raid's frames.
    const first = this.waiting.shift();
    if (first) {
      this.cloud.prepare();
      this.paint(first);
    }
  }

  /** Pieces painted under another state of the cloud are of a vale that is gone: let them go. */
  private forgetOtherStates(): void {
    for (const key of this.scene.textures.getTextureKeys()) {
      if (key.startsWith('raid-cloud-') && !key.startsWith(`raid-cloud-${this.state}-`)) {
        this.scene.textures.remove(key);
        ORIGINS.delete(key);
      }
    }
  }

  /** Whether the cloud lies over this tile. */
  public over(tile: GridPosition): boolean {
    return this.cloud.over(tile.x, tile.y);
  }

  private key(chunk: TileRect, layer: 'body' | 'spill'): string {
    return `raid-cloud-${this.state}-${chunk.x}-${chunk.y}-${layer}`;
  }

  private show(chunk: TileRect): void {
    const images = (['body', 'spill'] as const).flatMap((layer) => {
      const key = this.key(chunk, layer);
      const origin = ORIGINS.get(key);
      if (!origin || !this.scene.textures.exists(key)) {
        return [];
      }
      const depth = layer === 'body' ? RAID_CLOUD_DEPTH : RAID_CLOUD_SPILL_DEPTH;
      const image = this.scene.add.image(origin.x, origin.y, key).setOrigin(0, 0).setDepth(depth);
      if (!this.wash) {
        return [{ image, x: origin.x }];
      }
      // Over the night's wash, so it takes the wash again, through its own picture.
      const washed = this.scene.add
        .image(origin.x, origin.y, key)
        .setOrigin(0, 0)
        .setTintFill(this.wash.colour)
        .setAlpha(this.wash.alpha)
        .setBlendMode(washBlend(this.wash))
        .setDepth(depth + NIGHT_WASH_OVER);
      return [
        { image, x: origin.x },
        { image: washed, x: origin.x },
      ];
    });
    this.pieces.push({ chunk, images });
  }

  private paint(chunk: TileRect): void {
    const { body, spill } = paintRaidCloud(this.cloud, chunk);
    this.put(this.key(chunk, 'body'), body);
    this.put(this.key(chunk, 'spill'), spill);
    this.show(chunk);
  }

  /**
   * A layer kept as a texture, cropped to the pixels it holds: a spill is a
   * thin band along the cloud's edge, and a whole piece of it would be a
   * megabyte of nothing.
   */
  private put(key: string, picture: CloudPicture): void {
    if (this.scene.textures.exists(key)) {
      return;
    }
    const held = croppedCloud(picture);
    if (!held) {
      return;
    }
    const texture = this.scene.textures.createCanvas(key, held.width, held.height);
    if (!texture) {
      return;
    }
    texture.context.putImageData(new ImageData(held.data, held.width, held.height), 0, 0);
    texture.refresh();
    ORIGINS.set(key, { x: held.x, y: held.y });
  }

  /** Somebody walked into the cloud on this tile: it gives, a pixel each way, and settles. */
  public bumped(tile: GridPosition): void {
    if (this.wobbleMs > 0 || !this.over(tile)) {
      return;
    }
    // The whole cloud gives, so no seam opens between two pieces of it.
    this.wobbleMs = WOBBLE_MS;
  }

  public update(deltaMs: number): void {
    const next = this.waiting.shift();
    if (next) {
      this.paint(next);
    }
    if (this.wobbleMs <= 0) {
      return;
    }
    this.wobbleMs = Math.max(0, this.wobbleMs - deltaMs);
    const shift = this.wobbleMs === 0 ? 0 : [0, 1, 0, -1, 0, 1][Math.floor(this.wobbleMs / 60) % 6];
    for (const piece of this.pieces) {
      for (const { image, x } of piece.images) {
        image.setX(x + shift);
      }
    }
  }

  /** Takes the pictures off the screen; the painted textures stay for the next raid under the same cloud. */
  public destroy(): void {
    for (const piece of this.pieces) {
      piece.images.forEach(({ image }) => image.destroy());
    }
    this.pieces.length = 0;
    this.waiting.length = 0;
  }
}

/** A picture cut down to the rectangle round the pixels it holds, or null when it holds none. */
export function croppedCloud(picture: CloudPicture): CloudPicture | null {
  let left = picture.width;
  let top = picture.height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < picture.height; y += 1) {
    for (let x = 0; x < picture.width; x += 1) {
      if (picture.data[(y * picture.width + x) * 4 + 3] === 0) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (right < 0) {
    return null;
  }
  const width = right - left + 1;
  const height = bottom - top + 1;
  const data = new Uint8ClampedArray(new ArrayBuffer(width * height * 4));
  for (let y = 0; y < height; y += 1) {
    const from = ((top + y) * picture.width + left) * 4;
    data.set(picture.data.subarray(from, from + width * 4), y * width * 4);
  }
  return { x: picture.x + left, y: picture.y + top, width, height, data };
}
