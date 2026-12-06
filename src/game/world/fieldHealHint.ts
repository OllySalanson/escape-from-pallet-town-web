/**
 * What Oak's radio says when a fight leaves somebody nearly out and the pack
 * could heal them before the next one.
 *
 * A fight itself says nothing about medicine (FireRed's battle does not), and
 * the next wild Pokémon can move first: a scripted newcomer came out of a fight with
 * Bulbasaur on 4 HP, walked on through the grass, and a Pidgey's opening Tackle
 * took the raid before a command was asked for (scenario loop, 22 Nov 2026).
 * Nothing between fights said a Potion can be given from the pack. This says
 * it, after a fight, until the player has opened the pack once (B is learned):
 * then they know where the Potions are - and once a raid at most
 * (`ActiveRunSession.fieldHealHintSaid`), because a player who heals in fights
 * and never presses B heard it after every fight (the overnight retest's
 * veteran, 23 Nov 2026). Phaser-free, so it is tested here.
 */

/**
 * Below this share of its HP, a Pokémon is worn out enough to be named: the
 * rim's own "hurt" (`hub/railWarning.ts`). It was a quarter, and a Squirtle
 * came out of its first wild fight on 6/22, walked on unwarned, and the first
 * raid's hunter took the raid at 0:43 (scenario loop, 22 Nov 2026). The line
 * only speaks until the pack has been opened once, so it cannot nag.
 */
export const FIELD_HEAL_SHARE = 1 / 2;

export interface FieldHealMember {
  readonly name: string;
  readonly currentHp: number;
  readonly maxHp: number;
}

/** Standing and below half: worn out enough for Oak to name. */
function isWornOut(member: FieldHealMember): boolean {
  return member.currentHp > 0 && member.currentHp < member.maxHp * FIELD_HEAL_SHARE;
}

/**
 * Who medicine that heals is for first, as an index into the team: the first
 * worn out in the team's own order, who fights next, and with nobody worn out
 * the most hurt of the standing. Oak names this one and the pack's list opens
 * on it, by this one rule: Oak named the CHARMANDER who led the first raid on
 * 8/18 and the list opened on the PIDGEY just caught on 1/13, so a newcomer
 * pressing ENTER twice, as told, spent the Potion on the bird (missions
 * first-hour playtest, 6 Dec 2026).
 */
export function whoToHealFirst(team: readonly FieldHealMember[]): number | undefined {
  const standing = team.map((member, index) => ({ member, index })).filter(({ member }) => member.currentHp > 0 && member.currentHp < member.maxHp);
  const worn = standing.find(({ member }) => isWornOut(member));
  if (worn) {
    return worn.index;
  }
  const share = ({ member }: { readonly member: FieldHealMember }): number => member.currentHp / member.maxHp;
  return [...standing].sort((one, other) => share(one) - share(other))[0]?.index;
}

/** The line, or null when nobody standing is below half, there is nothing to give, or the pack is already known. */
export function fieldHealHint(
  team: readonly FieldHealMember[],
  medicine: string | null,
  packKnown: boolean,
): string | null {
  if (packKnown || medicine === null) {
    return null;
  }
  const first = whoToHealFirst(team);
  const worn = first === undefined ? undefined : team[first];
  return worn && isWornOut(worn)
    ? `OAK: ${worn.name.toUpperCase()} is worn out! Open your PACK (B) and give it a ${medicine.toUpperCase()} before the next fight.`
    : null;
}
