import Phaser from 'phaser';
import { drawLoadingBar } from '../ui/loadingBar';

/**
 * Holds a later scene's key until the scene itself arrives (`laterScenes.ts`).
 * Every scene past the title is in the game's later script part, fetched once
 * the title is up, and a stand-in under each key is what lets anything start
 * one at any moment - the title's NEW GAME pressed at once, an address that
 * goes straight to the map maker - without asking whether it is here yet.
 * Started early, it shows the boot's bar filling with the part's download;
 * when the part arrives it is swapped for the real scene, which is started
 * with what the stand-in was started with.
 */
export class StandInScene extends Phaser.Scene {
  /** Says what this is without its class (`standIn.ts`), as a driver of a build must (`tools/playtest/phoneLoad.mjs`). */
  public readonly standIn = true;
  private readonly progress: () => number;
  private showProgress: ((progress: number) => void) | null = null;

  public constructor(key: string, progress: () => number) {
    super(key);
    this.progress = progress;
  }

  public create(): void {
    this.showProgress = drawLoadingBar(this);
    this.showProgress(this.progress());
  }

  public update(): void {
    this.showProgress?.(this.progress());
  }
}
