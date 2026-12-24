import { errandRecord } from '../hub/errands';
import type { RaidProgress } from '../save/SaveManager';
import { BATTLE_ARENA_LOT } from './doors';
import type { CloudBankId } from './harbourCloud';

/**
 * The CHAMPION BELT on its hook: over the door of THE BATTLE ARENA, for the whole harbour to
 * see, from the day it is home. The player hangs it there themselves (`film/beltHome.ts`).
 */
export const BELT_BANK: CloudBankId = 'battle-arena';
/** The middle of it: on the board of the porch, over the door. */
export const BELT_HOOK = { x: BATTLE_ARENA_LOT.door.x * 16 + 8, y: BATTLE_ARENA_LOT.door.y * 16 - 8 } as const;

export function beltIsHome({ errands }: Pick<RaidProgress, 'errands'>): boolean {
  return errandRecord(errands, 'champion-belt')?.status === 'completed';
}
