import type { Pokemon } from '../pokemon';
import type { HunterRivalId } from '../world/hunters';

/**
 * The team each hunter has shown this raid. One the player got away from comes
 * back with it as it was left: the same Pokemon, the same levels, still hurt,
 * and any already beaten staying beaten. A new team is matched to the party at
 * the moment of the catch (`world/hunter.ts` `createHunterTrainer`), and it used
 * to be a new one every time: GIOVANNI's MEOWTH was level 13, beat their
 * CHARMANDER, and a minute later was level 6 and unhurt, because all that could
 * still fight was a level 2 PIDGEY. "Oh, it's just a dial" (a veteran, 22 Dec
 * 2026).
 *
 * By rival and not by patch, because BLUE is BLUE wherever he catches you. On
 * the run session, so it is written down with the raid.
 */
export interface HunterTeamShown {
  /** Whether it was met past 0:00: what comes then is always a new team the first time it is met, whoever was got away from before. */
  readonly late: boolean;
  readonly party: readonly Pokemon[];
  /** Whether the player has got away from it, which is what brings it back. */
  readonly gotAway: boolean;
}

export type HunterTeams = Partial<Record<HunterRivalId, HunterTeamShown>>;

/**
 * What the player has just got away from, remembered as the fight left it. Which
 * hunter it was is read off the team itself, so the fight needs to know nothing
 * but who stood on the other side.
 */
export function hunterTeamLeft(teams: HunterTeams | undefined, fought: readonly Pokemon[]): HunterTeams | undefined {
  const whose = teams && (Object.keys(teams) as HunterRivalId[]).find((id) => teams[id]?.party.includes(fought[0]));
  return whose ? { ...teams, [whose]: { ...teams[whose]!, party: [...fought], gotAway: true } } : teams;
}

/** The team a hunter got away from comes back with, those still standing first, or null for one to be met afresh. */
export function hunterTeamAgain(teams: HunterTeams | undefined, rivalId: HunterRivalId, late: boolean): readonly Pokemon[] | null {
  const shown = teams?.[rivalId];
  if (!shown?.gotAway || shown.late !== late) {
    return null;
  }
  const standing = shown.party.filter((pokemon) => !pokemon.isFainted);
  return standing.length > 0 ? [...standing, ...shown.party.filter((pokemon) => pokemon.isFainted)] : null;
}
