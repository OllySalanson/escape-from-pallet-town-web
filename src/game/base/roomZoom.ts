/**
 * A room on a phone held upright is drawn twice over (firstmate's pick, 10 Dec
 * 2026, from the phone hunt's picture of the POKéMON CENTER). The stage there
 * is about 390 game pixels wide and 460 tall (`display/stage.ts`), and a room
 * is about 240 by 144: drawn at the stage's own scale, still in the middle of
 * the dark as a FireRed room is, JOY's counter was a strip across the middle of
 * the phone with four fifths of the screen black round it. At a whole 2x it is
 * as crisp, the camera follows the player inside it as FireRed's does in a room
 * bigger than its screen, and one that already fits at 2x stands still in the
 * middle as before.
 *
 * Only the room is drawn larger: the dialogue box, the hint, the place's board
 * and every caption keep their size (`BaseScene`'s screen camera, and
 * `ui/WorldLabel.ts`). A stage wider than tall - a desktop window, a phone on
 * its side - and the yard and THE RAID ARENA's hall, which have their own
 * cameras' rules, are drawn as they always were.
 */
export const UPRIGHT_ROOM_ZOOM = 2;

/** How many times over the world is drawn: twice in a room (not the hall) on a stage taller than wide, else once. */
export function roomZoom(stage: { readonly width: number; readonly height: number }, place: { readonly room: boolean; readonly hall: boolean }): number {
  return place.room && !place.hall && stage.height > stage.width ? UPRIGHT_ROOM_ZOOM : 1;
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
