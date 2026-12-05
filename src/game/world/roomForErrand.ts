import type { Bag, BagLine } from '../items/Bag';
import { CURRENCY_ITEM_ID, MATERIAL_IDS } from '../items/items';
import { cellsFor } from '../items/itemGrid';

/**
 * Somebody's lost thing is never refused for room (first-hour playtest, 5 Dec
 * 2026: a newcomer's pack filled with lamp oil, balls and potions walked over
 * on the way, and Joy's MEDICINE BAG said "No room" - and the ride home waits
 * for it). Like a prize (`WorldScene.makeRoomWithMoney`), the pack makes room:
 * it puts down what it must, where the player stands, to take back if there is
 * room later. What goes is chosen as a player would choose it: the workshop's
 * materials first, then money, then whatever frees the most squares, so the
 * fewest things are put down; another errand's thing never is.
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
  const held = Object.entries(bag.toJSON())
    .filter(([id, count]) => id !== itemId && count > 0 && !keep(id))
    .map(([id, count]) => ({ itemId: id, quantity: count }));
  const rank = (line: BagLine): number => (MATERIAL_IDS.includes(line.itemId as never) ? 0 : line.itemId === CURRENCY_ITEM_ID ? 1 : 2);
  const order = [...held].sort((a, b) => rank(a) - rank(b) || cellsFor(b.itemId, b.quantity) - cellsFor(a.itemId, a.quantity) || a.itemId.localeCompare(b.itemId));
  // One thing, as little of it as makes room.
  for (const line of order) {
    const least = bag.leastToMakeRoom(line.itemId, itemId, quantity);
    if (least !== null && least > 0) {
      return [{ itemId: line.itemId, quantity: least }];
    }
  }
  // Else whole things, in that order, until it goes in.
  const additions = [{ itemId, quantity }];
  const freeing: BagLine[] = [];
  for (const line of order) {
    freeing.push(line);
    if (bag.fitsAll(additions, freeing) || bag.tidyWouldFitAll(additions, freeing)) {
      return freeing;
    }
  }
  return null;
}
