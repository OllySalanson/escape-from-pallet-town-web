// Draws THE RAID ARENA's outside onto `public/assets/raid-arena.png`, and
// writes `src/game/base/generated/raidArenaPieces.ts`.
//
//   node scripts/draw-raid-arena.mjs
//
// The Arena stood at the west end of the harbour as Saffron's Gym with RAID on
// its plate, until the captain called it "pretty shit" (29 Nov 2026) and picked
// the first-hour plan's colosseum instead: a round building of stepped stands
// round the pit, at the top of an avenue of stone statues of the three Kanto
// fossils - the Pokémon that died out. Everything here is drawn a pixel at a
// time, in FireRed's conventions (one colour ramp per material, an ordered
// dither in sixteenths, a hard one-pixel outline, the light from the top left,
// every colour on the GBA's 15-bit grid):
//
// - `raid-arena/colosseum.mjs` ray-marches a heightfield of the building, seen
//   the way FireRed sees a town, so every curve and every hidden seat is true;
//   23 tiles wide and 15 tall, symmetric to the pixel, the tunnel the three
//   middle tiles of its bottom row;
// - `raid-arena/statue.mjs` carves AERODACTYL, OMASTAR and KABUTOPS from their
//   own FireRed fronts (`public/assets/pokemon/front/`), enlarged with Scale2x
//   and relit as weathered stone on plinths of whole tiles;
// - `raid-arena/props.mjs` draws the fire bowls (four frames of flame) and the
//   red runner from the tunnel down the avenue.
//
// The two AERODACTYL stand either side of the tunnel with their wings over the
// colosseum's front, and KABUTOPS's crest over the east one's plinth, so the
// statues are drawn onto the colosseum here, back to front, and the five are
// one piece: a tile is one picture, and two pieces on one tile would be one of
// them. Each piece's collision is read off its own art: a cell is
// solid where at least a tenth of it is drawn (`invisibleWalls.test.ts`'s own
// share), so nothing solid is invisible and nothing drawn thickly is walked
// through; the generated module carries it, and `raidArenaSheet.ts` reads it.
//
// The crowd in the stands is drawn as three layers of its own - a scattering, a
// crowd, a full house - onto `public/assets/raid-arena-crowd.png`, so the
// harbour can fill the stands as a save comes home from more raids.
//
// Nothing here is taken from anywhere else but the fronts it carves;
// `public/assets/ASSET_PROVENANCE.md` records it. Edit the scripts and run this
// again, never the PNGs.
import { writeFileSync } from 'node:fs';
import { COLOSSEUM } from './raid-arena/colosseum.mjs';
import { monument } from './raid-arena/statue.mjs';
import { brazier, runner } from './raid-arena/props.mjs';
import { alpha, blit, flipped, image, save } from './raid-arena/px.mjs';

const ROOT = new URL('../', import.meta.url);
const TILE = 16;

/** Below this share of a tile drawn, a cell is walked over rather than shut: `invisibleWalls.test.ts`'s `LEAST_DRAWN`. */
const LEAST_DRAWN = 0.1;

// --- The pieces ----------------------------------------------------------

const aerodactyl = monument(142, 1, { seed: 7, plinthPx: 32, sign: 'amber', plinthTiles: 5 });
// The east AERODACTYL's plinth is carved bare: KABUTOPS stands in front of it
// a row higher than OMASTAR does on the west, and its crest covered all of the
// amber but its top two pixels, a spark of orange on the tip of the crest (the
// first session's look, 9 Dec 2026). The west one's amber is in plain view.
const aerodactylBehindKabutops = monument(142, 1, { seed: 7, plinthPx: 32, plinthTiles: 5 });
const omastar = monument(139, 1, { seed: 3, plinthPx: 28, sign: 'helix', plinthTiles: 5 });
const kabutops = monument(141, 1, { seed: 5, plinthPx: 28, sign: 'dome', plinthTiles: 4 });

/**
 * The colosseum and the statues before it, one picture, each laid on whole
 * tiles and drawn back to front by the row it stands on: the building two
 * tiles in from the west edge; an AERODACTYL either side of the tunnel, nine
 * tiles wide, its plinth's foot on the fifth row under the building's and its
 * wings over the building's front; and OMASTAR and KABUTOPS half way down the
 * avenue, either side of it a tile clear of its stone, their plinths' feet
 * on the same row. The two on the west are turned to face the avenue.
 */
const ARENA_AT = { x: 2, y: 0 };
const STATUES = [
  { picture: flipped(aerodactyl), x: 0, y: 9 },
  { picture: aerodactylBehindKabutops, x: 18, y: 9 },
  { picture: kabutops, x: 17, y: 17 },
  { picture: flipped(omastar), x: 3, y: 18 },
];
const arenaWidth = 27;
const arenaHeight = 26;
const arena = image(arenaWidth * TILE, arenaHeight * TILE);
blit(arena, COLOSSEUM.sheet, ARENA_AT.x * TILE, ARENA_AT.y * TILE);
for (const statue of [...STATUES].sort((a, b) => a.y + a.picture.height / TILE - (b.y + b.picture.height / TILE))) {
  blit(arena, statue.picture, statue.x * TILE, statue.y * TILE);
}

/**
 * The colosseum's far side: the rows of the arena piece above where the
 * building is at its widest, which nobody can reach - its far parapet, the
 * flags along it and the striped canopy stand against the wood behind it.
 */
const FAR_SIDE_ROWS = 4;

/**
 * Where the arena piece stands on open ground: from the row under the
 * colosseum's foot down, the forecourt and the avenue's lawn. Above it the
 * colosseum stands in the wood, so what is empty there is trees.
 */
const OPEN_GROUND_FROM = ARENA_AT.y + 15;

/** The tunnel's mouth, in the arena piece's own cells: the three middle tiles of the colosseum's bottom row. */
const TUNNEL = [0, 1, 2].map((dx) => [ARENA_AT.x + 10 + dx, ARENA_AT.y + 14]);

const flames = [0, 1, 2, 3].map((frame) => brazier(frame));

// --- The sheet -----------------------------------------------------------

const SHEET_COLUMNS = 30;
const SHEET_ROWS = 26;

/** Where each piece sits on the sheet, in tiles. */
const PIECES = {
  arena: { column: 0, row: 0, picture: arena, farSide: FAR_SIDE_ROWS, openFrom: OPEN_GROUND_FROM },
  fireBowl0: { column: 27, row: 0, picture: flames[0] },
  fireBowl1: { column: 28, row: 0, picture: flames[1] },
  fireBowl2: { column: 27, row: 2, picture: flames[2] },
  fireBowl3: { column: 28, row: 2, picture: flames[3] },
  runner: { column: 27, row: 4, picture: runner('mid') },
  runnerFoot: { column: 27, row: 5, picture: runner('foot') },
};

const sheet = image(SHEET_COLUMNS * TILE, SHEET_ROWS * TILE);
const table = {};
for (const [name, piece] of Object.entries(PIECES)) {
  const { picture } = piece;
  if (picture.width % TILE || picture.height % TILE) throw new Error(`${name} is not whole tiles: ${picture.width}x${picture.height}`);
  const width = picture.width / TILE;
  const height = picture.height / TILE;
  if (piece.column + width > SHEET_COLUMNS || piece.row + height > SHEET_ROWS) throw new Error(`${name} runs off the sheet`);
  for (const [other, placed] of Object.entries(table)) {
    const apart =
      piece.column >= placed.column + placed.width ||
      placed.column >= piece.column + width ||
      piece.row >= placed.row + placed.height ||
      placed.row >= piece.row + height;
    if (!apart) throw new Error(`${name} lies over ${other} on the sheet`);
  }
  blit(sheet, picture, piece.column * TILE, piece.row * TILE);
  // Each cell: ' ' nothing drawn, '.' drawn thinly and walked over, '^' drawn
  // thinly where nobody can walk - the far side of a building, against the
  // wood behind it, or walled in - and solid with what is round it, '#' solid.
  const cells = [];
  for (let y = 0; y < height; y += 1) {
    let row = '';
    for (let x = 0; x < width; x += 1) {
      let drawn = 0;
      for (let py = 0; py < TILE; py += 1) {
        for (let px = 0; px < TILE; px += 1) if (alpha(picture, x * TILE + px, y * TILE + py) > 0) drawn += 1;
      }
      const thin = drawn / (TILE * TILE) < LEAST_DRAWN;
      row += drawn === 0 ? ' ' : !thin ? '#' : y < (piece.farSide ?? 0) ? '^' : '.';
    }
    cells.push(row);
  }
  // A thin cell is walked over only if a walker can get to it: one walled in
  // by a statue's own limbs, or against the wood at the colosseum's foot, is
  // solid with what is round it. Walked in from the piece's open ground.
  if (piece.openFrom !== undefined) {
    const open = (x, y) => cells[y][x] === '.' || (cells[y][x] === ' ' && y >= piece.openFrom);
    const reached = new Set();
    const queue = [];
    for (let y = piece.openFrom; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const border = x === 0 || x === width - 1 || y === height - 1;
        if (border && open(x, y)) {
          reached.add(`${x},${y}`);
          queue.push([x, y]);
        }
      }
    }
    while (queue.length > 0) {
      const [x, y] = queue.shift();
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height || reached.has(`${nx},${ny}`) || !open(nx, ny)) continue;
        reached.add(`${nx},${ny}`);
        queue.push([nx, ny]);
      }
    }
    for (let y = 0; y < height; y += 1) {
      const row = [...cells[y]];
      for (let x = 0; x < width; x += 1) {
        if (reached.has(`${x},${y}`)) continue;
        if (row[x] === '.') row[x] = '^';
        if (row[x] === ' ' && y >= piece.openFrom) throw new Error(`${name}: open ground at ${x},${y} is walled in by the statues`);
      }
      cells[y] = row.join('');
    }
  }
  table[name] = { column: piece.column, row: piece.row, width, height, cells };
}

save(sheet, new URL('public/assets/raid-arena.png', ROOT).pathname);

// The crowd's three layers side by side, a frame each, the size of the colosseum.
const crowd = image(COLOSSEUM.width * COLOSSEUM.crowdLayers.length, COLOSSEUM.height);
COLOSSEUM.crowdLayers.forEach((layer, index) => blit(crowd, layer, index * COLOSSEUM.width, 0));
save(crowd, new URL('public/assets/raid-arena-crowd.png', ROOT).pathname);

const pieceLines = Object.entries(table)
  .map(
    ([name, piece]) =>
      `  ${name}: {\n    column: ${piece.column},\n    row: ${piece.row},\n    width: ${piece.width},\n    height: ${piece.height},\n    cells: [\n${piece.cells
        .map((row) => `      '${row}',`)
        .join('\n')}\n    ],\n  },`,
  )
  .join('\n');

const generated = `// Generated by scripts/draw-raid-arena.mjs. Do not edit: edit the script and run it again.

/** The sheet the pieces are drawn on, in tiles. */
export const RAID_ARENA_SHEET_SIZE = { columns: ${SHEET_COLUMNS}, rows: ${SHEET_ROWS} } as const;

/** The crowd's picture: one frame a layer, each the colosseum's size in pixels. */
export const RAID_ARENA_CROWD = { frameWidth: ${COLOSSEUM.width}, frameHeight: ${COLOSSEUM.height}, frames: ${COLOSSEUM.crowdLayers.length} } as const;

/** Where the colosseum stands in the arena piece, in its cells: what the Arena's caption is seated against. */
export const COLOSSEUM_IN_PIECE = { x: ${ARENA_AT.x}, y: ${ARENA_AT.y}, width: ${COLOSSEUM.width / TILE}, height: ${COLOSSEUM.height / TILE} } as const;

/** The tunnel's mouth, in the arena piece's own cells: its doorway. */
export const TUNNEL_CELLS: readonly (readonly [number, number])[] = [${TUNNEL.map(([x, y]) => `[${x}, ${y}]`).join(', ')}];

/**
 * Where each piece sits on the sheet, in tiles, and what each of its cells is,
 * read off the art: ' ' nothing drawn, '.' drawn thinly (under a tenth) and
 * walked over, '^' drawn thinly where nobody can walk to it - the colosseum's
 * far side against the wood, or walled in by a statue's limbs - and solid with
 * what is round it, '#' solid.
 */
export const RAID_ARENA_PIECES = {
${pieceLines}
} as const;
`;
writeFileSync(new URL('src/game/base/generated/raidArenaPieces.ts', ROOT).pathname, generated);
console.log(
  Object.entries(table)
    .map(([name, piece]) => `${name} ${piece.width}x${piece.height} at ${piece.column},${piece.row}`)
    .join('\n'),
);
