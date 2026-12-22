import type Phaser from 'phaser';
import { PUFF_MS, puffAt, speckInk } from '../feel/heelPuffs';
import { MARKER_BAND } from '../world/depths';
import type { TileSource } from '../world/tileset/catalogue';

const TILE = 16;

interface Puff {
  readonly atMs: number;
  readonly step: number;
  readonly x: number;
  readonly y: number;
  readonly heading: { readonly x: number; readonly y: number };
  readonly ground: readonly [number, number, number];
}

/** Draws the puffs a runner's heels leave (`feel/heelPuffs.ts`), under everybody's feet. */
export class HeelPuffs {
  private puffs: Puff[] = [];
  /** What colour each tile is, read off its own picture once. */
  private readonly colours = new Map<number, readonly [number, number, number] | null>();
  private reader: CanvasRenderingContext2D | null | undefined;

  private readonly scene: Phaser.Scene;
  private readonly sources: readonly TileSource[];
  private readonly specks: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, sources: readonly TileSource[]) {
    this.scene = scene;
    this.sources = sources;
    this.specks = scene.add.graphics().setDepth(MARKER_BAND + 0.06);
  }

  /** A step off a tile drawn as `tile`, the heel at `x`, `y`. */
  kick(nowMs: number, step: number, x: number, y: number, heading: { readonly x: number; readonly y: number }, tile: number): void {
    const ground = this.colourOf(tile);
    if (ground) {
      this.puffs.push({ atMs: nowMs, step, x, y, heading, ground });
    }
  }

  update(nowMs: number): void {
    if (this.puffs.length === 0) {
      return;
    }
    this.puffs = this.puffs.filter(({ atMs }) => nowMs - atMs < PUFF_MS);
    this.specks.clear();
    for (const puff of this.puffs) {
      for (const { x, y, size, light } of puffAt(nowMs - puff.atMs, puff.step, puff.heading)) {
        const [left, top] = [puff.x + x - (size >> 1), puff.y + y - (size >> 1)];
        this.specks.fillStyle(speckInk(puff.ground, light), 1);
        if (size < 4) {
          this.specks.fillRect(left, top, size, size);
        } else {
          // Its corners off: a puff, not a box.
          this.specks.fillRect(left + 1, top, size - 2, size).fillRect(left, top + 1, size, size - 2);
        }
      }
    }
  }

  /** A tile's middle colour: its own sixteen pixels a side, shrunk to one. */
  private colourOf(tile: number): readonly [number, number, number] | null {
    const held = this.colours.get(tile);
    if (held !== undefined) {
      return held;
    }
    const colour = this.readColour(tile);
    this.colours.set(tile, colour);
    return colour;
  }

  private readColour(tile: number): readonly [number, number, number] | null {
    const source = this.sources.find(({ firstIndex, columns, rows }) => tile >= firstIndex && tile < firstIndex + columns * rows);
    this.reader ??= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
    if (!source || !this.reader || !this.scene.textures.exists(source.textureKey)) {
      return null;
    }
    const at = tile - source.firstIndex;
    const sheet = this.scene.textures.get(source.textureKey).getSourceImage() as CanvasImageSource;
    this.reader.imageSmoothingEnabled = true;
    this.reader.clearRect(0, 0, 1, 1);
    this.reader.drawImage(sheet, (at % source.columns) * TILE, Math.floor(at / source.columns) * TILE, TILE, TILE, 0, 0, 1, 1);
    const [red, green, blue, alpha] = this.reader.getImageData(0, 0, 1, 1).data;
    return alpha < 128 ? null : [red, green, blue];
  }
}
