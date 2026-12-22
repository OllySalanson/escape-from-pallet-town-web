import { fitsInGrid, stackSizeOf, type GridCargo, type GridSize, type ItemId } from '../items';
import type { ItemStack } from './RunManager';

/**
 * What RESCUE brings home of a lost raid's things: what the player had safe
 * with it and still carried, and in any square left empty the first thing they
 * found out there that fits (Olly, 22 Dec 2026). It used to be asked for before
 * the raid, on a list of every kind that could be found - a screen to read, for
 * a thing nobody had yet.
 *
 * Whoever is safe comes first and is never put out (`kept`), so a catch that
 * took the room has it. Then the finds in the order they were found, each as
 * many as there is still room for; one put down or used up on the way is not
 * there to keep.
 */
export function rescuedFromLostRaid(
  safe: readonly ItemStack[],
  found: readonly ItemStack[],
  carriedOut: Readonly<Record<string, number>>,
  grid: GridSize,
  kept: readonly GridCargo[],
): readonly ItemStack[] {
  const home = new Map<ItemId, number>();
  const carried = (itemId: ItemId): number => carriedOut[itemId] ?? 0;
  for (const { itemId, quantity } of safe) {
    const still = Math.min((home.get(itemId) ?? 0) + quantity, carried(itemId));
    if (still > 0) {
      home.set(itemId, still);
    }
  }
  for (const { itemId, quantity } of found) {
    const already = home.get(itemId) ?? 0;
    const stack = stackSizeOf(itemId);
    let most = Math.min(already + quantity, carried(itemId));
    // Down a square at a time: a square costs the same however many are on it.
    while (most > already && !fitsInGrid({ ...Object.fromEntries(home), [itemId]: most }, grid, kept)) {
      most = (Math.ceil(most / stack) - 1) * stack;
    }
    if (most > already) {
      home.set(itemId, most);
    }
  }
  return [...home].map(([itemId, quantity]) => ({ itemId, quantity }));
}
