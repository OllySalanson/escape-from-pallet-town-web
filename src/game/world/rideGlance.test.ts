import { describe, expect, it } from 'vitest';
import { RIDE_ARRIVAL_MS } from './exitVehicles';
import {
  RIDE_GLANCE_HOLD_MS,
  RIDE_GLANCE_LEAST_TRAVEL_MS,
  RIDE_GLANCE_MOST_TRAVEL_MS,
  glancesAtTheRide,
  rideGlanceFrame,
  rideGlanceMs,
  rideGlanceTarget,
  rideGlanceTravelMs,
} from './rideGlance';

/**
 * Five fresh players of 15 Dec 2026 read "The bike's coming to WESTWARD
 * ROAD!" with no bike and no WESTWARD ROAD on the screen, and none of them
 * knew the bike was the way home. While the line is up, the view goes to it.
 */
describe("the glance at the ride Oak calls in", () => {
  const from = { x: 1200, y: 900 };
  const to = { x: 200, y: 640 };
  const travel = rideGlanceTravelMs(Math.hypot(to.x - from.x, to.y - from.y));

  it('leaves from where the view was and comes back to exactly there', () => {
    expect(rideGlanceFrame(0, from, to, travel).view).toEqual(from);
    const end = rideGlanceFrame(rideGlanceMs(travel), from, to, travel);
    expect(end.view).toEqual(from);
    expect(end.done).toBe(true);
  });

  it('is on the ride for the whole of its coming in, and a moment after', () => {
    expect(RIDE_GLANCE_HOLD_MS).toBeGreaterThan(RIDE_ARRIVAL_MS);
    for (let ms = travel; ms < travel + RIDE_GLANCE_HOLD_MS; ms += 50) {
      const frame = rideGlanceFrame(ms, from, to, travel);
      expect(frame.view).toEqual(to);
      expect(frame.phase).toBe('held');
      expect(frame.done).toBe(false);
    }
  });

  it('says when it is still on the way out, so the ride waits for the view before it comes in', () => {
    expect(rideGlanceFrame(travel - 1, from, to, travel).phase).toBe('out');
    expect(rideGlanceFrame(travel, from, to, travel).phase).toBe('held');
    expect(rideGlanceFrame(travel + RIDE_GLANCE_HOLD_MS, from, to, travel).phase).toBe('back');
  });

  it('glides in whole pixels, never back on itself, and eases off and in', () => {
    let last = from;
    const steps: number[] = [];
    for (let ms = 0; ms <= travel; ms += 1000 / 60) {
      const { view } = rideGlanceFrame(ms, from, to, travel);
      expect(Number.isInteger(view.x) && Number.isInteger(view.y)).toBe(true);
      expect(view.x).toBeLessThanOrEqual(last.x);
      expect(view.y).toBeLessThanOrEqual(last.y);
      steps.push(Math.hypot(view.x - last.x, view.y - last.y));
      last = view;
    }
    const middle = steps[Math.floor(steps.length / 2)];
    expect(steps[1]).toBeLessThan(middle);
    expect(steps[steps.length - 1]).toBeLessThan(middle);
  });

  it('takes longer the further it goes, never a whip and never a crawl', () => {
    expect(rideGlanceTravelMs(0)).toBe(RIDE_GLANCE_LEAST_TRAVEL_MS);
    expect(rideGlanceTravelMs(400)).toBeLessThan(rideGlanceTravelMs(800));
    expect(rideGlanceTravelMs(10_000)).toBe(RIDE_GLANCE_MOST_TRAVEL_MS);
    // The whole of it, there and back on the far side of the vale, is under three and a half seconds.
    expect(rideGlanceMs(rideGlanceTravelMs(10_000))).toBeLessThan(3_500);
  });

  it("rests where the camera can stand: at the map's own edge it stops short of the ride's middle", () => {
    const view = { width: 400, height: 256 };
    const bounds = { x: 0, y: 0, width: 6144, height: 6144 };
    // WESTWARD ROAD: a bike on the vale's west edge.
    expect(rideGlanceTarget({ x: 8, y: 3000, width: 24, height: 20 }, view, bounds)).toEqual({ x: 200, y: 3010 });
    // In the middle of the map, on the ride.
    expect(rideGlanceTarget({ x: 3000, y: 3000, width: 24, height: 20 }, view, bounds)).toEqual({ x: 3012, y: 3010 });
    // A room smaller than the view is looked at from its middle.
    expect(rideGlanceTarget({ x: 40, y: 40, width: 16, height: 16 }, view, { x: 0, y: 0, width: 160, height: 120 })).toEqual({ x: 80, y: 60 });
  });

  it('goes to a ride on its way the view would move a good way to stand over, in the same place, with motion wanted', () => {
    const view = { width: 400, height: 240 };
    // At a laptop's window the bike stood on the screen's edge, half in the
    // cloud: a quarter of the screen off the middle is a glance.
    const ride = { coming: true, distance: 61, view, samePlace: true, riddenBefore: false, still: false };
    expect(glancesAtTheRide(ride)).toBe(true);
    expect(glancesAtTheRide({ ...ride, distance: 1_000 })).toBe(true);
    // Near the middle already, it is watched coming in where it is.
    expect(glancesAtTheRide({ ...ride, distance: 60 })).toBe(false);
    expect(glancesAtTheRide({ ...ride, distance: 0 })).toBe(false);
    expect(glancesAtTheRide({ ...ride, coming: false })).toBe(false);
    expect(glancesAtTheRide({ ...ride, samePlace: false })).toBe(false);
    expect(glancesAtTheRide({ ...ride, still: true })).toBe(false);
    // Ridden home before, they know what it is, and the green arrow shows the way to it.
    expect(glancesAtTheRide({ ...ride, riddenBefore: true })).toBe(false);
  });
});
