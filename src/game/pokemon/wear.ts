/**
 * How worn out a Pokémon is, and who medicine is for first: one rule for what
 * the raid shows of it (`base/partnerWear.ts`) and what the pack opens on.
 */

/**
 * Below this share of its HP a Pokémon is hurt, the pit edge's own "hurt"
 * (`base/edgeShown.ts`). It was a quarter, and a Squirtle came out of its
 * first wild fight on 6/22, walked on unwarned, and the first raid's hunter
 * took the raid at 0:43 (scenario loop, 22 Nov 2026).
 */
export const HURT_SHARE = 1 / 2;
/** At this share or under, it is all but done. */
export const SPENT_SHARE = 1 / 4;

interface Health {
  readonly currentHp: number;
  readonly maxHp: number;
}

/** Fine, hurt, or spent. A fainted Pokémon is none of them: it is in its ball. */
export type Wear = 'fine' | 'hurt' | 'spent';

export function wearOf({ currentHp, maxHp }: Health): Wear {
  if (currentHp <= 0 || currentHp >= maxHp * HURT_SHARE) {
    return 'fine';
  }
  return currentHp <= maxHp * SPENT_SHARE ? 'spent' : 'hurt';
}

/**
 * Who medicine that heals is for first, as an index into the team: the first
 * hurt in the team's own order, who fights next, and with nobody hurt the
 * lowest of the standing. The one at the player's heel is who fights next, so
 * the pack's list opens on the Pokémon the player has just watched limp: it
 * once opened on the PIDGEY just caught on 1/13, behind a CHARMANDER on 8/18,
 * and a newcomer pressing ENTER twice spent the Potion on the bird (missions
 * first-hour playtest, 6 Dec 2026).
 */
export function whoToHealFirst(team: readonly Health[]): number | undefined {
  const standing = team.map((member, index) => ({ member, index })).filter(({ member }) => member.currentHp > 0 && member.currentHp < member.maxHp);
  const hurt = standing.find(({ member }) => wearOf(member) !== 'fine');
  if (hurt) {
    return hurt.index;
  }
  const share = ({ member }: { readonly member: Health }): number => member.currentHp / member.maxHp;
  return [...standing].sort((one, other) => share(one) - share(other))[0]?.index;
}
