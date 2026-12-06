import type { Bag, BagLine } from '../items/Bag';
import { CURRENCY_ITEM_ID, MATERIAL_IDS } from '../items/items';
import { cellsFor, fitsInGrid, type GridCargo } from '../items/itemGrid';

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
  const order = putDownOrder(bag, (id) => id === itemId || keep(id));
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

/**
 * What the pack could put down, in the order a player would choose: the
 * workshop's materials first, then money, then whatever frees the most squares.
 */
function putDownOrder(bag: Bag, keep: (itemId: string) => boolean): readonly BagLine[] {
  const held = Object.entries(bag.toJSON())
    .filter(([id, count]) => count > 0 && !keep(id))
    .map(([id, count]) => ({ itemId: id, quantity: count }));
  const rank = (line: BagLine): number => (MATERIAL_IDS.includes(line.itemId as never) ? 0 : line.itemId === CURRENCY_ITEM_ID ? 1 : 2);
  return [...held].sort((a, b) => rank(a) - rank(b) || cellsFor(b.itemId, b.quantity) - cellsFor(a.itemId, a.quantity) || a.itemId.localeCompare(b.itemId));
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
  const order = putDownOrder(bag, keep);
  // One thing, as little of it as makes room: putting more down never takes room away, so the least is searched for.
  for (const line of order) {
    if (!fitsWithout([line])) {
      continue;
    }
    let low = 1;
    let high = line.quantity;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (fitsWithout([{ itemId: line.itemId, quantity: middle }])) {
        high = middle;
      } else {
        low = middle + 1;
      }
    }
    return [{ itemId: line.itemId, quantity: low }];
  }
  // Else whole things, in that order, until it goes in.
  const freeing: BagLine[] = [];
  for (const line of order) {
    freeing.push(line);
    if (fitsWithout(freeing)) {
      return freeing;
    }
  }
  return null;
}
