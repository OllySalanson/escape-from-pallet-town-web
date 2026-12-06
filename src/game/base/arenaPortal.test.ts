import { describe, expect, it } from 'vitest';
import { acrossOval } from './arenaHall';
import {
  panelCoverOf,
  AIM_HOP_MS,
  PORTAL_CLOSE_MS,
  PORTAL_FOOT_ROOM,
  PORTAL_OPEN_MS,
  aimHopAt,
  cutPortalFloor,
  paintPortalRing,
  portalDiveScales,
  portalFloorSquare,
  portalHopAt,
  portalOpenPose,
  portalPlace,
  portalPointOfFloor,
  portalShapeFor,
  portalStance,
  closeZooms,
  replaySquare,
  squareBetween,
} from './arenaPortal';

const alphaAt = (picture: { width: number; data: Uint8ClampedArray }, x: number, y: number): number => picture.data[(y * picture.width + x) * 4 + 3];

describe('the portal: the pit seen whole', () => {
  it('fits the room the card leaves, the player stood under it, and refuses a room too small to read', () => {
    // A 400x240 screen with the card down its right.
    const region = { left: 0, top: 0, width: 253, height: 240 };
    const shape = portalShapeFor(region)!;
    const place = portalPlace(shape, region);
    expect(shape.width).toBeLessThanOrEqual(region.width);
    expect(place.x).toBeGreaterThanOrEqual(region.left);
    expect(place.x + shape.width).toBeLessThanOrEqual(region.left + region.width);
    expect(place.y).toBeGreaterThanOrEqual(region.top);
    expect(place.y + shape.height + PORTAL_FOOT_ROOM).toBeLessThanOrEqual(region.top + region.height);
    // Big enough that the map in it is worth looking at.
    expect(shape.hole.rx * 2).toBeGreaterThan(150);
    expect(portalShapeFor({ left: 0, top: 0, width: 400, height: 90 })).toBeNull();
    // Whole pixels, and its middle on one.
    expect(Number.isInteger(place.x) && Number.isInteger(place.y) && shape.width % 2 === 0).toBe(true);
  });

  it('shows the whole map in its hole, with cloud round it', () => {
    const shape = portalShapeFor({ left: 0, top: 0, width: 253, height: 240 })!;
    const square = portalFloorSquare(1024, 384);
    expect(square.width).toBeGreaterThan(384);
    expect(square.left + square.width / 2).toBe(512);
    // The map's middle is the hole's middle, and every edge of the map is inside the hole.
    const middle = portalPointOfFloor({ x: 512, y: 512 }, square, shape);
    expect(Math.abs(middle.x - shape.hole.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(middle.y - shape.hole.y)).toBeLessThanOrEqual(1);
    for (const [x, y] of [[320, 512], [703, 512], [512, 320], [512, 703]]) {
      const at = portalPointOfFloor({ x, y }, square, shape);
      expect(acrossOval(shape.hole, at.x, at.y)).toBeLessThan(1);
    }
  });

  it('paints a ring with the hole open, and a floor only in the hole', () => {
    const shape = portalShapeFor({ left: 0, top: 0, width: 200, height: 200 })!;
    const ring = paintPortalRing(shape);
    expect(alphaAt(ring, Math.round(shape.hole.x), Math.round(shape.hole.y))).toBe(0);
    expect(alphaAt(ring, Math.round(shape.rim.x), Math.round(shape.rim.y - shape.rim.ry + 1))).toBe(255);
    expect(alphaAt(ring, 0, 0)).toBe(0);
    const size = { width: Math.round(shape.hole.rx * 2), height: Math.round(shape.hole.ry * 2) };
    const condensed = { ...size, data: new Uint8ClampedArray(size.width * size.height * 4).fill(200) };
    const floor = cutPortalFloor(condensed, shape);
    expect(alphaAt(floor, Math.round(shape.hole.x), Math.round(shape.hole.y))).toBe(255);
    expect(alphaAt(floor, Math.round(shape.rim.x), Math.round(shape.rim.y - shape.rim.ry + 1))).toBe(0);
  });

  it('stands the player on the edge nearest where they stand round the pit', () => {
    const shape = portalShapeFor({ left: 0, top: 0, width: 253, height: 240 })!;
    const pit = { x: 568, y: 528 };
    const south = portalStance(shape, pit, { x: 568, y: 900 });
    expect(south.y).toBeGreaterThan(shape.rim.y + shape.rim.ry - 1);
    expect(Math.abs(south.x - shape.rim.x)).toBeLessThanOrEqual(1);
    const west = portalStance(shape, pit, { x: 200, y: 528 });
    expect(west.x).toBeLessThan(shape.rim.x - shape.rim.rx + 1);
  });
});

describe('the portal in motion', () => {
  it('draws back from the rail to the whole portal, and back again quicker', () => {
    expect(portalOpenPose(0).drawn).toBe(0);
    expect(portalOpenPose(0).shown).toBe(0);
    expect(portalOpenPose(PORTAL_OPEN_MS).drawn).toBe(1);
    expect(portalOpenPose(PORTAL_OPEN_MS).shown).toBe(1);
    let last = -1;
    for (let ms = 0; ms <= PORTAL_OPEN_MS; ms += 16) {
      const { drawn } = portalOpenPose(ms);
      expect(drawn).toBeGreaterThanOrEqual(last);
      last = drawn;
    }
    // It shows over the pit before it has gone far, so the two are never seen apart.
    expect(portalOpenPose(PORTAL_OPEN_MS * 0.35).shown).toBe(1);
    expect(portalOpenPose(PORTAL_CLOSE_MS, true).shown).toBe(0);
    // Going back, it is still mostly there a third of the way, lying back over the pit.
    expect(portalOpenPose(PORTAL_CLOSE_MS * 0.3, true).shown).toBeGreaterThan(0.6);
    expect(portalOpenPose(PORTAL_CLOSE_MS, true).drawn).toBe(0);
    expect(PORTAL_CLOSE_MS).toBeLessThan(PORTAL_OPEN_MS);
  });

  it('hops the look mark from one way in to the next, up and over', () => {
    const from = { x: 10, y: 50 };
    const to = { x: 90, y: 50 };
    expect(aimHopAt(0, from, to)).toEqual(from);
    expect(aimHopAt(AIM_HOP_MS, from, to)).toEqual(to);
    expect(aimHopAt(AIM_HOP_MS / 2, from, to).y).toBeLessThan(50);
  });

  it('hops the player off the edge towards the middle', () => {
    const stance = { x: 100, y: 200 };
    const middle = { x: 100, y: 100 };
    expect(portalHopAt(0, stance, middle)).toEqual({ x: 0, y: 0 });
    expect(portalHopAt(1, stance, middle).y).toBeLessThan(0);
    expect(portalHopAt(0.5, stance, middle).y).toBeLessThan(portalHopAt(1, stance, middle).y);
  });

  it('keeps the hole full of map going down, and never draws it past three times over', () => {
    expect(portalDiveScales(1)).toEqual({ ring: 1, floor: 1 });
    expect(portalDiveScales(2).floor).toBe(portalDiveScales(2).ring);
    expect(portalDiveScales(6)).toEqual({ ring: 3, floor: 3 });
    // At its most the hole of the biggest portal is wider than the screen's diagonal.
    const shape = portalShapeFor({ left: 0, top: 0, width: 253, height: 240 })!;
    expect(shape.hole.ry * 2 * portalDiveScales(6).floor).toBeGreaterThan(Math.hypot(400, 256));
  });
});

/**
 * Home from a raid, the portal goes down to where it walked and plays it back
 * (the first-hour plan's "the pit replays the raid from above"): close enough
 * to read a first raid's few dozen steps, at a whole magnification of the
 * floor's own pixels so nothing is smeared, and back to the whole map after.
 */
describe('the portal going down to a raid played back', () => {
  const hole = { width: 300, height: 240 };
  const whole = portalFloorSquare(1024, 384);
  const map = { left: 320, top: 320, width: 384, height: 384 };
  // The vale's: four pixels a tile, and two.
  const zooms = [4, 2];

  it('goes as close as holds the walk and the room round it, at a whole magnification', () => {
    const square = replaySquare({ left: 400, top: 500, width: 20, height: 10 }, hole, whole, map, zooms);
    expect(hole.width / square.width).toBe(4);
    expect(hole.height / square.height).toBe(4);
    // Centred on the walk, on whole floor pixels.
    expect(Math.abs(square.left + square.width / 2 - 410)).toBeLessThanOrEqual(1);
    expect(Math.abs(square.top + square.height / 2 - 505)).toBeLessThanOrEqual(1);
    expect(Number.isInteger(square.left) && Number.isInteger(square.top)).toBe(true);
    // A longer walk is shown less close, still whole.
    const longer = replaySquare({ left: 340, top: 400, width: 120, height: 60 }, hole, whole, map, zooms);
    expect(hole.width / longer.width).toBe(2);
    // Never at a closeness the place cannot be drawn at: one that would hold it at three stops at two.
    const between = replaySquare({ left: 400, top: 450, width: 60, height: 40 }, hole, whole, map, zooms);
    expect(hole.width / between.width).toBe(2);
  });

  it('stops only where the place can be drawn close: four and two on the vale, two on a map twice as big a tile', () => {
    expect(closeZooms(1)).toEqual([4, 2]);
    expect(closeZooms(2)).toEqual([2]);
    expect(closeZooms(3)).toEqual([]);
  });

  it('stays on the map by its edge, and stays whole where it could come no closer', () => {
    const edge = replaySquare({ left: 320, top: 698, width: 6, height: 6 }, hole, whole, map, zooms);
    expect(edge.left).toBe(320);
    expect(edge.top + edge.height).toBeLessThanOrEqual(704);
    expect(replaySquare({ left: 330, top: 330, width: 360, height: 300 }, hole, whole, map, zooms)).toBe(whole);
    expect(replaySquare({ left: 400, top: 500, width: 20, height: 10 }, hole, whole, map, [])).toBe(whole);
  });

  it('gets there evenly, eased at both ends, and is exactly there at the end', () => {
    const to = replaySquare({ left: 400, top: 500, width: 20, height: 10 }, hole, whole, map, zooms);
    expect(squareBetween(whole, to, 0)).toEqual(whole);
    expect(squareBetween(whole, to, 1)).toBe(to);
    const half = squareBetween(whole, to, 0.5);
    // Half way in the share it grows by, not in pixels.
    expect(half.width).toBeCloseTo(Math.sqrt(whole.width * to.width), 5);
    const early = squareBetween(whole, to, 0.1);
    const later = squareBetween(whole, to, 0.2);
    expect(whole.width - early.width).toBeLessThan(early.width - later.width);
  });
});

describe("the portal over the rim's card at the foot of a phone", () => {
  // The card at the foot was read off where it stood, and on a phone - whose
  // menus sit a few pixels inside the game's edge - it was taken for one down
  // the right: the portal had ten pixels of room and never opened.
  it('covers from the foot for the card along it, however far inside the game the menus sit', () => {
    // The phone of the hunt: the game 400 by 480 at one CSS pixel each, its
    // canvas at 6,60; the menus' layer at 16, the card's top at 344.
    const canvas = { right: 406, bottom: 540 };
    const card = { left: 16, top: 344 };
    expect(panelCoverOf(true, card, canvas, 1)).toEqual({ right: 0, bottom: 196 });
    // Down the right, it covers from its left edge in.
    expect(panelCoverOf(false, { left: 178, top: 60 }, canvas, 1)).toEqual({ right: 228, bottom: 0 });
  });

  it('has room for the portal above that card', () => {
    expect(portalShapeFor({ left: 0, top: 0, width: 400, height: 480 - 196 })).not.toBeNull();
  });
});
