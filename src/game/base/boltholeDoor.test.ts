import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readPng } from '../../../tools/tileset/tileSheet.mjs';
import { KANTO_PIECES, KANTO_SHEET } from '../world/generated/kantoPieces';
import { BASE_TILESET } from './baseTileset';
import { DOOR_PANEL, DOOR_STEP_MS, FRAME_INK, HANDLE_OVER_UPRIGHT, KEY_TURN_DELAY_MS, doorRise } from './boltholeDoor';

describe("THE BOLTHOLE's door opening", () => {
  it('waits for the key, then goes up into its frame in three steps, and comes down the same way', () => {
    expect(doorRise(0, false)).toBe(0);
    expect(doorRise(KEY_TURN_DELAY_MS - 1, false)).toBe(0);
    const rises = [0, 1, 2, 3].map((step) => doorRise(KEY_TURN_DELAY_MS + step * DOOR_STEP_MS, false));
    expect(rises).toEqual([4, 9, 13, 13].map((rise) => Math.min(rise, DOOR_PANEL.height)));
    expect(doorRise(0, true)).toBeLessThan(DOOR_PANEL.height);
    expect(doorRise(DOOR_STEP_MS * 3, true)).toBe(0);
  });

  it('lifts the panel the sheet draws in its doorway, between the frame and above the sill', () => {
    // The doorway is the cell the house is walked into by (`baseTileset.ts`).
    const house = BASE_TILESET.props.bolthole;
    const doorway = house.cells.findIndex((cell) => !cell.solid);
    expect([doorway % house.width, Math.floor(doorway / house.width)]).toEqual([1, 3]);
    const sheet = readPng(join(__dirname, '../../../public', KANTO_SHEET.imagePath)) as { width: number; data: Uint8Array };
    const piece = KANTO_PIECES.houseFlowers;
    const left = (piece.column + 1) * 16;
    const top = (piece.row + 3) * 16;
    const ink = (x: number, y: number): string => {
      const at = ((top + y) * sheet.width + left + x) * 4;
      return Array.from(sheet.data.slice(at, at + 3)).join(',');
    };
    const frame = ink(0, 0);
    expect(frame).toBe([FRAME_INK >> 16, (FRAME_INK >> 8) & 0xff, FRAME_INK & 0xff].join(','));
    const handle = (y: number): boolean => y >= HANDLE_OVER_UPRIGHT.y && y < HANDLE_OVER_UPRIGHT.y + HANDLE_OVER_UPRIGHT.height;
    for (let y = 0; y < DOOR_PANEL.height; y += 1) {
      // The handle reaches over the left upright for two rows, and nowhere else.
      expect(ink(DOOR_PANEL.x - 1, y) === frame, `left upright, row ${y}`).toBe(!handle(y));
      expect(ink(DOOR_PANEL.x + DOOR_PANEL.width, y), `right upright, row ${y}`).toBe(frame);
    }
    for (let x = 0; x < 16; x += 1) {
      expect(ink(x, DOOR_PANEL.y + DOOR_PANEL.height), `sill, column ${x}`).toBe(frame);
    }
    expect(ink(DOOR_PANEL.x + 6, DOOR_PANEL.y + 6)).not.toBe(frame);
  });
});
