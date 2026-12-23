import type Phaser from 'phaser';
import { TapeAcross, tapePixels, TIED_AT, type Runner } from '../feel/finishTape';
import { TILE_SIZE } from '../movement/gridMovement';
import { atRow, FIGURE_BAND, MARKER_BAND } from '../world/depths';
import { prefersReducedMotion } from './reducedMotion';

const EDGE = 0x781018;
const RED = 0xf03838;
const POST = 0x3a2a1a;
const POST_LIGHT = 0x6a4a28;
const POST_HEIGHT = TIED_AT + 4;
/** Over or under whoever it is on, and nobody else on their row. */
const EITHER_SIDE = 0.0004;

/**
 * Draws the tape across a race's line (`feel/finishTape.ts`): two short posts
 * either side of the planks, and the ribbon between them until somebody has it.
 * `down` is a world built after somebody has: it is on the ground already.
 */
export class FinishTape {
  private readonly tape: TapeAcross;
  private readonly posts: readonly Phaser.GameObjects.Graphics[];
  private readonly layers: Readonly<Record<'ground' | 'behind' | 'front', Phaser.GameObjects.Graphics>>;
  private readonly still = prefersReducedMotion();
  private drawnLying = false;

  /** Along the line's tiles, top to bottom, on the side of them the race comes in from. */
  constructor(scene: Phaser.Scene, tiles: readonly { x: number; y: number }[], comesFrom: number, down?: Runner) {
    const x = tiles[0].x * TILE_SIZE + TILE_SIZE / 2 + Math.sign(comesFrom) * 10;
    const top = Math.min(...tiles.map((tile) => tile.y)) * TILE_SIZE + 2;
    const bottom = (Math.max(...tiles.map((tile) => tile.y)) + 1) * TILE_SIZE + 2;
    this.tape = new TapeAcross(x, top, bottom);
    this.posts = [top, bottom].map((foot) => {
      const post = scene.add.graphics().setDepth(atRow(FIGURE_BAND, Math.floor(foot / TILE_SIZE) - 1) + EITHER_SIDE * 1.5);
      post.fillStyle(POST, 1).fillRect(x - 1, foot - POST_HEIGHT, 3, POST_HEIGHT);
      post.fillStyle(POST_LIGHT, 1).fillRect(x, foot - POST_HEIGHT + 1, 1, POST_HEIGHT - 2);
      return post;
    });
    this.layers = {
      ground: scene.add.graphics().setDepth(MARKER_BAND + 0.001),
      behind: scene.add.graphics(),
      front: scene.add.graphics(),
    };
    if (down) {
      this.tape.runThrough({ x: down.x + Math.sign(comesFrom) * TILE_SIZE, y: down.y }, down);
    }
    this.draw({ x, y: bottom });
  }

  public get parts(): readonly Phaser.GameObjects.GameObject[] {
    return [...this.posts, this.layers.ground, this.layers.behind, this.layers.front];
  }

  public get broken(): boolean {
    return this.tape.broken;
  }

  /** Everybody running, where they are now. True on the frame somebody goes through it. */
  public update(deltaMs: number, runners: readonly Runner[]): boolean {
    if (this.tape.lying && this.drawnLying) {
      return false;
    }
    const broke = this.tape.step(deltaMs, runners);
    return this.show(broke, runners);
  }

  /** Over the line with it still up, come at from the wrong side: theirs all the same. */
  public takenBy(runner: number, runners: readonly Runner[]): boolean {
    return this.show(this.tape.takenBy(runner), runners);
  }

  public destroy(): void {
    this.parts.forEach((part) => part.destroy());
  }

  private show(broke: boolean, runners: readonly Runner[]): boolean {
    if (broke && this.still) {
      this.tape.fallsAtOnce(runners);
    }
    const { points } = this.tape;
    const middle = points[Math.floor(points.length / 2)];
    const far = ({ x, y }: Runner): number => Math.abs(x - middle.x) + Math.abs(y - middle.y);
    this.draw(runners[this.tape.wornBy ?? -1] ?? [...runners].sort((a, b) => far(a) - far(b))[0]);
    this.drawnLying = this.tape.lying;
    return broke;
  }

  private draw(nearest: Runner): void {
    const row = atRow(FIGURE_BAND, Math.floor(nearest.y / TILE_SIZE));
    this.layers.behind.setDepth(row - EITHER_SIDE);
    this.layers.front.setDepth(row + EITHER_SIDE);
    const pixels = tapePixels(this.tape.points, nearest.y);
    for (const on of ['ground', 'behind', 'front'] as const) {
      const layer = this.layers[on].clear();
      const mine = pixels.filter((pixel) => pixel.on === on);
      layer.fillStyle(EDGE, 1);
      for (const { x, y } of mine) {
        layer.fillRect(x - 1, y, 4, 2).fillRect(x, y - 1, 2, 4);
      }
      layer.fillStyle(RED, 1);
      for (const { x, y } of mine) {
        layer.fillRect(x, y, 2, 2);
      }
    }
  }
}
