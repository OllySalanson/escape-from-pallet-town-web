import { itemIconName, WORLD_ICONS } from '../ui/icons';
import type { RaidContract } from './contracts';

/**
 * The picture a job is drawn as wherever it is pinned up or stamped: the thing
 * it is about, and how many of it. A delivery is what it asks for out of the
 * player's own pack; anything else is what its places are drawn as on the map -
 * the case, Oak's box, one of his signposts - counted where there is more than
 * one. Oak's cork board (`base/corkBoard.ts`) and the result screen's stamped
 * job (`ExtractionScene`) both ask here, so a job looks the same on the board
 * it was taken from and on the screen that pays it.
 */
export function jobPicture(contract: Pick<RaidContract, 'markers'>): { readonly icon: string; readonly count?: number } {
  const [first] = contract.markers;
  const carried = first?.carriedIn?.[0];
  if (carried) {
    return { icon: itemIconName(carried.itemId), count: carried.quantity };
  }
  const icon =
    first?.icon === 'supply-cache' ? WORLD_ICONS.supplyCache : first?.icon === 'oak-post' ? WORLD_ICONS.oakPost : WORLD_ICONS.fieldKit;
  return contract.markers.length > 1 ? { icon, count: contract.markers.length } : { icon };
}
