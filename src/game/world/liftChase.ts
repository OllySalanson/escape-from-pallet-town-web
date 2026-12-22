import type { ChaseShape } from './hunterPack';

/**
 * **Whoever hears you pick up a mission's thing comes from somewhere else each
 * time.** Only the ladder's first two missions sent anybody (`liftChaseDue`), so
 * somebody who followed the compass was home before a hunter had set off: one
 * hunter's fight in 310 raids, on missions done in 17 to 58 seconds with the
 * hunters out at 55 to 75 (985 raids played through, 22 Dec 2026). Every guided
 * mission's lift is heard now, and it is not the same chase nine times over:
 * who comes changes with the patch, and how far off they start, from which side,
 * whether they are seen or only heard, and how soon they run change here.
 *
 * Never from in front: a hunter stood on the road home is a wall and not a
 * chase, and the run walked straight into one (the playtest of 1 Nov 2026).
 */

/** Missions 1 and 2, as they have been since the lift was first heard: behind, in sight, and a good second and a half's start. */
const THE_FIRST_CHASE: ChaseShape = { from: 'behind', inSight: true, least: 4, most: 10, setsOffMs: 1_500 };

/** One each for missions 3 to 10, and round again after them. */
const CHASES: readonly ChaseShape[] = [
  // 3, OAK'S PARCEL: across the screen from you. The first in free play, and you see all of it.
  { from: 'behind', inSight: true, least: 7, most: 10, setsOffMs: 1_000 },
  // 4, BROCK'S CRATE: out from the side.
  { from: 'beside', inSight: true, least: 5, most: 10, setsOffMs: 1_000 },
  // 5, THE TACKLE BOX: right on your heels.
  { from: 'behind', inSight: true, least: 4, most: 5, setsOffMs: 800 },
  // 6, the OLD AMBER: somebody in the pines, heard and not seen.
  { from: 'behind', inSight: false, least: 14, most: 18, setsOffMs: 0 },
  // 7, THE PATTERN BOOK: close by, from the side.
  { from: 'beside', inSight: true, least: 4, most: 6, setsOffMs: 1_000 },
  // 8, THE WATERING CAN: a long way off across the terraces, and already running.
  { from: 'behind', inSight: true, least: 7, most: 10, setsOffMs: 500 },
  // 9, THE LIBRARY BOOK: heard, from the side.
  { from: 'beside', inSight: false, least: 14, most: 18, setsOffMs: 0 },
  // 10, THE FEED SACK: on your heels again.
  { from: 'behind', inSight: true, least: 4, most: 6, setsOffMs: 700 },
];

/** Going back for what a lost raid dropped, they start as far off as they ever do: nobody is chased off the same bag twice running. */
const BACK_FOR_THE_BAG: ChaseShape = { from: 'behind', inSight: true, least: 8, most: 10, setsOffMs: 1_500 };

/** The chase the lift of mission `number`'s thing sends, counted from 1. */
export function liftChaseOf(number: number, backForTheBag = false): ChaseShape {
  if (number <= 2) {
    return THE_FIRST_CHASE;
  }
  return backForTheBag ? BACK_FOR_THE_BAG : CHASES[(number - 3) % CHASES.length];
}
