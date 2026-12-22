import { isFollowerSpecies, type FollowerSpeciesId } from '../base/partner';
import { capRider } from '../hub/capRider';
import type { ExtractionReport } from '../run/extractionReport';
import type { Pokemon } from '../pokemon';
import { isCurrency } from '../items';
import { itemIconName } from '../ui/icons';

/**
 * Who rides home with the player and what they bring, read off the raid that has
 * just been got out of. Phaser-free.
 */

/** Somebody of the team, as their walking sheet is named. */
export interface HomeMember {
  readonly species: FollowerSpeciesId;
  readonly shiny: boolean;
}

/** As many as there are places for (`rideHome.placesHome`). */
const MOST_BESIDE = 6;

export interface RaidTeam {
  readonly party: readonly Pokemon[];
  readonly partner?: Pokemon;
  /** Whose place in the locker is safe. */
  readonly secured: readonly Pokemon[];
  /** Everybody caught on this raid. */
  readonly caught: readonly Pokemon[];
}

/**
 * The partner first, then the rest of the team, then everybody new: whoever can
 * still walk, as they do on the raid's own map, and one of them on the player's
 * cap if one is safe there (`hub/capRider.ts`).
 */
export function ridingHome({ party, partner, secured, caught }: RaidTeam): { readonly beside: readonly HomeMember[]; readonly cap: HomeMember | null } {
  const walks = (pokemon: Pokemon): boolean => pokemon.currentHp > 0 && memberOf(pokemon) !== null;
  const rider = capRider(secured.filter((each) => each !== partner && walks(each)).map((pokemon) => ({ pokemon })))?.pokemon;
  const team = [...new Set([...(partner && party.includes(partner) ? [partner] : []), ...party, ...caught])].filter((each) => each !== rider && walks(each));
  return { beside: team.slice(0, MOST_BESIDE).flatMap((each) => memberOf(each) ?? []), cap: rider ? memberOf(rider) : null };
}

/** Them as their walking sheet, or null for a kind that has none. */
const memberOf = ({ base, shiny }: Pokemon): HomeMember | null => (isFollowerSpecies(base.id) ? { species: base.id, shiny } : null);

/**
 * The icons of what came home, one for each light it brings on: everybody caught
 * is a ball, then each kind of thing found or paid, and money last. A raid that
 * could not be saved has brought nothing home yet.
 */
export function broughtHome(report: Pick<ExtractionReport, 'saved' | 'ledger'>): readonly string[] {
  if (!report.saved) {
    return [];
  }
  const { pokemon, items } = report.ledger;
  const money = (itemId: string): number => (isCurrency(itemId) ? 1 : 0);
  return [
    ...pokemon.map(() => itemIconName('poke-ball')),
    ...[...items].sort((a, b) => money(a.itemId) - money(b.itemId)).map(({ itemId }) => itemIconName(itemId)),
  ];
}
