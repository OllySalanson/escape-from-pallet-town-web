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

  public constructor(scene: Phaser.Scene, depth: number, moment: PlayedMoment) {
    this.scene = scene;
    this.moment = moment;
    this.canvas = new LandCanvas(scene, depth);
  }

  /** Somebody would sooner be playing. */
  public hurry(): void {
    this.hurried = true;
  }

  /** A frame of it, and whether there is more to come. */
  public update(): boolean {
    const was = this.ms;
    this.ms += this.canvas.frameMs();
    if (this.hurried || this.ms >= this.moment.lasts || !this.canvas.fits) {
      this.canvas.destroy();
      this.moment.over?.();
      return false;
    }
    const { scrollX, scrollY, width, height } = this.scene.cameras.main;
    const middle = { x: Math.round(scrollX) + width / 2, y: Math.round(scrollY) + height / 2 };
    this.canvas.show((inks) => this.moment.paint(inks, this.ms, middle));
    this.moment.sounds?.(was, this.ms);
    return true;
  }
}
