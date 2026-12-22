import type Phaser from 'phaser';
import { copyCanvas } from '../display/copyCanvas';

const TEXTURE = 'land-canvas';
/** A machine that takes this long over a frame is asked for every other one, as the ride home asks it (`RideHomeScene`). */
const SLOW_PAINT_MS = 11;
/** More than this between two frames is a page that was not being looked at. */
const LONGEST_FRAME_MS = 250;

/**
 * A picture the size of the screen, over everything, painted a frame at a time:
 * where the camera leaves the map for a moment (`landPaint.ts`), and the map is
 * under it to come back to. It keeps its own time by what has really gone by, so a
 * slow phone sees fewer frames of the same moment and never a slower one.
 */
export class LandCanvas {
  private readonly scene: Phaser.Scene;
  private readonly pixels: ImageData;
  private readonly inks: Uint32Array;
  private readonly texture: Phaser.Textures.CanvasTexture;
  private readonly image: Phaser.GameObjects.Image;
  private seen = false;
  private rested = false;
  private paintMs = 0;

  public constructor(scene: Phaser.Scene, depth: number) {
    this.scene = scene;
    const { width, height } = scene.scale;
    this.pixels = new ImageData(width, height);
    this.inks = new Uint32Array(this.pixels.data.buffer);
    // Left behind by a scene that was shut down in the middle of one.
    if (scene.textures.exists(TEXTURE)) {
      scene.textures.remove(TEXTURE);
    }
    this.texture = scene.textures.createCanvas(TEXTURE, width, height)!;
    this.image = scene.add.image(0, 0, TEXTURE).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
  }

  /** Whether the screen is still the size it was made for. */
  public get fits(): boolean {
    return this.scene.scale.width === this.pixels.width && this.scene.scale.height === this.pixels.height;
  }

  /** What has gone by since the last frame: nothing before the first, which waited on the raid being made and not on the moment. */
  public frameMs(): number {
    const ms = this.seen ? Math.min(this.scene.game.loop.rawDelta, LONGEST_FRAME_MS) : 0;
    this.seen = true;
    return ms;
  }

  /** Paints a frame and shows it, or on a machine it is slow on leaves the last one up. `over` is how much of it is seen over what is under it. */
  public show(paint: (inks: Uint32Array) => void, over = 1): void {
    this.image.setAlpha(over);
    this.rested = this.paintMs > SLOW_PAINT_MS && !this.rested;
    if (this.rested) {
      return;
    }
    const from = performance.now();
    paint(this.inks);
    this.texture.context.putImageData(this.pixels, 0, 0);
    this.texture.refresh();
    this.paintMs += (performance.now() - from - this.paintMs) * (this.paintMs === 0 ? 1 : 0.2);
  }

  /** Paints the last frame of it, however busy the machine is, and hands on a copy. */
  public last(paint: (inks: Uint32Array) => void): HTMLCanvasElement {
    paint(this.inks);
    this.texture.context.putImageData(this.pixels, 0, 0);
    this.texture.refresh();
    return copyCanvas(this.texture.canvas);
  }

  public destroy(): void {
    this.image.destroy();
    this.scene.textures.remove(TEXTURE);
  }
}
