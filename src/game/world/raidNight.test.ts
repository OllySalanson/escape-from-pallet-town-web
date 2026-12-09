import { describe, expect, it } from 'vitest';
import { isOutdoorBuilding, plantedProp } from './mapFile';
import { LIT_AT_NIGHT, litBuildings } from './raidNight';
import { lightsKey, windowLights } from './raidNightView';

describe('a raid after dark', () => {
  it('lights the buildings somebody is in, where the file stands them in the grid it is played on', () => {
    const center = plantedProp('pokemon-center');
    const lit = litBuildings(
      [
        { x: 2, y: 3, kind: 'pokemon-center' },
        // The vale's fountains, lily pads and the Lapras doll are drawn in the
        // same pale blue as glass: none of them is a building with a window.
        { x: 9, y: 9, kind: 'round-fountain' },
        { x: 12, y: 1, kind: 'water-lily' },
      ],
      { x: 100, y: 40 },
    );
    expect(lit).toEqual([{ x: 102, y: 43, width: center.width, height: center.height }]);
  });

  it('names only buildings a file can stand out of doors', () => {
    for (const kind of LIT_AT_NIGHT) {
      expect(isOutdoorBuilding(kind), kind).toBe(true);
    }
  });

  it('keeps one picture of the lights for every building drawn in the same tiles, and reads a changed one again', () => {
    const cottage = [9835, 9836, 9855, 9856];
    const upright = [false, false, false, false];
    expect(lightsKey(cottage, upright)).toBe(lightsKey([...cottage], [...upright]));
    // A building changed in MAKE A MAP between two tries at night, at the same spot.
    expect(lightsKey([9835, 9836, 9855, 9857], upright)).not.toBe(lightsKey(cottage, upright));
    expect(lightsKey(cottage, [true, false, false, false])).not.toBe(lightsKey(cottage, upright));
  });

  it('lays a glow round a window and lights its panes, never its frame nor the bars between its panes', () => {
    // A wall, and FireRed's three-pane window on it.
    const width = 24;
    const height = 12;
    const pixels = new Uint8ClampedArray(width * height * 4);
    const paint = (x: number, y: number, w: number, h: number, rgb: readonly number[]): void => {
      for (let py = y; py < y + h; py += 1) for (let px = x; px < x + w; px += 1) pixels.set([...rgb, 255], (py * width + px) * 4);
    };
    paint(0, 0, width, height, [90, 70, 50]);
    paint(3, 2, 16, 7, [240, 240, 248]);
    for (const x of [3, 9, 15]) paint(x, 2, 4, 7, [152, 208, 248]);
    const { glows, panes } = windowLights(pixels, width, height);
    expect(glows).toEqual([{ x: 1, y: 0, width: 20, height: 11 }]);
    expect(panes).toHaveLength(3 * 4 * 7);
    // The bar between the first two panes is white, and stays dark.
    expect(panes.some((pane) => pane.x === 7 || pane.x === 8)).toBe(false);
  });
});
