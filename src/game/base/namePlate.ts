import type Phaser from 'phaser';
import { NameGoesUp, PICTURE, ROUND } from '../feel/nameGoesUp';
import type { GridPosition } from '../movement/gridMovement';
import { DOOR_OPENING_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';
import { DOORWAY_CELL } from './boltholeDoor';
import { PLATE } from './namePlateArt';

const KEY = 'bolthole-name-plate';
/** Over the house and its door, under whoever stands in front of it, and dark at night with the rest. */
const DEPTH = DOOR_OPENING_DEPTH + 0.002;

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
  private readonly texture: Phaser.Textures.CanvasTexture | null;
  private readonly pixels = new Uint8ClampedArray(PICTURE.width * PICTURE.height * 4);

  public constructor(scene: Phaser.Scene, doorway: GridPosition, name: string | null, still = false) {
    this.doorway = doorway;
    this.name = new NameGoesUp(name ?? '', still);
    // One for the whole game: the harbour is built again at every door.
    this.texture = scene.textures.exists(KEY)
      ? (scene.textures.get(KEY) as Phaser.Textures.CanvasTexture)
      : scene.textures.createCanvas(KEY, PICTURE.width, PICTURE.height);
    this.paint();
    const { x, y } = plateOver(doorway);
    this.image = scene.add.image(x - ROUND.beside, y - ROUND.over, KEY).setOrigin(0, 0).setDepth(DEPTH);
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
