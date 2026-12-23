import { TRADER_STOCK } from '../hub/trader';
import type { Bag, BagLine } from '../items/Bag';
import { CURRENCY_ITEM_ID, isHeldBerry, MATERIAL_IDS } from '../items/items';
import { cellsFor, fitsInGrid, type GridCargo } from '../items/itemGrid';

/**
 * Somebody's lost thing is never refused for room (first-hour playtest, 5 Dec
 * 2026: a newcomer's pack filled with lamp oil, balls and potions walked over
 * on the way, and Joy's MEDICINE BAG said "No room" - and the ride home waits
 * for it). Like a prize (`WorldScene.makeRoomWithMoney`), the pack makes room:
 * it puts down what it must, where the player stands, to take back if there is
 * room later. What goes is chosen as a player would choose it, the cheapest
 * first (`putDownOrder`) and no more than makes room; another errand's thing
 * never is. It was whatever freed the most squares, so the fewest things were
 * put down: THE DAY-CARE's FEED SACK took three POKé BALLS and the SUPER POTION
 * out of a full pack and left it five berries (playtest, 23 Dec 2026).
 *
 * Phaser-free, so the choice is tested without a scene.
 */

/** What to put down so the pack takes this, or null when nothing put down would make room. Empty when it goes in as it is. */
export function thingsToPutDown(
  bag: Bag,
  itemId: string,
  quantity: number,
  keep: (itemId: string) => boolean,
): readonly BagLine[] | null {
  if (bag.wouldTakeFind(itemId, quantity)) {
    return [];
  }
  const additions = [{ itemId, quantity }];
  return leastPutDown(
    putDownOrder(bag, (id) => id === itemId || keep(id)),
    (freeing) => bag.fitsAll(additions, freeing) || bag.tidyWouldFitAll(additions, freeing),
  );
}

/**
 * As little of these as makes room, taken in their order: whole things until it
 * goes in, then back from the last of them, each put down only as far as it
 * still must be, and not at all where the rest are enough. Null when all of
 * them are not. Putting more down never takes room away, so the least of each
 * is searched for.
 */
function leastPutDown(order: readonly BagLine[], roomWithout: (freeing: readonly BagLine[]) => boolean): readonly BagLine[] | null {
  const enough = order.findIndex((_line, index) => roomWithout(order.slice(0, index + 1)));
  if (enough < 0) {
    return null;
  }
  const down = order.slice(0, enough + 1);
  for (let index = enough; index >= 0; index -= 1) {
    const withOnly = (quantity: number): BagLine[] => down.map((line, each) => (each === index ? { ...line, quantity } : line));
    let low = 0;
    let high = down[index].quantity;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (roomWithout(withOnly(middle))) {
        high = middle;
      } else {
        low = middle + 1;
      }
    }
    down[index] = { ...down[index], quantity: low };
  }
  return down.filter((line) => line.quantity > 0);
}

/** What Bill asks for one of what he sells (`TRADER_STOCK`): the one price a thing in the pack has. */
const PRICES: ReadonlyMap<string, number> = new Map(TRADER_STOCK.map(({ itemId, price }) => [itemId, price]));

/**
 * How dear a thing is, as a player would say it: the workshop's materials
 * least, then a berry, picked up and never sold, then money, then what Bill
 * sells by what he asks for it, and dearest whatever he does not - a machine, a
 * stone, a piece of gear.
 */
function dearness(itemId: string): number {
  if (MATERIAL_IDS.includes(itemId as never)) {
    return 0;
  }
  if (itemId === CURRENCY_ITEM_ID) {
    return 2;
  }
  const price = PRICES.get(itemId);
  return price !== undefined ? 3 + price : isHeldBerry(itemId) ? 1 : Number.POSITIVE_INFINITY;
}

/** What the pack could put down, the cheapest first (`dearness`), and of two as dear whatever frees the most squares. */
function putDownOrder(bag: Bag, keep: (itemId: string) => boolean): readonly BagLine[] {
  const held = Object.entries(bag.toJSON())
    .filter(([id, count]) => count > 0 && !keep(id))
    .map(([id, count]) => ({ itemId: id, quantity: count, dear: dearness(id) }));
  return held
    .sort((a, b) => (a.dear === b.dear ? 0 : a.dear - b.dear) || cellsFor(b.itemId, b.quantity) - cellsFor(a.itemId, a.quantity) || a.itemId.localeCompare(b.itemId))
    .map(({ itemId, quantity }) => ({ itemId, quantity }));
}

/**
 * The same for a Pokemon the last raid lost, waiting by its things
 * (`run/lostHaul.ts`): it is the player's own, and coming back for it is what
 * the haul is for. A newcomer's second raid packs a smaller pack, walks over
 * everything on the way, and met "No room in the pack! PIDGEY needs 4 squares,
 * and 1 is free." at the bag, told nothing of what to do (missions first-hour
 * playtest, 6 Dec 2026). It is weighed as the pack would seat it afresh, as a
 * catch is (`raidCargo.clearPackRoomForPokemon`): what is put down is room
 * however the pack is laid out. Empty when it goes in as it is; null when
 * nothing put down would make room.
 */
export function thingsToPutDownForPokemon(
  bag: Bag,
  incoming: GridCargo,
  keep: (itemId: string) => boolean,
): readonly BagLine[] | null {
  const capacity = bag.capacity;
  if (capacity === null || bag.fitsCargo(incoming) || bag.tidyWouldFitCargo(incoming)) {
    return [];
  }
  const contents = bag.toJSON();
  const cargo = [...bag.cargo, incoming];
  const fitsWithout = (freeing: readonly BagLine[]): boolean => {
    const trial: Record<string, number> = { ...contents };
    for (const line of freeing) {
      trial[line.itemId] = (trial[line.itemId] ?? 0) - line.quantity;
    }
    return fitsInGrid(trial, capacity, cargo);
  };
  return leastPutDown(putDownOrder(bag, keep), fitsWithout);
}
