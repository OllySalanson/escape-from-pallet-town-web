import type Phaser from 'phaser';
import { MOVE_ART, moveArtSheet, paintMoveArt } from './moveArt';
import { MOVE_AFTER_MS, moveBits, type MoveBit, type MoveLook, type Spot } from './moveMotion';

const MOVE_ART_TEXTURE = 'move-art';
/** Over the Pokemon and under every plate, as FireRed draws an attack. */
const MOVE_DEPTH = 2.5;

/**
 * Draws an attack's little pictures (`moveMotion.ts` says which, and where) on
 * the fight's own clock, so whatever stops the fight stops them. One sheet,
 * painted the first time a move needs it, and the same few images moved about:
 * an attack costs its pictures' places and nothing else.
 */
export class MovePictures {
  private readonly images: Phaser.GameObjects.Image[] = [];
  private playing: Phaser.Tweens.Tween | undefined;
  private readonly others = new Map<string, { readonly playing: Phaser.Tweens.Tween; readonly images: Phaser.GameObjects.Image[] }>();

  private readonly scene: Phaser.Scene;
  private readonly depth: number;
  private readonly pinned: boolean;

  /** `pinned` is for a scene whose view moves under them. */
  constructor(scene: Phaser.Scene, { depth = MOVE_DEPTH, pinned = false }: { readonly depth?: number; readonly pinned?: boolean } = {}) {
    this.scene = scene;
    this.depth = depth;
    this.pinned = pinned;
  }

  /** These, now, for something that keeps its own time (`ui/PartnerArrival.ts`). */
  show(bits: readonly MoveBit[], from: Spot, scale: number): void {
    if (bits.length === 0 ? this.images.length > 0 : this.painted()) {
      this.place(this.images, bits, from, scale);
    }
  }

  destroy(): void {
    this.clear();
    this.images.forEach((image) => image.destroy());
    [...this.others.keys()].forEach((spot) => this.still(spot));
  }

  /** `from` and `to` are the middles of the two, on the screen; `scale` is what a Pokemon's pixel is drawn at; `starred` a blow with a star of its own. */
  play(look: MoveLook, lands: number, from: Spot, to: Spot, scale: number, starred: boolean): void {
    this.clear();
    if (!this.painted()) {
      return;
    }
    const across = { x: (to.x - from.x) / scale, y: (to.y - from.y) / scale };
    const last = lands + MOVE_AFTER_MS;
    this.playing = this.scene.tweens.addCounter({
      from: 0,
      to: last,
      duration: last,
      onUpdate: (tween: Phaser.Tweens.Tween) => this.draw(moveBits(look, tween.getValue() ?? 0, lands, across, starred), from, scale),
      onComplete: () => this.draw([], from, scale),
    });
  }

  /**
   * Pictures beside any attack's, with images of their own: what is wrong with
   * a Pokemon (`ailments.ts`), over a second or so. Only the newest on a spot
   * is drawn: a line read on through it takes the last one's away.
   */
  also(spot: string, bitsAt: (ms: number) => readonly MoveBit[], lasts: number, from: Spot, scale: number): void {
    this.still(spot);
    if (!this.painted()) {
      return;
    }
    const images: Phaser.GameObjects.Image[] = [];
    const playing = this.scene.tweens.addCounter({
      from: 0,
      to: lasts,
      duration: lasts,
      onUpdate: (tween: Phaser.Tweens.Tween) => this.place(images, bitsAt(tween.getValue() ?? lasts), from, scale),
      onComplete: () => this.still(spot),
    });
    this.others.set(spot, { playing, images });
  }

  /** Takes a spot's own pictures away: whoever they were on has gone, or something newer is said of them. */
  still(spot: string): void {
    const other = this.others.get(spot);
    this.others.delete(spot);
    other?.playing.remove();
    other?.images.forEach((image) => image.destroy());
  }

  clear(): void {
    this.playing?.remove();
    this.playing = undefined;
    this.images.forEach((image) => image.setVisible(false));
  }

  private draw(bits: readonly MoveBit[], from: Spot, scale: number): void {
    this.place(this.images, bits, from, scale);
  }

  private place(images: Phaser.GameObjects.Image[], bits: readonly MoveBit[], from: Spot, scale: number): void {
    bits.forEach((bit, index) => {
      const image = (images[index] ??= this.scene.add.image(0, 0, MOVE_ART_TEXTURE).setDepth(this.depth).setScale(scale));
      if (this.pinned) {
        image.setScrollFactor(0);
      }
      image
        .setFrame(`${bit.art}-${bit.frame}`)
        .setScale(scale)
        .setFlip(bit.flipX ?? false, bit.flipY ?? false)
        .setPosition(Math.round(from.x + bit.x * scale), Math.round(from.y + bit.y * scale))
        .setVisible(true);
    });
    for (let index = bits.length; index < images.length; index += 1) {
      images[index].setVisible(false);
    }
  }

  private painted(): boolean {
    const { textures } = this.scene;
    if (textures.exists(MOVE_ART_TEXTURE)) {
      return true;
    }
    const sheet = moveArtSheet();
    const texture = textures.createCanvas(MOVE_ART_TEXTURE, sheet.width, sheet.height);
    if (!texture) {
      return false;
    }
    paintMoveArt((x, y, ink) => {
      texture.context.fillStyle = ink;
      texture.context.fillRect(x, y, 1, 1);
    });
    texture.refresh();
    for (const [name, frames] of Object.entries(MOVE_ART)) {
      frames.forEach((_rows, frame) => {
        const cell = sheet.cells.get(`${name}-${frame}`)!;
        texture.add(`${name}-${frame}`, 0, cell.x, cell.y, cell.width, cell.height);
      });
    }
    return true;
  }
}
