import { describe, expect, it } from 'vitest';
import { phraseLayout } from './PhrasePicker';

/** `HARBOUR_PHRASES`' dozen, as wide as the game draws them, and the keys line under them. */
const dozen = { widths: [35, 82, 49, 77, 66, 83, 62, 61, 17, 46, 36, 92], keys: { width: 200, height: 12 } };
const overlaps = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

describe("SAY's phrase window keeps off the one about to speak (the visual hunt, 6 Dec 2026)", () => {
  it('is FireRed\'s tall start menu in the top right corner where it covers nobody', () => {
    const { rows, rect } = phraseLayout({ ...dozen, screenWidth: 600 });
    expect(rows).toBe(6);
    expect(rect.x + rect.width).toBe(596);
    expect(rect.y).toBe(4);
  });

  it('goes shorter and wider rather than stand on the player in the middle of a desktop window', () => {
    // The player mid-screen, head mark and all, as 1366x768 (400 by 256) and 1024x768 (330 by 256) stand them.
    for (const [screenWidth, player] of [
      [400, { x: 192, y: 107, width: 16, height: 34 }],
      [330, { x: 157, y: 107, width: 16, height: 34 }],
    ] as const) {
      expect(overlaps(phraseLayout({ ...dozen, screenWidth }).rect, player), `${screenWidth}`).toBe(true);
      const { rows, rect } = phraseLayout({ ...dozen, screenWidth, avoid: player });
      expect(rows, `${screenWidth}`).toBe(4);
      expect(overlaps(rect, player), `${screenWidth}`).toBe(false);
      expect(rect.x).toBeGreaterThanOrEqual(4);
    }
  });

  it('stands each column as wide as its own longest phrase', () => {
    const { columns } = phraseLayout({ ...dozen, screenWidth: 400 });
    // Six down: the first column's longest is NICE OUTFIT! at 83, and a gutter of 9 and a gap of 6.
    expect(columns).toEqual([0, 98]);
  });

  it('stays six to a column where a wider window would not fit the screen', () => {
    const player = { x: 100, y: 120, width: 16, height: 36 };
    const { rows } = phraseLayout({ ...dozen, screenWidth: 250, avoid: player });
    expect(rows).toBe(6);
  });
});
