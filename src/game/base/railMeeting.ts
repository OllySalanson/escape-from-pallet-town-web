import { nextTileFromDirection, type Direction, type GridPosition } from '../movement/gridMovement';
import type { RaidProgress } from '../save/SaveManager';
import { keeperAtTheShore, type BankMission } from './bankMissions';
import { CLOUD_BANK_COUNT, cloudBankIndex, cloudBanksEarned, cloudBanksLifted } from './harbourCloud';

/**
 * From the fourth mission on, whoever's thing came home is waiting at THE RAID
 * ARENA's rail as the player climbs out of the pit, with it in a thought bubble
 * over them. They take it there, the film of the town coming home plays, and when
 * it is over whoever wants the next thing is standing where they stood. Their
 * ribbon comes down with the player already free and facing the pit, so the next
 * jump is one press away.
 *
 * Nobody walks anywhere: Oak's walk out to the one, on to the other and the
 * player's own way back were 35 of the 55 seconds between two raids, every time,
 * twice as long as the raid (a veteran, 22 Dec 2026; Olly, the same day: quick
 * after the first few goes). Every word is the one that was said in the yard.
 *
 * The first three missions are walked as they always were, since that is where Oak
 * and the town are met, and so is a homecoming with the partner fainted (he walks
 * them to JOY). The last mission's ends in the town, with everybody out. BROCK's
 * crate home, he still takes them in to see what he builds, and the rail is where
 * they come back to. Come back to with the title's CONTINUE, Oak is at their side
 * in the yard, as he is for any other mission (`base/comingBack.ts`).
 *
 * `MEET_AT_THE_RAIL` false has Oak walk them round for these too.
 */
export const MEET_AT_THE_RAIL = true;

/** How long they are seen beside the player, with the thing over their head, before they speak. */
export const MEET_HOP_MS = 300;

/** The first piece of the harbour whose keeper comes to the rail with it earned: BROCK's, the fourth mission's. */
const MEETS_FROM = cloudBankIndex('workshop');

/** Whoever waits at the rail for the thing the player is bringing home, or null where this homecoming is walked. */
export function whoMeetsYouAtTheRail(progress: Pick<RaidProgress, 'cloudEarned' | 'cloudLifted' | 'errands'>): BankMission | null {
  const lifted = cloudBanksLifted(progress);
  const theLast = lifted === CLOUD_BANK_COUNT - 1;
  return MEET_AT_THE_RAIL && cloudBanksEarned(progress) === lifted + 1 && lifted >= MEETS_FROM && !theLast ? keeperAtTheShore(progress) : null;
}

/**
 * Where they stand: right beside the player, clear of the pit in front of them. On
 * the right or below first, where their thought is clear of the player's head, and
 * behind the player where neither side is free. Null with nowhere to stand.
 */
export function besideYouAtTheRail(player: GridPosition, facing: Direction, free: (tile: GridPosition) => boolean): GridPosition | null {
  const order: readonly Direction[] = facing === 'up' ? ['right', 'left', 'down'] : facing === 'down' ? ['right', 'left', 'up'] : facing === 'left' ? ['down', 'up', 'right'] : ['down', 'up', 'left'];
  return order.map((way) => nextTileFromDirection(player, way)).find(free) ?? null;
}
