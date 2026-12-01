import { ITEMS, formatMoney, isCurrency } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import { SEARCH_LEAVE_LINE, SEARCH_ROWS, searchTakeKeys, type SearchRow } from './cacheSearch';
import type { WorldLoot } from './loot';

/**
 * Two or more things lying on one tile are a pile, and a pile is taken as a
 * cache is: the search panel lists every piece with its own picture and the
 * number key - or, on a phone, the tap - that takes it, and SPACE takes all.
 *
 * The captain, 1 Dec 2026: a Great Ball the full pack refused, and the Poke
 * Ball put down to make room for it, lay on one tile. Stepping back picked up
 * what fitted and refused the rest in one line, with only the top piece's
 * picture on the ground to say what was there: "when multiple items are
 * stacked in the same place, bring up the same one, two, three, four search
 * option like you do when you're looking at a crate".
 *
 * Unlike a cache, nothing in a pile is hidden: it is lying in the open, so
 * every piece is there to take the moment the panel opens. One piece on its
 * own is still picked up by stepping on it, as it always was.
 */

/** What the search panel calls a pile: not a thing with a name, the ground. */
export const PILE_TITLE = 'ON THE GROUND';

/** How many pieces on one tile make it a pile rather than a find. */
export const PILE_SIZE = 2;

/** The pieces still lying on `tile`, in the order they were laid there. */
export function piecesOnTile(
  loot: readonly WorldLoot[],
  tile: GridPosition,
  collected: ReadonlySet<string>,
): WorldLoot[] {
  return loot.filter((piece) => piece.position.x === tile.x && piece.position.y === tile.y && !collected.has(piece.id));
}

/** Whether what lies on a tile is a pile, taken by the panel rather than by the step. */
export function isPile(pieces: readonly WorldLoot[]): boolean {
  return pieces.length >= PILE_SIZE;
}

/** A piece as its row names it: money as a sum, anything else by name and how many. */
export function pileName(piece: Pick<WorldLoot, 'itemId' | 'quantity'>): string {
  if (isCurrency(piece.itemId)) {
    return formatMoney(piece.quantity);
  }
  const name = ITEMS[piece.itemId].displayName.toUpperCase();
  return piece.quantity > 1 ? `${name} x${piece.quantity}` : name;
}

/** One piece of an open pile: what it is, and whether it has been picked up since the panel opened. */
export interface PilePiece {
  readonly loot: WorldLoot;
  readonly taken: boolean;
}

/** The panel's rows for a pile: every piece by name with its key, and one taken since struck as TAKEN. */
export function pileRows(pieces: readonly PilePiece[]): SearchRow[] {
  return pieces.slice(0, SEARCH_ROWS).map(({ loot, taken }, index): SearchRow =>
    taken
      ? { key: null, itemId: loot.itemId, text: `${pileName(loot)} - TAKEN`, status: 'taken' }
      : { key: String(index + 1), itemId: loot.itemId, text: pileName(loot), status: 'found' },
  );
}

/** The pieces of an open pile that can still be taken, by index. */
export function pileToTake(pieces: readonly PilePiece[]): number[] {
  return pieces.flatMap((piece, index) => (piece.taken ? [] : [index]));
}

/** The panel's last lines for a pile, as a cache's: why a key was refused, the keys, and how to leave. */
export function pileFooter(pieces: readonly PilePiece[], said: string | null, touch: boolean): string[] {
  return [...(said ? [said] : []), searchTakeKeys(pileToTake(pieces), touch), SEARCH_LEAVE_LINE];
}
