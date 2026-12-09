import { describe, expect, it } from 'vitest';
import { BAKED_SIZES, BAKED_STROKES, bakedGlyph, type BakedGlyph } from './bakedGlyphs';
import { DRAWN_ARROWS, drawnArrow, outlined } from './drawnArrows';
import { GAME_FONT } from './gameFont';

const fontAt = (size: number): string => `${size}px ${GAME_FONT}`;
const shipped = (size: number, char: string, pass: 'fill' | 'stroke' = 'fill', lineWidth = 0): BakedGlyph => {
  const found = bakedGlyph(fontAt(size), char, pass, lineWidth);
  if (!found) {
    throw new Error(`no ${size}px ${char} ${pass} ${lineWidth}`);
  }
  return found;
};
const rows = (glyph: BakedGlyph): string[] =>
  Array.from({ length: glyph.height }, (_, y) =>
    Array.from({ length: glyph.width }, (__, x) => (glyph.mask[y * glyph.width + x] ? '#' : '.')).join(''),
  );
const flipped = (lines: readonly string[]): string[] => [...lines].reverse();
const mirrored = (lines: readonly string[]): string[] => lines.map((line) => [...line].reverse().join(''));

describe('the drawn arrows', () => {
  it('are FireRed’s 45-degree triangles among the 12px capitals: ▼ seven wide and four tall', () => {
    expect(rows(shipped(12, '▼'))).toEqual(['#######', '.#####.', '..###..', '...#...']);
    expect(rows(shipped(12, '▲'))).toEqual(flipped(rows(shipped(12, '▼'))));
    expect(rows(shipped(12, '▶'))).toEqual(['#...', '##..', '###.', '####', '###.', '##..', '#...']);
    expect(rows(shipped(12, '◀'))).toEqual(mirrored(rows(shipped(12, '▶'))));
  });

  it('are whole and even at every size the game sets words in, the same on every machine', () => {
    // Cut from the desktop's fallback face, the battle cursor stepped 1, 3, 5,
    // 7, 6, 4, 2 and ▲ came out a column narrower than ▼ (the AI-stank hunt, 9 Dec 2026).
    for (const size of BAKED_SIZES) {
      const down = rows(shipped(size, '▼'));
      const right = rows(shipped(size, '▶'));
      expect([size, rows(shipped(size, '▲'))]).toEqual([size, flipped(down)]);
      expect([size, rows(shipped(size, '◀'))]).toEqual([size, mirrored(right)]);
      // Each row of ▼ two pixels narrower than the one above it, to a single pixel.
      expect([size, down.map((line) => line.replaceAll('.', '').length)]).toEqual([
        size,
        down.map((_, at) => down[0].length - at * 2),
      ]);
      expect([size, down.every((line) => line === [...line].reverse().join(''))]).toEqual([size, true]);
      expect([size, down.at(-1)!.replaceAll('.', '')]).toEqual([size, '#']);
    }
  });

  it('sits in the middle of the capitals, and never above their top or under the baseline', () => {
    for (const size of BAKED_SIZES) {
      const capital = shipped(size, 'H');
      for (const char of DRAWN_ARROWS) {
        const arrow = shipped(size, char);
        const capitalMiddle = capital.top - capital.height / 2;
        const arrowMiddle = arrow.top - arrow.height / 2;
        expect([size, char, Math.abs(arrowMiddle - capitalMiddle) <= 0.5]).toEqual([size, char, true]);
        expect([size, char, arrow.top <= capital.top, arrow.top - arrow.height >= 0]).toEqual([size, char, true, true]);
        // Set as a letter is: its own ink, then the face's gap.
        expect([size, char, arrow.advance - arrow.width]).toEqual([size, char, capital.advance - capital.width]);
      }
    }
  });

  it('is outlined as thick as the 12px letters beside it', () => {
    // How far an outline reaches past what it outlines, on each side.
    const reach = (body: BakedGlyph, line: BakedGlyph): number[] => [
      line.left - body.left,
      line.top - body.top,
      line.width - line.left - (body.width - body.left),
      line.height - line.top - (body.height - body.top),
    ];
    // At 12px, the size a caption or a chip is set at, the browser's outline
    // of the capital H reaches out evenly all round, as the arrow's does. (A
    // size up, a letter set a quarter-pixel over has its outline reach a pixel
    // further on one side than the other, which a drawn arrow has no reason to copy.)
    for (const lineWidth of BAKED_STROKES[12]) {
      const letter = reach(shipped(12, 'H'), shipped(12, 'H', 'stroke', lineWidth));
      for (const char of DRAWN_ARROWS) {
        expect([lineWidth, char, reach(shipped(12, char), shipped(12, char, 'stroke', lineWidth))]).toEqual([lineWidth, char, letter]);
      }
    }
    // At every outline a scene draws, the arrow's is the rule round its body.
    for (const [size, widths] of Object.entries(BAKED_STROKES)) {
      for (const lineWidth of widths) {
        for (const char of DRAWN_ARROWS) {
          const body = shipped(Number(size), char);
          expect([size, lineWidth, char, shipped(Number(size), char, 'stroke', lineWidth)]).toEqual([size, lineWidth, char, outlined(body, lineWidth)]);
        }
      }
    }
    // The 12px cursor's outline: a pixel round it, its corners stepped in.
    expect(rows(shipped(12, '▶', 'stroke', 3))).toEqual([
      '###...',
      '####..',
      '#####.',
      '######',
      '######',
      '######',
      '#####.',
      '####..',
      '###...',
    ]);
  });

  it('draws nothing for any other character', () => {
    expect(drawnArrow('A', { capHeight: 8, capTop: 8, gap: 2 }, 'fill', 0)).toBeUndefined();
    expect(drawnArrow('→', { capHeight: 8, capTop: 8, gap: 2 }, 'fill', 0)).toBeUndefined();
  });
});
