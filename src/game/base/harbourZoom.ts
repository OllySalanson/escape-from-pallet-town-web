import { CAPTION_BAND } from '../world/depths';
import { TILE_SIZE } from '../worldMap';

/**
 * The harbour on a phone held upright is drawn twice over: its rooms
 * (firstmate's pick, 10 Dec 2026, from the phone hunt's picture of the POKéMON
 * CENTER) and its yard (the same day, so that every safe place reads the same
 * size). The game's screen there is about 390 game pixels wide and 460 tall
 * (`display/stage.ts`; an SE's is 374 by 282, wider than tall over its pad,
 * which is why the window is asked rather than the screen), and a room is
 * about 240 by 144: drawn at the screen's
 * own scale, still in the middle of the dark as a FireRed room is, JOY's
 * counter was a strip across the middle of the phone with four fifths of the
 * screen black round it, and out in the yard a person was 16 pixels tall in a
 * view 24 tiles across. At a whole 2x it is as crisp, the camera follows the
 * player as FireRed's does, and a room that already fits at 2x stands still in
 * the middle as before.
 *
 * Only the world is drawn larger: the dialogue box, the hint, the place's board
 * and every caption keep their size (`BaseScene`'s screen camera, and
 * `ui/WorldLabel.ts`). A window wider than tall - a desktop's, a phone on its
 * side - is drawn as it always was, and so is THE RAID ARENA's hall, whose
 * camera leans and dives by rules of its own. A raid is not the harbour: drawn
 * twice over it would see half as far across as a desktop does, so it never is.
 */
export const UPRIGHT_ZOOM = 2;

/**
 * How many times over the harbour is drawn: twice anywhere but the hall in a
 * window taller than wide (`display/viewport.ts`'s `viewportSize`), else once.
 */
export function harbourZoom(held: { readonly width: number; readonly height: number }, place: { readonly hall: boolean }): number {
  return !place.hall && held.height > held.width ? UPRIGHT_ZOOM : 1;
}

/**
 * How far past its walls a room's camera may look where the room is bigger
 * than the view and follows the player: two tiles of the dark it stands in.
 * Held to its walls, the camera drew a player on the last row of floor
 * against the screen's edge - in THE BOLTHOLE, upstairs at the stairs, half
 * of them past it (Amira's phone, usability test, 15 Dec 2026). FireRed's
 * camera keeps its player in the middle; this keeps them two tiles in from
 * the edge and the room in view, with its wall the edge of the light.
 */
export const ROOM_DARK_MARGIN = 2 * TILE_SIZE;

/**
 * Where a camera may look along one side of a place, in the world's pixels:
 * a place narrower than the view stands still in the middle of it, and a
 * bigger one is followed out to `margin` past its edges.
 */
export function placeSpan(size: number, view: number, margin: number): { readonly start: number; readonly length: number } {
  return size < view ? { start: Math.floor((size - view) / 2), length: view } : { start: 0 - margin, length: size + margin * 2 };
}

/**
 * Whether the screen's own camera draws a thing while the harbour is drawn
 * twice over (`BaseScene.routeToCameras`): one fixed to the screen and drawn
 * over the world - the dialogue box, the hint, the place's board, the way
 * mark's arrow at the edge. One fixed to the screen but laid among the world's
 * layers, under the captions, is the world's: the night's wash
 * (`harbourNight.ts`), drawn by the screen's camera after the whole world,
 * washed every caption and figure at night.
 */
export function drawnByTheScreen(thing: { readonly scrollFactorX?: number; readonly scrollFactorY?: number; readonly depth?: number }): boolean {
  return thing.scrollFactorX === 0 && thing.scrollFactorY === 0 && (thing.depth ?? 0) >= CAPTION_BAND;
}

export interface ZoomRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Where the camera's view starts, in the world's pixels: Phaser's `worldView`. */
export interface ViewCorner {
  readonly left: number;
  readonly top: number;
}

/** A rectangle drawn on the screen, in the world's pixels under it. */
export function screenRectOnWorld(rect: ZoomRect, view: ViewCorner, zoom: number): ZoomRect {
  return { x: view.left + rect.x / zoom, y: view.top + rect.y / zoom, width: rect.width / zoom, height: rect.height / zoom };
}

/** A rectangle of the world, where it is drawn on the screen. */
export function worldRectOnScreen(rect: ZoomRect, view: ViewCorner, zoom: number): ZoomRect {
  return { x: (rect.x - view.left) * zoom, y: (rect.y - view.top) * zoom, width: rect.width * zoom, height: rect.height * zoom };
}
