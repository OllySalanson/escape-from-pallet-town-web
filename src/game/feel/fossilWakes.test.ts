import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FOSSIL_KINDS } from '../hub/fossils';
import { decodePng } from '../testing/pngPixels';
import { CRACKS_MS, EYES_MS, FALLS_MS, FOSSIL_EYES, FOSSIL_WAKES_MS, fossilAt, fromTheEyes, isCrack, PIECES, pieceAt, pieceOf } from './fossilWakes';

const all = Array.from({ length: FOSSIL_WAKES_MS + 1 }, (_each, ms) => fossilAt(ms));

describe('a fossil waking', () => {
  it('has eyes to open for everything a fossil wakes as', () => {
    expect(Object.keys(FOSSIL_EYES).sort()).toEqual([...new Set(Object.values(FOSSIL_KINDS))].sort());
    for (const eyes of Object.values(FOSSIL_EYES)) {
      expect(eyes.every(({ x, y, wide, high }) => x > 0 && y > 0 && x + wide <= 64 && y + high <= 64)).toBe(true);
    }
  });

  it('stands still in the dark, opens its eyes, blinks once, and only then begins to crack', () => {
    expect(all.slice(0, EYES_MS + 1).every(({ open, cracked, shake }) => open === 0 && cracked === 0 && shake === 0)).toBe(true);
    const opened = all.filter(({ open }, ms) => ms > 0 && open > 0 && all[ms - 1].open === 0);
    expect(opened).toHaveLength(2);
    expect(all[CRACKS_MS].open).toBe(1);
    expect(all.slice(0, CRACKS_MS + 1).every(({ cracked }) => cracked === 0)).toBe(true);
    // The cracks have got to the ends of it before any of it comes off.
    expect(all[FALLS_MS].dim).toBe(0);
    expect(all[FALLS_MS].cracked).toBe(fromTheEyes(FOSSIL_EYES.kabuto, 1_000, 1_000));
  });

  it('loses its stone from its eyes outwards, and has none of it left at the end', () => {
    const gone = (away: number): number => Array.from({ length: FOSSIL_WAKES_MS + 1 }, (_each, ms) => ms).find((ms) => pieceAt(ms, 0, away) === null) ?? Number.POSITIVE_INFINITY;
    expect(gone(4)).toBeLessThan(gone(30));
    expect(gone(30)).toBeLessThan(gone(74));
    for (let index = 0; index < PIECES; index += 1) {
      expect(pieceAt(FALLS_MS, index, 0)).toEqual({ x: 0, y: 0 });
      expect(pieceAt(FOSSIL_WAKES_MS, index, 74)).toBeNull();
    }
  });

  it('is in pieces of a size to see, with cracks between them', () => {
    const sizes = new Array<number>(PIECES).fill(0);
    let cracks = 0;
    for (let y = 0; y < 64; y += 1) {
      for (let x = 0; x < 64; x += 1) {
        sizes[pieceOf(x, y)] += 1;
        cracks += isCrack(x, y) ? 1 : 0;
      }
    }
    expect(Math.min(...sizes)).toBeGreaterThan(20);
    expect(cracks / 64 ** 2).toBeGreaterThan(0.1);
    expect(cracks / 64 ** 2).toBeLessThan(0.35);
  });

  it('is two still pictures with less motion asked for', () => {
    expect(fossilAt(0, true)).toEqual(fossilAt(9_999, true));
    expect(fossilAt(0, true)).toMatchObject({ dark: 1, open: 1, shake: 0 });
  });

  it('opens them on its eyes and not beside them', () => {
    // White or red, and nothing else on any of the three is so far from grey stone and so near the middle of a face.
    for (const [kind, dexId] of [['omanyte', 138], ['kabuto', 140], ['aerodactyl', 142]] as const) {
      const picture = decodePng(readFileSync(`public/assets/pokemon/front/${dexId}.png`));
      for (const { x, y, wide, high } of FOSSIL_EYES[kind]) {
        const bright = Array.from({ length: wide * high }, (_pixel, index) => picture.at(x + (index % wide), y + Math.floor(index / wide))).filter(([red]) => red >= 0xde);
        expect(bright.length).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
