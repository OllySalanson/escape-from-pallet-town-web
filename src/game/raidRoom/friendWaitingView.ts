import type Phaser from 'phaser';
import { BUBBLE_HEIGHT, BUBBLE_WIDTH, drawEmoteBubble } from '../base/partnerFigure';
import type { GridPosition } from '../movement/gridMovement';
import { GAME_FONT } from '../ui/gameFont';
import { WINDOW_INK, WINDOW_PAPER, drawPixelWindow } from '../ui/pixelWindow';
import { CHIP_FONT_SIZE } from '../ui/screenType';
import { TILE_SIZE } from '../worldMap';

/** How far the hand goes up and down, and how long each way. */
const BOB_PX = 2;
const BOB_MS = 420;

/** The sign-up board's top above its tile's. */
const BOARD_RISE = 8;

/**
 * Somebody waiting for this player in a room (`friendLink.ts`): their name and their
 * hand up over the board that goes to them, as they are drawn on a raid.
 */
export class FriendWaitingView {
  private readonly scene: Phaser.Scene;
  private readonly at: GridPosition;
  private shown: { readonly name: string; readonly parts: readonly { destroy(): void }[]; readonly hand: Phaser.GameObjects.Graphics; readonly restY: number } | null = null;

  public constructor(scene: Phaser.Scene, at: GridPosition) {
    this.scene = scene;
    this.at = at;
  }

  public update(name: string | null, now: number, still: boolean): void {
    if (this.shown?.name !== (name ?? undefined)) {
      this.shown?.parts.forEach((part) => part.destroy());
      this.shown = name === null ? null : this.put(name);
    }
    if (this.shown) {
      this.shown.hand.y = this.shown.restY - (!still && Math.floor(now / BOB_MS) % 2 === 1 ? BOB_PX : 0);
    }
  }

  private put(name: string): NonNullable<FriendWaitingView['shown']> {
    const hand = drawEmoteBubble(this.scene, 'wave');
    const words = this.scene.add.text(0, 0, name, { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: WINDOW_INK });
    const width = Math.ceil(words.width) + 6;
    const height = Math.ceil(words.height) + 1;
    const middle = this.at.x * TILE_SIZE + TILE_SIZE / 2;
    const left = Math.round(middle - width / 2);
    const top = this.at.y * TILE_SIZE - BOARD_RISE - height;
    const plate = this.scene.add.graphics().setPosition(left, top).setDepth(hand.depth - 0.002);
    drawPixelWindow(plate, { x: 0, y: 0, width, height }, { fill: WINDOW_PAPER });
    words.setPosition(left + 3, top).setDepth(hand.depth - 0.001);
    const restY = top - BUBBLE_HEIGHT;
    hand.setPosition(Math.round(middle - BUBBLE_WIDTH / 2), restY);
    return { name, parts: [hand, words, plate], hand, restY };
  }
}
