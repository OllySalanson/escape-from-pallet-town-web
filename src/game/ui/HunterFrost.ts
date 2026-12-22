import type Phaser from 'phaser';
import { eased } from '../moments/landPaint';
import { FROST_WAYS, frostAlone, frostFor, type FrostGrown } from '../moments/frost';
import { HUNTER_GLOW_DEPTH } from './HunterEdgeGlow';
import { prefersReducedMotion } from './reducedMotion';

const TEXTURE = 'hunter-frost';
/** How long it takes to grow in, how long it is there, and how long it takes to go. */
const GROWS_MS = 700;
const STAYS_MS = 1_500;
const GOES_MS = 1_100;
/** It is painted again only as it changes, and this many times in all of its coming or its going. */
const STEPS = 12;

/** How much of it there is, this long after it began to come: 0 to 1, or null once it has gone. */
export function frostGrown(ms: number, still: boolean): number | null {
  if (ms >= GROWS_MS + STAYS_MS + GOES_MS) {
    return null;
  }
  return still ? 1 : Math.round(Math.min(eased(ms, 0, GROWS_MS), 1 - eased(ms, GROWS_MS + STAYS_MS, GROWS_MS + STAYS_MS + GOES_MS)) * STEPS) / STEPS;
}

/**
 * LORELEI's frost on the edge of the screen (`world/hunterSigns.ts`): it grows in from
 * the side they are on and goes again, over the raid as it is played. Under every
 * chip and box, like the red rim and the dark it is with, and the middle of the
 * screen is never touched. With less motion asked for it is there and then it is not.
 *
 * What it is made of is worked out as a raid opens, so its coming costs a slow phone
 * nothing but a few paintings.
 */
export class HunterFrost {
  private readonly scene: Phaser.Scene;
  private image: Phaser.GameObjects.Image | undefined;
  private pixels: ImageData | undefined;
  private from: { readonly ms: number; readonly towards: number | null } | null = null;
  /** What was there already when it came again: it stays until that goes, so frost on the glass never jumps back. */
  private under: FrostGrown | null = null;
  private painted = -1;

  public constructor(scene: Phaser.Scene) {
    this.scene = scene;
    // A scene under test draws nothing.
    if (typeof scene.textures?.createCanvas === 'function' && scene.scale) {
      frostFor(scene.scale);
    }
  }

  /** It comes: from over there, how far across and how far down, or from all round. */
  public come(ms: number, towards: { readonly x: number; readonly y: number } | null): void {
    this.under = this.from && this.painted > 0 ? { grown: this.painted, towards: this.from.towards } : null;
    this.from = { ms, towards: towards && (Math.round((Math.atan2(towards.y, towards.x) / (Math.PI * 2)) * FROST_WAYS) + FROST_WAYS) % FROST_WAYS };
    this.painted = -1;
  }

  /** It is all there already, from the look it has just been in, and goes. */
  public go(ms: number): void {
    this.under = null;
    this.from = { ms: ms - GROWS_MS - STAYS_MS, towards: null };
    this.painted = -1;
    this.update(ms);
  }

  public update(ms: number): void {
    const grown = this.from && frostGrown(ms - this.from.ms, prefersReducedMotion());
    if (!this.from || grown === null) {
      this.clear();
      return;
    }
    const canvas = this.canvas();
    if (!canvas || !this.pixels || grown === this.painted) {
      return;
    }
    this.painted = grown;
    const { from, under } = this;
    const left = under && ms - from.ms > GROWS_MS ? Math.min(under.grown, grown) : under?.grown;
    frostAlone(new Uint32Array(this.pixels.data.buffer), frostFor(this.scene.scale), { grown, towards: from.towards }, ...(under && left ? [{ grown: left, towards: under.towards }] : []));
    canvas.context.putImageData(this.pixels, 0, 0);
    canvas.refresh();
  }

  public destroy(): void {
    this.clear();
  }

  /** The picture it is painted in, made as it is wanted and again for a screen of another size. */
  private canvas(): Phaser.Textures.CanvasTexture | null {
    const { width, height } = this.scene.scale;
    if (this.image && this.pixels?.width === width && this.pixels.height === height) {
      return this.scene.textures.get(TEXTURE) as Phaser.Textures.CanvasTexture;
    }
    this.image?.destroy();
    this.image = undefined;
    if (this.scene.textures.exists(TEXTURE)) {
      this.scene.textures.remove(TEXTURE);
    }
    const texture = this.scene.textures.createCanvas(TEXTURE, width, height);
    if (!texture) {
      return null;
    }
    this.pixels = new ImageData(width, height);
    this.painted = -1;
    this.image = this.scene.add.image(0, 0, TEXTURE).setOrigin(0, 0).setScrollFactor(0).setDepth(HUNTER_GLOW_DEPTH - 0.05);
    return texture;
  }

  private clear(): void {
    this.from = null;
    this.under = null;
    if (this.image) {
      this.image.destroy();
      this.image = undefined;
      this.scene.textures.remove(TEXTURE);
    }
  }
}
