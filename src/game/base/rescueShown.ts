import { capRider } from '../hub/capRider';
import type { DeploymentFlow } from '../hub/deploymentFlow';
import { FALLBACK_PACK_ID } from '../items/packs';
import type { Pokemon } from '../pokemon';
import type { RestoredGame } from '../save/SaveManager';
import type { StashedPokemon } from '../stash';

/**
 * RESCUE, in the kit room of THE RAID ARENA: who comes home whatever happens.
 * The player stands facing out with everybody who is going round them, and the
 * friend put up on their cap is the one kept safe (Olly, 22 Dec 2026: "How
 * should a player choose who is kept safe? Yeah, do it on the cap").
 *
 * This is what it shows and what a press means; `rescueRoomArt.ts` is the room,
 * `ui/rescueScreen.ts` what is stood in it and `scenes/RescueScene.ts` answers a
 * key or a finger. The rule underneath is the loadout's own (`DeploymentFlow.rescueFriend`), who rides is
 * `hub/capRider.ts`, and the little house over whoever is safe is the one they
 * have as they jump (`overTheShoulderView.ts`). Phaser-free.
 */

/**
 * RESCUE's board on BAG's and TEAM's rail. A partner always comes home, so with
 * nobody else there is nothing in RESCUE to choose: a new player met a room
 * whose one button was grey. It is `away`, and the glass in the hall only a
 * glass, until there is a second Pokémon to choose; `arrives` is the first time
 * it is there to be seen, and from then on it is `hung`, whoever is lost.
 */
export type RescueBoard = 'away' | 'arrives' | 'hung';

export function rescueBoard({ stash, raidProgress }: Pick<RestoredGame, 'stash' | 'raidProgress'>): RescueBoard {
  if (raidProgress.keysLearned?.includes('rescue')) {
    return 'hung';
  }
  return stash.listPokemon().length > 1 ? 'arrives' : 'away';
}

export interface RescueFriend {
  readonly id: string;
  readonly pokemon: Pokemon;
  /** Always comes home, and never needs the cap. */
  readonly partner: boolean;
  readonly safe: boolean;
  /** Up on the cap, rather than stood on the floor. */
  readonly rides: boolean;
  /** Too big to be kept safe as things are. */
  readonly tooBig: boolean;
}

export interface RescueShown {
  /** Everybody going, the partner first and then in the bench's order, so nobody's place moves when somebody hops up. */
  readonly friends: readonly RescueFriend[];
  readonly bag: {
    readonly name: string;
    readonly itemId: string;
    /** What of it is kept safe. */
    readonly safe: readonly { readonly itemId: string; readonly quantity: number }[];
    /** Whether there is somebody to choose it over. */
    readonly offered: boolean;
  };
}

export function rescueShown(flow: DeploymentFlow): RescueShown {
  const partner = flow.partnerOnRaid;
  const secured = flow.securedPokemon;
  const rider = capRider(secured);
  const friend = (stored: StashedPokemon): RescueFriend => {
    const { id, pokemon } = stored;
    const isPartner = stored === partner;
    const safe = isPartner || secured.includes(stored);
    return {
      id,
      pokemon,
      partner: isPartner,
      safe,
      rides: stored === rider,
      tooBig: !safe && flow.secureFit(id) !== 'fits',
    };
  };
  return {
    friends: [...(partner ? [partner] : []), ...flow.party.filter((stored) => stored !== partner)].map(friend),
    bag: {
      name: flow.packName,
      itemId: flow.packItemId ?? FALLBACK_PACK_ID,
      safe: flow.securedItems.map(({ itemId, quantity }) => ({ itemId, quantity })),
      offered: secured.length > 0 && flow.packsMedicine,
    },
  };
}

/** What the arrows and a finger go between: somebody, or the bag. */
export const THE_BAG = 'the-bag';

/** Who the view opens on: whoever is up there, else the first who could be, else whoever there is. */
export function opensOn({ friends }: RescueShown): string {
  const first =
    friends.find(({ rides }) => rides) ??
    friends.find(({ partner, tooBig }) => !partner && !tooBig) ??
    friends.find(({ partner }) => !partner) ??
    friends[0];
  return first?.id ?? THE_BAG;
}

export const bagIsSafe = ({ bag }: RescueShown): boolean => bag.safe.length > 0;

export interface RescueWords {
  /** What becomes of it if the raid is lost, in the jump's own two words (`base/heldBreath.ts`). */
  readonly fate: 'Safe' | 'At risk';
  /** What a press does, or why it does nothing. */
  readonly press: string;
  readonly off: boolean;
}

/** What is said of whoever is chosen, and the one press there is for them. */
export function rescueWords(shown: RescueShown, chosen: string, fitsOnCap: (species: string) => boolean): RescueWords {
  const friend = shown.friends.find(({ id }) => id === chosen);
  if (!friend) {
    const safe = bagIsSafe(shown);
    return { fate: safe ? 'Safe' : 'At risk', press: shown.bag.offered ? 'Keep safe' : 'Kept safe', off: !shown.bag.offered };
  }
  if (friend.partner) {
    return { fate: 'Safe', press: 'Always safe', off: true };
  }
  if (friend.safe) {
    return { fate: 'Safe', press: friend.rides ? 'Hop down' : 'Let go', off: false };
  }
  if (friend.tooBig) {
    return { fate: 'At risk', press: 'Too big', off: true };
  }
  return { fate: 'At risk', press: fitsOnCap(friend.pokemon.base.id) ? 'Hop up' : 'Keep safe', off: false };
}

/** Whether a press on them puts them up on the cap, and not only somewhere safe. */
export function hopsUp(shown: RescueShown, id: string, fitsOnCap: (species: string) => boolean): boolean {
  const friend = shown.friends.find((each) => each.id === id);
  return friend !== undefined && !friend.safe && !friend.tooBig && fitsOnCap(friend.pokemon.base.id);
}
