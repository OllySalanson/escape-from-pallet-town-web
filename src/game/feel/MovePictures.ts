import type Phaser from 'phaser';
import { MOVE_ART, moveArtSheet, paintMoveArt } from './moveArt';
import { MOVE_AFTER_MS, moveBits, type MoveLook, type Spot } from './moveMotion';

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

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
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

  clear(): void {
    this.playing?.remove();
    this.playing = undefined;
    this.images.forEach((image) => image.setVisible(false));
  }

  private draw(bits: ReturnType<typeof moveBits>, from: Spot, scale: number): void {
    bits.forEach((bit, index) => {
      const image = (this.images[index] ??= this.scene.add.image(0, 0, MOVE_ART_TEXTURE).setDepth(MOVE_DEPTH).setScale(scale));
      image
        .setFrame(`${bit.art}-${bit.frame}`)
        .setScale(scale)
        .setFlip(bit.flipX ?? false, bit.flipY ?? false)
        .setPosition(Math.round(from.x + bit.x * scale), Math.round(from.y + bit.y * scale))
        .setVisible(true);
    });
    for (let index = bits.length; index < this.images.length; index += 1) {
      this.images[index].setVisible(false);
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
