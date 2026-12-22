import { capRider } from '../hub/capRider';
import type { DeploymentFlow } from '../hub/deploymentFlow';
import { isFoundOnly } from '../items';
import { FALLBACK_PACK_ID } from '../items/packs';
import type { StashedPokemon } from '../stash';
import { itemIconName } from '../ui/icons';
import type { KitRoom } from './kitRoomArt';

/**
 * RESCUE, in the kit room of THE RAID ARENA: who comes home whatever happens.
 * The player stands facing out with everybody who is going round them, and the
 * friend put up on their cap is the one kept safe (Olly, 22 Dec 2026: "How
 * should a player choose who is kept safe? Yeah, do it on the cap").
 *
 * This is what it shows, where each of them stands and what a press means;
 * `rescueView.ts` draws it and `atRescue.ts` answers a key or a finger. The rule
 * underneath is the loadout's own (`DeploymentFlow.rescueFriend`), who rides is
 * `hub/capRider.ts`, and the little house over whoever is safe is the one they
 * have as they jump (`overTheShoulderView.ts`). Phaser-free.
 */

export interface RescueFriend {
  readonly id: string;
  readonly name: string;
  readonly level: number;
  readonly species: string;
  readonly dexId: number;
  readonly shiny: boolean;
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
    readonly icon: string;
    /** What of it is kept safe, as pictures with how many. */
    readonly safe: readonly { readonly icon: string; readonly quantity: number }[];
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
      name: pokemon.name.toUpperCase(),
      level: pokemon.level,
      species: pokemon.base.id,
      dexId: pokemon.base.dexId,
      shiny: pokemon.shiny,
      partner: isPartner,
      safe,
      rides: stored === rider,
      tooBig: !safe && flow.secureFit(id) !== 'fits',
    };
  };
  return {
    friends: [...(partner ? [partner] : []), ...flow.party.filter((stored) => stored !== partner)].map(friend),
    bag: {
      name: flow.packName.toUpperCase(),
      icon: itemIconName(flow.packItemId ?? FALLBACK_PACK_ID),
      safe: flow.securedItems
        .filter(({ itemId }) => !isFoundOnly(itemId))
        .map(({ itemId, quantity }) => ({ icon: itemIconName(itemId), quantity })),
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

export interface RescueSpot {
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

/** Nearest the player and furthest from them, and the least a fingertip needs between two. */
const NEAREST = 58;
const LEAST_APART = 44;
const MOST_APART = 56;
/** Clear of the edge of the screen, for the middle of whoever stands at the end. */
const EDGE = 34;

/**
 * Where everybody stands: the partner at the player's own side, and the rest out
 * from the middle a side at a time, each a little nearer the front than the one
 * inside them, so they stand round the player rather than in a row.
 */
export function rescueSpots({ friends }: RescueShown, room: KitRoom): readonly RescueSpot[] {
  const deep = Math.ceil(friends.length / 2);
  const reach = room.width / 2 - EDGE;
  const apart = deep > 1 ? Math.max(LEAST_APART, Math.min(MOST_APART, (reach - NEAREST) / (deep - 1))) : 0;
  // Four a side has no room to start so far out.
  const nearest = Math.min(NEAREST, reach - apart * (deep - 1));
  return friends.map(({ id }, order) => {
    const out = Math.floor(order / 2);
    const forward = deep > 1 ? (out / (deep - 1)) * Math.min(16, room.front - room.stood) : 0;
    return {
      id,
      x: Math.round(room.middle + (order % 2 === 0 ? -1 : 1) * (nearest + apart * out)),
      y: Math.round(room.stood + 3 + forward),
    };
  });
}

/** Everything a press can be on, left to right as it is drawn: whoever is on the cap is in the middle. */
export function acrossRescue(shown: RescueShown, spots: readonly RescueSpot[], middle: number): readonly string[] {
  const places = shown.friends.map((friend, index) => ({ id: friend.id, x: friend.rides ? middle : spots[index].x }));
  return [...places, ...(shown.bag.offered || bagIsSafe(shown) ? [{ id: THE_BAG, x: middle + 1 }] : [])]
    .sort((one, other) => one.x - other.x)
    .map(({ id }) => id);
}

export const bagIsSafe = ({ bag }: RescueShown): boolean => bag.safe.length > 0;

export interface RescueWords {
  /** Who or what is chosen. */
  readonly name: string;
  /** What becomes of it if the raid is lost, in the jump's own two words (`base/heldBreath.ts`). */
  readonly fate: 'SAFE' | 'AT RISK';
  /** What a press does, or null where it does nothing. */
  readonly press: 'HOP UP' | 'HOP DOWN' | 'KEEP SAFE' | 'LET GO' | null;
  /** Why a press does nothing, where it is worth a word. */
  readonly not: 'TOO BIG' | null;
}

/** What is said of whoever is chosen. */
export function rescueWords(shown: RescueShown, chosen: string, fitsOnCap: (species: string) => boolean): RescueWords {
  const friend = shown.friends.find(({ id }) => id === chosen);
  if (!friend) {
    const safe = bagIsSafe(shown);
    return { name: shown.bag.name, fate: safe ? 'SAFE' : 'AT RISK', press: shown.bag.offered ? 'KEEP SAFE' : null, not: null };
  }
  const name = `${friend.name}  Lv.${friend.level}`;
  if (friend.partner) {
    return { name, fate: 'SAFE', press: null, not: null };
  }
  if (friend.safe) {
    return { name, fate: 'SAFE', press: friend.rides ? 'HOP DOWN' : 'LET GO', not: null };
  }
  if (friend.tooBig) {
    return { name, fate: 'AT RISK', press: null, not: 'TOO BIG' };
  }
  return { name, fate: 'AT RISK', press: fitsOnCap(friend.species) ? 'HOP UP' : 'KEEP SAFE', not: null };
}

// -- how they move -----------------------------------------------------------------

/** A hop from the floor to the cap, or down off it. */
export const HOP_MS = 400;
/** How long one that is too big sits there before it slides off. */
export const SAGS_MS = 260;

/** Part-way through a hop: how far across it is, and how far over the straight line between the two. */
export function hopAt(elapsedMs: number, from: { readonly y: number }, to: { readonly y: number }): { readonly share: number; readonly over: number } {
  const share = Math.max(0, Math.min(1, elapsedMs / HOP_MS));
  // Up on to something needs the height at the end of it, and down off it at the start: clear of both by the same.
  const height = 26 + Math.abs(from.y - to.y) * 0.18;
  return { share, over: Math.round(Math.sin(share * Math.PI) * height) };
}

/** How far whoever is up there already is bounced while one too big tries, so the two are never one muddle: up as it lands, down again as it goes. */
export function bouncedBy(triesMs: number): number {
  const landed = triesMs - HOP_MS;
  if (landed <= 0) {
    return 0;
  }
  const share = landed < SAGS_MS ? Math.min(1, landed / 80) : Math.max(0, 1 - (landed - SAGS_MS) / 140);
  return Math.round(share * 30);
}
