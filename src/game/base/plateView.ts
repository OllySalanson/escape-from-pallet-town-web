import type { ZoomRect } from '../display/screenCamera';

/**
 * Where the harbour's view goes in to while the player puts their name over
 * their own front door (`feel/nameGoesUp.ts`): the plate and whoever is stood
 * under it, in the middle of what can be seen of the stage. On a phone on its
 * side the phone's own keyboard comes up over half of it: the plate goes up out
 * of its way, and there it is between the two buttons rather than over them.
 * Phaser-free, and in the stage's own pixels.
 */

/** What is always in view across, in the harbour's pixels: the house, and a tile or so of the street. */
const KEEPS_WIDE = 100;
/** From a little over the plate to under the player's feet. */
const OVER = 8;
const KEEPS_HIGH = 54;
/** What a box takes of the foot of the stage before anybody has measured it. */
const BOX = 84;

export interface PlateView {
  readonly zoom: number;
  /** The middle of the view, in the harbour's pixels. */
  readonly middle: { readonly x: number; readonly y: number };
}

/** The rows of the stage nothing covers. */
export interface ClearRows {
  readonly top: number;
  readonly bottom: number;
  /** How much of the middle of them the plate has, with a button either side of it. All of it, when left out. */
  readonly across?: number;
}

/** The rows the plate is up in with the box under it. Any fewer, and the two buttons stand either side of it (`ui/NamePlateOverlay.ts`). */
export const ROWS_OVER_THE_BOX = 50;

export function plateView(plate: ZoomRect, stage: { readonly width: number; readonly height: number }, clear: ClearRows): PlateView {
  const free = Math.min(3, Math.max(2, Math.floor(Math.min(stage.width / KEEPS_WIDE, (stage.height - BOX) / KEEPS_HIGH))));
  const zoom = clear.across === undefined ? free : Math.max(1, Math.min(free, Math.floor(clear.across / plate.width)));
  const room = (clear.bottom - clear.top) / zoom;
  // Too little for all of it, and the plate comes first: in the middle, whatever is under it cut off.
  const high = room >= KEEPS_HIGH ? KEEPS_HIGH : Math.min(room, plate.height + OVER * 2);
  const top = plate.y - (room >= KEEPS_HIGH ? OVER : (high - plate.height) / 2);
  const across = plate.x + plate.width / 2;
  const down = top + high / 2 - ((clear.top + clear.bottom) / 2 - stage.height / 2) / zoom;
  // The camera scrolls by whole pixels of the harbour, and a phone that is told where the plate is has to be told right.
  const whole = (at: number, long: number): number => Math.round(at - long / 2) + long / 2;
  return { zoom, middle: { x: whole(across, stage.width), y: whole(down, stage.height) } };
}

/** Where the plate is on the stage in that view. */
export function plateOnStage(plate: ZoomRect, stage: { readonly width: number; readonly height: number }, { zoom, middle }: PlateView): ZoomRect {
  return {
    x: (plate.x - middle.x) * zoom + stage.width / 2,
    y: (plate.y - middle.y) * zoom + stage.height / 2,
    width: plate.width * zoom,
    height: plate.height * zoom,
  };
}
