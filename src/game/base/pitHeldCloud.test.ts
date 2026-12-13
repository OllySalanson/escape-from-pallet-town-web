import { describe, expect, it } from 'vitest';
import { groundPicture } from '../hub/dropIn';
import { buildMinimap, type Minimap } from '../world/minimap';
import { fileMap } from '../world/playerMaps';
import { CROSSING_CLOUD_KEY, VALE_CLOUD_KEY, VALE_CLOUD_MAP_ID } from '../world/valeCloud';
import { getWorldMap } from '../worldMap';
import { pitFrameFor } from './arenaHall';
import { PIT_FLOOR_SIZE, paintPitFloor } from './arenaPit';
import { SEA_CLOUD_INKS } from './cloudSheet';
import { heldOpened, pitHeld } from './pitHeldCloud';
import { inkAtHour } from './pitClock';
import { BANK_MISSIONS } from './bankMissions';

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

  describe('painted on the floor', () => {
    // A fresh save's vale: nothing walked, everything under cloud.
    const map = getWorldMap(VALE_CLOUD_MAP_ID);
    const ground = groundPicture(map);
    const unwalked = buildMinimap({ map: { ...map, width: ground.width, height: ground.height }, surveyed: new Set() });
    const fresh: Minimap = { ...unwalked, rows: unwalked.rows.slice(0, ground.height).map((row) => row.slice(0, ground.width)) };
    const held = pitHeld(VALE_CLOUD_MAP_ID, 0)!;
    const heldFloor = paintPitFloor(fresh, 'day', { ground, held });
    const openFloor = paintPitFloor(fresh, 'day', { ground, held: null });
    const cloudInks = new Set(SEA_CLOUD_INKS.map((ink) => inkAtHour([ink[0], ink[1], ink[2]], 'sea', 'day').join()));
    /** The colour of every pixel in a square of the floor round a point. */
    const around = (floor: { readonly data: Uint8ClampedArray }, point: { readonly x: number; readonly y: number }, half = 24): string[] => {
      const colours: string[] = [];
      for (let y = point.y - half; y < point.y + half; y += 1) {
        for (let x = point.x - half; x < point.x + half; x += 1) {
          const at = (y * PIT_FLOOR_SIZE + x) * 4;
          colours.push(`${floor.data[at]},${floor.data[at + 1]},${floor.data[at + 2]}`);
        }
      }
      return colours;
    };
    const torn = (colours: readonly string[]): number => colours.filter((colour) => !cloudInks.has(colour)).length / colours.length;

    it('is the harbour’s own cloud over what it holds, never a wash of another colour', () => {
      // Decision A on the first session's look (7 Dec 2026): one cloud for the
      // pit and the harbour. Where it is solid it is one of the harbour's inks.
      const crossing = around(heldFloor, middleOf('THE CROSSING'));
      expect(torn(crossing)).toBeLessThan(0.5);
      const solid = crossing.filter((colour) => cloudInks.has(colour));
      expect(solid.length).toBeGreaterThan(crossing.length / 2);
    });

    it('is torn less over what it holds than over open ground, and the gaps widen as it lifts', () => {
      const crossing = middleOf('THE CROSSING');
      expect(torn(around(heldFloor, crossing))).toBeLessThan(torn(around(openFloor, crossing)));
      // MILLBROOK is open with no mission home: painted the same either way.
      const mill = middleOf('MILLBROOK');
      expect(around(heldFloor, mill, 6)).toEqual(around(openFloor, mill, 6));
    });

    it('shows the vale’s own ground through its gaps, not only its mass', () => {
      const coarse = paintPitFloor(fresh, 'day', { held: null });
      // Somewhere a gap shows a green field that the coarse dark never would.
      const greener = (floor: { readonly data: Uint8ClampedArray }): number => {
        let count = 0;
        for (let at = 0; at < floor.data.length; at += 4 * 7) {
          if (floor.data[at + 1] > floor.data[at + 2] + 8 && floor.data[at + 1] > floor.data[at] + 8) {
            count += 1;
          }
        }
        return count;
      };
      expect(greener(openFloor)).toBeGreaterThan(greener(coarse) + 50);
    });
  });

  it('says what a homecoming opened, by the place a step names or the vale for the last', () => {
    const none = pitHeld(VALE_CLOUD_MAP_ID, 0);
    const one = pitHeld(VALE_CLOUD_MAP_ID, 1);
    expect(heldOpened(VALE_CLOUD_MAP_ID, none, one)?.line).toBe('THE CROSSING IS OPEN');
    expect(heldOpened(VALE_CLOUD_MAP_ID, one, null)?.line).toBe('GREYSTONE VALE IS OPEN');
    expect(heldOpened(VALE_CLOUD_MAP_ID, one, one)).toBeNull();
    expect(heldOpened(VALE_CLOUD_MAP_ID, null, null)).toBeNull();
  });

  it('shows what waits in the ground it opened, on its spot: THE CROSSING opens on the BOLTHOLE KEY in the hoard', () => {
    const none = pitHeld(VALE_CLOUD_MAP_ID, 0);
    const one = pitHeld(VALE_CLOUD_MAP_ID, 1);
    // "THE CROSSING IS OPEN", then "It took the key to THE CROSSING", was read as a key wanted to get in (the usability test, 12 Dec 2026).
    const crossing = heldOpened(VALE_CLOUD_MAP_ID, none, one)!.waiting!;
    expect(crossing.itemId).toBe('bolthole-key');
    const hoard = file.pois.find((poi) => poi.label === 'MEOWTH’S HOARD')!.position;
    expect(crossing.tile).toEqual({ x: hoard.x, y: hoard.y });
    const area = file.districts.find((district) => district.name === 'THE CROSSING')!.areas;
    expect(area.some((rect) => hoard.x >= rect.x && hoard.x < rect.x + rect.width && hoard.y >= rect.y && hoard.y < rect.y + rect.height)).toBe(true);
    // The rest of the vale opens on the next mission's thing, in the place it lies in.
    const vale = heldOpened(VALE_CLOUD_MAP_ID, one, null)!.waiting!;
    const next = BANK_MISSIONS[2].errand;
    expect(vale.itemId).toBe(next.itemId);
    const place = file.districts.find((district) => district.name === next.place)!.areas[0];
    expect(vale.tile.x).toBeGreaterThanOrEqual(place.x);
    expect(vale.tile.x).toBeLessThan(place.x + place.width);
    expect(vale.tile.y).toBeGreaterThanOrEqual(place.y);
    expect(vale.tile.y).toBeLessThan(place.y + place.height);
    // Whatever opened, its spot is out of the cloud once it has lifted.
    expect(one!.at(floorPixel(crossing.tile).x, floorPixel(crossing.tile).y)).toBe(false);
  });
});
