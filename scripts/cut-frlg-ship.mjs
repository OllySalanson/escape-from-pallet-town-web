// Cuts the S.S. Anne's insides out of pret's FireRed disassembly, and paints
// the wreck of her, onto `public/assets/frlg-ship.png`: what The Wreck's liner
// and her Forward Hold are drawn with (`src/game/world/tileset/shipSheet.ts`).
//
//   git clone --filter=blob:none --no-checkout https://github.com/pret/pokefirered.git /tmp/pokefirered
//   git -C /tmp/pokefirered sparse-checkout set --no-cone 'data/tilesets/' 'data/layouts/'
//   git -C /tmp/pokefirered checkout 037335f4c725d7c9aecdac87066f2002b4bd7e14
//   node scripts/cut-frlg-ship.mjs /tmp/pokefirered
//
// The checkout is never committed. The hold is FireRed's own: the S.S. Anne's
// white wall with its brass rail and portholes, its planked deck and the steel
// drums in her galley, each named by its metatile in `gTileset_General` and
// `gTileset_SSAnne`, read off `SSAnne_B1F_Corridor` and `SSAnne_Kitchen`.
//
// The wreck is the liner Vermilion's harbour moors (`ssAnne` on
// `frlg-towns.png`, cut by `scripts/cut-frlg-towns.mjs`), painted over here,
// a pixel at a time, in her own colours: her back broken behind the bridge, the
// stern settled and down by the head no longer, her aft funnel snapped off at
// the deck and lying in the sea off her stern, rust run down from every
// porthole, and the hole in her side the salvage stage goes in by. FireRed has
// no wreck to cut, and the vale screen hunt of 2 Dec 2026 found the clean liner
// "tied neatly to a pier" where the cape's story says she is on the reef.
//
// Colours are read back to the five bits a channel the Game Boy Advance shows
// and written `x << 3`, as every other `frlg-*.png` writes them.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { blank, readPalette, setPixel, tilesetPair } from './gba.mjs';
import { readPng, writePng } from '../tools/tileset/tileSheet.mjs';

const PRET_COMMIT = '037335f4c725d7c9aecdac87066f2002b4bd7e14';
const TILE = 16;
const SHEET_COLUMNS = 16;

const pret = process.argv[2];
if (!pret) {
  console.error('usage: node scripts/cut-frlg-ship.mjs <pokefirered checkout>');
  process.exit(2);
}
const head = execFileSync('git', ['-C', pret, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
if (head !== PRET_COMMIT) {
  console.error(`the checkout is at ${head}; this sheet is cut from ${PRET_COMMIT}`);
  process.exit(1);
}

const primary = join(pret, 'data/tilesets/primary/general');
const secondary = join(pret, 'data/tilesets/secondary/ss_anne');
// FireRed's primary tilesets own palettes 0-6 and the secondary 7-12.
const palettes = Array.from({ length: 13 }, (_, n) =>
  readPalette(join(n < 7 ? primary : secondary, 'palettes', `${String(n).padStart(2, '0')}.pal`)).map(
    (rgb) => rgb.map((value) => Math.round((value * 31) / 255) << 3),
  ),
);
const pair = tilesetPair({
  primaryTiles: join(primary, 'tiles.png'),
  secondaryTiles: join(secondary, 'tiles.png'),
  primaryMetatiles: join(primary, 'metatiles.bin'),
  secondaryMetatiles: join(secondary, 'metatiles.bin'),
  palettes,
  split: { tiles: 640, metatiles: 640 },
});

/**
 * The hold's pieces, one metatile each. `on` draws a piece's top layer over
 * another metatile's floor: the galley's drum stands on her vertical boards,
 * and the hold is laid with the corridor's, so it is stood on those instead.
 */
const PIECES = [
  // The corridor's deck boards, and the row of them shaded under the wall.
  { name: 'ship.floor', metatile: 0x298 },
  { name: 'ship.floorShade', metatile: 0x29d },
  // The white wall: its upper course, and the lower with the brass rail along
  // it, plain and with a porthole in it.
  { name: 'ship.wallUpper', metatile: 0x28c },
  { name: 'ship.wallLower', metatile: 0x294 },
  { name: 'ship.porthole', metatile: 0x282 },
  // The galley's steel drum, and the corridor's bin.
  { name: 'ship.drum', metatile: 0x28a, on: 0x298 },
  { name: 'ship.bin', metatile: 0x289 },
];

/** The wreck takes the sheet's first rows, ten tiles by four: her nine, and the sea her funnel lies in. */
const WRECK = { name: 'ship.wreck', width: 10, height: 4 };
const pieceRows = Math.ceil(PIECES.length / SHEET_COLUMNS);
const sheet = blank(SHEET_COLUMNS * TILE, (WRECK.height + pieceRows) * TILE);

PIECES.forEach((piece, ordinal) => {
  const left = (ordinal % SHEET_COLUMNS) * TILE;
  const top = (WRECK.height + Math.floor(ordinal / SHEET_COLUMNS)) * TILE;
  if (piece.on !== undefined) {
    pair.drawMetatile(sheet, piece.on, left, top);
    pair.drawMetatile(sheet, piece.metatile, left, top, (_tile, _palette, layer) => layer === 1);
  } else {
    pair.drawMetatile(sheet, piece.metatile, left, top);
  }
});

// --- The wreck ---------------------------------------------------------------
const towns = readPng(new URL('../public/assets/frlg-towns.png', import.meta.url).pathname);
// Where the town cut put her, read off what it wrote.
const townPieces = readFileSync(new URL('../src/game/world/generated/townPieces.ts', import.meta.url), 'utf8');
const found = /ssAnne: \{\s*column: (\d+),\s*row: (\d+),\s*width: (\d+),\s*height: (\d+)/.exec(townPieces);
if (!found) throw new Error('the town cut has no ssAnne');
const [column, row, width, height] = found.slice(1).map(Number);
const liner = { column, row, width, height };
const W = WRECK.width * TILE;
const H = WRECK.height * TILE;
/** The liner's pixels, null where she is clear. */
const source = (x, y) => {
  if (x < 0 || y < 0 || x >= liner.width * TILE || y >= liner.height * TILE) return null;
  const at = ((liner.row * TILE + y) * towns.width + liner.column * TILE + x) * 4;
  return towns.data[at + 3] === 0 ? null : [towns.data[at], towns.data[at + 1], towns.data[at + 2]];
};
const same = (a, b) => a !== null && b !== null && a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

// Her own colours, named by what they are on her.
const OUTLINE = [16, 16, 24];
const SEA_SHADOW = [32, 80, 136];
const HULL = [128, 136, 168];
const HULL_DARK = [104, 104, 136];
const WHITE = [248, 248, 248];
const PALE = [208, 208, 232];
const FUNNEL = [240, 200, 72];
const FUNNEL_MID = [216, 152, 48];
const FUNNEL_DARK = [184, 88, 32];
const FUNNEL_RIM = [136, 104, 56];
const RUST = [184, 88, 32];
const RUST_DARK = [136, 104, 56];
const STEEL_DARK = [64, 64, 80];

/** A cheap, repeatable scatter in [0, 1) for a pair of whole numbers. */
const scatter = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

// 1. Her aft funnel is gone: the deck where it stood, and a stump of it.
const work = Array.from({ length: liner.height * TILE }, (_, y) =>
  Array.from({ length: liner.width * TILE }, (_, x) => source(x, y)),
);
const AFT_FUNNEL = { left: 91, right: 105, top: 9, stump: 18 };
for (let y = AFT_FUNNEL.top; y < AFT_FUNNEL.stump; y += 1) {
  for (let x = AFT_FUNNEL.left; x <= AFT_FUNNEL.right; x += 1) {
    if (y < 13) work[y][x] = null;
    else if (y === 13) work[y][x] = HULL_DARK;
    else work[y][x] = PALE;
  }
}
// The stump's broken top: the dark inside of the pipe, and a jagged rim.
for (let x = AFT_FUNNEL.left + 2; x <= AFT_FUNNEL.right - 2; x += 1) {
  const jag = scatter(x, 3) > 0.5 ? 1 : 0;
  work[AFT_FUNNEL.stump - jag][x] = FUNNEL_RIM;
  work[AFT_FUNNEL.stump + 1 - jag][x] = OUTLINE;
}

// 2. Rust run down from every porthole on her hull.
for (let y = 0; y < work.length; y += 1) {
  for (let x = 0; x < work[y].length; x += 1) {
    if (!same(work[y][x], STEEL_DARK) || !same(work[y + 1]?.[x] ?? null, HULL)) continue;
    const run = 2 + Math.floor(scatter(x, y) * 4);
    for (let d = 1; d <= run && same(work[y + d]?.[x] ?? null, HULL); d += 1) {
      if ((x + y + d) % 2 === 0 || d === 1) work[y + d][x] = d === 1 ? RUST : RUST_DARK;
    }
  }
}

// 3. Her back broken behind the bridge: the bow lifted on the reef, the
// stern dropped and pulled away from it, and the sea in the gap between.
const BREAK = 70;
/** How far the stern has pulled away east. */
const PULLED = 3;
const lift = (x) => (x < BREAK ? -Math.floor((BREAK - x) / 32) : 3 + Math.floor((x - BREAK) / 22));
const WATERLINE = 55;
const image = Array.from({ length: H }, () => Array.from({ length: W }, () => null));
for (let y = 0; y < work.length; y += 1) {
  for (let x = 0; x < work[y].length; x += 1) {
    const colour = work[y][x];
    if (colour === null) continue;
    const tx = x >= BREAK ? x + PULLED : x;
    const ty = y + lift(x);
    if (ty < 0 || ty >= H || tx >= W) continue;
    // What settles past her waterline is under the sea, and shows as its shadow.
    image[ty][tx] = x >= BREAK && ty >= WATERLINE - 2 && !same(colour, SEA_SHADOW) ? SEA_SHADOW : colour;
  }
}
// The gap: narrow at her deck and wide at her keel, her torn decks dark in it
// and the sea in its foot. Its two faces are her outline.
const DECK = 15;
for (let y = DECK; y < WATERLINE + 2; y += 1) {
  const spread = Math.floor(((y - DECK) * (PULLED + 3)) / (WATERLINE - DECK));
  const west = BREAK - 1 - Math.floor(spread / 2) + (scatter(y, 7) > 0.65 ? -1 : 0);
  const east = BREAK + PULLED + Math.ceil(spread / 2) + (scatter(y, 9) > 0.65 ? 1 : 0);
  const anyHull = image[y].slice(west - 2, east + 3).some((colour) => colour !== null && !same(colour, SEA_SHADOW));
  if (!anyHull) continue;
  for (let x = west; x <= east; x += 1) {
    if (x === west || x === east) image[y][x] = OUTLINE;
    else if (y >= WATERLINE - 4) image[y][x] = y === WATERLINE - 4 || scatter(x, y) > 0.7 ? WHITE : SEA_SHADOW;
    else image[y][x] = (y - DECK) % 6 === 5 && scatter(x, y) > 0.3 ? HULL_DARK : STEEL_DARK;
  }
}
// White water round her settled stern, where the sea comes over her.
for (let x = BREAK; x < W; x += 1) {
  for (let y = WATERLINE - 4; y < WATERLINE + 2; y += 1) {
    if (!same(image[y]?.[x] ?? null, SEA_SHADOW)) continue;
    const above = image[y - 1]?.[x] ?? null;
    if (above !== null && !same(above, SEA_SHADOW) && scatter(x, y) > 0.35) image[y][x] = WHITE;
  }
}

// 4. The hole in her side, where the salvage stage goes in: in the tile
// a door is drawn in (column 2 of the bottom row), down to her waterline.
const HOLE = { x: 40, y: 49 };
const holeShape = [
  '..XXXX..',
  '.XXXXXXX',
  'XXXXXXXX',
  'XXXXXXX.',
  'XXXXXXXX',
  '.XXXXXX.',
];
holeShape.forEach((row, dy) => {
  [...row].forEach((mark, dx) => {
    const x = HOLE.x - 4 + dx;
    const y = HOLE.y + dy;
    if (mark !== 'X') {
      if (image[y][x] !== null && scatter(x, y) > 0.5) image[y][x] = RUST;
      return;
    }
    image[y][x] = OUTLINE;
  });
});
// The torn plates round it, lit on their lower lips.
for (let dx = -3; dx <= 3; dx += 1) image[HOLE.y + holeShape.length][HOLE.x + dx] = PALE;

// 5. Her funnel, lying on its side in the sea off her stern, its mouth to the
// west: the dark inside of it inside its rim, its yellow band and its shade.
const fallen = [
  '...rrrrdddddddd.',
  '..rxxxrbbbbbbbbd',
  '.rxxxxxrbbbbbbbd',
  '.rxxxxxreeeeeeed',
  '.rxxxxxreeeeeeed',
  '.rxxxxxrcccccccd',
  '..rxxxrcccccccd.',
  '...rrrroooooooo.',
];
const FALLEN = { x: W - 17, y: 44 };
const key = { d: OUTLINE, r: FUNNEL_RIM, b: FUNNEL, e: FUNNEL_MID, c: FUNNEL_DARK, x: OUTLINE, o: SEA_SHADOW };
fallen.forEach((row, dy) => {
  [...row].forEach((mark, dx) => {
    if (mark === '.') return;
    image[FALLEN.y + dy][FALLEN.x + dx] = key[mark];
  });
});
// The sea breaking along it.
for (let dx = 2; dx < 15; dx += 1) {
  if (scatter(dx, 40) > 0.35) image[FALLEN.y + fallen.length - 1][FALLEN.x + dx] = WHITE;
}

for (let y = 0; y < H; y += 1) {
  for (let x = 0; x < W; x += 1) {
    if (image[y][x] !== null) setPixel(sheet, x, y, image[y][x]);
  }
}

// --- The sheet and where each piece landed ----------------------------------
writePng(new URL('../public/assets/frlg-ship.png', import.meta.url).pathname, sheet);

const entries = [
  `  '${WRECK.name}': { column: 0, row: 0, width: ${WRECK.width}, height: ${WRECK.height} },`,
  ...PIECES.map(
    (piece, ordinal) =>
      `  '${piece.name}': { column: ${ordinal % SHEET_COLUMNS}, row: ${WRECK.height + Math.floor(ordinal / SHEET_COLUMNS)}, width: 1, height: 1 },`,
  ),
];
writeFileSync(
  new URL('../src/game/world/generated/shipPieces.ts', import.meta.url),
  `// Generated by scripts/cut-frlg-ship.mjs from pret/pokefirered at ${PRET_COMMIT}.
// Do not edit: re-run the script.

/** The sheet The Wreck's liner and her hold are drawn from. */
export const SHIP_SHEET = {
  imagePath: 'assets/frlg-ship.png',
  columns: ${SHEET_COLUMNS},
  rows: ${WRECK.height + pieceRows},
} as const;

/** Where each named piece sits on the sheet, in tiles. */
export const SHIP_PIECES = {
${entries.join('\n')}
} as const;

export type ShipPieceName = keyof typeof SHIP_PIECES;
`,
);
console.log('wrote public/assets/frlg-ship.png and src/game/world/generated/shipPieces.ts');
