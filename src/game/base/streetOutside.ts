import type { GridPosition } from '../movement/gridMovement';
import { TILE_SIZE } from '../worldMap';
import { doorNamed, type BaseDoor } from './doors';
import type { BaseRoom } from './rooms';

/**
 * The harbour outside a room's own door, seen over the front of the room
 * (firstmate, 22 Dec 2026, from a round of new players on phones: "the rooms
 * should fill the screen"). A room is nine tiles tall and a phone held upright
 * shows fourteen, so there was black over it and black under it. Now it stands at
 * the top of the screen with its front wall cut away, and past that is the real
 * street the mat goes out to: the player's own flower bed and letter box, the
 * boats at THE HARBOUR BOUTIQUE's quay. It is drawn darker than the room, so the
 * room is what is looked at, and a tap on it goes out to it.
 *
 * Which street, and the shape cut out of it, are settled here;
 * `streetOutsideView.ts` paints it.
 */

/** How many tiles of street there are past each side of a room. */
export interface StreetReach {
  readonly left: number;
  readonly right: number;
  readonly up: number;
  readonly down: number;
}

/**
 * How many tiles of street a camera held to these bounds, in the room's pixels,
 * can show past each side of it, and never less than the wall stands on. No more
 * than that is painted: all that any window could ever show was a quarter of a
 * second at a slow phone's pace, every time somebody walked into their house.
 */
export function streetReach(room: Pick<BaseRoom, 'width' | 'height'>, seen: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }): StreetReach {
  const tiles = (pixels: number): number => Math.max(1, Math.ceil(pixels / TILE_SIZE));
  return {
    left: tiles(-seen.x),
    right: tiles(seen.x + seen.width - room.width * TILE_SIZE),
    up: tiles(-seen.y),
    down: tiles(seen.y + seen.height - room.height * TILE_SIZE),
  };
}

/** As far as either of them on every side. */
export function furtherOut(a: StreetReach, b: StreetReach): StreetReach {
  return { left: Math.max(a.left, b.left), right: Math.max(a.right, b.right), up: Math.max(a.up, b.up), down: Math.max(a.down, b.down) };
}

/** The front wall and the sides, cut through: this many pixels thick, the last of them its shadow. */
export const WALL_THICK = 3;

type Stairs = Pick<BaseRoom, 'id' | 'height' | 'mat' | 'stairs'>;

/**
 * The tile of the harbour that the room's top left corner lies over, so that a
 * step down off its mat is the step the player is put down on outside. A room
 * with no door of its own - UPSTAIRS, THE CHART ROOM - looks out from the house
 * its stairs go down into.
 */
export function streetUnder(room: Stairs, roomCalled: (id: string) => Stairs | undefined): GridPosition | null {
  const below = doorNamed(room.id) ? room : roomCalled(room.stairs[0]?.to ?? '');
  const door: BaseDoor | undefined = below && doorNamed(below.id);
  if (!below || !door) {
    return null;
  }
  const doorway = door.tiles[Math.floor(door.tiles.length / 2)];
  const mat = below.mat ?? { x: 0, y: below.height - 1 };
  return { x: doorway.x - mat.x, y: doorway.y + 1 - room.height };
}

/** Whether this tile of a room's grid is out in its street, past its front wall. */
export const isInTheStreet = (room: Pick<BaseRoom, 'height'>, tile: GridPosition): boolean => tile.y >= room.height;

export interface CutOut {
  /** For every pixel of the room, whether it is no part of it: the black its corners were cut off with. */
  readonly outside: Uint8Array;
  /** The wall round it: 1 its light, 2 its shadow, over the room's own size with `WALL_THICK` more on every side. */
  readonly wall: Uint8Array;
}

/**
 * The shape of a room, read off its own art (`rgba`, `width` by `height`): the
 * rectangle of it less the black FireRed cuts the corners off the POKéMON
 * CENTER and the shops with, and the strip of it down each side of BROCK'S
 * WORKSHOP. Black reached from the edge through black is outside; black further
 * in - a screen, a doorway - is the room's. The wall runs round what is left,
 * and stands open at `doorway`, the pixels of the foot of it that the mat is at.
 */
export function cutRoomOut(rgba: Uint8ClampedArray, width: number, height: number, doorway: { readonly from: number; readonly to: number } | null): CutOut {
  const outside = new Uint8Array(width * height);
  const black = (at: number): boolean => rgba[at * 4] + rgba[at * 4 + 1] + rgba[at * 4 + 2] === 0;
  const waiting: number[] = [];
  const reach = (x: number, y: number): void => {
    const at = y * width + x;
    if (x >= 0 && y >= 0 && x < width && y < height && outside[at] === 0 && black(at)) {
      outside[at] = 1;
      waiting.push(at);
    }
  };
  for (let x = 0; x < width; x += 1) {
    reach(x, 0);
    reach(x, height - 1);
  }
  for (let y = 0; y < height; y += 1) {
    reach(0, y);
    reach(width - 1, y);
  }
  for (let at = waiting.pop(); at !== undefined; at = waiting.pop()) {
    const [x, y] = [at % width, Math.floor(at / width)];
    reach(x - 1, y);
    reach(x + 1, y);
    reach(x, y - 1);
    reach(x, y + 1);
  }

  const wide = width + WALL_THICK * 2;
  const tall = height + WALL_THICK * 2;
  const inRoom = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < width && y < height && outside[y * width + x] === 0;
  const wall = new Uint8Array(wide * tall);
  for (let y = 0; y < tall; y += 1) {
    for (let x = 0; x < wide; x += 1) {
      const [rx, ry] = [x - WALL_THICK, y - WALL_THICK];
      if (inRoom(rx, ry) || (doorway && ry >= height && rx >= doorway.from && rx < doorway.to)) {
        continue;
      }
      // How far the room is from here, as the wall is thick: square corners, as everything in the harbour has.
      let near = WALL_THICK + 1;
      for (let dy = -WALL_THICK; dy <= WALL_THICK; dy += 1) {
        for (let dx = -WALL_THICK; dx <= WALL_THICK; dx += 1) {
          const away = Math.max(Math.abs(dx), Math.abs(dy));
          if (away < near && inRoom(rx + dx, ry + dy)) {
            near = away;
          }
        }
      }
      wall[y * wide + x] = near < WALL_THICK ? 1 : near === WALL_THICK ? 2 : 0;
    }
  }
  return { outside, wall };
}

/** The doorway in a room's front wall, in its pixels: as wide as the mat is drawn. */
export function doorwayOf(room: Pick<BaseRoom, 'mat'>): { readonly from: number; readonly to: number } | null {
  return room.mat ? { from: room.mat.x * TILE_SIZE - 4, to: (room.mat.x + 1) * TILE_SIZE + 4 } : null;
}
