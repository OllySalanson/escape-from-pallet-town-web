import type { Direction, GridPosition } from '../movement/gridMovement';
import { isFirstRaid, type FirstRaidProgress } from '../hub/firstRaid';
import { RUNNER_AT_THE_RAIL } from './arenaRim';
import { CHOOSING_ROOM } from './starterTable';

/** Where the title's CONTINUE opens a game, when it is not out in the harbour. */
export interface ContinueLanding {
  readonly room: typeof CHOOSING_ROOM;
  readonly at: GridPosition;
  readonly facing: Direction;
}

/**
 * Where the title's CONTINUE opens a game that has chosen its partner and
 * never jumped: in THE RAID ARENA's hall, at the top of the runner, facing the
 * rail with Oak beside it - where the walk after choosing ends, and where the
 * rail says SPACE LOOK DOWN. Every other game opens out in the harbour, on
 * FOSSIL AVENUE.
 *
 * The first raid is the one thing a new save has come for (`hub/firstRaid.ts`),
 * and the way to it is played only straight after the partner is chosen. A
 * newcomer who closed the tab while BLUE was still talking came back on
 * FOSSIL AVENUE with nothing on the screen but ARROWS WALK, no Oak and nothing
 * pointing back to the rail (the old-saves bug hunt, 15 Dec 2026, finding F3;
 * a real 12 Dec save on mission 1 did the same). It is read off what the save
 * has done, as `isFirstRaid` is, so nothing is written to the save to put an
 * old one right: it opens at the rail until its first jump.
 */
export function whereContinueOpens(progress: FirstRaidProgress): ContinueLanding | null {
  return isFirstRaid(progress) ? { room: CHOOSING_ROOM, at: RUNNER_AT_THE_RAIL, facing: 'up' } : null;
}
