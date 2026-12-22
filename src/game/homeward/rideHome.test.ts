import { describe, expect, it } from 'vitest';
import { EXIT_VEHICLES } from '../world/exitVehicles';
import {
  ABOARD_MS,
  FLIES_MS,
  HOME_HORIZON,
  MOST_LIGHTS,
  hopsHome,
  lightsComeOn,
  lightsFor,
  placesHome,
  rideHomeAt,
  rideHomeMs,
  thingFlies,
} from './rideHome';

const HEIGHT = 180;

describe('the ride home', () => {
  it('is under three seconds from the last step, and half as long once it is an old friend', () => {
    expect(ABOARD_MS + rideHomeMs(0)).toBeLessThan(3_000);
    expect(rideHomeMs(2)).toBe(rideHomeMs(0));
    expect(rideHomeMs(3)).toBeLessThan(rideHomeMs(0) * 0.6);
    expect(rideHomeMs(300)).toBe(rideHomeMs(3));
  });

  it.each(EXIT_VEHICLES)('leaves the map looking down on them and ends at their backs with home nearer all the way, by %s', (ride) => {
    const length = rideHomeMs(0);
    const frames = Array.from({ length: 51 }, (_, step) => rideHomeAt((step / 50) * length, length, ride, HEIGHT));
    // Over them, the sea runs up off the top of the screen: no sky, as on the map.
    expect(frames[0].horizon).toBeLessThan(0);
    expect(frames.at(-1)!.horizon).toBe(Math.round(HEIGHT * HOME_HORIZON));
    frames.slice(1).forEach((frame, index) => {
      const before = frames[index];
      expect(frame.away).toBeLessThan(before.away);
      expect(frame.high).toBeLessThanOrEqual(before.high);
      expect(frame.horizon).toBeGreaterThanOrEqual(before.horizon);
      // They never stop, nor go backwards.
      expect(frame.gone).toBeGreaterThan(before.gone);
    });
  });

  it('is clear of the last of the trees before the first light comes on, however short it is', () => {
    for (const length of [rideHomeMs(0), rideHomeMs(9)]) {
      const [first] = lightsComeOn(1, length);
      expect(rideHomeAt(first, length, 'bike', HEIGHT).valley).toBeLessThan(40);
      expect(rideHomeAt(0, length, 'bike', HEIGHT).valley).toBeGreaterThan(200);
    }
  });
});

describe('its lights', () => {
  it('come on one for each thing brought home, up to as many as can be told apart', () => {
    expect([0, 1, 4, 40].map(lightsFor)).toEqual([0, 1, 4, MOST_LIGHTS]);
  });

  it('come on in turn, each after its thing has flown there from behind them, and all before the end', () => {
    for (const length of [rideHomeMs(0), rideHomeMs(9)]) {
      for (let count = 1; count <= MOST_LIGHTS; count += 1) {
        const at = lightsComeOn(count, length);
        expect(at).toHaveLength(count);
        expect(at[0] - FLIES_MS).toBeGreaterThanOrEqual(0.17 * length - 1);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
        expect(new Set(at).size).toBe(count);
        expect(at.at(-1)!).toBeLessThan(length * 0.9);
      }
    }
    expect(lightsComeOn(0, 2_500)).toEqual([]);
  });

  it('are lit by what flies out of the pack, which is nowhere before it leaves or once it is in', () => {
    const from = { x: 160, y: 120 };
    const to = { x: 260, y: 90 };
    expect(thingFlies(1_000 - FLIES_MS - 1, 1_000, from, to)).toBeNull();
    expect(thingFlies(1_000, 1_000, from, to)).toBeNull();
    expect(thingFlies(1_000 - FLIES_MS, 1_000, from, to)).toMatchObject(from);
    const nearly = thingFlies(999, 1_000, from, to)!;
    expect(Math.hypot(nearly.x - to.x, nearly.y - to.y)).toBeLessThan(3);
    const half = thingFlies(1_000 - FLIES_MS / 2, 1_000, from, to)!;
    expect(half.scale).toBeLessThan(thingFlies(1_000 - FLIES_MS, 1_000, from, to)!.scale);
    // Thrown, not slid: it goes up over the straight line between the two.
    expect(half.y).toBeLessThan(from.y + ((to.y - from.y) * (half.x - from.x)) / (to.x - from.x));
  });
});

describe('who rides', () => {
  it.each(EXIT_VEHICLES)('has a place of their own for six, the partner on the left, by %s', (ride) => {
    const places = placesHome(6, ride);
    expect(places).toHaveLength(6);
    expect(places[0].x).toBeLessThan(0);
    expect(new Set(places.map(({ x, down }) => `${x},${down}`)).size).toBe(6);
    // Nobody stands where the player does.
    expect(places.every(({ x }) => Math.abs(x) >= 40)).toBe(true);
  });

  it('jumps for a light, a different one of them each time, and otherwise only runs', () => {
    const lights = [1_000, 1_400, 1_800];
    const highest = (order: number, from: number): number => Math.max(...Array.from({ length: 30 }, (_, step) => hopsHome(from + step * 10, order, 2, lights)));
    expect(highest(0, 1_000)).toBeGreaterThan(4);
    expect(highest(1, 1_000)).toBeLessThanOrEqual(1);
    expect(highest(1, 1_400)).toBeGreaterThan(4);
    expect(highest(0, 1_800)).toBeGreaterThan(4);
    expect(hopsHome(500, 0, 0, lights)).toBeLessThanOrEqual(1);
  });
});
