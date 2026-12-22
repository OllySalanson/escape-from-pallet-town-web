import { joyTurnsHurtAway } from '../hub/centerCounter';
import { pidgeyStep } from '../hub/pidgeyMission';
import { anyoneFitToRaid } from '../hub/recovery';
import type { RestoredGame } from '../save/SaveManager';
import { cloudBanksLifted, hasLifted } from './harbourCloud';
import { oakTourDue } from './oakEscort';

/** Where Oak takes a player whose partner is down: in at Joy's door, or to her at the cloud's edge while her Center is still under it. */
export type JoyFor = 'center' | 'cloud-edge';

/**
 * Where Oak is to take a player whose partner is at base fainted, read off the
 * save, or null when he has no need to.
 *
 * After raid 1 he walked a newcomer to Joy. After raid 2 the partner came home
 * fainted and nobody said a word: the rim offered the jump with only the
 * Pidgey on the team (first-hour playtest, 2 Dec 2026). His walk was then due
 * straight home from the raid and at no other time, so a tab closed anywhere
 * before Joy's question skipped it for good, and CONTINUE met the player alone
 * on FOSSIL AVENUE with the partner gone from their heel (the softlock-picker's
 * night, 3 Dec 2026, finding 2). Olly, 22 Dec 2026, on his pick there: "do all
 * your picks" - so it is the save that owes it now, however it is come back to.
 *
 * Never before JOY has run in (`hub/pidgeyMission.ts`): nobody is taken to somebody
 * they have not met. Never while one of the first tours is owed, which goes to her or on to her by
 * itself; nor when she would only say "Raid first, then come and see me"
 * (`joyTurnsHurtAway`). Under the cloud she mends them where she stands - and
 * with nobody left standing at all, Oak brings them round himself at the rail
 * (`SaveManager.reviveWhileTheCenterIsShut`).
 */
export function joyForTheFaintedPartner(game: RestoredGame, free = false, now: Date = new Date()): JoyFor | null {
  const { raidProgress: progress, stash } = game;
  if (stash.partner()?.pokemon.isFainted !== true || oakTourDue(progress) || pidgeyStep(progress) !== null) {
    return null;
  }
  if (hasLifted('center', cloudBanksLifted(progress))) {
    return joyTurnsHurtAway(game, free, now) ? null : 'center';
  }
  return anyoneFitToRaid(stash) ? 'cloud-edge' : null;
}
