import type { GridPosition } from '../movement/gridMovement';
import { ITEMS, type ItemId } from '../items/items';
import { bagAsPoi, bagIdFor, type BagPiece, type TrainerBag } from '../world/trainerBags';
import type { WorldPoi } from '../world/pois';
import type { WorldMapId } from '../worldMap';
import type { Pokemon } from '../pokemon/Pokemon';
import type { RunSnapshot } from './RunManager';

/**
 * A lost haul is kept one raid (the first-hour plan Olly picked on 30 Nov 2026:
 * after a raid lost, "the rod and the PIDGEY glow in the pit where Sam fell ...
 * 'The cloud keeps them one raid. Then they're gone.'", and in the next raid
 * "Sam snatches everything back").
 *
 * What a lost raid had found - the things it was carrying home that it did not
 * bring, and the Pokemon it caught - is written down as it is lost, with where
 * the player fell (`SaveManager.settleWipe`). The very next raid takes it
 * (`SaveManager.takeLostHaul`): if that raid goes down on the same map, it lies
 * where they fell, a bag of their own things searched like a beaten trainer's,
 * and its Pokemon are waiting beside it. Found or not, it was that raid's, and
 * it is gone with it. What the raid brought from the vault is lost as a wipe
 * always loses it: the haul is what was found, not the kit.
 */
export interface LostHaul {
  readonly mapId: WorldMapId;
  /** Where the player fell: the fight's tile, or where they stood as the clock ran out. */
  readonly position: GridPosition;
  /** What the raid had found and was carrying, never what it was packed with. */
  readonly items: readonly { readonly itemId: ItemId; readonly quantity: number }[];
  /** The Pokemon it was bringing home, as the save keeps them (`serializePokemon`). */
  readonly pokemon: readonly unknown[];
}

/** The bag the haul lies in, a cache like a beaten trainer's (`world/trainerBags.ts`). */
export const LOST_HAUL_BAG_ID = bagIdFor('lost-haul');
/** What it is called where it lies. */
export const LOST_HAUL_LABEL = 'YOUR THINGS';

/**
 * The haul a lost raid leaves: every item it was carrying beyond what it
 * packed (`carried` less `brought`, never below none), and the Pokemon it was
 * bringing home. Undefined when there is nothing of the kind, so a raid lost
 * empty-handed leaves nothing behind.
 */
export function lostHaulOf(
  mapId: WorldMapId,
  position: GridPosition,
  carried: readonly { readonly itemId: string; readonly quantity: number }[],
  brought: readonly { readonly itemId: string; readonly quantity: number }[],
  pokemon: readonly unknown[],
): LostHaul | undefined {
  const packed = new Map<string, number>();
  for (const { itemId, quantity } of brought) {
    packed.set(itemId, (packed.get(itemId) ?? 0) + quantity);
  }
  const found = new Map<string, number>();
  for (const { itemId, quantity } of carried) {
    found.set(itemId, (found.get(itemId) ?? 0) + quantity);
  }
  const items = [...found]
    .map(([itemId, quantity]) => ({ itemId, quantity: quantity - (packed.get(itemId) ?? 0) }))
    .filter((piece): piece is { itemId: ItemId; quantity: number } => piece.quantity > 0 && piece.itemId in ITEMS);
  if (items.length === 0 && pokemon.length === 0) {
    return undefined;
  }
  return { mapId, position: { x: position.x, y: position.y }, items, pokemon: [...pokemon] };
}

/**
 * Which of the Pokemon a lost raid was bringing home wait where the player
 * fell: every one but a gift, which goes back to whoever gave it and is offered
 * again (`world/gifts.ts`). Left in the haul as well, the foreman's MACHAMP was
 * had twice for losing it once.
 */
export function pokemonThatWait(lost: readonly Pokemon[], raid: Pick<RunSnapshot, 'giftedPokemon'>): Pokemon[] {
  return lost.filter((pokemon) => !(raid.giftedPokemon ?? []).includes(pokemon));
}

/**
 * The bag the haul lies in on its map, on the tile it is given - the one it
 * fell on, or the nearest a bag can lie on (`WorldScene.bagRestingTile`). Its
 * Pokemon are not in it: they are waiting beside it, and come back as it is
 * opened (`WorldScene.beginSearch`). The thing the raid is out for, when it is
 * in here, comes to light first, as a mission's thing does in a hoard: the
 * BOLTHOLE KEY lay behind ₽10 (missions first-hour playtest, 6 Dec 2026).
 */
export function lostHaulBag(haul: LostHaul, position: GridPosition, outFor?: ItemId): TrainerBag {
  const reward: BagPiece[] = haul.items
    .map(({ itemId, quantity }) => ({ itemId, quantity }))
    .sort((a, b) => Number(b.itemId === outFor) - Number(a.itemId === outFor));
  return { id: LOST_HAUL_BAG_ID, mapId: haul.mapId, position: { x: position.x, y: position.y }, label: LOST_HAUL_LABEL, reward, best: 'basic' };
}

/** The haul's bag as the cache it is searched as, said to be the player's own. */
export function lostHaulPoi(bag: TrainerBag): WorldPoi {
  return { ...bagAsPoi(bag), description: 'Your things, where you fell last raid. Last chance!' };
}

/** What the result of a lost raid says under what waits where the player fell: the plan's own words. */
export const LOST_HAUL_KEEPS = "The cloud keeps them one raid. Then they're gone.";

/**
 * What the rim says of the haul glowing in the pit, in capitals as every mark's
 * line is: where they are, and that the next jump is the one. "THE CLOUD KEEPS
 * THEM ONE RAID" was a riddle to somebody told of the cloud once (22 Dec 2026).
 */
export const LOST_HAUL_PIT_LINE = 'YOUR THINGS ARE HERE. LAST CHANCE!';

/**
 * Oak's word as a raid lands that is out for a mission's thing the last raid
 * lost (`RunPlan.guidedMission.cache`): it is in the bag where the player
 * fell, not wherever the mission first sent them.
 */
export function haulLandingLine(thing: string): string {
  return `OAK: ${LOST_HAUL_LABEL} are where you fell, ${thing} and all. Follow the compass!`;
}

/** What is said as a Pokemon the last raid lost comes back. */
export function waitingLine(name: string): string {
  return `${name} was waiting by your things!`;
}

/**
 * A haul as a save holds it, or undefined for anything that is not one: a map
 * id and a whole tile, items the game still knows with whole positive counts,
 * and the Pokemon as they were written (each is read back by
 * `deserializePokemon` as it comes home, which drops one it cannot read).
 */
export function readLostHaul(value: unknown): LostHaul | undefined {
  if (typeof value !== 'object' || value === null) {
    return undefined;
  }
  const raw = value as { mapId?: unknown; position?: unknown; items?: unknown; pokemon?: unknown };
  const position = raw.position as { x?: unknown; y?: unknown } | undefined;
  if (
    typeof raw.mapId !== 'string' ||
    typeof position !== 'object' ||
    position === null ||
    !Number.isInteger(position.x) ||
    !Number.isInteger(position.y)
  ) {
    return undefined;
  }
  const items = (Array.isArray(raw.items) ? raw.items : []).filter(
    (piece): piece is { itemId: ItemId; quantity: number } =>
      typeof piece === 'object' &&
      piece !== null &&
      typeof (piece as { itemId?: unknown }).itemId === 'string' &&
      (piece as { itemId: string }).itemId in ITEMS &&
      Number.isInteger((piece as { quantity?: unknown }).quantity) &&
      (piece as { quantity: number }).quantity > 0,
  );
  const pokemon = Array.isArray(raw.pokemon) ? raw.pokemon : [];
  if (items.length === 0 && pokemon.length === 0) {
    return undefined;
  }
  return {
    mapId: raw.mapId as WorldMapId,
    position: { x: position.x as number, y: position.y as number },
    items: items.map(({ itemId, quantity }) => ({ itemId, quantity })),
    pokemon,
  };
}
