import { ITEMS, formatMoney, isCurrency } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import { SEARCH_LEAVE_LINE, SEARCH_ROWS, searchTakeKeys, takeableRows, type SearchRow } from './cacheSearch';
import type { WorldLoot } from './loot';

/**
 * Two or more things lying on one tile are a pile, and a pile is taken as a
 * cache is: the search panel lists every thing with its own picture and the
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

/**
 * The panel's rows for a pile, one to a thing, as a cache's are: two Repels
 * lying apart on one tile are REPEL x2 and one key takes both, and a thing
 * all picked up since the panel opened is struck as TAKEN.
 */
export function pileRows(pieces: readonly PilePiece[]): SearchRow[] {
  const groups: number[][] = [];
  pieces.forEach(({ loot }, index) => {
    const same = groups.find((group) => pieces[group[0]].loot.itemId === loot.itemId);
    if (same) {
      same.push(index);
    } else {
      groups.push([index]);
    }
  });
  return groups.slice(0, SEARCH_ROWS).map((group, row): SearchRow => {
    const { itemId } = pieces[group[0]].loot;
    const takes = group.filter((index) => !pieces[index].taken);
    const quantity = (takes.length > 0 ? takes : group).reduce((sum, index) => sum + pieces[index].loot.quantity, 0);
    const name = pileName({ itemId, quantity });
    // As a cache's row (`SearchRow.room`): all of it there, and struck through.
    const whole = pileName({ itemId, quantity: group.reduce((sum, index) => sum + pieces[index].loot.quantity, 0) });
    const room = [{ key: String(row + 1), text: whole }, { key: null, text: `${whole} - TAKEN` }];
    return takes.length > 0
      ? { key: String(row + 1), itemId, text: name, status: 'found', takes, room }
      : { key: null, itemId, text: `${name} - TAKEN`, status: 'taken', takes: [], room };
  });
}

/** The pieces of an open pile that can still be taken, by index. */
export function pileToTake(pieces: readonly PilePiece[]): number[] {
  return pieces.flatMap((piece, index) => (piece.taken ? [] : [index]));
}

/** The panel's last lines for a pile, as a cache's: why a key was refused, the keys, and how to leave. */
export function pileFooter(pieces: readonly PilePiece[], said: string | null, touch: boolean): string[] {
  return [...(said ? [said] : []), searchTakeKeys(takeableRows(pileRows(pieces)), touch), SEARCH_LEAVE_LINE];
}
