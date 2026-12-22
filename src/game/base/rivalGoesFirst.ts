import { isFirstRaid } from '../hub/firstRaid';
import type { GridPosition } from '../movement/gridMovement';
import type { RestoredGame } from '../save/SaveManager';
import type { StarterSpeciesId } from '../stash';
import { ballTile } from './starterTable';

/**
 * The partner BLUE has still to go in ahead of: chosen, never jumped, and the
 * page closed before he had taken the one that beats it and said so
 * (`BaseScene.rivalTakesHisBall`). Null once he has been read, or the player has
 * jumped. A tab closed as he walked up the carpet came back to the rail with
 * him and the third ball gone, and in the raid a man nobody had met ran up and
 * said "Whatever you found, loser, it's mine!" (the veteran of 22 Dec 2026,
 * finding 6). So CONTINUE has him walk up again.
 */
export function rivalStillToGoIn(game: Pick<RestoredGame, 'raidProgress' | 'starterSpeciesId'>): StarterSpeciesId | null {
  return isFirstRaid(game.raidProgress) && game.raidProgress.rivalWentIn !== true ? game.starterSpeciesId : null;
}

/**
 * Where the player stands to be gone in ahead of: at the rail in front of the
 * ball they took, as they stood when they took it. The top of the runner is the
 * floor in front of the middle ball, which is the one BLUE walks up for when
 * the partner is BULBASAUR.
 */
export function atTheBallTaken(partner: StarterSpeciesId): GridPosition {
  const ball = ballTile(partner);
  return { x: ball.x, y: ball.y + 1 };
}
