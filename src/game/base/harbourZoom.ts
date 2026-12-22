import { roomZoom, type RoomSize } from '../display/roomZoom';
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
 * and every caption keep their size (`display/screenCamera.ts`, and
 * `ui/WorldLabel.ts`). In a window wider than tall - a desktop's, a phone on
 * its side - the yard is drawn as it always was, and a room as many times over
 * as most of it still shows at (`display/roomZoom.ts`, the rule a raid's rooms
 * go by too). THE RAID ARENA's hall, whose camera leans and dives by rules of
 * its own, never is, and nor is a raid out of doors: drawn twice over it would
 * see half as far across as a desktop does.
 */
export const UPRIGHT_ZOOM = 2;

/**
 * How many times over a place of the harbour is drawn: twice anywhere but the
 * hall in a window taller than wide (`display/viewport.ts`'s `viewportSize`),
 * and in any other by the room's own size. `room` is null out in the yard.
 */
export function harbourZoom(held: RoomSize, place: { readonly hall: boolean; readonly room: RoomSize | null }, screen: RoomSize): number {
  if (place.hall) {
    return 1;
  }
  return held.height > held.width ? UPRIGHT_ZOOM : place.room ? roomZoom(place.room, screen) : 1;
}

/**
 * How far past its side walls a room's camera may look where the room is bigger
 * than the view and follows the player: two tiles of the street outside
 * (`streetOutside.ts`), and one past its foot, so that whoever is behind the
 * counter is still on a small phone's screen as the player comes in on the mat.
 * Held to its walls, the camera drew a player on the last row of floor
 * against the screen's edge - in THE BOLTHOLE, upstairs at the stairs, half
 * of them past it (Amira's phone, usability test, 15 Dec 2026). FireRed's
 * camera keeps its player in the middle; this keeps them two tiles in from
 * the edge and the room in view, with its wall the edge of the light.
 */
export const ROOM_MARGIN = { across: 2 * TILE_SIZE, down: TILE_SIZE } as const;

/**
 * The same on a wide window, where a room drawn twice over is a tile and a
 * half taller than the view: a tile at its sides and nothing over or under it.
 * Two tiles more under the mat pushed the far wall, and JOY at her counter,
 * off the top of the screen as the player walked in to see her.
 */
export const WIDE_ROOM_MARGIN = { across: TILE_SIZE, down: 0 } as const;

/**
 * Where a camera may look along one side of a place, in the world's pixels:
 * a place narrower than the view stands still in the middle of it, and a
 * bigger one is followed out to `margin` past its edges.
 */
export function placeSpan(size: number, view: number, margin: number): { readonly start: number; readonly length: number } {
  return size < view ? { start: Math.floor((size - view) / 2), length: view } : { start: 0 - margin, length: size + margin * 2 };
}

/**
 * The same from a room's back wall to its foot. Its back wall is the top of the
 * screen, always, and what the room does not fill is the street out in front of
 * it: stood in the middle, a phone had black over it and black under it.
 */
export function roomDown(size: number, view: number, margin: number): { readonly start: number; readonly length: number } {
  return { start: 0, length: Math.max(view, size + margin) };
}
