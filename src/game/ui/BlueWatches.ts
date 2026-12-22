import type Phaser from 'phaser';
import type { BlueWatching, FieldPlaces, Finder } from '../feel/blueWatches';
import { SPOTTED_BOXES, SPOTTED_TALL, SPOTTED_WIDE } from '../world/spottedMark';

/** Every picture of him behind his Pokemon, and the POKeDEX out of his hand (`scripts/draw-blue-watching.mjs`). */
export const BLUE_WATCHING_SHEET = { key: 'blue-watching', path: 'assets/trainers/blue-watching.png', size: 64 } as const;
export const BLUE_POKEDEX_SHEET = { key: 'blue-pokedex', path: 'assets/trainers/blue-pokedex.png', size: 16 } as const;

/** Over the field, and lit when it goes dark for the last blow (1.9), but behind every Pokemon (2) and so under every plate. */
const HIM_DEPTH = 1.92;
const FINDER_DEPTH = 1.95;
/** What he drops is in front of him. */
const LOOSE_DEPTH = 1.94;

/** The finder's own colours, as it is on the raid (`moments/blueFinder.ts`). */
const [WHITE, RED, DEEP] = [0xffffff, 0xe82830, 0x980818];
const ARM = 9;
const THICK = 3;
/** How far over the middle of his picture the "!" sits, clear of his hair, in the pixels he is drawn in. */
const MARK_OVER = 27;

export interface BlueStands {
  /** The middle of his picture, and the size he is drawn at: a trainer's own (`trainerPicSpot`). */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** The top of the screen, which on a tall phone is over the top of the field. */
  readonly top: number;
}

/**
 * Draws BLUE through his fight (`feel/blueWatches.ts` says what he does), on the
 * time his scene hands it. It has him from when he has stepped back to when the
 * fight is over, and never touches anything that is not his.
 */
export class BlueWatches {
  public readonly watching: BlueWatching;
  private readonly him: Phaser.GameObjects.Image;
  private readonly loose: Phaser.GameObjects.Image;
  private readonly finder: Phaser.GameObjects.Graphics;
  private readonly mark: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, watching: BlueWatching) {
    this.watching = watching;
    this.him = scene.add.image(0, 0, BLUE_WATCHING_SHEET.key, 0).setDepth(HIM_DEPTH).setVisible(false);
    this.loose = scene.add.image(0, 0, BLUE_POKEDEX_SHEET.key, 0).setDepth(LOOSE_DEPTH).setVisible(false);
    this.finder = scene.add.graphics().setDepth(FINDER_DEPTH);
    this.mark = scene.add.graphics().setDepth(HIM_DEPTH).setVisible(false);
    for (const { colour, x, y, width, height } of SPOTTED_BOXES) {
      this.mark.fillStyle(colour, 1).fillRect(x, y, width, height);
    }
  }

  /** Where he stands and `places` are asked for every time: a phone turned in a fight has him somewhere else. */
  public update(deltaMs: number, { x, y, scale, top }: BlueStands, places: FieldPlaces): void {
    this.watching.update(deltaMs);
    const { cell, hop, mark, loose, finder, red, fallen } = this.watching.seen(places);
    this.him.setFrame(cell).setScale(scale).setPosition(x, Math.round(y - hop * scale)).setVisible(true);
    this.mark.setPosition(Math.round(x - SPOTTED_WIDE / 2), Math.max(top + 1, Math.round(y - MARK_OVER * scale - SPOTTED_TALL))).setVisible(mark);
    this.loose.setVisible(loose !== null);
    if (loose) {
      this.loose.setFrame(loose.cell).setScale(scale).setPosition(Math.round(x + loose.x * scale), Math.round(y + loose.y * scale));
    }
    this.finder.clear();
    if (finder) {
      this.corners(finder, red ? RED : WHITE, fallen);
    }
  }

  private corners({ x, y, wide, tall, ground }: Finder, ink: number, fallen: number): void {
    const bar = (left: number, top: number, across: number, down: number, painted: number) => this.finder.fillStyle(painted, 1).fillRect(left, top, across, down);
    for (const [sideX, sideY] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const [cornerX, up] = [x + sideX * wide, y + sideY * tall];
      // The top two have further to come down than the bottom two.
      const cornerY = Math.round(up + (ground - (sideY < 0 ? ARM : 0) - up) * fallen);
      for (const [by, painted] of [[1, DEEP], [0, ink]]) {
        bar(sideX < 0 ? cornerX + by : cornerX - ARM + by, cornerY - (sideY > 0 ? THICK : 0) + by, ARM, THICK, painted);
        bar(cornerX - (sideX > 0 ? THICK : 0) + by, sideY < 0 ? cornerY + by : cornerY - ARM + by, THICK, ARM, painted);
      }
    }
  }
}
