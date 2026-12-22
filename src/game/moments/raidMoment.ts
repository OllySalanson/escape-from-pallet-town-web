import type Phaser from 'phaser';
import { LandCanvas } from './landCanvas';
import type { Spot } from './landPaint';

/**
 * How long one of them takes no press for, as a film takes none (`FILM_ARMING_MS`): the
 * press before it has another behind it. Two new hunters were tapped away in their first
 * frame by somebody still closing a box, who asked whether it had glitched (a new phone
 * player, 22 Dec 2026).
 */
export const MOMENT_ARMING_MS = 600;

/** One of the camera's big moments, ready to be played over a raid. */
export interface PlayedMoment {
  readonly lasts: number;
  readonly paint: (inks: Uint32Array, ms: number, middle: Spot) => void;
  /** What sounds between one frame and the next. */
  readonly sounds?: (was: number, ms: number) => void;
  /** Once it is over, if it got far enough to have been seen: `seenAtMs` through it, or as far as it takes a press. */
  readonly seen?: () => void;
  readonly seenAtMs?: number;
  /** Once it is over, however it ended, with the raid's own map back under it. */
  readonly over?: () => void;
  /** In place of `over` for one the raid does not come back from: whatever it was showing is left up till the next screen is. */
  readonly leaves?: () => void;
}

/**
 * Plays one of the camera's big moments over a raid that waits for it: `WorldScene`
 * runs nothing else while there is one, so neither the clock nor anybody on the map
 * goes on. Any key or tap ends it once it is under way (`MOMENT_ARMING_MS`), and does
 * whatever else that press does.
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

  /** Somebody would sooner be playing: not a press made before they could have seen what it is. */
  public hurry(): void {
    this.hurried ||= this.ms >= MOMENT_ARMING_MS;
  }

  /** A frame of it, and whether there is more to come. */
  public update(): boolean {
    if (this.left) {
      return true;
    }
    const was = this.ms;
    this.ms += this.canvas.frameMs();
    if (this.hurried || this.ms >= this.moment.lasts || !this.canvas.fits) {
      const { leaves, over, seen, seenAtMs = MOMENT_ARMING_MS } = this.moment;
      if (this.ms >= seenAtMs) {
        seen?.();
      }
      if (leaves) {
        this.left = true;
        leaves();
        return true;
      }
      this.canvas.destroy();
      over?.();
      return false;
    }
    const { scrollX, scrollY, width, height } = this.scene.cameras.main;
    const middle = { x: Math.round(scrollX) + width / 2, y: Math.round(scrollY) + height / 2 };
    this.canvas.show((inks) => this.moment.paint(inks, this.ms, middle));
    this.moment.sounds?.(was, this.ms);
    return true;
  }
}
