import type { ChaseShape } from './hunterPack';

/**
 * **Whoever hears you pick up a mission's thing comes from somewhere else each
 * time.** Only JOY's MEDICINE BAG and the BOLTHOLE KEY sent anybody (`liftChaseDue`), so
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

/** JOY's MEDICINE BAG and the BOLTHOLE KEY, as they have been since the lift was first heard: behind, in sight, and a good second and a half's start. */
const THE_FIRST_CHASE: ChaseShape = { from: 'behind', inSight: true, least: 4, most: 10, setsOffMs: 1_500 };

/**
 * One for each mission, by the errand it is and never by its number: the ladder
 * grows at the bottom, and every number moves with it (Olly, 22 Dec 2026). Two
 * that follow one another are never the same (`liftChase.test.ts`).
 */
const CHASES: Readonly<Record<string, ChaseShape>> = {
  'medicine-bag': THE_FIRST_CHASE,
  'bolthole-key': THE_FIRST_CHASE,
  // Across the screen from you: the first in free play, and you see all of it.
  'oaks-parcel': { from: 'behind', inSight: true, least: 7, most: 10, setsOffMs: 1_000 },
  // Out from the side.
  'brocks-crate': { from: 'beside', inSight: true, least: 5, most: 10, setsOffMs: 1_000 },
  // Right on your heels.
  'tackle-box': { from: 'behind', inSight: true, least: 4, most: 5, setsOffMs: 800 },
  // Somebody in the pines, heard and not seen.
  'old-amber': { from: 'behind', inSight: false, least: 14, most: 18, setsOffMs: 0 },
  // Close by, from the side.
  'pattern-book': { from: 'beside', inSight: true, least: 4, most: 6, setsOffMs: 1_000 },
  // A long way off across the terraces, and already running.
  'watering-can': { from: 'behind', inSight: true, least: 7, most: 10, setsOffMs: 500 },
  // Heard, from the side.
  'library-book': { from: 'beside', inSight: false, least: 14, most: 18, setsOffMs: 0 },
  // On your heels again.
  'feed-sack': { from: 'behind', inSight: true, least: 4, most: 6, setsOffMs: 700 },
  // Out from the side again, further off.
  'ships-bell': { from: 'beside', inSight: true, least: 6, most: 10, setsOffMs: 800 },
  // Off RUFUS, and heard by somebody behind.
  'champion-belt': { from: 'behind', inSight: false, least: 14, most: 18, setsOffMs: 0 },
  // Close by, from the side.
  'coin-case': { from: 'beside', inSight: true, least: 4, most: 6, setsOffMs: 800 },
  // All the way across the screen, and quick off the mark.
  'sun-hat': { from: 'behind', inSight: true, least: 7, most: 10, setsOffMs: 600 },
};

/** Going back for what a lost raid dropped, they start as far off as they ever do: nobody is chased off the same bag twice running. */
const BACK_FOR_THE_BAG: ChaseShape = { from: 'behind', inSight: true, least: 8, most: 10, setsOffMs: 1_500 };

/** The chase the lift of this mission's thing sends. The first one there ever was, for a mission nobody has given one. */
export function liftChaseOf(errandId: string | undefined, backForTheBag = false): ChaseShape {
  const own = (errandId === undefined ? undefined : CHASES[errandId]) ?? THE_FIRST_CHASE;
  return backForTheBag && own !== THE_FIRST_CHASE ? BACK_FOR_THE_BAG : own;
}
