import { describe, expect, it } from 'vitest';
import { HOP_MS, JUMP_MS, TURN_BACK_MS } from './arenaDive';
import {
  GOES_IN_AGAIN_MS,
  GOES_IN_MS,
  LISTENS_AFTER_MS,
  MASHED_WITHIN_MS,
  SKIES,
  edgeRows,
  fallenAt,
  goesInMs,
  hangRibbon,
  hopsUpFrom,
  leapsOut,
  onTheScreen,
  paintTheVale,
  placesBeside,
  pressJumps,
  shipAhead,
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
/** A tile of the vale on the pit's floor, as `ArenaView.floorPixelOf` has it: a pixel a tile, in the middle of 1024. */
const onTheFloor = (tile: { readonly x: number; readonly y: number }): { x: number; y: number } => ({ x: 320 + tile.x, y: 320 + tile.y });
/** The four corners of the vale and its middle. */
const PLACES = [{ x: 8, y: 8 }, { x: 375, y: 8 }, { x: 8, y: 375 }, { x: 375, y: 375 }, { x: 192, y: 192 }];

describe('the vale over the shoulder', () => {
  it('stands the way in chosen in the middle, above the team, wherever on the map it is', () => {
    for (const screen of SCREENS) {
      for (const tile of PLACES) {
        const at = onTheFloor(tile);
        const seen = onTheScreen(shoulderCamera(at, 1, 0, screen), at);
        expect(seen).not.toBeNull();
        expect(seen!.x).toBeCloseTo(screen.width / 2, 5);
        expect(seen!.y).toBeCloseTo(screen.height * 0.37, 5);
      }
    }
  });

  it('keeps it there all the while the view comes up', () => {
    const at = onTheFloor({ x: 96, y: 161 });
    for (let risen = 0; risen <= 1; risen += 0.1) {
      const seen = onTheScreen(shoulderCamera(at, risen, 0, SCREENS[0]), at);
      expect(seen!.y).toBeCloseTo(SCREENS[0].height * 0.37, 5);
    }
  });

  it('has what is north farther off and higher up the screen', () => {
    const at = onTheFloor({ x: 192, y: 192 });
    const camera = shoulderCamera(at, 1, 0, SCREENS[0]);
    const north = onTheScreen(camera, { x: at.x, y: at.y - 60 })!;
    const south = onTheScreen(camera, { x: at.x, y: at.y + 20 })!;
    expect(north.away).toBeGreaterThan(south.away);
    expect(north.y).toBeLessThan(south.y);
    expect(north.y).toBeGreaterThan(camera.horizon);
  });

  it('knows what is behind it, and which way to turn for it', () => {
    const at = onTheFloor({ x: 192, y: 192 });
    const camera = shoulderCamera(at, 1, 0, SCREENS[0]);
    expect(onTheScreen(camera, { x: at.x, y: at.y + 900 })).toBeNull();
    expect(sideOf(camera, { x: at.x - 40, y: at.y + 900 })).toBe(-1);
    expect(sideOf(camera, { x: at.x + 40, y: at.y + 900 })).toBe(1);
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
    const camera = shoulderCamera(onTheFloor({ x: 0, y: 0 }), 1, 0, size);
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
  it('is no jump until JUMP has been there a moment', () => {
    expect(pressJumps(-1, 5000)).toBe(false);
    expect(pressJumps(LISTENS_AFTER_MS - 1, 5000)).toBe(false);
    expect(pressJumps(LISTENS_AFTER_MS, 5000)).toBe(true);
  });

  it('is never one of a mash, however long it goes on, and a rest then a press is', () => {
    for (let ready = 0; ready < 5000; ready += 180) {
      expect(pressJumps(ready, 180)).toBe(false);
    }
    expect(pressJumps(5000, MASHED_WITHIN_MS)).toBe(true);
  });
});

describe('what can be changed before a jump', () => {
  it('is the way in, and what the raid is for and its sky only where there is something else to pick', () => {
    expect(edgeRows(1, 1)).toEqual(['place']);
    expect(edgeRows(3, 1)).toEqual(['place', 'goal']);
    expect(edgeRows(1, 3)).toEqual(['place', 'sky']);
    expect(edgeRows(2, 2)).toEqual(['place', 'goal', 'sky']);
  });
});

describe('the team on its way up and over', () => {
  it('hops up from under the sill and stands on it, one after another', () => {
    expect(hopsUpFrom(0, 0)).toEqual({ below: 80, done: false });
    expect(hopsUpFrom(200, 3).below).toBeGreaterThan(hopsUpFrom(200, 0).below);
    expect(hopsUpFrom(5000, 6)).toEqual({ below: 0, done: true });
  });

  it('waits for the jump to wind up, and everybody is over well before the raid begins', () => {
    expect(leapsOut(TURN_BACK_MS, 0)).toEqual({ share: 0, rise: 0 });
    expect(leapsOut(TURN_BACK_MS + HOP_MS, 0).share).toBe(1);
    expect(leapsOut(TURN_BACK_MS + HOP_MS, 5).share).toBeLessThan(1);
    expect(leapsOut(TURN_BACK_MS + HOP_MS * 2, 6).share).toBe(1);
  });

  it('comes down on the vale only once the player has left the sill', () => {
    expect(fallenAt(TURN_BACK_MS)).toBe(0);
    expect(fallenAt(JUMP_MS)).toBe(1);
  });

  it('is quicker to look at for somebody who has jumped a few times', () => {
    expect(goesInMs(0)).toBe(GOES_IN_MS);
    expect(goesInMs(3)).toBe(GOES_IN_AGAIN_MS);
    expect(GOES_IN_AGAIN_MS).toBeLessThan(GOES_IN_MS);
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

describe("TEAM PLANET's ship, out ahead", () => {
  // The far ship is 40 across its ring with a small thing at each end, and 20 tall (`planetHeist.ts` `PLANET_SHIP`).
  const half = { x: 24, y: 12 };

  it('hangs whole on the screen, under the name of the way in, over its light and clear of its beam', () => {
    for (const screen of SCREENS) {
      const { x, y, seen } = shipAhead(1, 0, screen);
      expect(seen).toBe(1);
      expect(x - half.x).toBeGreaterThan(screen.width / 2 + 4);
      expect(x + half.x).toBeLessThan(screen.width);
      expect(y - half.y).toBeGreaterThan(24);
      expect(y + half.y).toBeLessThan(screen.height * 0.37 + half.y);
    }
  });

  it('goes down into the cloud ahead of them as they jump, and is gone before they are', () => {
    const falls = [0, 0.2, 0.4, 0.6, 0.8, 1].map((fallen) => shipAhead(1, fallen, SCREENS[0]));
    falls.slice(1).forEach((at, index) => {
      expect(at.y).toBeGreaterThan(falls[index].y);
      expect(at.seen).toBeLessThanOrEqual(falls[index].seen);
    });
    expect(falls[1].seen).toBe(1);
    expect(falls[4].seen).toBe(0);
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

  it('covers no light a raid can land by, where there is a seat that does not', () => {
    // THE SHIP'S BELL stood over the light of THE HERON HIDE, the way in just chosen (22 Dec 2026).
    const light = (x: number, y: number) => ({ x: x - 5, y: y - 5, width: 11, height: 11 });
    const chosen = light(150, 62);
    const seat = hangRibbon({ x: 144, y: 67 }, 1, size, screen, [plate, cap], 120, [chosen]);
    expect(lies(seat, chosen)).toBe(false);
    expect(lies(seat, cap)).toBe(false);
    // Lights either side of it on every seat: the one chosen is the one it must not stand on.
    const crowd = Array.from({ length: 30 }, (_, index) => light(10 * index, 90));
    expect(lies(hangRibbon({ x: 144, y: 67 }, 1, size, screen, [plate, cap], 120, [...crowd, chosen]), chosen)).toBe(false);
  });

  it('hangs clear of the bag of what the last raid lost, which a mission can be out for what is in', () => {
    const chosen = { x: 128 - 5, y: 67 - 5, width: 11, height: 11 };
    const bag = { x: 144 - 8, y: 67 - 16, width: 16, height: 16 };
    const seat = hangRibbon({ x: 144, y: 67 }, 1, size, screen, [plate, cap], 120, [bag, chosen]);
    expect(lies(seat, bag)).toBe(false);
    expect(lies(seat, chosen)).toBe(false);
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
