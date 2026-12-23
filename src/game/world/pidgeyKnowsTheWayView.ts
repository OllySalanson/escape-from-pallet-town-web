import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { PidgeyFigure } from '../base/pidgeyFigure';
import { PIDGEY_DEX } from '../hub/pidgeyMission';
import type { GridPosition } from '../movement/gridMovement';
import { overTheTrees } from './depths';
import { PidgeyShowsTheWay, lostNow, nextPerch, setsOut, strayedOn, type Led, type Stray, type TheWay } from './pidgeyKnowsTheWay';

/**
 * Whether anybody is lost on the way home from MISSION 1, and the PIDGEY that comes
 * out of its ball to show them when they are (`pidgeyKnowsTheWay.ts`), for the length
 * of one raid. The world asks it once a frame, and only while there is nothing else
 * on the screen to answer.
 */
export class PidgeyKnowsTheWayView {
  private readonly scene: Phaser.Scene;
  private readonly shiny: boolean;
  private stray: Stray | undefined;
  private timesOut = 0;
  private out: { readonly guide: PidgeyShowsTheWay; readonly figure: PidgeyFigure } | undefined;

  public constructor(scene: Phaser.Scene, shiny: boolean) {
    this.scene = scene;
    this.shiny = shiny;
  }

  /** Out of its ball and leading somebody, for a playtest to read. */
  public get showing(): boolean {
    return this.out !== undefined;
  }

  /** A frame on. `ride` is the icon of what they are being shown the way to. */
  public update(deltaMs: number, led: Led, way: TheWay, ride: string): void {
    const steps = way.toRide(led.tile);
    if (!this.out) {
      if (steps < 0) {
        return;
      }
      this.stray = this.stray ? strayedOn(this.stray, steps, deltaMs) : setsOut(steps);
      const lands = lostNow(this.stray, this.timesOut) ? this.landsBy(led.tile, way) : null;
      if (!lands) {
        return;
      }
      this.timesOut += 1;
      this.out = {
        guide: new PidgeyShowsTheWay(lands),
        figure: new PidgeyFigure(this.scene, { shiny: this.shiny, from: led.tile, to: lands, aloft: overTheTrees(led.tile.y, 0.002) }),
      };
    }
    const { guide, figure } = this.out;
    for (const heard of guide.update(deltaMs, led, way)) {
      if (heard === 'out') {
        audioManager.play('sendOut');
      } else if (heard === 'call') {
        audioManager.play('cry', { species: PIDGEY_DEX });
      } else {
        figure.goesBackIn();
        this.out = undefined;
        this.stray = setsOut(steps);
        return;
      }
    }
    figure.thinkOf(guide.thinks ? ride : null);
    figure.draw(guide.thrownMs, guide.now(led));
  }

  public destroy(): void {
    this.out?.figure.destroy();
    this.out = undefined;
  }

  /** Where its ball opens: a step or two on along the walk home, with somewhere further on for it to go. */
  private landsBy(player: GridPosition, way: TheWay): GridPosition | null {
    if (!nextPerch(player, way)) {
      return null;
    }
    return [2, 1].map((steps) => way.along(player, steps)).find((tile) => way.toRide(tile) > 0 && way.lands(tile)) ?? null;
  }
}
