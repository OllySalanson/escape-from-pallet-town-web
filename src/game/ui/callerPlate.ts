import type Phaser from 'phaser';
import { characterDesignTextureKey, getCharacterDesign, type CharacterDesignId } from '../world/characterDesigns';
import { drawFramedWindow } from './pixelWindow';

/**
 * Whose voice a call over Oak's wireless is in: their face, cut from their own
 * figure, on a little plate standing up from behind the dialogue box's top
 * edge, as a name tab stands on a card - drawn just under the box
 * (`depth`), so it rises out of it and dips back into it and never covers a
 * word. The first catch is where it is heard (the captain, 8 Dec
 * 2026: "the guide pops up congratulating you and takes you to the healer"):
 * Oak's face comes up with his "Caught it!", and as he puts the player through
 * to JOY the plate dips, comes back up with her face on it and rings - so
 * being taken to the healer is seen happen, from a raid she is nowhere near,
 * with no word saying so.
 *
 * Every move is whole pixels and a pure function of how long it has been up
 * (`callerPlatePose`), so the rule is tested without Phaser; the class only
 * draws what that says. With reduced motion asked for, the face is simply
 * there, and simply changed.
 */

/** The face is the figure's sixteen pixels from the row above its hair, drawn twice its size. */
const FACE = 16;
const FACE_SCALE = 2;
/** Paper round the face, inside the frame's line. */
const INSET = 2;
export const CALLER_PLATE_SIZE = FACE * FACE_SCALE + (INSET + 1) * 2;
/**
 * How far in from the box's left corner the plate stands - the box's own
 * padding, so its edge is in line with the words under it - and how far it
 * overlaps the box's frame.
 */
const FROM_CORNER = 10;
const OVERLAP = 3;

/** Coming up the first time: from this far down, over this long. */
export const PLATE_RISE_MS = 160;
const RISE_FROM = 10;
/** Put through to somebody else: the plate dips, the face changes at the bottom, and it comes back up. */
export const PLATE_DIP_MS = 100;
export const PLATE_BACK_MS = 140;
const DIP_TO = 8;
/** And rings: a pixel either side, three times over. */
export const PLATE_RING_MS = 300;
const RING_STEP_MS = 50;

export type PlateEntry = 'rise' | 'swap';

export interface PlatePose {
  /** Pixels down from its seat. */
  readonly dy: number;
  /** Pixels across from its seat, while it rings. */
  readonly dx: number;
  /** Whether the face on it is the one put through to (always, after a rise). */
  readonly newFace: boolean;
}

/** Where the plate is `ms` after it came up or was put through to somebody. */
export function callerPlatePose(ms: number, entry: PlateEntry, still = false): PlatePose {
  if (still) {
    return { dy: 0, dx: 0, newFace: true };
  }
  if (entry === 'rise') {
    const left = Math.max(0, 1 - ms / PLATE_RISE_MS);
    return { dy: Math.round(RISE_FROM * left * left), dx: 0, newFace: true };
  }
  if (ms < PLATE_DIP_MS) {
    return { dy: Math.round(DIP_TO * (ms / PLATE_DIP_MS)), dx: 0, newFace: false };
  }
  const back = ms - PLATE_DIP_MS;
  if (back < PLATE_BACK_MS) {
    const left = 1 - back / PLATE_BACK_MS;
    return { dy: Math.round(DIP_TO * left * left), dx: 0, newFace: true };
  }
  const ring = back - PLATE_BACK_MS;
  if (ring < PLATE_RING_MS) {
    const step = Math.floor(ring / RING_STEP_MS);
    return { dy: 0, dx: step % 2 === 0 ? 1 : -1, newFace: true };
  }
  return { dy: 0, dx: 0, newFace: true };
}

/** The dialogue box the plate sits on, in screen pixels. */
export interface PlateSeat {
  readonly x: number;
  readonly y: number;
  readonly height: number;
  /** The box is at the top of the screen: the plate hangs under it instead. */
  readonly raised: boolean;
}

/** Where the plate's top-left corner rests on a box. */
export function plateSeatAt(seat: PlateSeat): { readonly x: number; readonly y: number } {
  return {
    x: seat.x + FROM_CORNER,
    y: seat.raised ? seat.y + seat.height - OVERLAP : seat.y - CALLER_PLATE_SIZE + OVERLAP,
  };
}

export class CallerPlate {
  private readonly container: Phaser.GameObjects.Container;
  private readonly face: Phaser.GameObjects.Image;
  private readonly still: boolean;
  private caller: CharacterDesignId | undefined;
  private shown: CharacterDesignId | undefined;
  private entry: PlateEntry = 'rise';
  private ms = 0;
  private seat: { readonly x: number; readonly y: number; readonly raised: boolean } = { x: 0, y: 0, raised: false };

  public constructor(scene: Phaser.Scene, depth: number, still: boolean) {
    this.still = still;
    const frame = scene.add.graphics();
    drawFramedWindow(frame, { x: 0, y: 0, width: CALLER_PLATE_SIZE, height: CALLER_PLATE_SIZE });
    this.face = scene.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setScale(FACE_SCALE);
    this.container = scene.add.container(0, 0, [frame, this.face]).setScrollFactor(0).setDepth(depth).setVisible(false);
  }

  /** Whose face is on the plate now, if it is up. */
  public current(): CharacterDesignId | undefined {
    return this.caller;
  }

  /**
   * Puts `caller` on the plate over the box at `seat`: up from below the first
   * time, put through - a dip and a ring - when somebody else was on it.
   * Answers whether that was somebody new, so the ring can be heard with it.
   */
  public show(caller: CharacterDesignId, seat: PlateSeat): boolean {
    this.seat = { ...plateSeatAt(seat), raised: seat.raised };
    if (caller === this.caller) {
      this.draw();
      return false;
    }
    this.entry = this.caller === undefined ? 'rise' : 'swap';
    this.caller = caller;
    this.ms = 0;
    this.container.setVisible(true);
    this.draw();
    return this.entry === 'swap';
  }

  /** Taken down at once: the box it stood on has gone, or the line is nobody's call. */
  public hide(): void {
    this.caller = undefined;
    this.shown = undefined;
    this.container.setVisible(false);
  }

  public update(deltaMs: number): void {
    if (this.caller === undefined) {
      return;
    }
    this.ms += deltaMs;
    this.draw();
  }

  public destroy(): void {
    this.container.destroy();
  }

  private draw(): void {
    const caller = this.caller;
    if (caller === undefined) {
      return;
    }
    const pose = callerPlatePose(this.ms, this.entry, this.still);
    const wearing = pose.newFace ? caller : (this.shown ?? caller);
    if (pose.newFace) {
      this.shown = caller;
    }
    const headY = getCharacterDesign(wearing).headPixelY;
    // The row above the hair, so a tall quiff is never cut, and no lower than leaves the face whole.
    const top = Math.max(0, Math.min(FACE, headY - 1));
    this.face
      .setTexture(characterDesignTextureKey(wearing), 0)
      .setCrop(0, top, FACE, FACE)
      .setPosition(INSET + 1, INSET + 1 - top * FACE_SCALE);
    // Hanging under a raised box it dips upwards, into the box rather than off it.
    const down = this.seat.raised ? -pose.dy : pose.dy;
    this.container.setPosition(this.seat.x + pose.dx, this.seat.y + down);
  }
}
