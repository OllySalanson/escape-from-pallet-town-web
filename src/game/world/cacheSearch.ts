import { cellsFor } from '../items/itemGrid';
import { formatMoney, isCurrency, ITEMS, type ItemId } from '../items/items';
import type { WorldPoi } from './pois';
import { keyHint } from '../input/keyBindings';
import type { FindTier } from './trainerBags';

/**
 * Searching a cache: what is in it comes to light a piece at a time, and the
 * player takes what they want of it while the world goes on.
 *
 * The captain, 2026-10-29: "in Tarkov you search dead bodies and you search
 * crates; here it's just like there's a crate that has two Poke Balls and you
 * pick it up. I feel like we should search crates." A cache used to pay out
 * whole the moment it was touched, so it was a waypoint rather than a choice.
 * Now opening one starts a search: a short wait for the lid, then each piece
 * after its own wait - longer for a bigger thing - and every piece that has
 * come to light can be taken into the pack, or left. The search is the
 * player's own time: the raid clock runs through it and the hunter keeps
 * coming, so a strongroom is a decision to stand still for four seconds with
 * somebody on your tail, and a spring is a moment.
 *
 * Nothing is lost by walking away. Every step away closes the search, and the
 * cache keeps what was not taken and what has already come to light, so
 * coming back carries on where it stopped (`CacheSearchState`, kept on the
 * raid's session so a fight does not forget it). A cache is spent - its
 * figure taken off the map - only once every piece is in somebody's pack.
 *
 * What a cache holds is untouched: the same reward rows, pieced out one unit
 * at a time ("2 Poke Balls" is two pieces), so the payout is exactly what it
 * was and only how it is taken has changed.
 */

/** One thing in a cache: a single unit of one of its reward rows. */
export interface SearchPiece {
  readonly itemId: ItemId;
  /** The squares it takes in the pack, which is what makes it slower to find. */
  readonly squares: number;
  /** A dropped bag's find, and how rare (`trainerBags.ts`); absent for everything else. */
  readonly find?: FindTier;
}

/** How long the lid takes before the first piece can come to light. */
export const SEARCH_OPEN_MS = 400;
/** How long every piece takes to come to light, before its size. */
export const SEARCH_PIECE_MS = 350;
/** And for each square it takes in the pack. */
export const SEARCH_SQUARE_MS = 150;

/**
 * A cache's caption once a search of it has begun and something is still in it.
 * It said "SEARCHED: 1 LEFT", which read as "already emptied": players walked
 * off caches still holding what they had come for, four times in one raid (AI
 * playtest, 20 Nov 2026).
 */
export function openedCacheLine(piecesLeft: number): string {
  return `OPENED: ${piecesLeft} STILL INSIDE`;
}

/** What searching a cache comes to, in pieces, in the order they come to light. */
export function searchPieces(reward: WorldPoi['reward']): SearchPiece[] {
  // A bag's find is one find however many of it there are: its first piece
  // comes to light as the find, named and sounded, and the rest as itself -
  // a pair of Lockpicks announced twice reads as two finds, or as a fault.
  return reward.flatMap(({ itemId, quantity, find }) =>
    Array.from({ length: quantity }, (_, unit) => ({
      itemId,
      squares: cellsFor(itemId, 1),
      ...(find && unit === 0 ? { find } : {}),
    })),
  );
}

/** How long one piece takes to come to light. */
export function pieceSearchMs(piece: SearchPiece): number {
  return SEARCH_PIECE_MS + SEARCH_SQUARE_MS * piece.squares;
}

/** How long a whole cache takes to search, from the lid to its last piece. */
export function searchDurationMs(pieces: readonly SearchPiece[]): number {
  return pieces.reduce((total, piece) => total + pieceSearchMs(piece), SEARCH_OPEN_MS);
}

/** How many pieces have come to light after `searchedMs` of searching. */
export function piecesRevealed(pieces: readonly SearchPiece[], searchedMs: number): number {
  let at = SEARCH_OPEN_MS;
  let revealed = 0;
  for (const piece of pieces) {
    at += pieceSearchMs(piece);
    if (searchedMs < at) {
      break;
    }
    revealed += 1;
  }
  return revealed;
}

/**
 * Where a cache's search has got to. Kept per cache for the rest of the raid
 * (`ActiveRunSession.cachesSearched`), so a search walked away from, or broken
 * off by a fight, carries on where it stopped.
 */
export interface CacheSearchState {
  /** Time spent searching it, all told: what has come to light is read off this. */
  readonly searchedMs: number;
  /** The pieces taken out of it, by their index in `searchPieces`. */
  readonly taken: readonly number[];
}

export const FRESH_SEARCH: CacheSearchState = { searchedMs: 0, taken: [] };

/** The search after `deltaMs` more of it, never past the time the whole cache takes. */
export function searchOn(state: CacheSearchState, pieces: readonly SearchPiece[], deltaMs: number): CacheSearchState {
  const searchedMs = Math.min(searchDurationMs(pieces), state.searchedMs + Math.max(0, deltaMs));
  return searchedMs === state.searchedMs ? state : { ...state, searchedMs };
}

/** Whether every piece has come to light. */
export function searchFinished(state: CacheSearchState, pieces: readonly SearchPiece[]): boolean {
  return piecesRevealed(pieces, state.searchedMs) >= pieces.length;
}

/** Whether every piece has been taken: the cache is spent. */
export function cacheEmptied(state: CacheSearchState, pieces: readonly SearchPiece[]): boolean {
  return pieces.every((_piece, index) => state.taken.includes(index));
}

/** The pieces that have come to light and are still in the cache, by index. */
export function piecesToTake(state: CacheSearchState, pieces: readonly SearchPiece[]): number[] {
  const revealed = piecesRevealed(pieces, state.searchedMs);
  return pieces.map((_piece, index) => index).filter((index) => index < revealed && !state.taken.includes(index));
}

/** The search with `index` taken. Only a piece that has come to light and is still there can be. */
export function takePiece(state: CacheSearchState, pieces: readonly SearchPiece[], index: number): CacheSearchState | null {
  return piecesToTake(state, pieces).includes(index) ? { ...state, taken: [...state.taken, index] } : null;
}

/** The most rows a search lists, one to a number key. A bigger cache lists the rest as one line. */
export const SEARCH_ROWS = 6;

export type SearchRowStatus = 'found' | 'taken' | 'searching' | 'hidden';

export interface SearchRow {
  /** The number key that takes it, while it can be taken. */
  readonly key: string | null;
  readonly itemId: ItemId | null;
  readonly text: string;
  readonly status: SearchRowStatus;
  /** A rare or treasure find that has come to light, which the panel inks apart. */
  readonly prize?: 'rare' | 'treasure';
  /**
   * The pieces its key, tap or drag takes now, by index: every one of its
   * kind that has come to light and is still there. Empty while it cannot be
   * taken.
   */
  readonly takes: readonly number[];
  /**
   * Every way this row will read before the panel goes - its thing found
   * whole, taken, still being searched - which the panel is made wide enough
   * for from the moment it opens. Sized only to the words of the moment, it
   * jumped about 35 pixels wider as a row was struck through as TAKEN (the
   * cheat-sheet pass on MEOWTH'S HOARD, 7 Dec 2026).
   */
  readonly room: readonly SearchRowWords[];
}

/** A row's words before the panel draws them: its key, if it has one, and its thing. */
export type SearchRowWords = Pick<SearchRow, 'key' | 'text'>;

/**
 * Whether a piece is a find worth announcing: a rare or a treasure out of a
 * beaten trainer's bag. It comes to light with the prize sound, its row says
 * what it is, and the panel inks it apart - the moment the bag was searched
 * for should not read like the Potion above it.
 */
export function isPrizeFind(piece: SearchPiece): piece is SearchPiece & { readonly find: 'rare' | 'treasure' } {
  return piece.find === 'rare' || piece.find === 'treasure';
}

/** What a prize find's row adds to its name. */
export const PRIZE_FIND_WORD: Readonly<Record<'rare' | 'treasure', string>> = {
  rare: 'RARE FIND',
  treasure: 'TREASURE!',
};

/** How many of a thing a row says: nothing for one, "x2" for two, as the pack and a pile say it. */
export function countWord(count: number): string {
  return count > 1 ? ` x${count}` : '';
}

/**
 * The pieces a search lists on one row each: a run of the same thing is one
 * row. A pair of Lockpicks is one find, and listed one to a row it read
 * "LOCKPICK - RARE FIND" then a plain "LOCKPICK", as if an everyday thing had
 * turned up after the prize (the captain, 3 Dec 2026: "a repel, a rare find,
 * and then another repel right afterwards"). Pokemon's bag, a pile on the
 * ground and a Tarkov stack all say it once, with how many.
 */
export function searchGroups(pieces: readonly SearchPiece[]): number[][] {
  const groups: number[][] = [];
  pieces.forEach((piece, index) => {
    const last = groups[groups.length - 1];
    if (last && pieces[last[0]].itemId === piece.itemId) {
      last.push(index);
    } else {
      groups.push([index]);
    }
  });
  return groups;
}

/**
 * What the search panel says, row by row, one row to a thing: a thing that
 * has come to light by name, how many of it, and the number key that takes
 * them all - its count going up as the rest of it comes to light - struck
 * through as TAKEN once all of it is in the pack, the next thing as SEARCHING
 * with as many dots as it is far along, and the rest as a row of question
 * marks: how many things are in a cache is known from the lid, what they are
 * is not.
 */
export function searchRows(state: CacheSearchState, pieces: readonly SearchPiece[]): SearchRow[] {
  const revealed = piecesRevealed(pieces, state.searchedMs);
  return searchGroups(pieces)
    .slice(0, SEARCH_ROWS)
    .map((group, row): SearchRow => {
      const { itemId } = pieces[group[0]];
      // Money is a sum, as the line that hands it over says it ("You found ₽10!"):
      // it came to light as POKÉDOLLARS x2, x3 ... x10 (the missions tester, 6 Dec 2026).
      const counted = (count: number) =>
        isCurrency(itemId) ? formatMoney(count) : `${ITEMS[itemId].displayName.toUpperCase()}${countWord(count)}`;
      const cameToLight = group.filter((index) => index < revealed);
      const takes = cameToLight.filter((index) => !state.taken.includes(index));
      const prize = group.map((index) => pieces[index]).find(isPrizeFind)?.find;
      const named = (count: number) => `${counted(count)}${prize ? ` - ${PRIZE_FIND_WORD[prize]}` : ''}`;
      const taken = `${counted(group.length)} - TAKEN`;
      // All of it found, struck through, and the longest SEARCHING: fewer of it reads no wider.
      const room = [{ key: String(row + 1), text: named(group.length) }, { key: null, text: taken }, { key: null, text: 'SEARCHING...' }];
      if (takes.length > 0) {
        return { key: String(row + 1), itemId, text: named(takes.length), status: 'found', ...(prize ? { prize } : {}), takes, room };
      }
      if (cameToLight.length === group.length) {
        return { key: null, itemId, text: taken, status: 'taken', takes: [], room };
      }
      if (group.includes(revealed)) {
        return { key: null, itemId: null, text: `SEARCHING${'.'.repeat(1 + searchProgress(state, pieces, revealed))}`, status: 'searching', takes: [], room };
      }
      return { key: null, itemId: null, text: '???', status: 'hidden', takes: [], room };
    });
}

/** The rows that a key, a tap or a drag takes something from now, by row. */
export function takeableRows(rows: readonly SearchRow[]): number[] {
  return rows.flatMap((row, index) => (row.takes.length > 0 ? [index] : []));
}

/** How far along the piece now being searched is, in three dots. */
function searchProgress(state: CacheSearchState, pieces: readonly SearchPiece[], index: number): number {
  const before = pieces.slice(0, index).reduce((total, piece) => total + pieceSearchMs(piece), SEARCH_OPEN_MS);
  const along = (state.searchedMs - before) / pieceSearchMs(pieces[index]);
  return Math.max(0, Math.min(2, Math.floor(along * 3)));
}

/** What the panel says under a piece the pack would not take. */
export function searchRefusal(itemId: ItemId): string {
  return `NO ROOM FOR ${ITEMS[itemId].displayName.toUpperCase()}: ${keyHint('B', 'PACK')}`;
}

/**
 * What the panel says when money was put down to make room for a find: a
 * trainer's prize filled the pack and the find in their bag would not go in
 * (Koga's ₽1800, and the TM40 AERIAL ACE in his pouch, gyms playtest 26 Nov 2026).
 */
export function searchMadeRoom(amount: string): string {
  return `PUT DOWN ${amount} TO MAKE ROOM`;
}

/**
 * Said in a box when something was put down to make room for a find, so what
 * lies underfoot is never a mystery: `forWhat` is the find (`the TM40 AERIAL
 * ACE`), or `it` straight after the find is said. It ended "It's on the ground
 * here.", after naming two things, and the MEDICINE BAG was found at the end
 * of a box about a rope (missions first-hour playtest, 6 Dec 2026).
 */
export function madeRoomLine(amount: string, forWhat: string): string {
  return `You put down ${amount} here to make room for ${forWhat}.`;
}

/** What the panel says when taking a piece made the pack re-seat itself round it. */
export const SEARCH_RESEATED = 'YOUR PACK RE-PACKED ITSELF';

/**
 * What a phone says for the number keys: a finger has none, and a row is
 * taken by tapping it where it is drawn (`ui/SearchPanel.ts`'s `rowAt`).
 * The captain, 1 Dec 2026: "it brings up one, two, three to pick things up.
 * But I obviously can't press those on a mobile."
 */
export const SEARCH_TAP_WORDS = 'TAP ONE TO TAKE';

/**
 * The keys that take what can be taken now: the numbers of those rows (by
 * row, `takeableRows`) - or, played by touch, a tap on them - then SPACE for
 * all of it. Shared by a
 * cache's search and a pile on the ground (`groundPile.ts`).
 *
 * Played by touch the two are parted by a dot. A keyboard's line has a keycap
 * at the head of each to part them, but a phone draws the line as one text
 * (`ui/keyedLine.ts`), and MEOWTH'S HOARD read "TAP ONE TO TAKE [OK] ALL" as
 * one sentence (missions first-hour playtest on a phone, 6 Dec 2026).
 */
export function searchTakeKeys(takeable: readonly number[], touch: boolean): string {
  const numbers = takeable.filter((index) => index < SEARCH_ROWS).map((index) => index + 1);
  const take =
    numbers.length === 0
      ? []
      : [touch ? SEARCH_TAP_WORDS : keyHint(numbers.length === 1 ? `${numbers[0]}` : `${numbers[0]}-${numbers[numbers.length - 1]}`, 'TAKE')];
  return [...take, keyHint('SPACE', 'ALL')].join(touch ? ' · ' : ' ');
}

/** How a search is left: walking away, so nobody has to learn a key to stop searching. BACK shuts it too, as it shuts everything. */
export const SEARCH_LEAVE_LINE = 'WALK AWAY TO LEAVE';

/**
 * The panel's last lines: why a key was just refused, if one was, then the
 * keys that do something now, then how to leave.
 */
export function searchFooter(
  state: CacheSearchState,
  pieces: readonly SearchPiece[],
  takingAll: boolean,
  said: string | null,
  touch = false,
): string[] {
  const keys =
    takingAll && !searchFinished(state, pieces) ? 'TAKING EACH AS FOUND' : searchTakeKeys(takeableRows(searchRows(state, pieces)), touch);
  return [...(said ? [said] : []), keys, SEARCH_LEAVE_LINE];
}
