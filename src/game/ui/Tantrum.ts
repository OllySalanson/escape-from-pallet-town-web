import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { FLAT_AT_MS, STAMPS_OFF_MS, stampingOff, tantrumAt } from '../feel/tantrum';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { getWalkFrames } from '../playerFrames';
import { atRow, FIGURE_BAND } from '../world/depths';
import { directionTowards } from '../world/hunterPack';

const TILE = 16;
const TEAR_EDGE = 0x3870c8;
const TEAR = 0xd0f0ff;
/** Every so many beats of the drumming the ground comes up in a puff, from one end of him and then the other. */
const PUFF_EVERY = 4;
/** The first few beats are heard, dying away; he goes on for as long as the raid does. */
const HEARD_BEATS = 10;
/** From the middle of his figure, on its side, to the top of it. */
const BACK_UP = 4;
const STOOD = { column: 0, flat: false, up: 0, tears: [], beat: null } as const;

export interface SoreLoser {
  /** Their own figure, moved from here on by nothing else. */
  readonly figure: Phaser.GameObjects.Sprite;
  readonly columns: number;
  /** Where they have it, and where they stand until then: the same place, with nowhere to stamp off to. */
  readonly tile: GridPosition;
  readonly from: GridPosition;
}

export interface Mood {
  /** They were already at it: come back to, they are on the ground and going. */
  readonly begun: boolean;
  /** Which way they look until they begin: at whoever beat them. */
  readonly faces: Direction;
  readonly still: boolean;
  /** The ground kicked up, by somebody off one tile to another. */
  readonly kicks: (from: GridPosition, to: GridPosition) => void;
}

/** Draws somebody beaten, stood there, and then having a tantrum about it (`feel/tantrum.ts`). */
export class Tantrum {
  readonly tile: GridPosition;
  private readonly from: GridPosition;
  /** How many tiles they stamp off, and how long that is. */
  private readonly tiles: number;
  private readonly offMs: number;
  private readonly columns: number;
  private readonly figure: Phaser.GameObjects.Sprite;
  private readonly tears: Phaser.GameObjects.Graphics;
  private readonly mood: Mood;
  /** How long they have been at it, or null while they are only stood there. */
  private ms: number | null;
  private beat: number | null = null;
  private step: number | null = null;

  constructor(scene: Phaser.Scene, who: SoreLoser, mood: Mood) {
    this.tile = who.tile;
    this.from = mood.begun ? who.tile : who.from;
    this.tiles = Math.abs(this.tile.x - this.from.x) + Math.abs(this.tile.y - this.from.y);
    this.offMs = mood.still ? 0 : this.tiles * STAMPS_OFF_MS;
    this.columns = who.columns;
    this.mood = mood;
    this.ms = mood.begun ? FLAT_AT_MS : null;
    this.figure = who.figure.setOrigin(0.5);
    this.tears = scene.add.graphics().setDepth(atRow(FIGURE_BAND, this.tile.y) + 0.0002);
    this.draw();
  }

  /** It leaves their hands. Told again, it changes nothing. */
  begin(): void {
    this.ms ??= 0;
  }

  /** How long he has been flat on his face, or null while he is on his feet. */
  get flatFor(): number | null {
    const flatFor = this.ms === null ? -1 : this.ms - this.offMs - FLAT_AT_MS;
    return flatFor < 0 ? null : flatFor;
  }

  /** The top of his back once he is, which goes up and down with him. */
  get back(): { readonly x: number; readonly y: number } {
    return { x: this.figure.x, y: this.figure.y - BACK_UP };
  }

  /** `heard` is whether the player is near enough to hear it. */
  update(deltaMs: number, heard: boolean): void {
    if (this.ms === null) {
      return;
    }
    const flatAt = this.offMs + FLAT_AT_MS;
    const was = this.ms;
    this.ms += deltaMs;
    if (!this.mood.still && was < flatAt && this.ms >= flatAt) {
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

  /** The ground kicked up, to the left of them or to the right. */
  private puff(side: -1 | 1): void {
    this.mood.kicks(this.tile, { x: this.tile.x - side, y: this.tile.y });
  }

  private draw(): void {
    const { from, tile, columns, offMs } = this;
    const off = this.ms !== null && this.ms < offMs ? stampingOff(this.ms, this.tiles) : null;
    if (off) {
      const at = { x: from.x + (tile.x - from.x) * off.along, y: from.y + (tile.y - from.y) * off.along };
      if (off.step !== this.step) {
        this.step = off.step;
        this.mood.kicks({ x: Math.round(at.x), y: Math.round(at.y) }, tile);
      }
      this.figure
        .setFrame(getWalkFrames(directionTowards(from, tile, this.mood.faces), columns)[off.column])
        .setPosition(Math.round(at.x * TILE) + TILE / 2, Math.round(at.y * TILE) + 5 - off.up)
        .setDepth(atRow(FIGURE_BAND, at.y));
      return;
    }
    const { facing, column, flat, up, tears, beat } = this.ms === null ? { ...STOOD, facing: this.mood.faces } : tantrumAt(this.ms - offMs, this.mood.still);
    const at = this.ms === null ? from : tile;
    const middle = { x: at.x * TILE + TILE / 2, y: at.y * TILE };
    this.beat = beat;
    // Stood, their feet are where their own figure's were; flat, they lie across the tile with their head to the right.
    this.figure
      .setFrame(getWalkFrames(facing, columns)[column])
      .setAngle(flat ? 90 : 0)
      .setPosition(middle.x + (flat ? 1 : 0), middle.y + (flat ? 9 : 5) - up)
      .setDepth(atRow(FIGURE_BAND, at.y));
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
