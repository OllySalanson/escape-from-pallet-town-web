import Phaser from 'phaser';
import { speakerOf, talkLift, TALKING } from '../feel/talking';
import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import type { DialogBox } from './DialogBox';

const DESIGN_TEXTURE = 'character-';

interface Standing {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly design: string;
  readonly tile: GridPosition;
}

/**
 * Moves whoever is speaking (`feel/talking.ts`). Drawn and nothing more: it
 * is the picture's own origin that goes up a pixel, so where they are, who is in
 * front of whom and whatever else is moving them are left alone.
 */
export class TalkingFigure {
  private readonly scene: Phaser.Scene;
  private readonly still: boolean;
  private about: readonly GridPosition[] = [];
  private line: string | null = null;
  private ms = 0;
  private speaking: { readonly sprite: Phaser.GameObjects.Sprite; readonly originX: number; readonly originY: number } | null = null;

  public constructor(scene: Phaser.Scene, still: boolean) {
    this.scene = scene;
    this.still = still || !TALKING;
  }

  /** Whoever the box about to go up is with, nearest first. */
  public with(tiles: readonly GridPosition[]): void {
    this.about = tiles;
  }

  /** After every figure has been drawn this frame. */
  public update(deltaMs: number, box: DialogBox, player: Phaser.GameObjects.Sprite): void {
    if (this.still) {
      return;
    }
    const left = box.linesLeft ?? [];
    const [line] = left;
    if (line === undefined) {
      this.settle();
      this.line = null;
      this.about = [];
      return;
    }
    const which = `${left.length} ${line}`;
    if (which !== this.line) {
      this.settle();
      this.line = which;
      this.ms = 0;
      const sprite = speakerOf(line, this.figures(player))?.sprite;
      this.speaking = sprite ? { sprite, originX: sprite.originX, originY: sprite.originY } : null;
    } else {
      this.ms += deltaMs;
    }
    const { speaking } = this;
    if (speaking?.sprite.active) {
      const lift = talkLift(line, box.shownText, !box.isCurrentMessageComplete, this.ms);
      speaking.sprite.setOrigin(speaking.originX, speaking.originY + lift / speaking.sprite.height);
    }
  }

  private settle(): void {
    if (this.speaking?.sprite.active) {
      this.speaking.sprite.setOrigin(this.speaking.originX, this.speaking.originY);
    }
    this.speaking = null;
  }

  /** Everybody stood on the tiles the talk is about, in their order. */
  private figures(player: Phaser.GameObjects.Sprite): readonly Standing[] {
    const standing: Standing[] = [];
    for (const object of this.scene.children.list) {
      if (object instanceof Phaser.GameObjects.Sprite && object !== player && object.visible && object.texture.key.startsWith(DESIGN_TEXTURE)) {
        const left = object.x - object.displayOriginX;
        const top = object.y - object.displayOriginY;
        standing.push({
          sprite: object,
          design: object.texture.key.slice(DESIGN_TEXTURE.length),
          tile: { x: Math.round((left + (object.width - TILE_SIZE) / 2) / TILE_SIZE), y: Math.round((top + object.height - TILE_SIZE) / TILE_SIZE) },
        });
      }
    }
    return this.about.flatMap((tile) => standing.filter((each) => each.tile.x === tile.x && each.tile.y === tile.y));
  }
}
