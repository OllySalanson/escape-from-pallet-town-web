import type { ItemId } from '../items';
import { createSeededRng } from '../run/rng';

/**
 * One hiding place in six has something under the usual thing.
 *
 * Each kind of hiding place always pays the same (`mapFile.ts`), which is how a
 * player learns what a hide or a crate is worth walking to - and by the fourth
 * landing beside the same two a veteran knew the lot: "I know what's in there.
 * I'll skip it", while the panel went on saying SEARCHING... ??? (22 Dec 2026).
 * So the rule stays, and now and then the last ??? is one thing more. It is
 * small on purpose: the walk is worth making again, and no route is planned
 * for it.
 *
 * Read off the raid's own seed and the place, on a stream of its own, so it
 * moves no other roll, needs no writing down, and is the same after a reload.
 */
export const SURPRISE_ONE_IN = 6;

/** What it can be: one small thing somebody would be glad of, one square each. */
export const SURPRISES: readonly ItemId[] = ['great-ball', 'sitrus-berry', 'super-potion', 'repel'];

const SURPRISE_STREAM = 0x2545f491;

/** The thing under what a hiding place pays this raid, or undefined five times in six. Never more of what it pays anyway. */
export function cacheSurprise(seed: number, poiId: string, pays: readonly { readonly itemId: string }[]): ItemId | undefined {
  let mixed = (seed ^ SURPRISE_STREAM) >>> 0;
  for (let index = 0; index < poiId.length; index += 1) {
    mixed = Math.imul(mixed ^ poiId.charCodeAt(index), 0x01000193) >>> 0;
  }
  const rng = createSeededRng(mixed);
  if (rng.int(1, SURPRISE_ONE_IN) !== 1) {
    return undefined;
  }
  return rng.pick(SURPRISES.filter((itemId) => !pays.some((each) => each.itemId === itemId)));
}
