import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { FLAT_AT_MS, tantrumAt } from '../feel/tantrum';
import type { Direction } from '../movement/gridMovement';
import { getWalkFrames } from '../playerFrames';

const TILE = 16;
const TEAR_EDGE = 0x3870c8;
const TEAR = 0xd0f0ff;
/** Every so many beats of the drumming the ground comes up in a puff, from one end of him and then the other. */
const PUFF_EVERY = 4;
/** The first few beats are heard, dying away; he goes on for as long as the raid does. */
const HEARD_BEATS = 10;
const STOOD = { column: 0, flat: false, up: 0, tears: [], beat: null } as const;

export interface SoreLoser {
  /** Their own figure, moved from here on by nothing else. */
  readonly figure: Phaser.GameObjects.Sprite;
  readonly columns: number;
  readonly tile: { readonly x: number; readonly y: number };
}

export interface Mood {
  /** They were already at it: come back to, they are on the ground and going. */
  readonly begun: boolean;
  /** Which way they look until they begin: at whoever beat them. */
  readonly faces: Direction;
  readonly still: boolean;
  /** The ground kicked up, to the left of them or to the right. */
  readonly puff: (side: -1 | 1) => void;
}

/** Draws somebody beaten, stood there, and then having a tantrum about it (`feel/tantrum.ts`). */
export class Tantrum {
  readonly tile: SoreLoser['tile'];
  private readonly columns: number;
  private readonly figure: Phaser.GameObjects.Sprite;
  private readonly tears: Phaser.GameObjects.Graphics;
  private readonly mood: Mood;
  /** How long they have been at it, or null while they are only stood there. */
  private ms: number | null;
  private beat: number | null = null;

  constructor(scene: Phaser.Scene, who: SoreLoser, mood: Mood) {
    this.tile = who.tile;
    this.columns = who.columns;
    this.mood = mood;
    this.ms = mood.begun ? FLAT_AT_MS : null;
    this.figure = who.figure.setOrigin(0.5);
    this.tears = scene.add.graphics().setDepth(who.figure.depth + 0.0002);
    this.draw();
  }

  /** It leaves their hands. Told again, it changes nothing. */
  begin(): void {
    this.ms ??= 0;
  }

  /** `heard` is whether the player is near enough to hear it. */
  update(deltaMs: number, heard: boolean): void {
    if (this.ms === null) {
      return;
    }
    const { still, puff } = this.mood;
    const was = this.ms;
    this.ms += deltaMs;
    if (!still && was < FLAT_AT_MS && this.ms >= FLAT_AT_MS) {
      audioManager.play('landThud');
      puff(-1);
      puff(1);
    }
    const before = this.beat;
    this.draw();
    if (this.beat === null || this.beat === before) {
      return;
    }
    if (this.beat % PUFF_EVERY === 0) {
      puff(this.beat % (PUFF_EVERY * 2) === 0 ? 1 : -1);
    }
    if (heard && this.beat % 2 === 0 && this.beat < HEARD_BEATS) {
      audioManager.play('bump', { loudness: 0.8 - (0.6 * this.beat) / HEARD_BEATS });
    }
  }

  private draw(): void {
    const { facing, column, flat, up, tears, beat } = this.ms === null ? { ...STOOD, facing: this.mood.faces } : tantrumAt(this.ms, this.mood.still);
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

  /** The figure goes with the map it stands on. */
  destroy(): void {
    this.tears.destroy();
  }
}
