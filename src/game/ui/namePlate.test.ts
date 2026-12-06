import { describe, expect, it } from 'vitest';
import { NAME_PLATE_HEIGHT, NAME_PLATE_WORDS } from './namePlate';

// The missions first-hour playtest on a phone, 6 Dec 2026: MILL SQUARE stood
// on the plate's bottom edge with three rows of plate over its head.
describe('a name plate', () => {
  it('seats its words in the middle of it, clear of both edges', () => {
    // The rows of its 14-pixel line the 12px lettering inks, measured in the
    // browser (Orange Kid at 12px: ascent 11, ink from row 3 to row 10).
    const ink = { top: 3, bottom: 10 };
    // The frame is a pixel all round, so the words have rows 1 to height - 2.
    const above = NAME_PLATE_WORDS.y + ink.top - 1;
    const below = NAME_PLATE_HEIGHT - 2 - (NAME_PLATE_WORDS.y + ink.bottom);
    expect(above).toBeGreaterThanOrEqual(1);
    expect(below).toBeGreaterThanOrEqual(1);
    expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
  });
});
