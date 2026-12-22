import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { FLAT_AT_MS, tantrumAt } from '../feel/tantrum';
import { getWalkFrames } from '../playerFrames';

const TILE = 16;
const TEAR_EDGE = 0x3870c8;
const TEAR = 0xd0f0ff;
/** Every so many beats of the drumming the ground comes up in a puff, from one end of him and then the other. */
const PUFF_EVERY = 4;
/** The first few beats are heard, dying away; he goes on for as long as the raid does. */
const HEARD_BEATS = 10;

export interface SoreLoser {
  readonly texture: string;
  readonly columns: number;
  readonly depth: number;
  readonly tile: { readonly x: number; readonly y: number };
}

/** Draws somebody having a tantrum (`feel/tantrum.ts`) where they stand, in place of their own figure. */
export class Tantrum {
  readonly tile: SoreLoser['tile'];
  private readonly columns: number;
  private readonly figure: Phaser.GameObjects.Image;
  private readonly tears: Phaser.GameObjects.Graphics;
  private readonly still: boolean;
  /** The ground kicked up, to the left of them or to the right. */
  private readonly puff: (side: -1 | 1) => void;
  private ms: number;
  private beat: number | null = null;

  /** `begun` is one they were already at: back from another fight, they are on the ground and going. */
  constructor(scene: Phaser.Scene, who: SoreLoser, begun: boolean, still: boolean, puff: (side: -1 | 1) => void) {
    this.tile = who.tile;
    this.columns = who.columns;
    this.still = still;
    this.puff = puff;
    this.ms = begun ? FLAT_AT_MS : 0;
    this.figure = scene.add.image(0, 0, who.texture, 0).setDepth(who.depth);
    this.tears = scene.add.graphics().setDepth(who.depth + 0.0002);
    this.draw();
  }

  /** `heard` is whether the player is near enough to hear it. */
  update(deltaMs: number, heard: boolean): void {
    const was = this.ms;
    this.ms += deltaMs;
    if (!this.still && was < FLAT_AT_MS && this.ms >= FLAT_AT_MS) {
      audioManager.play('landThud');
      this.puff(-1);
      this.puff(1);
    }
    const before = this.beat;
    this.draw();
    if (this.beat === null || this.beat === before) {
      return;
    }
    if (this.beat % PUFF_EVERY === 0) {
      this.puff(this.beat % (PUFF_EVERY * 2) === 0 ? 1 : -1);
    }
    if (heard && this.beat % 2 === 0 && this.beat < HEARD_BEATS) {
      audioManager.play('bump', { loudness: 0.8 - (0.6 * this.beat) / HEARD_BEATS });
    }
  }

  private draw(): void {
    const { facing, column, flat, up, tears, beat } = tantrumAt(this.ms, this.still);
    const { tile, columns } = this;
    const middle = { x: tile.x * TILE + TILE / 2, y: tile.y * TILE };
    this.beat = beat;
    // Stood, their feet are where their own figure's were; flat, they lie across the tile with their head to the right.
    this.figure
      .setFrame(getWalkFrames(facing, columns)[column])
      .setAngle(flat ? 90 : 0)
      .setPosition(middle.x + (flat ? 1 : 0), middle.y + (flat ? 9 : 5) - up);
    this.tears.clear();
    for (const tear of tears) {
      const [x, y] = [middle.x + 9 + tear.x, middle.y + 6 + tear.y];
      this.tears.fillStyle(TEAR_EDGE, 1).fillRect(x - 1, y - 1, 3, 4);
      this.tears.fillStyle(TEAR, 1).fillRect(x, y - 1, 1, 3);
    }
  }

  destroy(): void {
    this.figure.destroy();
    this.tears.destroy();
  }
}
