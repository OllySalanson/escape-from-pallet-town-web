import { describe, expect, it } from 'vitest';
import { computeTouchLayout } from '../display/touchLayout';
import { CANOPY_BAND, CAPTION_BAND, FIGURE_BAND } from '../world/depths';
import { WASH_DEPTH } from './harbourNight';
import { drawnByTheScreen, screenRectOnWorld, viewCorner, worldRectOnScreen } from '../display/screenCamera';
import { ROOM_MARGIN, WIDE_ROOM_MARGIN, harbourZoom, placeSpan, roomDown, UPRIGHT_ZOOM } from './harbourZoom';
import { TILE_SIZE } from '../worldMap';

const ROOM = { hall: false, room: { width: 15 * TILE_SIZE, height: 9 * TILE_SIZE } };
const LAB = { hall: false, room: { width: 13 * TILE_SIZE, height: 12 * TILE_SIZE } };
const YARD = { hall: false, room: null };
const HALL = { hall: true, room: { width: 71 * TILE_SIZE, height: 74 * TILE_SIZE } };
const PHONE = { width: 360, height: 464 };
const LAPTOP = { width: 400, height: 240 };

describe('the harbour on a phone held upright', () => {
  it('is drawn twice over in a window taller than wide, rooms and yard alike, but never the hall', () => {
    for (const [width, height] of [
      [390, 844],
      [412, 915],
      [360, 740],
      [375, 667],
    ] as const) {
      for (const place of [ROOM, LAB, YARD]) {
        expect(harbourZoom({ width, height }, place, PHONE)).toBe(UPRIGHT_ZOOM);
      }
      expect(harbourZoom({ width, height }, HALL, PHONE)).toBe(1);
    }
  });

  it('asks the window, not the game screen: an SE held upright has a screen wider than tall over its pad', () => {
    const se = { width: 375, height: 667 };
    const { stage } = computeTouchLayout(se.width, se.height, 2, { top: 0, right: 0, bottom: 0, left: 0 });
    expect(stage.width).toBeGreaterThan(stage.height);
    expect(harbourZoom(se, YARD, stage)).toBe(UPRIGHT_ZOOM);
  });

  it('draws the yard as it always was on a wide window, and a room by its own size', () => {
    for (const [width, height] of [[1280, 720], [1366, 768], [800, 600]] as const) {
      expect(harbourZoom({ width, height }, YARD, LAPTOP)).toBe(1);
      expect(harbourZoom({ width, height }, HALL, LAPTOP)).toBe(1);
      expect(harbourZoom({ width, height }, ROOM, LAPTOP)).toBe(2);
      // OAK'S LAB, twelve tiles tall, would have a third of it off the screen.
      expect(harbourZoom({ width, height }, LAB, LAPTOP)).toBe(1);
    }
  });

  it("draws what is fixed over the world at the screen's size, and leaves the night's wash under the captions to the world", () => {
    // The hint and a dialogue box: fixed, over the world.
    expect(drawnByTheScreen({ scrollFactorX: 0, scrollFactorY: 0, depth: CANOPY_BAND + 0.2 })).toBe(true);
    expect(drawnByTheScreen({ scrollFactorX: 0, scrollFactorY: 0, depth: 1000 })).toBe(true);
    // The night's wash: fixed, but under the captions and the figures.
    expect(WASH_DEPTH).toBeLessThan(CAPTION_BAND);
    expect(drawnByTheScreen({ scrollFactorX: 0, scrollFactorY: 0, depth: WASH_DEPTH })).toBe(false);
    // A figure, a caption, and anything with no scroll factor of its own.
    expect(drawnByTheScreen({ scrollFactorX: 1, scrollFactorY: 1, depth: FIGURE_BAND })).toBe(false);
    expect(drawnByTheScreen({ scrollFactorX: 1, scrollFactorY: 1, depth: CAPTION_BAND })).toBe(false);
    expect(drawnByTheScreen({})).toBe(false);
  });

  it('turns the screen into the world and back, whatever the zoom', () => {
    const view = { left: 40, top: 16 };
    const box = { x: 8, y: 300, width: 224, height: 48 };
    expect(screenRectOnWorld(box, view, 1)).toEqual({ x: 48, y: 316, width: 224, height: 48 });
    const onWorld = screenRectOnWorld(box, view, 2);
    expect(onWorld).toEqual({ x: 44, y: 166, width: 112, height: 24 });
    expect(worldRectOnScreen(onWorld, view, 2)).toEqual(box);
    expect(worldRectOnScreen({ x: 56, y: 32, width: 16, height: 16 }, view, 2)).toEqual({ x: 32, y: 32, width: 32, height: 32 });
    // A camera drawing twice over is scrolled about its middle, not its corner.
    expect(viewCorner({ scrollX: 40, scrollY: 16, width: 400, height: 240, zoom: 1 })).toEqual({ left: 40, top: 16 });
    expect(viewCorner({ scrollX: 40, scrollY: 16, width: 400, height: 240, zoom: 2 })).toEqual({ left: 140, top: 76 });
  });
});

describe("a room's camera on a phone held upright", () => {
  // Amira's phone, usability test, 15 Dec 2026: upstairs in THE BOLTHOLE, at
  // the stairs on the room's last column, she was drawn against the screen's
  // edge, the camera held to the wall beside her.
  it('follows a room bigger than the view two tiles out past its sides, so a player at its wall is never at the edge', () => {
    // A 412-wide phone's screen is 360 game pixels: 180 of the world at 2x.
    const view = 360 / UPRIGHT_ZOOM;
    for (const tiles of [14, 15]) {
      const room = tiles * TILE_SIZE;
      const span = placeSpan(room, view, ROOM_MARGIN.across);
      // Stood on the last column, the camera as far over as it goes.
      const furthest = span.start + span.length - view;
      expect(furthest + view - room).toBe(ROOM_MARGIN.across);
      // And on the first, as far the other way.
      expect(0 - span.start).toBe(ROOM_MARGIN.across);
    }
    expect(ROOM_MARGIN.across).toBe(2 * TILE_SIZE);
  });

  it('stands a room that fits still in the middle from side to side, and holds the yard to its own drawn edges', () => {
    expect(placeSpan(9 * TILE_SIZE, 232, ROOM_MARGIN.across)).toEqual({ start: -44, length: 232 });
    expect(placeSpan(100 * TILE_SIZE, 180, 0)).toEqual({ start: 0, length: 100 * TILE_SIZE });
  });

  // Round 4's two new players on phones, 22 Dec 2026: "Rooms still have black bars above and below on both phones."
  it('has its back wall along the top of the screen in every window, and what it does not fill below it', () => {
    // THE BOLTHOLE, nine tiles tall, on a tall phone, a small one and a laptop; OAK'S LAB, twelve, on the same.
    for (const [tall, view, margin, length] of [[9, 232, ROOM_MARGIN.down, 232], [9, 141, ROOM_MARGIN.down, 160], [9, 120, WIDE_ROOM_MARGIN.down, 144], [12, 232, ROOM_MARGIN.down, 232], [12, 141, ROOM_MARGIN.down, 208]] as const) {
      expect(roomDown(tall * TILE_SIZE, view, margin)).toEqual({ start: 0, length });
    }
  });

  it("keeps whoever is behind the counter on a small phone's screen as the player comes in on the mat", () => {
    // JOY's counter is on the room's third row. The camera is as far down as it goes.
    const { start, length } = roomDown(9 * TILE_SIZE, 141, ROOM_MARGIN.down);
    expect(start + length - 141).toBeLessThan(2 * TILE_SIZE);
  });
});
