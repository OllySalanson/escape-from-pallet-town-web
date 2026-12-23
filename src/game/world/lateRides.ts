import type { ExtractionPoint } from './extractionPoints';

/**
 * **A way out beside a mission's thing is not in yet.** Whoever hears the thing
 * lifted needs a walk home to chase the player over (`liftChase.ts`), and THE
 * LAST HOUSE has a way out at the end of its own path: the PATTERN BOOK lay ten
 * steps from MERE PATH, so somebody was sent after the player in 27 raids of 28
 * and met them in 3 (the balance plan, 22 Dec 2026).
 *
 * Its ride comes in late instead, as the vale's boats do. It stands there faint
 * and says when it is due, the compass goes to the next way out, which is a walk
 * (`nearestExit.ts`), and nothing on the screen argues with the compass. Whoever
 * took their time finds it in, and is home in ten steps after all.
 */
export interface LateRide {
  /** The way out, by its label: a map file's name for it, in capitals. */
  readonly exit: string;
  readonly comesAtMs: number;
}

/** By the errand and never by its number, which moves whenever the ladder grows. */
const LATE_RIDES: Readonly<Record<string, LateRide>> = {
  'pattern-book': { exit: 'MERE PATH', comesAtMs: 150_000 },
};

/** The ride that is late on the raid out for this errand's thing, if one is. */
export function lateRideOf(errandId: string | undefined): LateRide | undefined {
  return errandId === undefined ? undefined : LATE_RIDES[errandId];
}

/**
 * The raid's ways out with this mission's late one still to come. One a job
 * can only be banked by (`needed`) is never kept from it.
 */
export function withTheRideLate(
  points: readonly ExtractionPoint[],
  errandId: string | undefined,
  needed?: string,
): readonly ExtractionPoint[] {
  const late = lateRideOf(errandId);
  if (!late || late.exit === needed) {
    return points;
  }
  return points.map((point) =>
    point.label === late.exit
      ? { ...point, unlockAtMs: late.comesAtMs, requirement: { kind: 'elapsed' as const, unlockAtMs: late.comesAtMs } }
      : point,
  );
}
