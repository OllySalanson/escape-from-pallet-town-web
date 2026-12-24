import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { PUFF_MS } from '../feel/heelPuffs';
import type { GridPosition } from '../movement/gridMovement';
import { HeelPuffs } from '../ui/HeelPuffs';
import type { MapLayers } from '../world/tiles';
import type { TileSource } from '../world/tileset/catalogue';
import { TILE_SIZE } from '../worldMap';

/** How many tiles its feet are heard over at a time. */
const PATTER_TILES = 6;

/** Its shadow under it in the air, by half the width of each row: smaller the higher it is. */
const SHADOW_ROWS = [5, 7, 5] as const;
const SHADOW_INK = 0x181820;
/** A pixel off each side of it for every this many it is up. */
const SHRINKS_EVERY = 7;

/** Where it is on its way through the air onto its bed: the ground right under it, and how high. */
export interface FlyingLeap {
  readonly x: number;
  readonly y: number;
  readonly lift: number;
  readonly depth: number;
}

/** What the partner kicks up as it tears round the rug (`feel/zoomies.ts`), and its feet doing it. */
export class ZoomiesView {
  private readonly puffs: HeelPuffs;
  private readonly floor: MapLayers['ground'];
  private readonly shadow: Phaser.GameObjects.Graphics;
  private at: GridPosition;
  private tiles = 0;
  private ms = 0;
  private stoppedMs: number | null = null;

  public constructor(scene: Phaser.Scene, room: { readonly layers: MapLayers; readonly sources: readonly TileSource[] }, from: GridPosition) {
    this.puffs = new HeelPuffs(scene, room.sources);
    this.floor = room.layers.ground;
    this.shadow = scene.add.graphics();
    this.at = { ...from };
  }

  /** Told where it is, and whether it is still running: false once the last of its dust has settled. */
  public update(deltaMs: number, tile: GridPosition, running: boolean, leap: FlyingLeap | null = null): boolean {
    this.ms += deltaMs;
    const heading = { x: Math.sign(tile.x - this.at.x), y: Math.sign(tile.y - this.at.y) };
    if (running && (heading.x !== 0 || heading.y !== 0)) {
      if (this.tiles % PATTER_TILES === 0) {
        audioManager.play('zoomies');
      }
      this.tiles += 1;
      this.puffs.kick(this.ms, this.tiles, (this.at.x + 0.5) * TILE_SIZE, (this.at.y + 1) * TILE_SIZE - 3, heading, this.floor.tiles[this.at.y][this.at.x]);
      this.at = { ...tile };
    }
    this.puffs.update(this.ms);
    this.stoppedMs = running ? null : (this.stoppedMs ?? 0) + deltaMs;
    this.shadow.clear();
    if (leap && leap.lift > 0) {
      this.shadow.setDepth(leap.depth).fillStyle(SHADOW_INK, 0.35);
      SHADOW_ROWS.forEach((half, row) => {
        const wide = half - Math.floor(leap.lift / SHRINKS_EVERY);
        this.shadow.fillRect(Math.round(leap.x) - wide, Math.round(leap.y) - 1 + row, wide * 2, 1);
      });
    }
    return this.stoppedMs === null || this.stoppedMs < PUFF_MS + 100;
  }
}
