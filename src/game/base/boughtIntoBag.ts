import type { ItemId } from '../items';
import type { RestoredGame, SaveManager } from '../save/SaveManager';
import { flowForGame } from './arenaKit';

/**
 * What BILL lets go of falls into the player's own bag, so it is in it: at the
 * rail, in BAG and on the raid. The default packs balls and medicine only up to
 * a share of the bag and nothing else at all, and a thing seen to drop in and
 * then not there would be a lie. Where the bag is full it stays in THE CHEST,
 * where everything bought has always gone, and the counter says so.
 */

/** How many of a thing are in the bag as the next raid would pack it. */
export const inTheBag = (game: RestoredGame, itemId: string): number => flowForGame(game).itemQuantity(itemId as ItemId);

/**
 * Has `quantity` more of a thing in the bag than the `before` there were, now
 * that THE CHEST holds them. Whether they are in it.
 */
export function packWhatWasBought(saves: SaveManager, itemId: string, quantity: number, before: number): boolean {
  const game = saves.load();
  if (!game) {
    return false;
  }
  const flow = flowForGame(game);
  const more = before + quantity - flow.itemQuantity(itemId as ItemId);
  if (more <= 0) {
    return true;
  }
  if (!flow.putInBag(itemId as ItemId, more)) {
    return false;
  }
  saves.recordContainerArrangements(flow.bagArrangement, flow.secureArrangement);
  return saves.choosePack(flow.packToKeep, flow.leftOut, flow.packedForYou, flow.packWorn);
}
