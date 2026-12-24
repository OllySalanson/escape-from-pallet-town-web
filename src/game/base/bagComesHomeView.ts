import type Phaser from 'phaser';
import { DOWN_MS, GLAD_MS, gladAt, type HeartNow } from '../feel/bagComesHome';
import type { Direction, GridPosition } from '../movement/gridMovement';
import { worldCharacterIdleFrame, type WorldCharacterAppearance } from '../world/characterPresentation';
import { HARBOUR_CLOUD_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';

/** Over the bag held up as she jumps (`ui/HandedOver.ts`), and under the dialogue box. */
const DEPTH = HARBOUR_CLOUD_DEPTH + 0.009;
const EDGE = 0x501830;
const PINK = 0xf86088;
const GLINT = 0xffe8f0;
/** By rows: `#` the heart, `o` the light on it. */
const BIG = ['.##.##.', '#o#####', '#######', '.#####.', '..###..', '...#...'];
const SMALL = ['.#.#.', '#o###', '.###.', '..#..'];
const ROUND_IT = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const;

/**
 * Draws JOY's jump for joy at her bag (`feel/bagComesHome.ts`): herself, moved
 * and turned while it is on, and the hearts coming off her.
 */
export class BagComesHomeView {
  private readonly joy: Phaser.GameObjects.Sprite;
  private readonly appearance: WorldCharacterAppearance;
  private readonly them: Direction;
  private readonly hearts: Phaser.GameObjects.Graphics;
  private readonly middle: { readonly x: number; readonly y: number };
  private readonly standsAt: number;
  private facing: Direction;
  private ms = 0;
  private lift = 0;
  /** Her words read: how high she was, and how long ago that is. */
  private down: { readonly from: number; ms: number } | null = null;

  public constructor(scene: Phaser.Scene, options: { readonly joy: Phaser.GameObjects.Sprite; readonly appearance: WorldCharacterAppearance; readonly at: GridPosition; readonly them: Direction }) {
    this.joy = options.joy;
    this.appearance = options.appearance;
    this.them = options.them;
    this.facing = options.them;
    this.standsAt = this.joy.y;
    this.middle = { x: options.at.x * TILE_SIZE + TILE_SIZE / 2, y: options.at.y * TILE_SIZE };
    this.hearts = scene.add.graphics().setDepth(DEPTH);
  }

  /** Her words have been read: she is back on her feet, facing them, and it is over. */
  public read(): void {
    this.down ??= { from: this.lift, ms: 0 };
    this.hearts.clear();
    this.turnTo(this.them);
  }

  /** False once it is over, with nothing of it left. */
  public update(deltaMs: number): boolean {
    if (this.down) {
      this.down.ms += deltaMs;
      this.raise(Math.round(this.down.from * Math.max(0, 1 - this.down.ms / DOWN_MS)));
      if (this.down.ms < DOWN_MS && this.down.from > 0) {
        return true;
      }
      this.destroy();
      return false;
    }
    this.ms += deltaMs;
    const now = gladAt(this.ms, this.them);
    this.raise(now.lift);
    this.turnTo(now.facing);
    this.drawHearts(now.hearts);
    if (this.ms < GLAD_MS) {
      return true;
    }
    this.destroy();
    return false;
  }

  public destroy(): void {
    this.hearts.destroy();
  }

  private raise(lift: number): void {
    if (lift !== this.lift) {
      this.lift = lift;
      this.joy.setY(this.standsAt - lift);
    }
  }

  private turnTo(facing: Direction): void {
    if (facing !== this.facing) {
      this.facing = facing;
      this.joy.setFrame(worldCharacterIdleFrame(this.appearance, facing));
    }
  }

  private drawHearts(hearts: readonly HeartNow[]): void {
    this.hearts.clear();
    for (const { across, up, big } of hearts) {
      const art = big ? BIG : SMALL;
      const [x, y] = [this.middle.x + across - Math.floor(art[0].length / 2), this.middle.y - up - Math.floor(art.length / 2)];
      for (const [dx, dy] of ROUND_IT) {
        this.stamp(art, x + dx, y + dy, () => EDGE);
      }
      this.stamp(art, x, y, (dot) => (dot === 'o' ? GLINT : PINK));
    }
  }

  private stamp(art: readonly string[], x: number, y: number, inkOf: (dot: string) => number): void {
    art.forEach((row, down) =>
      [...row].forEach((dot, across) => {
        if (dot !== '.') {
          this.hearts.fillStyle(inkOf(dot), 1).fillRect(x + across, y + down, 1, 1);
        }
      }),
    );
  }
}
