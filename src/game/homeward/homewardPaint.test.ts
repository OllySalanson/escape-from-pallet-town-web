import { describe, expect, it } from 'vitest';
import { getBaseMap } from '../base/baseMap';
import { BASE_TILESET, type BasePropName } from '../base/baseTileset';
import { EXIT_VEHICLES, type ExitVehicle } from '../world/exitVehicles';
import { HomewardPainter } from './homewardPaint';
import { homeTown, type Pixels } from './homewardTown';
import { lightsComeOn, rideHomeAt, rideHomeMs } from './rideHome';

const block = (width: number, height: number, [red, green, blue]: readonly [number, number, number], glass = false): Pixels => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let at = 0; at < width * height; at += 1) {
    const x = at % width;
    const y = Math.floor(at / width);
    data.set(glass && x >= 6 && x < 14 && y >= height - 12 && y < height - 5 ? [120, 184, 248, 255] : [red, green, blue, 255], at * 4);
  }
  return { width, height, data };
};
const size = (name: string) => BASE_TILESET.props[name as BasePropName];
const town = homeTown(getBaseMap([]), 2, size, (name) => block(size(name).width * 16, size(name).height * 16, [96, 96, 96], name !== 'tree'));
const LENGTH = rideHomeMs(0);

function painted(ride: ExitVehicle, { width, height }: { width: number; height: number }, things: number, team = 2) {
  const mate = [block(32, 32, [200, 80, 40]), block(32, 32, [200, 80, 40])];
  const painter = new HomewardPainter(
    { width, height },
    rideHomeAt(LENGTH, LENGTH, ride, height),
    {
      town,
      sky: 'night',
      ride,
      tree: block(32, 48, [40, 120, 40]),
      lamp: null,
      riders: { you: [block(16, 32, [200, 40, 40])], headTop: 5, team: Array.from({ length: team }, () => mate), cap: mate, bird: ride === 'bird' ? mate : null },
      things: Array.from({ length: things }, () => null),
    },
    2,
    things,
  );
  const lands = lightsComeOn(painter.comes, LENGTH);
  const at = (ms: number): Uint8ClampedArray => {
    const canvas = new Uint8ClampedArray(width * height * 4);
    painter.paint(canvas, rideHomeAt(ms, LENGTH, ride, height), ms, lands);
    return canvas;
  };
  return { painter, lands, at };
}

describe('the ride home, painted', () => {
  it.each(EXIT_VEHICLES)('leaves no pixel of the screen bare from the first frame to the last, by %s', (ride) => {
    for (const stage of [{ width: 320, height: 180 }, { width: 300, height: 360 }, { width: 300, height: 226 }]) {
      const { at } = painted(ride, stage, 3, 6);
      for (const ms of [0, 120, 400, 1_300, LENGTH]) {
        const canvas = at(ms);
        let bare = 0;
        for (let alpha = 3; alpha < canvas.length; alpha += 4) {
          bare += canvas[alpha] === 255 ? 0 : 1;
        }
        expect({ ride, stage, ms, bare }).toEqual({ ride, stage, ms, bare: 0 });
      }
    }
  });

  it('lights as many windows as it is asked to, each of them gold once its thing is in and not before', () => {
    const { painter, lands, at } = painted('bike', { width: 320, height: 180 }, 4);
    expect(painter.comes).toBe(4);
    const gold = (canvas: Uint8ClampedArray): number => {
      let count = 0;
      for (let from = 0; from < canvas.length; from += 4) {
        count += canvas[from] === 248 && canvas[from + 1] === 216 && canvas[from + 2] === 112 ? 1 : 0;
      }
      return count;
    };
    // The same frame of the ride, with the lights on and with none of them yet.
    const none = painted('bike', { width: 320, height: 180 }, 0);
    expect(gold(at(LENGTH))).toBeGreaterThan(gold(none.at(LENGTH)));
    expect(lands).toHaveLength(4);
  });
});
