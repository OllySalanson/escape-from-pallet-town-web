import { readdir, readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { MAP_TEXT_EXTRA } from '../world/mapText';
import {
  BAKED_SIZES,
  BAKED_STROKES,
  bakedGlyph,
  bakedKey,
  decodeMask,
  encodeMask,
  fromRecord,
  gameFontSize,
  toRecord,
  type BakedFile,
  type BakedGlyph,
} from './bakedGlyphs';
import { GAME_FONT } from './gameFont';
import BAKED from './generated/orangeKidGlyphs.json';
import { BIG_FONT_SIZE, CHIP_FONT_SIZE, DIALOG_FONT_SIZE } from './screenType';

const file = BAKED as unknown as BakedFile;
const fontAt = (size: number): string => `${size}px ${GAME_FONT}`;
const glyph = (size: number, char: string): BakedGlyph => {
  const found = bakedGlyph(fontAt(size), char, 'fill', 0);
  if (!found) {
    throw new Error(`no ${size}px ${char} shipped`);
  }
  return found;
};
const ink = (each: BakedGlyph, x: number, y: number): boolean => each.mask[y * each.width + x] === 1;
const PRINTABLE_ASCII = Array.from({ length: 95 }, (_, at) => String.fromCharCode(32 + at));

/** Every game source a scene sets canvas text from, test files and vendored games aside. */
async function gameSources(): Promise<{ readonly path: string; readonly text: string }[]> {
  const root = new URL('../', import.meta.url);
  const paths = (await readdir(root, { recursive: true })).filter(
    (path) => path.endsWith('.ts') && !path.endsWith('.test.ts') && !path.includes('vendor'),
  );
  return Promise.all(paths.map(async (path) => ({ path, text: await readFile(new URL(path, root), 'utf8') })));
}

describe('the shipped lettering', () => {
  it('packs a mask into bits and back', () => {
    const mask = [1, 0, 0, 1, 1, 1, 0, 1, 0, 1, 1];
    expect([...decodeMask(encodeMask(mask), mask.length)]).toEqual(mask);
    const each: BakedGlyph = { width: 3, height: 2, left: 1, top: 8, inkLeft: 0, advance: 4, dx: 0.25, dy: -0.5, mask: Uint8Array.from([1, 0, 1, 0, 1, 0]) };
    expect(fromRecord(toRecord(each))).toEqual(each);
  });

  it('is used for exactly the font Phaser asks a canvas for, and nothing else', () => {
    // A Text's font is its style, size and family joined with spaces and trimmed.
    const phaserFont = ['', CHIP_FONT_SIZE, GAME_FONT].join(' ').trim();
    expect(file.font).toBe(GAME_FONT);
    expect(gameFontSize(phaserFont)).toBe(12);
    expect(bakedGlyph(phaserFont, 'A', 'fill', 0)).toBeDefined();
    expect(gameFontSize(`bold 12px ${GAME_FONT}`)).toBeNull();
    expect(gameFontSize(`12.5px ${GAME_FONT}`)).toBeNull();
    expect(gameFontSize('12px monospace')).toBeNull();
    expect(bakedGlyph(fontAt(11), 'A', 'fill', 0)).toBeUndefined();
    // An outline is shipped at a width it was cut at, and only there.
    expect(bakedGlyph(fontAt(12), 'A', 'stroke', 3)).toBeDefined();
    expect(bakedGlyph(fontAt(12), 'A', 'stroke', 5)).toBeUndefined();
  });

  it('holds every letter a line or a player map may use, at every size and outline it ships', () => {
    const missing: string[] = [];
    for (const size of BAKED_SIZES) {
      for (const [pass, widths] of [['fill', [0]], ['stroke', BAKED_STROKES[size] ?? []]] as const) {
        for (const width of widths) {
          const set = file.glyphs[bakedKey(size, pass, width)] ?? {};
          for (const char of [...PRINTABLE_ASCII, ...MAP_TEXT_EXTRA]) {
            if (!(char in set)) {
              missing.push(`${bakedKey(size, pass, width)} ${char}`);
            }
          }
        }
      }
    }
    expect(missing).toEqual([]);
  });

  it('ships every size a scene sets text in', async () => {
    const named = new Map<number, string>();
    for (const { path, text } of await gameSources()) {
      for (const line of text.split('\n')) {
        if (!/font|size/i.test(line)) {
          continue;
        }
        for (const match of line.matchAll(/['"`](\d+)px['"`]/g)) {
          named.set(Number(match[1]), path);
        }
      }
    }
    // The library sets its pages in a size its layout types rather than spells.
    named.set(12, 'library/bookLayout.ts');
    named.set(14, 'library/bookLayout.ts');
    const unshipped = [...named].filter(([size]) => !(BAKED_SIZES as readonly number[]).includes(size));
    expect(unshipped).toEqual([]);
  });

  it('ships every outline a scene draws round its words, at the size it draws them', async () => {
    const sizeOf = (token: string): number | null => {
      const literal = /['"`](\d+)px['"`]/.exec(token);
      if (literal) {
        return Number(literal[1]);
      }
      if (/CHIP_FONT_SIZE|CAPTION_FONT_SIZE/.test(token)) {
        return Number.parseInt(CHIP_FONT_SIZE, 10);
      }
      return /DIALOG_FONT_SIZE|CLOCK_FONT_SIZE/.test(token) ? Number.parseInt(DIALOG_FONT_SIZE, 10) : null;
    };
    const unshipped: string[] = [];
    for (const { path, text } of await gameSources()) {
      const lines = text.split('\n');
      lines.forEach((line, at) => {
        const outline = /(?:strokeThickness|thickness): *(\d+)/.exec(line);
        if (!outline || Number(outline[1]) === 0) {
          return;
        }
        const width = Number(outline[1]);
        // The size is set beside the outline, or (a shared style such as
        // `keyedLine`'s) by whoever uses it, at the game's two text sizes.
        const sized = (each: string | undefined): each is string => each !== undefined && /fontSize/.test(each) && sizeOf(each) !== null;
        // The nearest size set in the same style: above the outline first, then below.
        const near = [...Array.from({ length: 8 }, (_, step) => lines[at - 1 - step]), ...Array.from({ length: 4 }, (_, step) => lines[at + 1 + step])].find(sized);
        const sizes = near
          ? [...near.matchAll(/['"`]\d+px['"`]|\w+_FONT_SIZE/g)].map((each) => sizeOf(each[0])).filter((size) => size !== null)
          : [Number.parseInt(CHIP_FONT_SIZE, 10), Number.parseInt(DIALOG_FONT_SIZE, 10)];
        for (const size of sizes) {
          if (!BAKED_STROKES[size]?.includes(width)) {
            unshipped.push(`${path}:${at + 1} ${width}px round ${size}px`);
          }
        }
      });
    }
    expect(unshipped).toEqual([]);
    // An outdoor game's callout is one of two sizes on one line (`OutdoorGameScene.words_`), the bigger read by nothing above.
    expect(BAKED_STROKES[Number.parseInt(BIG_FONT_SIZE, 10)]).toContain(3);
  });

  it('stands every capital and figure on the baseline at one height, at every size', () => {
    // Cut from an unhinted phone's coverage, the 12px capitals came out seven
    // rows tall or eight, letter by letter.
    for (const size of BAKED_SIZES) {
      const reference = glyph(size, 'H');
      for (const char of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') {
        const each = glyph(size, char);
        expect([char, size, each.height, each.top]).toEqual([char, size, reference.height, reference.top]);
      }
    }
  });

  it('keeps the stem of every letter built on one, so none reads back to front', () => {
    // The captain's phone, 3 Dec 2026: the `B` of GRAB had lost its stem and
    // read as a backwards `3`, and the `R` read the wrong way round.
    for (const size of BAKED_SIZES) {
      for (const char of 'BDEFHKLMNPR') {
        const each = glyph(size, char);
        const stem = Array.from({ length: each.height }, (_, y) => ink(each, 0, y));
        expect([char, size, stem.every(Boolean)]).toEqual([char, size, true]);
      }
    }
  });

  it('draws the diagonals of M, W, m and w whole at every size a box, chip or caption is set at', () => {
    // At 12px the cut broke them: the M of HOME and + LAMP OIL lost its V to a
    // stray pixel and a hook, W and w grew a bar across one leg, m read rn, and
    // the double quote was a blob (the first session's look, 9 Dec 2026).
    const mirrored = (each: BakedGlyph): boolean =>
      Array.from({ length: each.height }, (_, y) => y).every((y) =>
        Array.from({ length: each.width }, (_, x) => x).every((x) => ink(each, x, y) === ink(each, each.width - 1 - x, y)),
      );
    for (const size of [12, 13, 14]) {
      for (const char of 'MWw') {
        expect([size, char, mirrored(glyph(size, char))]).toEqual([size, char, true]);
      }
      // An m's three stems stand evenly apart.
      const m = glyph(size, 'm');
      const foot = m.height - 1;
      const stems = Array.from({ length: m.width }, (_, x) => x).filter((x) => ink(m, x, foot));
      expect([size, stems.length, stems[1] - stems[0]]).toEqual([size, 3, stems[2] - stems[1]]);
      // A double quote is two marks, never one.
      const quote = glyph(size, '"');
      expect([size, ink(quote, Math.floor(quote.width / 2), 0)]).toEqual([size, false]);
    }
  });

  it('never draws a 6 as a 0, an S as a 5, or a G as a 6', () => {
    const same = (one: BakedGlyph, other: BakedGlyph): boolean =>
      one.width === other.width && one.height === other.height && one.mask.every((bit, at) => bit === other.mask[at]);
    for (const size of BAKED_SIZES) {
      for (const [one, other] of [['6', '0'], ['S', '5'], ['G', '6'], ['8', 'B'], ['0', 'O']]) {
        expect([size, one, other, same(glyph(size, one), glyph(size, other))]).toEqual([size, one, other, false]);
      }
    }
  });

  it('keeps every two figures well apart, so a price or a level is never read as another', () => {
    // Olly, 22 Dec 2026, of the title screen: a 6 that looks like a 0. It was
    // four pixels different from one, its 9 the same, and its 3 was three off
    // an 8. A letter can be guessed from its word; a figure has nothing round it.
    const apart = (one: BakedGlyph, other: BakedGlyph): number => {
      const at = (each: BakedGlyph, x: number, y: number): boolean =>
        x >= 0 && x < each.width && y >= 0 && y < each.height && ink(each, x, y);
      // The nearest they come, one slid a pixel or two along the other.
      return Math.min(
        ...[-2, -1, 0, 1, 2].map((slide) => {
          let differ = 0;
          for (let y = 0; y < Math.max(one.height, other.height); y += 1) {
            for (let x = -2; x < Math.max(one.width, other.width) + 2; x += 1) {
              differ += at(one, x, y) === at(other, x - slide, y) ? 0 : 1;
            }
          }
          return differ;
        }),
      );
    };
    const figures = [...'0123456789'];
    for (const size of [12, 13, 14]) {
      const close = figures.flatMap((one, index) =>
        figures
          .slice(index + 1)
          // An 8 is a 0 pinched in on both sides with a bar right across it, which is all an 8 has ever been.
          .filter((other) => `${one}${other}` !== '08')
          .filter((other) => apart(glyph(size, one), glyph(size, other)) < 6)
          .map((other) => `${size}px ${one}${other}`),
      );
      expect(close).toEqual([]);
    }
  });

  it('writes POKéMON one way, the accent on a small e, whether É or é was typed', () => {
    for (const size of [12, 13, 14]) {
      const [capital, small] = [glyph(size, 'É'), glyph(size, 'é')];
      expect([size, capital.width, capital.height, capital.advance]).toEqual([size, small.width, small.height, small.advance]);
      // Two outlines of one letter, each fitted to the pixels on its own: a corner may fall the other way.
      const differ = capital.mask.reduce((count, bit, at) => count + (bit === small.mask[at] ? 0 : 1), 0);
      expect(differ, String(size)).toBeLessThanOrEqual(1);
    }
  });

  it('draws the 9 as the 6 turned round', () => {
    for (const size of [12, 13, 14]) {
      expect([...glyph(size, '9').mask], String(size)).toEqual([...glyph(size, '6').mask].reverse());
    }
  });
});
