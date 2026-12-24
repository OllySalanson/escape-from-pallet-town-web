import type Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { PIDGEY_DEX } from '../hub/pidgeyMission';
import { PidgeyFigure } from './pidgeyFigure';
import { goneAtMs, joyComesAtMs, landsAtMs, pidgeyAt, startledAt, watchedAt, type PidgeyFlight } from './pidgeyFindsJoy';

/** The PIDGEY out of its ball, out of the door and back again with JOY behind it (`pidgeyFindsJoy.ts`), a frame at a time on the scene's clock. */
export class PidgeyFindsJoyView {
  private readonly flight: PidgeyFlight;
  private readonly player: GridPosition;
  private readonly figure: PidgeyFigure;
  private readonly joyComes: () => void;
  private elapsedMs = 0;

  public constructor(
    scene: Phaser.Scene,
    options: {
      readonly flight: PidgeyFlight;
      readonly player: GridPosition;
      readonly shiny: boolean;
      /** She is in at the door. */
      readonly joyComes: () => void;
    },
  ) {
    const { flight, player, shiny } = options;
    this.flight = flight;
    this.player = player;
    this.joyComes = options.joyComes;
    this.figure = new PidgeyFigure(scene, { shiny, from: player, to: flight.from });
    this.draw();
  }

  public update(deltaMs: number): void {
    const was = this.elapsedMs;
    this.elapsedMs += deltaMs;
    const passed = (at: number): boolean => was < at && this.elapsedMs >= at;
    if (pidgeyAt(this.flight, was) === null && pidgeyAt(this.flight, this.elapsedMs) !== null) {
      audioManager.play('sendOut');
      audioManager.play('cry', { species: PIDGEY_DEX });
    }
    if (passed(goneAtMs(this.flight))) {
      audioManager.play('interiorLeave');
    }
    if (passed(joyComesAtMs(this.flight))) {
      audioManager.play('interiorEnter');
      this.joyComes();
    }
    if (passed(landsAtMs(this.flight))) {
      audioManager.play('cry', { species: PIDGEY_DEX });
    }
    this.draw();
  }

  /** What the view is in close on, in the hall's pixels. */
  public watched(): { readonly x: number; readonly y: number } {
    const { x, y } = watchedAt(this.flight, this.player, this.elapsedMs);
    return { x: (x + 0.5) * TILE_SIZE, y: (y + 0.5) * TILE_SIZE };
  }

  /** Up off the floor in a flap and down again, `ms` after something made it jump. */
  public startled(ms: number): void {
    const now = pidgeyAt(this.flight, this.elapsedMs);
    this.figure.draw(this.elapsedMs, now && startledAt(now, ms));
  }

  /** Back into its ball: it is the player's, and goes with them. */
  public goesBackIn(): void {
    this.figure.goesBackIn();
  }

  public destroy(): void {
    this.figure.destroy();
  }

  private draw(): void {
    this.figure.draw(this.elapsedMs, pidgeyAt(this.flight, this.elapsedMs));
  }
}
