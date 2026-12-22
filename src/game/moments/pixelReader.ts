import type Phaser from 'phaser';
import type { Pixels } from '../homeward/homewardTown';

/**
 * Reads pictures out of the textures the game already holds, all of them through
 * one canvas: a moment reads sixty or so as it opens, and on a slow phone a canvas
 * made for each was a third of the wait for it.
 */
export class PixelReader {
  private readonly textures: Phaser.Textures.TextureManager;
  private readonly context: CanvasRenderingContext2D | null;

  public constructor(textures: Phaser.Textures.TextureManager) {
    this.textures = textures;
    this.context = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  }

  /** A frame of a sheet, or the whole of a picture. */
  public cell(key: string, frame?: number | string): Pixels | null {
    if (!this.context || !this.textures.exists(key)) {
      return null;
    }
    const { cutX, cutY, cutWidth, cutHeight, source } = this.textures.get(key).get(frame);
    return this.read(source.image as CanvasImageSource, cutX, cutY, cutWidth, cutHeight);
  }

  /** All of a sheet, whatever it is cut into. */
  public sheet(key: string): Pixels | null {
    if (!this.context || !this.textures.exists(key)) {
      return null;
    }
    const { image, width, height } = this.textures.get(key).source[0];
    return this.read(image as CanvasImageSource, 0, 0, width, height);
  }

  private read(image: CanvasImageSource, left: number, top: number, width: number, height: number): Pixels | null {
    const context = this.context;
    if (!context || width <= 0 || height <= 0) {
      return null;
    }
    const { canvas } = context;
    if (canvas.width < width || canvas.height < height) {
      canvas.width = Math.max(canvas.width, width);
      canvas.height = Math.max(canvas.height, height);
    }
    context.clearRect(0, 0, width, height);
    context.drawImage(image, left, top, width, height, 0, 0, width, height);
    return { width, height, data: context.getImageData(0, 0, width, height).data };
  }
}
