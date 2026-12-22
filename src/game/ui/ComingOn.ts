import type Phaser from 'phaser';
import { MovePictures } from '../feel/MovePictures';
import { APPEARED_MS, onTheWay, plateOff, wayInBits, type WayIn } from '../feel/wildAppears';

/** A Pokemon's picture is this many pixels each way. */
const PIC = 64;
/** The dark shape it is until it is seen. */
const SHADE = 0x20283c;
/** Further than any plate is wide, so one still to come is off the screen. */
const PLATE_AWAY = 260;

export interface ComingOnParts {
  readonly sprite: Phaser.GameObjects.Image;
  readonly way: WayIn;
  /** Where it will stand (`combatantSpot`), and the middle of its picture there. */
  readonly spot: { readonly x: number; readonly ground: number; readonly scale: number };
  readonly seat: number;
  readonly plate?: Phaser.GameObjects.Container;
  /** Which edge its plate slides in from. */
  readonly plateFrom: -1 | 1;
  /** Told once if it is heavy, as it comes down (`shakesAt`). */
  readonly shakes?: { readonly atMs: number; readonly field: () => void };
  /** It is there: told once, however it got there. */
  readonly landed: () => void;
}

/**
 * Draws one Pokemon's way on to the field (`feel/wildAppears.ts`), on the time
 * its scene hands it. Told to stop, it stands it there, whole.
 */
export class ComingOn {
  private ms = 0;
  private over = false;
  private readonly pictures: MovePictures;
  private readonly parts: ComingOnParts;

  constructor(scene: Phaser.Scene, parts: ComingOnParts) {
    this.parts = parts;
    this.pictures = new MovePictures(scene, { depth: parts.sprite.depth + 0.4 });
    this.draw();
  }

  /** False once it is there. */
  update(deltaMs: number): boolean {
    const { shakes } = this.parts;
    if (shakes && this.ms < shakes.atMs && this.ms + deltaMs >= shakes.atMs) {
      shakes.field();
    }
    this.ms += deltaMs;
    if (this.ms >= APPEARED_MS) {
      this.stop();
    } else {
      this.draw();
    }
    return !this.over;
  }

  stop(): void {
    if (this.over) {
      return;
    }
    this.over = true;
    const { sprite, spot, seat, plate, landed } = this.parts;
    this.pictures.destroy();
    sprite.setCrop().clearTint().setAlpha(1).setScale(spot.scale).setPosition(spot.x, seat);
    plate?.setX(0);
    landed();
  }

  private draw(): void {
    const { sprite, way, spot, seat, plate, plateFrom } = this.parts;
    const { scale } = spot;
    const now = onTheWay(way, this.ms);
    // Every row of the picture that is over the ground line, as the fall counts them (`goDown`).
    const rows = Math.ceil((spot.ground - seat) / scale + PIC / 2);
    const under = Math.round(rows * now.hidden);
    // Stretched from its feet, which stand on the ground line.
    const flat = Math.round((1 - now.tall) * (spot.ground - seat));
    sprite
      .setPosition(Math.round(spot.x + now.x * scale), seat + flat + (under - now.up) * scale)
      .setScale(scale * now.wide, scale * now.tall)
      .setAlpha(under >= rows ? 0 : now.seen);
    if (under > 0) {
      sprite.setCrop(0, 0, PIC, Math.max(0, rows - under + now.up));
    } else {
      sprite.setCrop();
    }
    if (now.dark) {
      sprite.setTintFill(SHADE);
    } else {
      sprite.clearTint();
    }
    plate?.setX(Math.round(plateFrom * PLATE_AWAY * plateOff(this.ms)));
    this.pictures.show(wayInBits(way, this.ms), { x: spot.x, y: spot.ground }, scale);
  }
}
