import { describe, expect, it, vi } from 'vitest';
import {
  fontSizeOf,
  greyness,
  hardenContext,
  inkMask,
  inkPieces,
  inkThreshold,
  isMarked,
  letterGap,
  pixelAdvance,
  snapOffset,
  stackedParts,
  withPlainApostrophes,
} from './pixelText';

describe('pixel text', () => {
  it('draws every apostrophe as the one straight mark, written either way', () => {
    expect(withPlainApostrophes('The wild MEOWTH is guarding MEOWTH\u2019S HOARD. It won\'t let you near!')).toBe(
      "The wild MEOWTH is guarding MEOWTH'S HOARD. It won't let you near!",
    );
    expect(withPlainApostrophes('THE SAILORS\u2019 REST')).toBe("THE SAILORS' REST");
    expect(withPlainApostrophes('No apostrophe at all')).toBe('No apostrophe at all');
  });

  it('hands a canvas the straight mark to fill, stroke and measure, on the browser\'s own path too', () => {
    const fill = vi.fn();
    const stroke = vi.fn();
    const measure = vi.fn((text: string) => ({ width: text.length }) as TextMetrics);
    // A gradient fill is left to the browser, so the text reaches its own fillText.
    const context = { font: "12px 'Orange Kid'", fillStyle: {}, strokeStyle: {}, fillText: fill, strokeText: stroke, measureText: measure };
    hardenContext(context as unknown as CanvasRenderingContext2D);
    context.fillText('THAT\u2019S IT', 0, 0);
    context.strokeText('THAT\u2019S IT', 0, 0);
    context.measureText('THAT\u2019S IT');
    expect(fill).toHaveBeenCalledWith("THAT'S IT", 0, 0, undefined);
    expect(stroke).toHaveBeenCalledWith("THAT'S IT", 0, 0, undefined);
    expect(measure).toHaveBeenCalledWith("THAT'S IT");
  });

  it('reads the size out of a canvas font shorthand', () => {
    expect(fontSizeOf("bold 16px 'Orange Kid'")).toBe(16);
    expect(fontSizeOf('10.5px monospace')).toBe(10.5);
    expect(fontSizeOf('1em serif')).toBeNull();
  });

  it('asks for half coverage where a stem fills a pixel, and less where it cannot', () => {
    expect(inkThreshold(16)).toBe(128);
    expect(inkThreshold(8)).toBeLessThan(128);
    expect(inkThreshold(8)).toBeGreaterThan(0);
  });

  it('nudges ink onto the nearest pixel column', () => {
    expect(snapOffset(1.3)).toBeCloseTo(-0.3);
    expect(snapOffset(1.6)).toBeCloseTo(0.4);
    expect(snapOffset(2)).toBe(0);
  });

  it('never lets two letters touch, at any size a scene asks for', () => {
    for (const size of [8, 10, 11, 13, 14, 16, 22]) {
      expect(letterGap(size)).toBeGreaterThanOrEqual(1);
    }
  });

  it('sets a word as wide as a menu screen sets it: one clear column at the sizes words are read at', () => {
    for (const size of [12, 13, 14]) {
      expect(letterGap(size)).toBe(1);
    }
    // The big words keep the same share of their size.
    expect([25, 32, 50].map(letterGap)).toEqual([2, 3, 4]);
  });

  it('sets an inked glyph tight and leaves a space the width the face gives it', () => {
    // The same letter advances the same distance whatever fraction it measured at.
    expect(pixelAdvance(7.4, 5, 2)).toBe(7);
    expect(pixelAdvance(6.6, 5, 2)).toBe(7);
    expect(pixelAdvance(4.4, null, 2)).toBe(4);
    expect(pixelAdvance(0.2, null, 2)).toBe(1);
  });

  it('calls a pixel grey by how far it is from being ink or paper', () => {
    expect(greyness(0)).toBe(0);
    expect(greyness(255)).toBe(0);
    expect(greyness(128)).toBe(127);
  });

  describe('which pixels of a glyph are ink', () => {
    const mask = (rows: number[][], dotted = false): number[][] => {
      const width = rows[0].length;
      const flat = inkMask(Uint8Array.from(rows.flat()), width, rows.length, 128, dotted);
      return rows.map((_, y) => [...flat.slice(y * width, (y + 1) * width)]);
    };

    it('keeps a crossbar that fell evenly across two rows, one pixel thick', () => {
      // The bar that closes a P: under the bar in both rows, so it used to vanish.
      expect(
        mask([
          [255, 0, 0, 0, 255],
          [255, 120, 120, 120, 255],
          [255, 110, 110, 110, 255],
          [255, 0, 0, 0, 255],
        ]),
      ).toEqual([
        [1, 0, 0, 0, 1],
        [1, 1, 1, 1, 1],
        [1, 0, 0, 0, 1],
        [1, 0, 0, 0, 1],
      ]);
    });

    it('does not thicken a stroke that is already ink with its own soft edge', () => {
      expect(
        mask([
          [0, 0, 0],
          [100, 100, 100],
          [255, 255, 255],
          [0, 0, 0],
        ]),
      ).toEqual([
        [0, 0, 0],
        [0, 0, 0],
        [1, 1, 1],
        [0, 0, 0],
      ]);
    });

    it('keeps the end of a short stroke split across two columns, so an S is never a 3', () => {
      // Orange Kid's `S` at 12px exactly as Chromium covers it (the game's own
      // setting). Its upper-left stroke is under two pixels tall and lies across
      // columns 2 and 3; the second row of it is under the bar in both, and it
      // used to go - the battle banner read `YOUR3` and the poison tag `P3N`.
      const s = mask([
        [0, 0, 0, 160, 255, 255, 24],
        [0, 0, 133, 110, 0, 0, 245],
        [0, 0, 100, 88, 0, 0, 0],
        [0, 0, 0, 160, 255, 255, 24],
        [0, 0, 0, 0, 0, 0, 245],
        [0, 0, 100, 83, 0, 0, 245],
        [0, 0, 133, 110, 0, 0, 245],
        [0, 0, 0, 160, 255, 255, 24],
      ]);
      expect(s.map((row) => row.join(''))).toEqual([
        '0001110',
        '0010001',
        '0010000',
        '0001110',
        '0000001',
        '0010001',
        '0010001',
        '0001110',
      ]);
    });

    it('does not take the soft edge of a wide stroke for the end of a split one', () => {
      // An outline is a stroke three pixels wide, grey along its edge: the
      // pixel under the edge is ink, and so is its neighbour, but there is no
      // paper either side of the pair, so it is not a one-pixel stroke ending.
      expect(
        mask([
          [0, 0, 0, 0, 0],
          [0, 100, 90, 90, 0],
          [0, 255, 255, 255, 0],
          [0, 255, 255, 255, 0],
        ])[1],
      ).toEqual([0, 0, 0, 0, 0]);
    });

    it('keeps the dot of an i, which is a stroke in neither direction - and only on a dotted glyph', () => {
      const glyph = [
        [0, 0, 0],
        [0, 120, 0],
        [0, 0, 0],
        [0, 255, 0],
      ];
      expect(mask(glyph, true)).toEqual([
        [0, 0, 0],
        [0, 1, 0],
        [0, 0, 0],
        [0, 1, 0],
      ]);
      // On a `v` or an `N` the same lone crest is a blot on the diagonal.
      expect(mask(glyph)[1]).toEqual([0, 0, 0]);
    });

    it('counts the pieces stacked in a column, which is how a fused dot is noticed', () => {
      expect(stackedParts(Uint8Array.from([0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0]), 3, 4)).toBe(2);
      expect(stackedParts(Uint8Array.from([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3, 4)).toBe(1);
    });

    it('counts the separate pieces of a glyph, which is how a diaeresis run into a bar is noticed', () => {
      // `ö` with its two dots apart: two dots and the letter.
      const apart = [
        [1, 0, 1],
        [0, 0, 0],
        [1, 1, 1],
      ];
      // The same with the dots run together: `ō`.
      const fused = [
        [1, 1, 1],
        [0, 0, 0],
        [1, 1, 1],
      ];
      // Touching at a corner is one piece, as it is to the eye.
      const diagonal = [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ];
      const pieces = (rows: number[][]): number => inkPieces(Uint8Array.from(rows.flat()), 3, 3);
      expect(pieces(apart)).toBe(3);
      expect(pieces(fused)).toBe(2);
      expect(pieces(diagonal)).toBe(1);
    });

    it('knows a letter that carries a mark over or under it', () => {
      for (const char of ['é', 'Ä', 'ç', 'ő', 'Ž', 'ș']) {
        expect(isMarked(char), char).toBe(true);
      }
      for (const char of ['e', 'A', 'i', 'ø', 'ß', '!', 'Ł']) {
        expect(isMarked(char), char).toBe(false);
      }
    });

    it('leaves a speck too faint to be anything as paper', () => {
      expect(
        mask([
          [0, 0, 0],
          [0, 50, 0],
          [0, 0, 0],
        ]),
      ).toEqual([
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ]);
    });
  });
});
