import type Phaser from 'phaser';
import { NameGoesUp, PICTURE, ROUND } from '../feel/nameGoesUp';
import type { GridPosition } from '../movement/gridMovement';
import { DOOR_OPENING_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { DOORWAY_CELL } from './boltholeDoor';
import { LAMP_GLOW, WASH_DEPTH } from './harbourNight';
import { PLATE } from './namePlateArt';

const KEY = 'bolthole-name-plate';
/** Over the house and its door, under whoever stands in front of it. */
const DEPTH = DOOR_OPENING_DEPTH + 0.002;
/** And after dark over the night and the light in the windows: somebody's own name has a lamp on it. */
const LIT_DEPTH = WASH_DEPTH + 0.02;
/** Lamplight on the wood, from over it. */
const LAMPLIGHT = { top: 0xfff4d8, foot: 0xe8cc98 } as const;

/** The board over a doorway, in the harbour's own pixels. */
export function plateOver(doorway: GridPosition): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  return {
    x: (doorway.x - DOORWAY_CELL.x) * TILE_SIZE + PLATE.x,
    y: (doorway.y - DOORWAY_CELL.y) * TILE_SIZE + PLATE.y,
    width: PLATE.width,
    height: PLATE.height,
  };
}

/** The player's name over their own front door, or the bare board it goes on (`feel/nameGoesUp.ts`). */
export class NamePlate {
  public readonly name: NameGoesUp;
  public readonly doorway: GridPosition;
  private readonly image: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Graphics | null = null;
  private readonly texture: Phaser.Textures.CanvasTexture | null;
  private readonly pixels = new Uint8ClampedArray(PICTURE.width * PICTURE.height * 4);

  public constructor(scene: Phaser.Scene, doorway: GridPosition, name: string | null, { lit = false, still = false } = {}) {
    this.doorway = doorway;
    this.name = new NameGoesUp(name ?? '', still);
    // One for the whole game: the harbour is built again at every door.
    this.texture = scene.textures.exists(KEY)
      ? (scene.textures.get(KEY) as Phaser.Textures.CanvasTexture)
      : scene.textures.createCanvas(KEY, PICTURE.width, PICTURE.height);
    this.paint();
    const { x, y, width, height } = plateOver(doorway);
    this.image = scene.add
      .image(x - ROUND.beside, y - ROUND.over, KEY)
      .setOrigin(0, 0)
      .setDepth(lit ? LIT_DEPTH : DEPTH);
    if (lit) {
      this.image.setTint(LAMPLIGHT.top, LAMPLIGHT.top, LAMPLIGHT.foot, LAMPLIGHT.foot);
      this.glow = scene.add.graphics().setDepth(LIT_DEPTH - 0.001);
      for (const [over, alpha] of [[9, 0.08], [6, 0.1], [3, 0.12]] as const) {
        this.glow.fillStyle(LAMP_GLOW, alpha);
        this.glow.fillRoundedRect(x - over, y - over, width + over * 2, height + over * 2, over + 1);
      }
    }
  }

  /** Bare, for want of a name. */
  public get bare(): boolean {
    return this.name.name === '' && !this.name.asking;
  }

  public update(deltaMs: number): void {
    if (this.name.update(deltaMs)) {
      this.paint();
    }
  }

  public destroy(): void {
    this.image.destroy();
    this.glow?.destroy();
  }

  private paint(): void {
    if (!this.texture) {
      return;
    }
    this.pixels.fill(0);
    this.name.draw((x, y, [red, green, blue]) => this.pixels.set([red, green, blue, 255], (y * PICTURE.width + x) * 4));
    this.texture.context.putImageData(new ImageData(this.pixels, PICTURE.width, PICTURE.height), 0, 0);
    this.texture.refresh();
  }
}
