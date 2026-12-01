/**
 * Every Pokémon on its platform, on contact sheets a person can look through:
 * each species a cell of its own, the fight's own field with that species as
 * the foe (its front picture) and as the player's Pokémon (its back picture),
 * stood exactly where `BattleScene` stands them, the plates and the panel
 * drawn over them as blanks.
 *
 *   npx vite-node tools/battle/contactSheet.mts -- <out dir> [--species=8,74] [--shiny] [--double] [--columns=4] [--zoom=3]
 *
 * Without `--species` it draws all 151, `contact-sheet[-shiny][-double].png`
 * in the out dir; with it, only those, `field-<dexIds>[-shiny][-double].png`.
 * The pictures are drawn by `src/game/scenes/battleField.testkit.ts`, the same
 * drawing `battleSpritePlacement.test.ts` measures every species against, so
 * the sheet and the test cannot disagree with the game or with each other.
 * The composition's middle 320 is drawn whole and 8 pixels of the widest
 * screen's margin each side and under it, so the panel's edge is in the cell.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { ALL_SPECIES } from '../../src/game/pokemon/species';
import { drawField, seatPicture, type FieldPicture, type SeatedPicture } from '../../src/game/scenes/battleField.testkit';
import { writePng } from '../tileset/tileSheet.mjs';

const args = process.argv.slice(2).filter((arg) => arg !== '--');
const out = args.find((arg) => !arg.startsWith('--'));
if (!out) {
  throw new Error('usage: contactSheet.mts <out dir> [--species=8,74] [--shiny] [--double] [--columns=4] [--zoom=3]');
}
const option = (name: string): string | undefined => args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const shiny = args.includes('--shiny');
const double = args.includes('--double');
const unitCount = double ? 2 : 1;
const chosen = option('species')?.split(',').map(Number);
const species = ALL_SPECIES.filter((each) => !chosen || chosen.includes(each.dexId)).sort((a, b) => a.dexId - b.dexId);
const columns = Number(option('columns') ?? Math.min(4, species.length));
const zoom = Number(option('zoom') ?? 1);

/** The part of the field a cell shows, in the composition's pixels. */
const CROP = { x: -8, y: 0, width: 336, height: 184 } as const;
const LABEL = 9;
const GAP = 2;
const CELL = { width: CROP.width, height: CROP.height + LABEL } as const;

/** A three-by-five capital font, enough for every species' name. */
const GLYPHS: Readonly<Record<string, string>> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111',
  '9': '111101111001110', '.': '000000000000010', '’': '010010000000000', '♀': '010101010111010', '♂': '011001010101010',
  ' ': '000000000000000',
};

const sheetWidth = columns * CELL.width + (columns - 1) * GAP;
const rows = Math.ceil(species.length / columns);
const sheetHeight = rows * CELL.height + (rows - 1) * GAP;
const sheet = Buffer.alloc(sheetWidth * sheetHeight * 4);
sheet.fill(0);
for (let i = 3; i < sheet.length; i += 4) {
  sheet[i] = 255;
}
const put = (x: number, y: number, rgb: readonly number[]): void => {
  const at = (y * sheetWidth + x) * 4;
  sheet[at] = rgb[0];
  sheet[at + 1] = rgb[1];
  sheet[at + 2] = rgb[2];
  sheet[at + 3] = 255;
};
const write = (text: string, x: number, y: number): void => {
  [...text.toUpperCase()].forEach((letter, index) => {
    const glyph = GLYPHS[letter] ?? GLYPHS[' '];
    for (let bit = 0; bit < 15; bit += 1) {
      if (glyph[bit] === '1') {
        put(x + index * 4 + (bit % 3), y + Math.floor(bit / 3), [248, 248, 248]);
      }
    }
  });
};
const blit = (field: FieldPicture, cellX: number, cellY: number): void => {
  for (let y = 0; y < CROP.height; y += 1) {
    for (let x = 0; x < CROP.width; x += 1) {
      const fx = CROP.x + x - field.originX;
      const fy = CROP.y + y - field.originY;
      const at = (fy * field.width + fx) * 4;
      put(cellX + x, cellY + LABEL + y, [field.data[at], field.data[at + 1], field.data[at + 2]]);
    }
  }
};

species.forEach((each, index) => {
  const seated: SeatedPicture[] = [];
  for (const side of ['enemy', 'player'] as const) {
    for (let slot = 0; slot < unitCount; slot += 1) {
      seated.push(seatPicture(side, slot, unitCount, each.dexId, shiny));
    }
  }
  const cellX = (index % columns) * (CELL.width + GAP);
  const cellY = Math.floor(index / columns) * (CELL.height + GAP);
  write(`${String(each.dexId).padStart(3, '0')} ${each.name}${shiny ? ' SHINY' : ''}`, cellX + 2, cellY + 2);
  blit(drawField(seated, unitCount), cellX, cellY);
});

mkdirSync(out, { recursive: true });
const suffix = `${shiny ? '-shiny' : ''}${double ? '-double' : ''}`;
const name = chosen ? `field-${chosen.join('-')}${suffix}.png` : `contact-sheet${suffix}.png`;
const zoomed = Buffer.alloc(sheet.length * zoom * zoom);
for (let y = 0; y < sheetHeight * zoom; y += 1) {
  for (let x = 0; x < sheetWidth * zoom; x += 1) {
    sheet.copy(zoomed, (y * sheetWidth * zoom + x) * 4, (Math.floor(y / zoom) * sheetWidth + Math.floor(x / zoom)) * 4, (Math.floor(y / zoom) * sheetWidth + Math.floor(x / zoom)) * 4 + 4);
  }
}
writePng(join(out, name), { width: sheetWidth * zoom, height: sheetHeight * zoom, data: zoomed });
console.log(`${join(out, name)}: ${species.length} species, ${sheetWidth}x${sheetHeight}`);
