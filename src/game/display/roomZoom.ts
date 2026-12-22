/** Off, every room is drawn at the screen's own size, as before; the harbour on a phone held upright goes by its own rule. */
export const ROOMS_FILL_THE_SCREEN: boolean = true;

/** How many times over a small room is drawn, and the only step there is: three would fit no room in the game on any window. */
const TIMES = 2;

/**
 * How much of a room, across and down, has to be on the screen at that size:
 * all but a tile and a half of the nine a cottage is tall. The camera follows
 * the player for the rest. At three quarters THE PRIZE WINDOW's keeper stood
 * with his head off the top of the screen as the player came in to him.
 */
const SHOWN = 0.82;

export interface RoomSize {
  readonly width: number;
  readonly height: number;
}

/**
 * How many times over an inside is drawn: twice where most of it still shows,
 * else once (firstmate, 22 Dec 2026: THE MILL was "a tiny square in the middle
 * of a big black screen").
 *
 * A cottage is 12 tiles by 9 and a laptop's screen is 25 by 15, so at the
 * screen's own size seven tenths of the glass was black. Drawn twice it fills
 * it, a tile and a half of its height off the screen, and the camera goes with
 * the player as FireRed's does. Held to a whole fit, that tile and a half kept
 * the commonest room on the vale small. A whole number, so every pixel is as
 * sharp. A cave or a hall, whose far side would be out of sight and somebody
 * in it, stays as it was.
 *
 * Only the world is drawn larger: words and the raid's chips keep their size
 * (`screenCamera.ts`). `room` is in the world's pixels, `screen` in the game's.
 */
export function roomZoom(room: RoomSize, screen: RoomSize): number {
  return ROOMS_FILL_THE_SCREEN && screen.width >= room.width * TIMES * SHOWN && screen.height >= room.height * TIMES * SHOWN ? TIMES : 1;
}
