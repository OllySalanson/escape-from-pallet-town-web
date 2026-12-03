import { describe, expect, it } from 'vitest';
import { readPng } from '../../../tools/tileset/tileSheet.mjs';
import {
  WIRELESS_DIAL,
  WIRELESS_HEIGHT,
  WIRELESS_KEYS_SHOWN,
  WIRELESS_WIDTH,
  WIRELESS_WINDOW,
  paintWirelessMoving,
  paintWirelessStill,
  wirelessKeyBox,
  wirelessPinAt,
  wirelessPinReach,
  type WirelessPaint,
} from './oakWirelessArt';

/**
 * Oak's wireless as it is painted (`oakWirelessArt.ts`): the shipped sheet is
 * what the script draws, and everything that moves lands on whole pixels
 * inside the picture.
 */

const sheet = readPng(new URL('../../../public/assets/oak-wireless.png', import.meta.url).pathname) as {
  width: number;
  height: number;
  data: Uint8Array;
};

/** A paint that records where it was asked to paint, and fails a fraction of a pixel. */
function recorder(): { readonly paint: WirelessPaint; readonly cells: Map<number, number>; readonly faults: string[] } {
  const cells = new Map<number, number>();
  const faults: string[] = [];
  const paint: WirelessPaint = (x, y, colour, width = 1, height = 1) => {
    if (![x, y, width, height].every(Number.isInteger)) {
      faults.push(`a fraction of a pixel at ${x},${y} ${width}x${height}`);
    }
    for (let row = y; row < y + height; row += 1) {
      for (let column = x; column < x + width; column += 1) {
        if (column < 0 || column >= WIRELESS_WIDTH || row < 0 || row >= WIRELESS_HEIGHT) {
          faults.push(`off the picture at ${column},${row}`);
        } else {
          cells.set(row * WIRELESS_WIDTH + column, colour);
        }
      }
    }
  };
  return { paint, cells, faults };
}

describe("Oak's wireless, painted", () => {
  it('ships the sheet its script draws: the plain aerial, then the mast', () => {
    expect([sheet.width, sheet.height]).toEqual([WIRELESS_WIDTH, WIRELESS_HEIGHT * 2]);
    const wrong: string[] = [];
    [false, true].forEach((mast, frame) => {
      const { paint, cells, faults } = recorder();
      paintWirelessStill(paint, mast);
      expect(faults.slice(0, 5)).toEqual([]);
      for (let at = 0; at < WIRELESS_WIDTH * WIRELESS_HEIGHT; at += 1) {
        const byte = (frame * WIRELESS_WIDTH * WIRELESS_HEIGHT + at) * 4;
        const shipped = sheet.data[byte + 3] === 0 ? undefined : (sheet.data[byte] << 16) | (sheet.data[byte + 1] << 8) | sheet.data[byte + 2];
        if (shipped !== cells.get(at)) {
          wrong.push(`frame ${frame} at ${at % WIRELESS_WIDTH},${Math.floor(at / WIRELESS_WIDTH)}`);
        }
      }
    });
    // Rebuild it: npx vite-node scripts/draw-oak-wireless.mts
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('stands a mast on the second frame that the first has not got', () => {
    const plain = recorder();
    const mast = recorder();
    paintWirelessStill(plain.paint, false);
    paintWirelessStill(mast.paint, true);
    expect(mast.cells.size).toBeGreaterThan(plain.cells.size);
  });

  it('keeps every pin on the dial, nearer the middle the nearer the thing is', () => {
    const reaches = [1, 5, 25, 60, 90, 150, 400, undefined].map(wirelessPinReach);
    expect([...reaches].sort((one, other) => one - other)).toEqual(reaches);
    for (let bearing = 0; bearing < 360; bearing += 7.5) {
      for (const steps of [1, 25, 90, 400, undefined]) {
        const at = wirelessPinAt(bearing, steps);
        expect(Number.isInteger(at.x) && Number.isInteger(at.y)).toBe(true);
        // A pin is nine pixels across: all of it stays on the dial's face.
        expect(Math.hypot(at.x - WIRELESS_DIAL.x, at.y - WIRELESS_DIAL.y) + 4.5).toBeLessThanOrEqual(WIRELESS_DIAL.face + 1);
      }
    }
    // North is up, east is right.
    expect(wirelessPinAt(0, 90).y).toBeLessThan(WIRELESS_DIAL.y);
    expect(wirelessPinAt(90, 90).x).toBeGreaterThan(WIRELESS_DIAL.x);
  });

  it('lays its keys in a row under the window, clear of each other', () => {
    const boxes = Array.from({ length: WIRELESS_KEYS_SHOWN }, (_, slot) => wirelessKeyBox(slot));
    boxes.forEach((box, slot) => {
      expect(box.y).toBeGreaterThanOrEqual(WIRELESS_WINDOW.y + WIRELESS_WINDOW.height);
      expect(box.y + box.height).toBeLessThanOrEqual(WIRELESS_HEIGHT);
      if (slot > 0) {
        expect(box.x).toBeGreaterThanOrEqual(boxes[slot - 1].x + boxes[slot - 1].width);
      }
    });
  });

  it('paints everything that moves on whole pixels inside the picture, however the needle and the knob stand', () => {
    const marks = [
      { tone: 'gold' as const, bearing: 12.5, steps: 40 },
      { tone: 'green' as const, bearing: 271, steps: 3 },
      { tone: 'red' as const, bearing: 133.3, steps: 200 },
      {},
      { tone: 'blue' as const, bearing: 359.9 },
      { tone: 'orange' as const, bearing: 180, steps: 90 },
      { tone: 'gold' as const, bearing: 90, steps: 25 },
      { tone: 'gold' as const, bearing: 45, steps: 12 },
      {},
    ];
    for (let frame = 0; frame < 40; frame += 1) {
      const { paint, faults } = recorder();
      paintWirelessMoving(paint, {
        marks,
        selected: frame % marks.length,
        firstKey: Math.max(0, (frame % marks.length) - WIRELESS_KEYS_SHOWN + 1),
        needle: frame * 37.3 - 400,
        sweep: frame % 3 === 0 ? frame * 30.5 : null,
        knob: frame * 11.7 - 60,
        frame,
        hot: frame % 2 === 0,
        lit: frame % 5 === 0,
        mast: frame % 4 === 0,
      });
      expect(faults.slice(0, 5)).toEqual([]);
    }
  });
});
