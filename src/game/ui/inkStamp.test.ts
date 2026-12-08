import { describe, expect, it } from 'vitest';
import { bakedGlyph } from './bakedGlyphs';
import { GAME_FONT } from './gameFont';
import { framed, INK, inkStampMarkup, PAPER, runsWhere, setWord, stampImpression, THIN, worn, type InkBitmap } from './inkStamp';

const at = (bitmap: InkBitmap, x: number, y: number): number => bitmap.ink[y * bitmap.width + x];
const inked = (pixel: number): boolean => pixel === INK || pixel === THIN;

describe('a rubber stamp, as pixels', () => {
  it('sets the word in the game\'s own 12px face, cropped to its ink', () => {
    const home = setWord('HOME');
    // Every letter of the box face is eight pixels from cap to baseline.
    expect(home.height).toBe(8);
    // The H's two stems: its left column inked top to bottom, and its first row a stem, a gap and a stem.
    for (let y = 0; y < home.height; y += 1) {
      expect(at(home, 0, y)).toBe(INK);
    }
    const h = bakedGlyph(`12px ${GAME_FONT}`, 'H', 'fill', 0)!;
    expect(at(home, h.width - 1, 0)).toBe(INK);
    expect(at(home, 1, 0)).toBe(0);
    expect(() => setWord('☃')).toThrow(/no 12px/);
  });

  it('inks a double rule round it, thick outside and thin within, on a slip with paper all round', () => {
    const letters = setWord('HOME');
    const stamp = framed(letters);
    // Paper, the thick rule (2), a gap (1), the thin rule (1) and paper again round the letters.
    expect(stamp.width).toBe(letters.width + 2 * (2 + 1 + 2 + 1 + 1));
    expect(stamp.height).toBe(letters.height + 2 * (1 + 1 + 2 + 1 + 1));
    const middle = Math.floor(stamp.height / 2);
    const across = [0, 1, 2, 3, 4, 5, 6].map((x) => at(stamp, x, middle));
    expect(across).toEqual([PAPER, INK, INK, PAPER, INK, PAPER, PAPER]);
    // Nothing on the slip is bare: the shadow and the paper are the slip's whole shape.
    expect(stamp.ink.every((pixel) => pixel !== 0)).toBe(true);
  });

  it('thins the rule towards the top right in the ordered dither, never in the bottom-left half and never the word', () => {
    const full = framed(setWord('HOME'));
    const stamp = worn(full);
    let thin = 0;
    for (let y = 0; y < stamp.height; y += 1) {
      for (let x = 0; x < stamp.width; x += 1) {
        const pixel = at(stamp, x, y);
        // Wear only ever lightens ink: no pixel of the word or the rule goes missing.
        expect(inked(pixel)).toBe(inked(at(full, x, y)));
        if (pixel === THIN) {
          thin += 1;
          // On the rule, a pixel of paper and four of rule from the slip's edge: the word inside it is never thinned.
          expect(Math.min(x, y, stamp.width - 1 - x, stamp.height - 1 - y)).toBeLessThan(5);
          const along = (x / (stamp.width - 1) + (1 - y / (stamp.height - 1))) / 2;
          expect(along).toBeGreaterThan(0.5);
        }
      }
    }
    expect(thin).toBeGreaterThan(0);
    // The top-right corner pressed least; the bottom-left corner of the thick rule pressed full.
    expect(at(stamp, 1, stamp.height - 2)).toBe(INK);
  });

  it('is the same stamp every time, on every machine', () => {
    expect(stampImpression('HOME')).toEqual(stampImpression('HOME'));
    expect(inkStampMarkup('DONE')).toBe(inkStampMarkup('DONE'));
  });

  it('draws each kind of pixel once, as runs along its rows', () => {
    const stamp = stampImpression('DONE');
    for (const kind of [PAPER, INK, THIN]) {
      const runs = runsWhere(stamp, (pixel) => pixel === kind);
      const covered = runs.reduce((total, run) => total + run.width, 0);
      expect(covered).toBe(stamp.ink.filter((pixel) => pixel === kind).length);
      for (const run of runs) {
        for (let x = run.x; x < run.x + run.width; x += 1) {
          expect(at(stamp, x, run.y)).toBe(kind);
        }
      }
    }
  });

  it('is markup the result screen can scale by whole pixels, with the word for a reader', () => {
    const stamp = stampImpression('HOME');
    const markup = inkStampMarkup('HOME');
    // A pixel wider and taller than the slip, for the shadow it casts down and right.
    expect(markup).toContain(`viewBox="0 0 ${stamp.width + 1} ${stamp.height + 1}"`);
    expect(markup).toContain(`--stamp-w:${stamp.width + 1};--stamp-h:${stamp.height + 1}`);
    expect(markup).toContain('shape-rendering="crispEdges"');
    expect(markup).toContain('aria-hidden="true"');
    for (const part of ['ink-stamp-shadow', 'ink-stamp-paper', 'ink-stamp-ink', 'ink-stamp-thin']) {
      expect(markup).toContain(`class="${part}"`);
    }
    expect(markup).toContain('<span class="visually-hidden">HOME</span>');
  });
});
