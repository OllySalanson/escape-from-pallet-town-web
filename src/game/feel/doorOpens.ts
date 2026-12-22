/**
 * A door that opens. Every building was gone into through a black fade, with
 * its door shut the whole time, as if the player had walked through the wood.
 *
 * Now the door is open by the time you are at it. It goes up into its frame
 * as FireRed's house doors do - or, a double one, parts in the middle - while
 * you take the step up to it, you go into the dark behind it, and it shuts
 * after you. Only a door that goes somewhere opens, so which houses can be
 * gone into is seen, and nothing waits for it.
 *
 * A door is opened with its own pixels: what its sheet draws inside its frame.
 *
 * Pure: `ui/OpeningDoors.ts` draws it. `DOORS_OPEN` false is a door that is
 * walked through shut, as it was.
 */
export const DOORS_OPEN = true;

const TILE = 16;
/** FireRed's three frames, and quicker than its own: open inside the step that brings you to it. */
export const DOOR_STEPS = 3;
export const DOOR_STEP_MS = 45;
/** How long it stands open after somebody comes out of it, before it goes to. */
export const DOOR_STANDS_MS = 180;

/** The dark of a room seen through its door, and the edge of its floor, which catches the light from outside. */
const INSIDE = [24, 24, 24] as const;
const INSIDE_FLOOR = [64, 56, 64] as const;

/** What moves when a door opens: the pixels inside its frame, from `x` and `y`, in one leaf or two. */
export interface DoorLeaf {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly leaves: 1 | 2;
  /** The frame's own ink, which a handle is drawn a pixel over. */
  readonly ink: readonly [number, number, number];
}

type Pixels = ArrayLike<number>;
/** A pixel's colour, or nothing where the picture is clear. */
const inkAt = (pixels: Pixels, x: number, y: number): string => {
  const at = (y * TILE + x) * 4;
  return pixels[at + 3] === 0 ? '' : `${pixels[at]},${pixels[at + 1]},${pixels[at + 2]}`;
};

/**
 * The door a tile is a picture of, read off its pixels, or null for one with
 * nothing in it to open: a cave's mouth, an archway, a door already standing
 * open. A door is two uprights of one ink with a sill of the same across the
 * foot of them, and something else in between.
 */
export function doorIn(pixels: Pixels): DoorLeaf | null {
  for (const inset of [0, 1]) {
    const [left, right] = [inset, TILE - 1 - inset];
    const ink = inkAt(pixels, left, 4);
    // A frame is drawn in a dark ink: a light one is the wall round it.
    if (ink === '' || ink.split(',').some((part) => Number(part) > 128)) {
      continue;
    }
    const across = (y: number): boolean => Array.from({ length: right - left + 1 }, (_each, index) => left + index).every((x) => inkAt(pixels, x, y) === ink);
    let sill = 8;
    while (sill < TILE && !across(sill)) {
      sill += 1;
    }
    const top = across(0) ? 1 : 0;
    const rows = Array.from({ length: Math.max(0, sill - top) }, (_each, index) => top + index);
    // A handle reaches over the upright beside it, so it is most of its rows.
    const upright = (x: number): boolean => rows.filter((y) => inkAt(pixels, x, y) === ink).length >= rows.length * 0.6;
    if (sill === TILE || !upright(left) || !upright(right)) {
      continue;
    }
    const inside = rows.flatMap((y) => Array.from({ length: right - left - 1 }, (_each, index) => inkAt(pixels, left + 1 + index, y)));
    if (inside.filter((each) => each !== ink).length < inside.length / 2) {
      continue;
    }
    // A door with a handle on one side is one door; one without is glass or a
    // pair, and parts. A handle is a few rows low on one side that the other
    // side has not got: shading that differs all the way down is not one.
    const lopsided = (from: number): readonly number[] => rows.filter((y) => inkAt(pixels, left + from, y) !== inkAt(pixels, right - from, y));
    const shaped = [1, 2, 3].some((from) => {
      const at = lopsided(from);
      return at.length >= 2 && at.length <= 5 && at[0] >= sill / 2 && at[at.length - 1] - at[0] < 6;
    });
    // One polished enough to shine is known by that, whatever the shading round it does.
    const bright = (x: number, y: number): boolean => inkAt(pixels, x, y).split(',').every((part) => Number(part) >= 200);
    const shines = rows.some((y) => y > sill / 2 && [1, 2].some((from) => bright(left + from, y) !== bright(right - from, y)));
    const [red, green, blue] = ink.split(',').map(Number);
    return { x: left + 1, y: top, width: right - left - 1, height: sill - top, leaves: shaped || shines ? 1 : 2, ink: [red, green, blue] };
  }
  return null;
}

/** The door's tile as it looks `step` of the way open, 0 shut to `DOOR_STEPS` wide: only the pixels that are no longer the shut door's. */
export function openedDoor(pixels: Pixels, leaf: DoorLeaf, step: number): Uint8ClampedArray {
  const drawn = new Uint8ClampedArray(TILE * TILE * 4);
  if (step <= 0) {
    return drawn;
  }
  const put = (x: number, y: number, [red, green, blue]: readonly number[]): void => {
    drawn.set([red, green, blue, 255], (y * TILE + x) * 4);
  };
  const { x: left, y: top, width, height, leaves, ink } = leaf;
  const share = Math.min(1, step / DOOR_STEPS);
  const gone = Math.round((leaves === 2 ? width / 2 : height) * share);
  for (let y = top; y < top + height; y += 1) {
    for (let x = left; x < left + width; x += 1) {
      // Where on the shut door this pixel's piece of it was: further down, or further in.
      const from = leaves === 1 ? { x, y: y + gone } : x < left + width / 2 ? { x: x + gone, y } : { x: x - gone, y };
      const still = leaves === 1 ? from.y < top + height : x < left + width / 2 ? from.x < left + width / 2 : from.x >= left + width / 2;
      const at = (from.y * TILE + from.x) * 4;
      put(x, y, still ? [pixels[at], pixels[at + 1], pixels[at + 2]] : y === top + height - 1 ? INSIDE_FLOOR : INSIDE);
    }
    // The handle went with the door, so the upright it was drawn over is whole again.
    put(left - 1, y, ink);
  }
  return drawn;
}

/** How far open a door stands, `openMs` being how much of its opening it has done. */
export function doorStep(openMs: number): number {
  return Math.min(DOOR_STEPS, Math.max(0, Math.ceil(openMs / DOOR_STEP_MS)));
}

/** How much of its opening a door has done a frame on: more with somebody at it, less once they have been gone a moment. */
export function doorMoves(door: { readonly openMs: number; readonly aloneMs: number }, wanted: boolean, deltaMs: number): { openMs: number; aloneMs: number } {
  const whole = DOOR_STEPS * DOOR_STEP_MS;
  if (wanted) {
    return { openMs: Math.min(whole, door.openMs + deltaMs), aloneMs: 0 };
  }
  const aloneMs = door.aloneMs + deltaMs;
  return { openMs: Math.max(0, door.openMs - Math.max(0, Math.min(deltaMs, aloneMs - DOOR_STANDS_MS))), aloneMs };
}
