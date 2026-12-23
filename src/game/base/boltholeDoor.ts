import type Phaser from 'phaser';
import type { GridPosition } from '../movement/gridMovement';
import { KANTO_PIECES } from '../world/generated/kantoPieces';
import { KANTO_SHEET_SOURCE } from '../world/tileset/kantoTileset';
import { DOOR_OPENING_DEPTH } from '../world/depths';
import { TILE_SIZE } from '../worldMap';

/**
 * THE BOLTHOLE's door opening, as FireRed's house doors open: the panel goes
 * up into its frame a few pixels at a time, and the dark of the house is
 * behind it. The panel is the house's own art, cut from the sheet the house
 * is drawn from (`frlg-kanto.png`, the `houseFlowers` piece's doorway cell),
 * so the door that rises is the door that was there. It shuts the same way
 * once nobody stands at it.
 *
 * Where the panel is at any moment is a pure function (`doorRise`), tested
 * without Phaser; the class only draws what that says.
 */

/** The door's cell in the `houseFlowers` piece (`baseTileset.ts`, `withDoorway`). */
export const DOORWAY_CELL = { x: 1, y: 3 } as const;
/**
 * The panel inside the cell, in pixels: between the frame's two uprights and
 * above its sill, as the sheet draws it.
 */
export const DOOR_PANEL = { x: 1, y: 0, width: 14, height: 13 } as const;
/**
 * The door's handle, which the sheet draws reaching a pixel over the frame's
 * left upright: with the panel up, those two pixels are the upright again.
 */
export const HANDLE_OVER_UPRIGHT = { x: 0, y: 9, height: 2 } as const;
/** The frame's own ink, as the sheet draws it. */
export const FRAME_INK = 0x484858;
/** The dark of a house seen through its open door. */
const INSIDE = 0x181818;
/** How long the panel takes to go up a step, and how many steps it goes: FireRed's three frames. */
export const DOOR_STEP_MS = 70;
const DOOR_STEPS = 3;
/** A moment for the key to turn before the panel moves. */
export const KEY_TURN_DELAY_MS = 260;

/**
 * How many pixels of the panel have gone up into the frame, `ms` after the key
 * went in (`opening`), or after the player stepped away (`closing`, from open).
 */
export function doorRise(ms: number, closing: boolean): number {
  const steps = closing
    ? DOOR_STEPS - Math.min(DOOR_STEPS, Math.max(0, Math.floor(ms / DOOR_STEP_MS) + 1))
    : Math.min(DOOR_STEPS, Math.max(0, Math.floor((ms - KEY_TURN_DELAY_MS) / DOOR_STEP_MS) + 1));
  return Math.round((DOOR_PANEL.height * steps) / DOOR_STEPS);
}

export class BoltholeDoor {
  private readonly dark: Phaser.GameObjects.Rectangle;
  private readonly upright: Phaser.GameObjects.Rectangle;
  private readonly panel: Phaser.GameObjects.Image;
  private readonly doorway: GridPosition;
  private readonly sheetX: number;
  private readonly sheetY: number;
  private readonly left: number;
  private readonly top: number;
  private ms = 0;
  private closing = false;
  private shut = false;

  /** Opens the door on `doorway`: at once and with no move when `still`. */
  public constructor(scene: Phaser.Scene, doorway: GridPosition, still = false) {
    this.doorway = doorway;
    const piece = KANTO_PIECES.houseFlowers;
    this.sheetX = (piece.column + DOORWAY_CELL.x) * TILE_SIZE + DOOR_PANEL.x;
    this.sheetY = (piece.row + DOORWAY_CELL.y) * TILE_SIZE + DOOR_PANEL.y;
    this.left = doorway.x * TILE_SIZE + DOOR_PANEL.x;
    this.top = doorway.y * TILE_SIZE + DOOR_PANEL.y;
    this.dark = scene.add
      .rectangle(this.left, this.top, DOOR_PANEL.width, DOOR_PANEL.height, INSIDE)
      .setOrigin(0, 0)
      .setDepth(DOOR_OPENING_DEPTH);
    this.upright = scene.add
      .rectangle(doorway.x * TILE_SIZE + HANDLE_OVER_UPRIGHT.x, doorway.y * TILE_SIZE + HANDLE_OVER_UPRIGHT.y, 1, HANDLE_OVER_UPRIGHT.height, FRAME_INK)
      .setOrigin(0, 0)
      .setDepth(DOOR_OPENING_DEPTH);
    this.panel = scene.add
      .image(0, 0, KANTO_SHEET_SOURCE.source.textureKey)
      .setOrigin(0, 0)
      .setDepth(DOOR_OPENING_DEPTH + 0.001);
    if (still) {
      this.ms = KEY_TURN_DELAY_MS + DOOR_STEP_MS * DOOR_STEPS;
    }
    this.draw();
  }

  /** Whether the door has shut again and gone. */
  public get gone(): boolean {
    return this.shut;
  }

  /** A frame: up while the player stands at it, down again once they have walked off. */
  public update(deltaMs: number, player: GridPosition): void {
    if (this.shut) {
      return;
    }
    this.ms += deltaMs;
    const atIt = player.x === this.doorway.x && (player.y === this.doorway.y || player.y === this.doorway.y + 1);
    const open = this.ms >= KEY_TURN_DELAY_MS + DOOR_STEP_MS * DOOR_STEPS;
    if (!this.closing && open && !atIt) {
      this.closing = true;
      this.ms = 0;
    }
    this.draw();
    if (this.closing && doorRise(this.ms, true) === 0 && this.ms >= DOOR_STEP_MS * DOOR_STEPS) {
      this.destroy();
    }
  }

  public destroy(): void {
    this.shut = true;
    this.dark.destroy();
    this.upright.destroy();
    this.panel.destroy();
  }

  private draw(): void {
    const rise = doorRise(this.ms, this.closing);
    // Shut, it is the house's own door: nothing of this is drawn over it.
    this.dark.setVisible(rise > 0);
    // The handle has gone up with the panel by its second step.
    this.upright.setVisible(rise >= HANDLE_OVER_UPRIGHT.y - DOOR_PANEL.y - 1);
    this.panel.setVisible(rise > 0 && rise < DOOR_PANEL.height);
    // What is left of the panel below the frame, its top rows gone up into it.
    this.panel
      .setPosition(this.left - this.sheetX, this.top - this.sheetY - rise)
      .setCrop(this.sheetX, this.sheetY + rise, DOOR_PANEL.width, DOOR_PANEL.height - rise);
  }
}
