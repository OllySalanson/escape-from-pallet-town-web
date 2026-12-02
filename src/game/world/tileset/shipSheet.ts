import { SHIP_PIECES, SHIP_SHEET, type ShipPieceName } from '../generated/shipPieces';
import { tileReader, type PropCell, type PropDefinition } from './catalogue';

/**
 * The sheet The Wreck is drawn from (`scripts/cut-frlg-ship.mjs`): the liner
 * Vermilion moors, painted wrecked - her back broken, her stern settled, her
 * aft funnel in the sea - and her Forward Hold, cut from FireRed's own S.S.
 * Anne: the white wall with its rail and portholes, the planked deck, the
 * galley's drums. Nothing here knows a coordinate on the sheet: the cut
 * script writes where each named piece landed (`generated/shipPieces.ts`).
 *
 * Numbered from 34000, clear of every other sheet the loader fetches
 * (`catalogue.test.ts` holds the whole list apart).
 */
export const SHIP_SHEET_SOURCE = tileReader(
  {
    textureKey: 'frlgShip',
    imagePath: SHIP_SHEET.imagePath,
    columns: SHIP_SHEET.columns,
    rows: SHIP_SHEET.rows,
  },
  34000,
);

/** One cell of a named piece, as a tile number in the shared index space. */
export function shipTile(name: ShipPieceName, dx = 0, dy = 0): number {
  const piece = SHIP_PIECES[name];
  if (dx < 0 || dy < 0 || dx >= piece.width || dy >= piece.height) {
    throw new Error(`cell ${dx},${dy} is outside '${name}'`);
  }
  return SHIP_SHEET_SOURCE.at(piece.column + dx, piece.row + dy);
}

/**
 * A named piece as a landmark, its collision drawn beside it as rows of `#`
 * (solid), `.` (stood on) and `-` (nothing drawn there); solid all over unless
 * it says otherwise.
 */
export function shipProp(name: ShipPieceName, label: string, solid?: readonly string[]): PropDefinition {
  const piece = SHIP_PIECES[name];
  const mask = solid ?? Array.from({ length: piece.height }, () => '#'.repeat(piece.width));
  if (mask.length !== piece.height || mask.some((row) => row.length !== piece.width)) {
    throw new Error(`the collision drawn for '${name}' is not ${piece.width}x${piece.height}`);
  }
  const cells: PropCell[] = [];
  for (let y = 0; y < piece.height; y += 1) {
    for (let x = 0; x < piece.width; x += 1) {
      const letter = mask[y][x];
      cells.push(letter === '-' ? { tile: -1, solid: false } : { tile: shipTile(name, x, y), solid: letter === '#' });
    }
  }
  return { label, width: piece.width, height: piece.height, cells };
}

/**
 * The wreck on the reef, ten tiles by four: her hull is wall wherever she is
 * drawn, and so is her funnel in the sea off her stern. The hole in her side
 * (`ss-anne`'s door, the third cell of her bottom row) is opened by the file's
 * door list, as the liner's is.
 */
export const WRECKED_LINER = shipProp('ship.wreck', 'wreck', [
  '--#######-',
  '##########',
  '##########',
  '##########',
]);
