import { MoveCategory, type MoveBase } from '../pokemon/MoveBase';
import { moveLook, type MoveLook } from './moveMotion';

/**
 * It learned a new move, and all you got was a line saying so: what the move
 * is, you found out in the next fight, if you remembered it was there.
 *
 * Now it shows you. The foe it beat is gone from its patch of grass, and as the
 * line comes up it throws the new move at the empty patch: the first flames of
 * EMBER, the first shot of WATER GUN. Then it hops, pleased with itself. Nothing
 * waits for it, reading on before it has begun is it not done, and with less
 * motion asked for there is only the line. `SHOWS_OFF` false is only the line for
 * everybody.
 */
export const SHOWS_OFF: boolean = true;

/** A breath after the line comes up: whoever has just evolved is still on the way back to their place. */
export const SHOWS_OFF_AFTER_MS = 340;
/** The hop after it, once it is home from the throw: how long from the blow landing, how high and how long up. */
export const PLEASED_AFTER_MS = 260;
export const PLEASED_PX = 6;
export const PLEASED_UP_MS = 110;
/** Under the tune that goes with the line, and not a blow that hurt anybody. */
export const SHOWS_OFF_LOUDNESS = 0.55;

/** What it shows: the move's own picture, a blow's star for a blow that has none, or null for a move that is only its lean. */
export function shownOff(move: Pick<MoveBase, 'name' | 'type' | 'power' | 'category'>): MoveLook | null {
  return moveLook(move) ?? (move.category === MoveCategory.Status ? null : 'blow');
}

/** The sound it makes. */
export function heardOff(move: Pick<MoveBase, 'category'>): 'hitPhysical' | 'hitSpecial' | 'statusMove' {
  return move.category === MoveCategory.Status ? 'statusMove' : move.category === MoveCategory.Special ? 'hitSpecial' : 'hitPhysical';
}
