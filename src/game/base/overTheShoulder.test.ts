import { describe, expect, it } from 'vitest';
import {
  LISTENS_AFTER_MS,
  MASHED_WITHIN_MS,
  SKIES,
  hangRibbon,
  onTheFloor,
  onTheScreen,
  paintTheVale,
  placesBeside,
  pressJumps,
  shoulderCamera,
  sideOf,
  swungTo,
  SWINGS_MS,
} from './overTheShoulder';

const SCREENS = [
  { width: 300, height: 180 },
  { width: 300, height: 226 },
  { width: 300, height: 360 },
];
const VALE = { width: 384, height: 384 };
/** The four corners of the vale and its middle. */
const PLACES = [{ x: 8, y: 8 }, { x: 375, y: 8 }, { x: 8, y: 375 }, { x: 375, y: 375 }, { x: 192, y: 192 }];

describe('the vale over the shoulder', () => {
  it('stands the way in chosen in the middle, above the team, wherever on the map it is', () => {
    for (const screen of SCREENS) {
      for (const tile of PLACES) {
        const at = onTheFloor(tile, VALE);
        const seen = onTheScreen(shoulderCamera(at, 1, 0, screen), at);
        expect(seen).not.toBeNull();
        expect(seen!.x).toBeCloseTo(screen.width / 2, 5);
        expect(seen!.y).toBeCloseTo(screen.height * 0.37, 5);
      }
    }
  });

  it('keeps it there all the while the view comes up', () => {
    const at = onTheFloor({ x: 96, y: 161 }, VALE);
    for (let risen = 0; risen <= 1; risen += 0.1) {
      const seen = onTheScreen(shoulderCamera(at, risen, 0, SCREENS[0]), at);
      expect(seen!.y).toBeCloseTo(SCREENS[0].height * 0.37, 5);
    }
  });

  it('has what is north farther off and higher up the screen', () => {
    const at = onTheFloor({ x: 192, y: 192 }, VALE);
    const camera = shoulderCamera(at, 1, 0, SCREENS[0]);
    const north = onTheScreen(camera, { x: at.x, y: at.y - 60 })!;
    const south = onTheScreen(camera, { x: at.x, y: at.y + 20 })!;
    expect(north.away).toBeGreaterThan(south.away);
    expect(north.y).toBeLessThan(south.y);
    expect(north.y).toBeGreaterThan(camera.horizon);
  });

  it('knows what is behind it, and which way to turn for it', () => {
    const at = onTheFloor({ x: 192, y: 192 }, VALE);
    const camera = shoulderCamera(at, 1, 0, SCREENS[0]);
    expect(onTheScreen(camera, { x: at.x, y: at.y + 300 })).toBeNull();
    expect(sideOf(camera, { x: at.x - 40, y: at.y + 300 })).toBe(-1);
    expect(sideOf(camera, { x: at.x + 40, y: at.y + 300 })).toBe(1);
  });

  it('swings from one way in to the next and stops on it', () => {
    const from = { x: 10, y: 20 };
    const to = { x: 200, y: 90 };
    expect(swungTo(from, to, 0)).toEqual(from);
    expect(swungTo(from, to, SWINGS_MS)).toEqual(to);
    expect(swungTo(from, to, SWINGS_MS * 3)).toEqual(to);
  });

  it('paints every pixel of the screen, sky over ground', () => {
    const size = { width: 60, height: 36 };
    const floor = { width: 1024, height: 1024, data: new Uint8ClampedArray(1024 * 1024 * 4).fill(90) };
    const into = new Uint8ClampedArray(size.width * size.height * 4);
    const camera = shoulderCamera(onTheFloor({ x: 0, y: 0 }, VALE), 1, 0, size);
    paintTheVale(into, size, floor, camera, 'day');
    for (let at = 3; at < into.length; at += 4) {
      expect(into[at]).toBe(255);
    }
    // The foot of the screen is near ground with no haze on it: the floor's own ink.
    expect(into[into.length - 4]).toBe(90);
    paintTheVale(into, size, floor, camera, 'night');
    expect(into[into.length - 4]).toBe(Math.round(90 * SKIES.night.light));
  });
});

describe('a press on JUMP', () => {
  it('is no jump until the view has been up a moment', () => {
    expect(pressJumps(LISTENS_AFTER_MS - 1, Number.NEGATIVE_INFINITY)).toBe(false);
    expect(pressJumps(LISTENS_AFTER_MS, Number.NEGATIVE_INFINITY)).toBe(true);
  });

  it('is never one of a mash, however long it goes on, and a rest then a press is', () => {
    let last = Number.NEGATIVE_INFINITY;
    for (let now = 0; now < 5000; now += 180) {
      expect(pressJumps(now, last)).toBe(false);
      last = now;
    }
    expect(pressJumps(last + MASHED_WITHIN_MS, last)).toBe(true);
  });
});

describe('who stands beside the player', () => {
  it('has the partner on the left and goes out from the middle a side at a time', () => {
    expect(placesBeside(1)).toEqual([-52]);
    expect(placesBeside(4)).toEqual([-52, 52, -96, 96]);
  });

  it('has room for a whole team', () => {
    const six = placesBeside(6);
    expect(new Set(six).size).toBe(6);
    expect(Math.max(...six.map(Math.abs))).toBeLessThan(150);
  });
});

describe("Oak's ribbon", () => {
  const screen = SCREENS[0];
  const size = { width: 90, height: 14 };
  const plate = { x: 90, y: 0, width: 120, height: 24 };
  const cap = { x: 125, y: 80, width: 50, height: 100 };
  const lies = (seat: { x: number; y: number }, rect: typeof plate): boolean =>
    seat.x < rect.x + rect.width && seat.x + size.width > rect.x && seat.y < rect.y + rect.height && seat.y + size.height > rect.y;

  it('hangs clear of the plate and of whoever is on the cap, wherever its place is', () => {
    for (let x = 8; x < screen.width - 8; x += 7) {
      for (let y = 32; y < 118; y += 5) {
        const seat = hangRibbon({ x, y }, 1, size, screen, [plate, cap], 120);
        expect(lies(seat, plate), `${x},${y}`).toBe(false);
        expect(lies(seat, cap), `${x},${y}`).toBe(false);
        expect(seat.x).toBeGreaterThanOrEqual(6);
        expect(seat.x + size.width).toBeLessThanOrEqual(screen.width - 6);
        expect(seat.pin).toEqual({ x, y });
      }
    }
  });

  it('stands at the edge to turn to for a place off the screen', () => {
    const left = hangRibbon(null, -1, size, screen, [plate, cap], 120);
    expect(left).toMatchObject({ pin: null, turn: -1 });
    expect(left.x).toBeLessThan(30);
    const right = hangRibbon({ x: 900, y: 60 }, 1, size, screen, [plate, cap], 120);
    expect(right).toMatchObject({ pin: null, turn: 1 });
    expect(right.x + size.width).toBeGreaterThan(screen.width - 30);
  });
});
