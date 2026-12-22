import type Phaser from 'phaser';
import { LandCanvas } from './landCanvas';
import type { Spot } from './landPaint';

/** One of the camera's big moments, ready to be played over a raid. */
export interface PlayedMoment {
  readonly lasts: number;
  readonly paint: (inks: Uint32Array, ms: number, middle: Spot) => void;
  /** What sounds between one frame and the next. */
  readonly sounds?: (was: number, ms: number) => void;
  /** Once it is over, however it ended, with the raid's own map back under it. */
  readonly over?: () => void;
  /** For one the raid does not come back from: its last frame is left up, however it ended, and handed on, or null on a screen that changed its shape; and whether a press ended it. */
  readonly leaves?: (last: HTMLCanvasElement | null, cutShort: boolean) => void;
  /** A press sooner than this was meant for what came before it. */
  readonly deafMs?: number;
}

/**
 * Plays one of the camera's big moments over a raid that waits for it: `WorldScene`
 * runs nothing else while there is one, so neither the clock nor anybody on the map
 * goes on. Any key or tap ends it, and does whatever else that press does.
 */
export class RaidMoment {
  private readonly scene: Phaser.Scene;
  private readonly canvas: LandCanvas;
  private readonly moment: PlayedMoment;
  private ms = 0;
  private hurried = false;
  private left = false;

  public constructor(scene: Phaser.Scene, depth: number, moment: PlayedMoment) {
    this.scene = scene;
    this.moment = moment;
    this.canvas = new LandCanvas(scene, depth);
  }

  /** Somebody would sooner be playing. */
  public hurry(): void {
    this.hurried ||= this.ms >= (this.moment.deafMs ?? 0);
  }

  /** A frame of it, and whether there is more to come. */
  public update(): boolean {
    if (this.left) {
      return true;
    }
    const was = this.ms;
    this.ms += this.canvas.frameMs();
    const { scrollX, scrollY, width, height } = this.scene.cameras.main;
    const middle = { x: Math.round(scrollX) + width / 2, y: Math.round(scrollY) + height / 2 };
    if (this.hurried || this.ms >= this.moment.lasts || !this.canvas.fits) {
      const { leaves, over, lasts, paint } = this.moment;
      if (leaves) {
        this.left = true;
        leaves(this.canvas.fits ? this.canvas.last((inks) => paint(inks, lasts, middle)) : null, this.hurried);
        return true;
      }
      this.canvas.destroy();
      over?.();
      return false;
    }
    this.canvas.show((inks) => this.moment.paint(inks, this.ms, middle));
    this.moment.sounds?.(was, this.ms);
    return true;
  }
}
