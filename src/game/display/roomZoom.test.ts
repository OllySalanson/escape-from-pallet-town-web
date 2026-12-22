import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from '../worldMap';
import { roomZoom } from './roomZoom';

const tiles = (width: number, height: number) => ({ width: width * TILE_SIZE, height: height * TILE_SIZE });
/** The game's screen on a 1280x720 laptop, a browser window on one, a phone held upright and a phone on its side (`stage.ts`). */
const LAPTOP = { width: 400, height: 240 };
const BROWSER = { width: 400, height: 256 };
const PHONE = { width: 360, height: 464 };
const SIDEWAYS = { width: 332, height: 256 };

describe('how many times over a room is drawn', () => {
  it('draws the vale’s cottages, shops and sheds twice over, on every window', () => {
    for (const screen of [LAPTOP, BROWSER, PHONE, SIDEWAYS]) {
      for (const room of [tiles(9, 7), tiles(11, 8), tiles(12, 8), tiles(12, 9)]) {
        expect(roomZoom(room, screen)).toBe(2);
      }
    }
  });

  it('shows whoever is across the room from the door, or leaves the room as it was', () => {
    // A room ten tall has its far row, and its keeper, off a laptop's screen from the mat.
    expect(roomZoom(tiles(9, 10), LAPTOP)).toBe(1);
    expect(roomZoom(tiles(9, 10), BROWSER)).toBe(1);
    expect(roomZoom(tiles(9, 10), PHONE)).toBe(2);
  });

  it('leaves a cave, a hall and a room too tall for the window as they were', () => {
    for (const room of [tiles(13, 12), tiles(17, 19), tiles(24, 16), tiles(60, 56)]) {
      expect(roomZoom(room, LAPTOP)).toBe(1);
    }
    expect(roomZoom(tiles(24, 16), PHONE)).toBe(1);
  });
});
