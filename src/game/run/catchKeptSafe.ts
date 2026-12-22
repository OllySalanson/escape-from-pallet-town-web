import { fitsInGrid, getItemById, ItemCategory, type GridCargo, type GridSize } from '../items';
import type { ItemStack } from './RunManager';

/**
 * A Pokemon caught on a raid is kept safe before medicine is (Olly's pick, 22
 * Dec 2026): Tilly caught a first PIDGEY, lost the raid, and came home with
 * three Potions and no PIDGEY (usability test, 15 Dec 2026). THE LOCKER had
 * filled itself with the Potions because nobody on the bench needed the room
 * (`hub/secureAutofill.ts`), and nothing asked it again once somebody did.
 *
 * So the moment a catch joins the raid it takes a free Pokemon's place in the
 * container, and medicine gives up as many squares as it needs, the last kind
 * first, and no more. Only medicine: a find or a piece of gear the player put
 * there is a choice about that thing. Nobody already in it is ever put out, so
 * what was safe stays safe, and the first catch of a raid is the one kept.
 *
 * What the container holds with the catch in it, or undefined where it cannot
 * go in: no Pokemon's place is free, or it does not fit with all the medicine
 * out.
 */
export function medicineKeptBesideCatch(
  items: readonly ItemStack[],
  kept: readonly GridCargo[],
  caught: GridCargo,
  limits: { readonly pokemon: number; readonly grid: GridSize },
): readonly ItemStack[] | undefined {
  if (kept.length >= limits.pokemon) {
    return undefined;
  }
  const quantities = new Map<ItemStack['itemId'], number>();
  for (const { itemId, quantity } of items) {
    quantities.set(itemId, (quantities.get(itemId) ?? 0) + quantity);
  }
  const fits = (): boolean => fitsInGrid(Object.fromEntries(quantities), limits.grid, [...kept, caught]);
  const medicine = [...quantities.keys()].filter((itemId) => getItemById(itemId)?.category === ItemCategory.Medicine).reverse();
  for (const itemId of medicine) {
    while (!fits() && (quantities.get(itemId) ?? 0) > 0) {
      quantities.set(itemId, quantities.get(itemId)! - 1);
    }
  }
  return fits() ? [...quantities].filter(([, quantity]) => quantity > 0).map(([itemId, quantity]) => ({ itemId, quantity })) : undefined;
}
