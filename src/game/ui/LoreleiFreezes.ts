import type Phaser from 'phaser';
import { layIceField, paintIce, paintShatter, GLITTERS_MS, type FieldSpots, type IceField } from '../feel/iceField';
import type { LoreleiFreezing, Seen } from '../feel/loreleiFreezes';
import { SPOTTED_BOXES, SPOTTED_TALL, SPOTTED_WIDE } from '../world/spottedMark';
import type { HunterInFight, HunterStands } from './hunterInFight';

/** Every picture of her on her ice (`scripts/draw-lorelei-freezing.mjs`). */
export const LORELEI_FREEZING_SHEET = { key: 'lorelei-freezing', path: 'assets/trainers/lorelei-freezing.png', size: 64 } as const;

const TEXTURE = 'lorelei-ice-field';
/** Over the field, and lit when it goes dark for the last blow (1.9), under her, and behind every Pokemon (2) and so under every plate. */
const ICE_DEPTH = 1.91;
const HER_DEPTH = 1.92;
/** How far over the middle of her picture the "!" sits, in the pixels she is drawn in. */
const MARK_OVER = 32;
/** With less motion asked for the ice does not fly: it is in pieces where it lies for this long, and then it is gone. */
const LIES_BROKEN_MS = 600;
/** It is painted again when it has moved by this much of its way. */
const STEPS = 90;

/**
 * Draws LORELEI and her ice through her fight (`feel/loreleiFreezes.ts` says what she
 * does, `feel/iceField.ts` what it is), on the time her scene hands it.
 */
export class LoreleiFreezes implements HunterInFight {
  private readonly scene: Phaser.Scene;
  private readonly freezing: LoreleiFreezing;
  private readonly still: boolean;
  private readonly her: Phaser.GameObjects.Image;
  private readonly mark: Phaser.GameObjects.Graphics;
  private field: IceField | undefined;
  private laidFor = Number.NaN;
  private pixels: ImageData | undefined;
  private inks: Uint32Array | undefined;
  private image: Phaser.GameObjects.Image | undefined;
  private painted = '';

  constructor(scene: Phaser.Scene, freezing: LoreleiFreezing, still: boolean) {
    this.scene = scene;
    this.freezing = freezing;
    this.still = still;
    this.her = scene.add.image(0, 0, LORELEI_FREEZING_SHEET.key, 0).setDepth(HER_DEPTH).setVisible(false);
    this.mark = scene.add.graphics().setDepth(HER_DEPTH).setVisible(false);
    for (const { colour, x, y, width, height } of SPOTTED_BOXES) {
      this.mark.fillStyle(colour, 1).fillRect(x, y, width, height);
    }
  }

  public update(deltaMs: number, { x, y, scale, top, spots, foot, teams }: HunterStands): void {
    this.freezing.update(deltaMs, teams);
    const seen = this.freezing.seen();
    this.her.setFrame(seen.cell).setScale(scale).setPosition(x + Math.round(seen.aside * scale), Math.round(y - seen.hop * scale)).setVisible(true);
    this.mark.setPosition(Math.round(x - SPOTTED_WIDE / 2), Math.max(top + 1, Math.round(y - MARK_OVER * scale - SPOTTED_TALL))).setVisible(seen.mark);
    this.lay(spots, foot);
    this.paint(seen);
  }

  public turned(turn: Parameters<LoreleiFreezing['turned']>[0]): void {
    this.freezing.turned(turn);
  }

  public aims(lands: number): void {
    this.freezing.aims(lands);
  }

  public struck(): void {
    this.freezing.struck();
  }

  public answers(): void {
    this.freezing.answers();
  }

  /** The ice is laid for where the two of them stand, and again if a phone is turned and they stand somewhere else. */
  private lay(spots: FieldSpots, foot: number): void {
    if (this.laidFor === spots.his.ground) {
      return;
    }
    this.laidFor = spots.his.ground;
    this.painted = '';
    this.image?.destroy();
    this.image = undefined;
    const field = layIceField(spots, foot);
    if (this.scene.textures.exists(TEXTURE)) {
      this.scene.textures.remove(TEXTURE);
    }
    if (!this.scene.textures.createCanvas(TEXTURE, field.width, field.height)) {
      return;
    }
    this.field = field;
    this.pixels = new ImageData(field.width, field.height);
    this.inks = new Uint32Array(this.pixels.data.buffer);
    this.image = this.scene.add.image(field.left, field.top, TEXTURE).setOrigin(0, 0).setDepth(ICE_DEPTH);
  }

  private paint({ reach, cracked, jolted, broken }: Seen): void {
    const { field, inks, pixels, image } = this;
    if (!field || !inks || !pixels || !image) {
      return;
    }
    const over = broken !== null && broken >= (this.still ? LIES_BROKEN_MS : GLITTERS_MS);
    image.setVisible(!over);
    const [far, run] = [Math.ceil(reach * STEPS) / STEPS, Math.ceil(cracked * STEPS) / STEPS];
    const now = over ? this.painted : `${far} ${run} ${jolted} ${broken !== null && !this.still ? broken : broken !== null}`;
    if (now === this.painted) {
      return;
    }
    this.painted = now;
    if (broken === null) {
      paintIce(inks, field, far, run, jolted);
    } else if (this.still) {
      paintIce(inks, field, far, 1);
    } else {
      paintShatter(inks, field, far, broken);
    }
    const texture = this.scene.textures.get(TEXTURE) as Phaser.Textures.CanvasTexture;
    texture.context.putImageData(pixels, 0, 0);
    texture.refresh();
  }
}
