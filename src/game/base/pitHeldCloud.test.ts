import { describe, expect, it } from 'vitest';
import { fileMap } from '../world/playerMaps';
import { CROSSING_CLOUD_KEY, VALE_CLOUD_KEY, VALE_CLOUD_MAP_ID } from '../world/valeCloud';
import { pitFrameFor } from './arenaHall';
import { PIT_FLOOR_SIZE } from './arenaPit';
import { heldOpened, pitHeld, underHeldCloud } from './pitHeldCloud';

const file = fileMap(VALE_CLOUD_MAP_ID)!;
const frame = pitFrameFor(file.file.width, file.file.height);
/** A tile of the vale's middle, as a pixel of the pit's floor. */
const floorPixel = (tile: { readonly x: number; readonly y: number }) => ({
  x: Math.floor((PIT_FLOOR_SIZE - file.file.width * frame.scale) / 2 + (tile.x + 0.5) * frame.scale),
  y: Math.floor((PIT_FLOOR_SIZE - file.file.height * frame.scale) / 2 + (tile.y + 0.5) * frame.scale),
});
/** The middle of a place of the vale, by its name. */
const middleOf = (name: string) => {
  const area = file.districts.find((district) => district.name === name)!.areas[0];
  return floorPixel({ x: area.x + Math.floor(area.width / 2), y: area.y + Math.floor(area.height / 2) });
};

describe('the portal’s cloud over the vale, as the pit shows it', () => {
  it('lies over everything but MILLBROOK with no mission home, and over THE CROSSING with none', () => {
    const none = pitHeld(VALE_CLOUD_MAP_ID, 0)!;
    expect(none.key).toBe(`${CROSSING_CLOUD_KEY}+${VALE_CLOUD_KEY}`);
    const mill = middleOf('MILLBROOK');
    expect(none.at(mill.x, mill.y)).toBe(false);
    const crossing = middleOf('THE CROSSING');
    expect(none.at(crossing.x, crossing.y)).toBe(true);
    // Deeper into it the further from the open ground.
    expect(none.depth(crossing.x, crossing.y)).toBeGreaterThan(0);
    expect(none.depth(mill.x, mill.y)).toBeLessThan(0);
  });

  it('is timed by how deep it lies over the vale itself, not the floor past its edges', () => {
    const held = pitHeld(VALE_CLOUD_MAP_ID, 1)!;
    // Every corner of the vale is inside the depth a roll back is timed by.
    const corner = floorPixel({ x: file.file.width - 1, y: file.file.height - 1 });
    expect(held.deepest).toBeGreaterThanOrEqual(held.depth(corner.x, corner.y) - 2);
    expect(held.depth(corner.x, corner.y)).toBeGreaterThan(0);
    // The floor's own corner, well past the vale, lies deeper still.
    expect(held.depth(PIT_FLOOR_SIZE - 1, PIT_FLOOR_SIZE - 1)).toBeGreaterThan(held.deepest);
  });

  it('lifts off THE CROSSING with the first mission home, and is gone with the second', () => {
    const one = pitHeld(VALE_CLOUD_MAP_ID, 1)!;
    const crossing = middleOf('THE CROSSING');
    expect(one.key).toBe(VALE_CLOUD_KEY);
    expect(one.at(crossing.x, crossing.y)).toBe(false);
    expect(pitHeld(VALE_CLOUD_MAP_ID, 2)).toBeNull();
    expect(pitHeld('pallet-town', 0)).toBeNull();
  });

  it('is painted over the floor in the heavier cloud, and leaves the open ground as it was', () => {
    const held = pitHeld(VALE_CLOUD_MAP_ID, 0)!;
    const data = new Uint8ClampedArray(PIT_FLOOR_SIZE * PIT_FLOOR_SIZE * 4).fill(200);
    const floor = { width: PIT_FLOOR_SIZE, height: PIT_FLOOR_SIZE, data };
    const painted = underHeldCloud(floor, held, [68, 80, 100]);
    const at = (point: { readonly x: number; readonly y: number }) => (point.y * PIT_FLOOR_SIZE + point.x) * 4;
    const mill = middleOf('MILLBROOK');
    const crossing = middleOf('THE CROSSING');
    expect(painted.data[at(mill)]).toBe(200);
    expect(painted.data[at(crossing)]).toBeLessThan(100);
    expect(underHeldCloud(floor, null, [68, 80, 100])).toBe(floor);
  });

  it('says what a homecoming opened, by the place a step names or the vale for the last', () => {
    const none = pitHeld(VALE_CLOUD_MAP_ID, 0);
    const one = pitHeld(VALE_CLOUD_MAP_ID, 1);
    expect(heldOpened(VALE_CLOUD_MAP_ID, none, one)).toBe('THE CROSSING IS OPEN');
    expect(heldOpened(VALE_CLOUD_MAP_ID, one, null)).toBe('GREYSTONE VALE IS OPEN');
    expect(heldOpened(VALE_CLOUD_MAP_ID, one, one)).toBeNull();
    expect(heldOpened(VALE_CLOUD_MAP_ID, null, null)).toBeNull();
  });
});
