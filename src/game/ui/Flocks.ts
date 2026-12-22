import type Phaser from 'phaser';
import {
  BIRD_ART,
  BIRD_HEIGHT,
  BIRD_WIDTH,
  PATCH_TILES,
  STARTLE_TILES,
  awayFrom,
  birdFlying,
  birdPecking,
  flockIn,
  paintBird,
  type BirdFrame,
  type BirdNow,
  type Flock,
} from '../feel/flocks';
import type { GridPosition } from '../movement/gridMovement';
import { CANOPY_BAND, FIGURE_BAND, MARKER_BAND, atRow } from '../world/depths';

export const LITTLE_BIRDS_TEXTURE = 'little-birds';
const SHADOW = 'shadow';
const TILE = 16;
/** Patches are looked at this far past the screen, so a flock is there before its ground is. */
const MARGIN_TILES = 3;

interface LiveFlock {
  readonly flock: Flock;
  readonly images: { readonly bird: Phaser.GameObjects.Image; readonly shadow: Phaser.GameObjects.Image }[];
  up: { readonly atMs: number; readonly away: { readonly x: number; readonly y: number } } | null;
}

export interface View {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Draws the vale's little birds (`feel/flocks.ts`): the ones round the screen, and no others. */
export class Flocks {
  /** A patch looked at: its flock, or null for one with none, or whose birds have gone. */
  private readonly patches = new Map<string, LiveFlock | null>();

  private readonly scene: Phaser.Scene;
  private readonly seed: number;
  private readonly open: (tile: GridPosition) => boolean;

  constructor(scene: Phaser.Scene, seed: number, open: (tile: GridPosition) => boolean) {
    this.scene = scene;
    this.seed = seed;
    this.open = open;
    paintLittleBirds(scene);
  }

  /** One frame. Says whether a flock on the screen has just gone up. */
  update(nowMs: number, view: View, startlers: readonly GridPosition[], still: boolean): boolean {
    const [left, top] = [view.x / TILE - MARGIN_TILES, view.y / TILE - MARGIN_TILES].map((tile) => Math.floor(tile / PATCH_TILES));
    const [right, bottom] = [(view.x + view.width) / TILE + MARGIN_TILES, (view.y + view.height) / TILE + MARGIN_TILES].map((tile) => Math.floor(tile / PATCH_TILES));
    for (const [key, live] of this.patches) {
      const [x, y] = key.split(',').map(Number);
      if (live && (x < left - 1 || x > right + 1 || y < top - 1 || y > bottom + 1)) {
        this.clear(live);
        this.patches.delete(key);
      }
    }
    let wentUp = false;
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const key = `${x},${y}`;
        if (!this.patches.has(key)) {
          this.patches.set(key, this.settle(flockIn(x, y, this.seed, this.open), startlers));
        }
        const live = this.patches.get(key);
        if (!live) {
          continue;
        }
        const by = live.up ? undefined : startlers.find((one) => near(one, live.flock.tile, STARTLE_TILES));
        if (by) {
          live.up = { atMs: nowMs, away: awayFrom(live.flock.tile, by) };
          wentUp ||= onScreen(live.flock.tile, view);
        }
        if (!this.draw(live, nowMs, still)) {
          this.clear(live);
          this.patches.set(key, null);
        }
      }
    }
    return wentUp;
  }

  /** Birds that would go up as they are first seen are not there: somebody has been by. */
  private settle(flock: Flock | null, startlers: readonly GridPosition[]): LiveFlock | null {
    if (!flock || startlers.some((one) => near(one, flock.tile, STARTLE_TILES + 2))) {
      return null;
    }
    return {
      flock,
      up: null,
      images: flock.birds.map(() => ({
        bird: this.scene.add.image(0, 0, LITTLE_BIRDS_TEXTURE, 'stand').setOrigin(0.5, 1).setDepth(atRow(FIGURE_BAND, flock.tile.y) - 0.0002),
        shadow: this.scene.add.image(0, 0, LITTLE_BIRDS_TEXTURE, SHADOW).setAlpha(0.3).setDepth(MARKER_BAND + 0.05),
      })),
    };
  }

  /** False once every bird of it has gone. */
  private draw(live: LiveFlock, nowMs: number, still: boolean): boolean {
    const [x, y] = [(live.flock.tile.x + 0.5) * TILE, (live.flock.tile.y + 0.5) * TILE];
    let here = false;
    live.flock.birds.forEach((bird, index) => {
      const { up } = live;
      // Asked for less motion, they are gone rather than going.
      const now: BirdNow | null = up ? (still ? null : birdFlying(bird, nowMs - up.atMs, up.away)) : birdPecking(bird, nowMs, still);
      const image = live.images[index];
      image.bird.setVisible(now !== null);
      image.shadow.setVisible(now !== null);
      if (!now) {
        return;
      }
      here = true;
      image.bird.setPosition(x + now.x, y + now.y - now.height).setFrame(now.frame).setFlipX(now.flipX);
      image.shadow.setPosition(x + now.x, y + now.y);
      if (now.height > 0) {
        image.bird.setDepth(CANOPY_BAND + 0.04);
      }
    });
    return here;
  }

  private clear(live: LiveFlock): void {
    live.images.forEach(({ bird, shadow }) => {
      bird.destroy();
      shadow.destroy();
    });
  }
}

const near = (one: GridPosition, other: GridPosition, tiles: number): boolean => Math.hypot(one.x - other.x, one.y - other.y) <= tiles;

const onScreen = (tile: GridPosition, view: View): boolean =>
  (tile.x + 1) * TILE > view.x && tile.x * TILE < view.x + view.width && (tile.y + 1) * TILE > view.y && tile.y * TILE < view.y + view.height;

/** Their picture, for whoever wants a bird sat on something (`world/planetScarecrowsView.ts`): painted once. */
export function paintLittleBirds(scene: Phaser.Scene): void {
  if (scene.textures.exists(LITTLE_BIRDS_TEXTURE)) {
    return;
  }
  const frames = Object.keys(BIRD_ART) as BirdFrame[];
  const texture = scene.textures.createCanvas(LITTLE_BIRDS_TEXTURE, (frames.length + 1) * (BIRD_WIDTH + 1), BIRD_HEIGHT);
  if (!texture) {
    return;
  }
  const { context } = texture;
  frames.forEach((frame, index) => {
    const left = index * (BIRD_WIDTH + 1);
    paintBird(frame, (x, y, ink) => {
      context.fillStyle = ink;
      context.fillRect(left + x, y, 1, 1);
    });
    texture.add(frame, 0, left, 0, BIRD_WIDTH, BIRD_HEIGHT);
  });
  const left = frames.length * (BIRD_WIDTH + 1);
  context.fillStyle = '#101018';
  context.fillRect(left + 1, 0, 5, 1);
  context.fillRect(left, 1, 7, 1);
  context.fillRect(left + 1, 2, 5, 1);
  texture.add(SHADOW, 0, left, 0, 7, 3);
  texture.refresh();
}
