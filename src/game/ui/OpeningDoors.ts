import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { DOOR_STEPS, DOOR_STEP_MS, doorIn, doorMoves, doorStep, openedDoor, type DoorLeaf } from '../feel/doorOpens';
import type { GridPosition } from '../movement/gridMovement';
import { DOOR_OPENING_DEPTH } from '../world/depths';
import type { TileSource } from '../world/tileset/catalogue';
import type { TileLayer } from '../worldMap';

const TILE = 16;

interface OpenDoor {
  readonly tile: GridPosition;
  readonly picture: number;
  readonly image: Phaser.GameObjects.Image;
  openMs: number;
  aloneMs: number;
  step: number;
}

/** The doors standing open on a map, each over its own shut picture (`feel/doorOpens.ts`). */
export class OpeningDoors {
  private readonly open = new Map<string, OpenDoor>();
  /** Each door picture's leaf, once it has been looked for: null is a picture with no door in it to open. */
  private readonly leaves = new Map<number, { readonly pixels: Uint8ClampedArray; readonly leaf: DoorLeaf } | null>();
  private readonly scene: Phaser.Scene;
  private readonly sources: readonly TileSource[];
  /** The layer of the map its buildings are drawn on. */
  private readonly buildings: TileLayer;

  constructor(scene: Phaser.Scene, sources: readonly TileSource[], buildings: TileLayer) {
    this.scene = scene;
    this.sources = sources;
    this.buildings = buildings;
  }

  /** One frame: `wanted` is every door somebody is at. With less motion asked for, a door is shut or open and never between. */
  update(deltaMs: number, wanted: readonly GridPosition[], still: boolean): void {
    for (const tile of wanted) {
      this.at(tile);
    }
    for (const [key, door] of this.open) {
      const here = wanted.some(({ x, y }) => x === door.tile.x && y === door.tile.y);
      Object.assign(door, doorMoves(door, here, still ? DOOR_STEPS * DOOR_STEP_MS : deltaMs));
      const step = doorStep(door.openMs);
      if (step !== door.step) {
        if (door.step === 0) {
          audioManager.play('doorOpens');
        }
        this.show(door, step);
        if (step === 0) {
          audioManager.play('doorShuts');
          door.image.destroy();
          this.open.delete(key);
        }
      }
    }
  }

  /** Somebody has just come out of this one: it is open already, and goes to behind them. */
  cameOut(tile: GridPosition): void {
    const door = this.at(tile);
    if (door) {
      Object.assign(door, { openMs: DOOR_STEPS * DOOR_STEP_MS, aloneMs: 0 });
      this.show(door, DOOR_STEPS);
    }
  }

  clear(): void {
    this.open.forEach(({ image }) => image.destroy());
    this.open.clear();
  }

  private at(tile: GridPosition): OpenDoor | null {
    const key = `${tile.x},${tile.y}`;
    const known = this.open.get(key);
    if (known) {
      return known;
    }
    const picture = this.buildings.tiles[tile.y]?.[tile.x] ?? -1;
    if (!this.leafOf(picture)) {
      return null;
    }
    const image = this.scene.add
      .image(tile.x * TILE, tile.y * TILE, this.textureOf(picture, 1))
      .setOrigin(0, 0)
      .setDepth(DOOR_OPENING_DEPTH)
      .setFlipX(this.buildings.flips[tile.y]?.[tile.x] ?? false)
      .setVisible(false);
    const door: OpenDoor = { tile: { ...tile }, picture, image, openMs: 0, aloneMs: 0, step: 0 };
    this.open.set(key, door);
    return door;
  }

  private show(door: OpenDoor, step: number): void {
    door.step = step;
    if (step > 0) {
      door.image.setTexture(this.textureOf(door.picture, step)).setVisible(true);
    }
  }

  private leafOf(picture: number): { readonly pixels: Uint8ClampedArray; readonly leaf: DoorLeaf } | null {
    const known = this.leaves.get(picture);
    if (known !== undefined) {
      return known;
    }
    const pixels = this.pixelsOf(picture);
    const leaf = pixels && doorIn(pixels);
    const found = pixels && leaf ? { pixels, leaf } : null;
    this.leaves.set(picture, found);
    return found;
  }

  /** The door's tile this far open, painted the first time it is asked for. */
  private textureOf(picture: number, step: number): string {
    const key = `door-${picture}-${step}`;
    const found = this.leafOf(picture);
    if (found && !this.scene.textures.exists(key)) {
      const canvas = this.scene.textures.createCanvas(key, TILE, TILE);
      const drawn = canvas?.context.createImageData(TILE, TILE);
      if (canvas && drawn) {
        drawn.data.set(openedDoor(found.pixels, found.leaf, step));
        canvas.context.putImageData(drawn, 0, 0);
        canvas.refresh();
      }
    }
    return key;
  }

  private pixelsOf(picture: number): Uint8ClampedArray | null {
    const source = this.sources.find(({ firstIndex, columns, rows }) => picture >= firstIndex && picture < firstIndex + columns * rows);
    if (!source || !this.scene.textures.exists(source.textureKey)) {
      return null;
    }
    const context = Object.assign(document.createElement('canvas'), { width: TILE, height: TILE }).getContext('2d', { willReadFrequently: true });
    const at = picture - source.firstIndex;
    const sheet = this.scene.textures.get(source.textureKey).getSourceImage() as CanvasImageSource;
    context?.drawImage(sheet, (at % source.columns) * TILE, Math.floor(at / source.columns) * TILE, TILE, TILE, 0, 0, TILE, TILE);
    return context?.getImageData(0, 0, TILE, TILE).data ?? null;
  }
}
