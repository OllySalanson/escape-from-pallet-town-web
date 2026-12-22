import { describe, expect, it } from 'vitest';
import { DOOR_STANDS_MS, DOOR_STEPS, DOOR_STEP_MS, doorIn, doorMoves, doorStep, openedDoor } from './doorOpens';

const INKS: Record<string, readonly number[]> = {
  a: [64, 72, 104, 255], b: [120, 120, 128, 255], c: [88, 88, 112, 255], d: [152, 120, 96, 255], e: [192, 168, 136, 255], f: [240, 240, 248, 255], g: [168, 184, 200, 255],
  h: [144, 160, 176, 255], p: [96, 160, 216, 255], q: [152, 208, 248, 255], '.': [0, 0, 0, 0],
};
const picture = (rows: readonly string[]): Uint8ClampedArray => new Uint8ClampedArray(rows.flatMap((row) => [...row].flatMap((ink) => [...INKS[ink]])));
/** A cottage's door, a POKéMON CENTER's glass and an archway, as FireRed's sheets draw them. */
const WOOD = picture([
  'abbcbbbbbbbbcbba', 'abdcddddddddcdda', 'abecccccccccceea', 'abeceeeeeeeeceea', 'abeceeeeeeeeceea', 'abeceeeeeeeeceea', 'abecccccccccceea', 'aaaceeeeeeeeceea',
  'afgaeeeeeeeeceea', 'aggaddddddddcdda', 'aaaccccccccccdda', 'addcddddddddcdda', 'addcddddddddcdda', 'aaaaaaaaaaaaaaaa', 'ahhhhhhhhhhhhhha', 'hhhhhhhhhhhhhhhh',
]);
const GLASS = picture(['aaaaaaaaaaaaaaaa', ...Array<string>(10).fill('appppppppppppppa'), 'aqqqqqqqqqqqqqqa', 'aqqqqqqqqqqqqqqa', 'aaaaaaaaaaaaaaaa', 'abbbbbbbbbbbbbba', 'bbbbbbbbbbbbbbbb']);
/** The MILL's, whose handle is dull brass and no brighter than its shading. */
const DULL = picture([
  'abbbbbbbbbbbbbba', 'abbaaaaaaaaaabba', 'abcaddddddddacca', 'abcadeeeeeeeacca', 'abcadeeeeeeeacca', 'abcadeeeeeeeacca', 'abcadeeeeeeeacca', 'abcaffffffffacca',
  'aggcccccccccccca', 'ahpgccccccccccca', 'appgqqqqqqqqqqqa', 'aggbbbbbbbbbbbba', 'abbbbbbbbbbbbbba', 'aaaaaaaaaaaaaaaa', 'ahhhhhhhhhhhhhha', 'hhhhhhhhhhhhhhhh',
]);
const ARCH = picture([...Array<string>(14).fill('aaaaaaaaaaaaaaaa'), 'abbbbbbbbbbbbbba', 'bbbbbbbbbbbbbbbb']);

const pixel = (drawn: ArrayLike<number>, x: number, y: number): number[] => Array.from({ length: 4 }, (_each, part) => drawn[(y * 16 + x) * 4 + part]);

describe('a door', () => {
  it('is found inside its frame: one leaf with a handle, two without, and none in an archway', () => {
    expect(doorIn(WOOD)).toMatchObject({ x: 1, y: 0, width: 14, height: 13, leaves: 1 });
    expect(doorIn(GLASS)).toMatchObject({ x: 1, y: 1, width: 14, height: 12, leaves: 2 });
    expect(doorIn(DULL)).toMatchObject({ x: 1, y: 0, width: 14, height: 13, leaves: 1 });
    expect(doorIn(ARCH)).toBeNull();
    expect(doorIn(new Uint8ClampedArray(16 * 16 * 4))).toBeNull();
  });

  it('goes up into its frame, or parts in the middle, with the dark of the room behind it', () => {
    const [wood, glass] = [doorIn(WOOD)!, doorIn(GLASS)!];
    // The foot of the door has gone up, and what is left is the door's own foot, higher.
    const ajar = openedDoor(WOOD, wood, 1);
    expect(pixel(ajar, 8, 12)[0]).toBeLessThan(80);
    expect(pixel(ajar, 8, 8)).toEqual(pixel(WOOD, 8, 12));
    const parting = openedDoor(GLASS, glass, 1);
    expect(pixel(parting, 7, 5)[0]).toBeLessThan(40);
    expect(pixel(parting, 2, 5)).toEqual([96, 160, 216, 255]);
    for (const [shut, leaf] of [[WOOD, wood], [GLASS, glass]] as const) {
      const wide = openedDoor(shut, leaf, DOOR_STEPS);
      for (let y = leaf.y; y < leaf.y + leaf.height; y += 1) {
        for (let x = leaf.x; x < leaf.x + leaf.width; x += 1) {
          expect(pixel(wide, x, y)[0], `${x},${y}`).toBeLessThan(80);
        }
      }
      // Its sill and its step are the building's own.
      expect(pixel(wide, 8, 13)[3]).toBe(0);
      expect(openedDoor(shut, leaf, 0).every((part) => part === 0)).toBe(true);
    }
  });

  it('is open inside the step that brings somebody to it, stands a moment, and shuts', () => {
    expect(DOOR_STEPS * DOOR_STEP_MS).toBeLessThan(150);
    let door = { openMs: 0, aloneMs: 0 };
    for (let at = 0; at < 150; at += 15) door = doorMoves(door, true, 15);
    expect(doorStep(door.openMs)).toBe(DOOR_STEPS);
    let shutAt = 0;
    while (doorStep(door.openMs) > 0 && shutAt < 5000) {
      door = doorMoves(door, false, 15);
      shutAt += 15;
      if (shutAt <= DOOR_STANDS_MS) expect(doorStep(door.openMs)).toBe(DOOR_STEPS);
    }
    expect(shutAt).toBeLessThan(DOOR_STANDS_MS + DOOR_STEPS * DOOR_STEP_MS + 30);
  });
});
