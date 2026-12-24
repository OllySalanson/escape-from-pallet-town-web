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

/** What the partner kicks up as it tears round the rug (`feel/zoomies.ts`), and its feet doing it. */
export class ZoomiesView {
  private readonly puffs: HeelPuffs;
  private readonly floor: MapLayers['ground'];
  private at: GridPosition;
  private tiles = 0;
  private ms = 0;
  private stoppedMs: number | null = null;

  public constructor(scene: Phaser.Scene, room: { readonly layers: MapLayers; readonly sources: readonly TileSource[] }, from: GridPosition) {
    this.puffs = new HeelPuffs(scene, room.sources);
    this.floor = room.layers.ground;
    this.at = { ...from };
  }

  /** Told where it is, and whether it is still running: false once the last of its dust has settled. */
  public update(deltaMs: number, tile: GridPosition, running: boolean): boolean {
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
    return this.stoppedMs === null || this.stoppedMs < PUFF_MS + 100;
  }
}
