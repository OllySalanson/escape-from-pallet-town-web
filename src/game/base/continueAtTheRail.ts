import type { Direction, GridPosition } from '../movement/gridMovement';
import { isFirstRaid } from '../hub/firstRaid';
import { pidgeyStep, type PidgeyProgress } from '../hub/pidgeyMission';
import { RUNNER_AT_THE_RAIL } from './arenaRim';
import { guidedMission } from './bankMissions';
import type { OakOwes } from './comingBack';
import { CHOOSING_ROOM } from './starterTable';

/** Where the title's CONTINUE opens a game, when it is not out in the harbour. */
export interface ContinueLanding {
  readonly room: typeof CHOOSING_ROOM;
  readonly at: GridPosition;
  readonly facing: Direction;
}

/**
 * Where the title's CONTINUE opens a game whose next step is the jump: in THE
 * RAID ARENA's hall, at the top of the runner, facing the rail with Oak beside
 * it - where the walk after choosing a partner ends, and Oak's "To the rail!"
 * after the first mission, and where the rail says SPACE LOOK DOWN. Every other
 * game opens out in the harbour, on FOSSIL AVENUE - with Oak beside them there
 * when he still has somewhere to take them (`base/comingBack.ts`).
 *
 * That is a game that has never jumped, one still out for a PIDGEY or home with it
 * and JOY about to run in (`hub/pidgeyMission.ts`), and one still out for either of
 * the two missions after that with nothing of Oak's owed: the raid is the whole of what
 * there is to do (`GUIDED_MISSIONS`), most of the town is under cloud, and Oak
 * waits at the rail. A newcomer who closed the tab while BLUE was still talking
 * came back on FOSSIL AVENUE with nothing on the screen but ARROWS WALK, no Oak
 * and nothing pointing back to the rail (the old-saves bug hunt, 15 Dec 2026,
 * finding F3); so did one who had lost the first raid, or been told by the
 * POLICEMAN about his key (22 Dec 2026). It is read off what the save has done,
 * as `isFirstRaid` is, so nothing is written to the save to put an old one right.
 */
export function whereContinueOpens(
  progress: PidgeyProgress,
  owes: OakOwes | null,
): ContinueLanding | null {
  return isFirstRaid(progress) || pidgeyStep(progress) !== null || (owes === null && guidedMission(progress) !== undefined)
    ? { room: CHOOSING_ROOM, at: RUNNER_AT_THE_RAIL, facing: 'up' }
    : null;
}
