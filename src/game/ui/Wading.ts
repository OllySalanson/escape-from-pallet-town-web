import type Phaser from 'phaser';
import { BITS_MS, BLADES_FROM_PX, bitsAt, bladeShiver } from '../feel/wading';
import type { GridPosition } from '../movement/gridMovement';
import { FIGURE_BAND, atRow } from '../world/depths';
import type { TileSource } from '../world/tileset/catalogue';

const TILE = 16;
/** Over a figure standing on the row, under one standing on the next. */
const OVER_LEGS = 0.0005;
/** Two of the plant's own greens. */
const BIT_INK = { light: 0xa0e0c0, dark: 0x389030 } as const;

interface Patch {
  readonly blades: Phaser.GameObjects.Image;
  readonly x: number;
  readonly y: number;
  readonly since: number;
  readonly turn: number;
}

/** The blades in front of everybody standing in tall grass, and the bits they kick up (`feel/wading.ts`). */
export class Wading {
  private readonly patches = new Map<string, Patch>();
  private readonly bits: Phaser.GameObjects.Graphics;
  private flying: Patch[] = [];
  private turns = 0;

  private readonly scene: Phaser.Scene;
  private readonly sources: readonly TileSource[];
  /** The tall grass drawn at a tile, by its number in the map's sheets, or null where there is none. */
  private readonly grassAt: (tile: GridPosition) => number | null;
  /** The mown grass it grows out of: the colours of it are the gaps between the blades. */
  private readonly bareTile: number;

  constructor(scene: Phaser.Scene, sources: readonly TileSource[], grassAt: (tile: GridPosition) => number | null, bareTile: number) {
    this.scene = scene;
    this.sources = sources;
    this.grassAt = grassAt;
    this.bareTile = bareTile;
    this.bits = scene.add.graphics();
  }

  /** One frame: `feet` is every tile somebody near the screen is on or stepping on to. */
  update(nowMs: number, feet: readonly GridPosition[]): void {
    const wanted = new Map(feet.map((tile) => [`${tile.x},${tile.y}`, tile]));
    for (const [key, patch] of this.patches) {
      if (!wanted.has(key)) {
        patch.blades.destroy();
        this.patches.delete(key);
      }
    }
    for (const [key, tile] of wanted) {
      if (!this.patches.has(key)) {
        const patch = this.createPatch(nowMs, tile);
        if (patch) {
          this.patches.set(key, patch);
          this.flying.push(patch);
        }
      }
    }
    for (const patch of this.patches.values()) {
      patch.blades.setX(patch.x * TILE + bladeShiver(nowMs - patch.since));
    }
    this.flying = this.flying.filter(({ since }) => nowMs - since < BITS_MS);
    this.bits.clear();
    for (const patch of this.flying) {
      this.bits.setDepth(Math.max(atRow(FIGURE_BAND, patch.y) + OVER_LEGS, this.bits.depth));
      for (const bit of bitsAt(nowMs - patch.since, patch.turn)) {
        this.bits
          .fillStyle(bit.light ? BIT_INK.light : BIT_INK.dark, 1)
          .fillRect(patch.x * TILE + TILE / 2 + bit.x, (patch.y + 1) * TILE + bit.y, bit.flat ? 2 : 1, bit.flat ? 1 : 2);
      }
    }
    if (this.flying.length === 0) {
      this.bits.setDepth(0);
    }
  }

  private createPatch(nowMs: number, tile: GridPosition): Patch | null {
    const grass = this.grassAt(tile);
    const texture = grass === null ? null : this.bladesOf(grass);
    if (!texture) {
      return null;
    }
    const blades = this.scene.add.image(tile.x * TILE, tile.y * TILE, texture).setOrigin(0, 0).setDepth(atRow(FIGURE_BAND, tile.y) + OVER_LEGS);
    this.turns += 1;
    return { blades, x: tile.x, y: tile.y, since: nowMs, turn: this.turns };
  }

  /** The front of a tall grass tile with the ground between its blades cut out of it, painted once. */
  private bladesOf(grass: number): string | null {
    const key = `blades-${grass}`;
    if (this.scene.textures.exists(key)) {
      return key;
    }
    const [plant, bare] = [this.pixelsOf(grass), this.pixelsOf(this.bareTile)];
    const painted = plant && bare ? this.scene.textures.createCanvas(key, TILE, TILE) : null;
    if (!plant || !bare || !painted) {
      return null;
    }
    const colourAt = (data: Uint8ClampedArray, at: number): number => (data[at] << 16) | (data[at + 1] << 8) | data[at + 2];
    const ground = new Set(Array.from({ length: TILE * TILE }, (_pixel, index) => colourAt(bare.data, index * 4)));
    for (let index = 0; index < TILE * TILE; index += 1) {
      if (index < BLADES_FROM_PX * TILE || ground.has(colourAt(plant.data, index * 4))) {
        plant.data[index * 4 + 3] = 0;
      }
    }
    painted.context.putImageData(plant, 0, 0);
    painted.refresh();
    return key;
  }

  private pixelsOf(tile: number): ImageData | null {
    const source = this.sources.find(({ firstIndex, columns, rows }) => tile >= firstIndex && tile < firstIndex + columns * rows);
    const context = Object.assign(document.createElement('canvas'), { width: TILE, height: TILE }).getContext('2d', { willReadFrequently: true });
    if (!source || !context || !this.scene.textures.exists(source.textureKey)) {
      return null;
    }
    const at = tile - source.firstIndex;
    const sheet = this.scene.textures.get(source.textureKey).getSourceImage() as CanvasImageSource;
    context.drawImage(sheet, (at % source.columns) * TILE, Math.floor(at / source.columns) * TILE, TILE, TILE, 0, 0, TILE, TILE);
    return context.getImageData(0, 0, TILE, TILE);
  }
}
