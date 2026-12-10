import { cellsFor, isCurrency, ITEMS, itemAmountFor, type ItemId } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import { withArticle } from '../ui/article';
import { fireRedCaps } from '../ui/fireRedCaps';
import type { LootHolder } from './heldThings';

export interface WorldLoot {
  readonly id: string;
  readonly position: GridPosition;
  readonly itemId: ItemId;
  readonly quantity: number;
  /**
   * Lying where nobody can see it: drawn as nothing but a glint now and then
   * (`world/hiddenGlint.ts`) until it is stepped on, as FireRed hides an item
   * in a tile. Greystone Vale hides nearly half of its item spots (`hidden` on
   * a district program's `itemSpots`), and a player's map hides one where its
   * maker said so. A secret's nook lies hidden too, and does not glint.
   */
  readonly hidden?: boolean;
  /**
   * How often this piece is on the ground at all, 0 to 1. A piece with no
   * `chance` is part of a map's ordinary pool, of which `generateLoot` lays at
   * least half every raid; a piece with one is rolled on its own instead, and
   * so is neither guaranteed by that floor nor able to crowd a supply out of
   * it.
   *
   * **A piece with a `chance` is a prize**, and that is the one rule the whole
   * of `isPrize` is. It started as the way to lay an evolution stone - a thing
   * that is not a supply, that has to be rare to be worth walking for and that
   * would be a formality at the pool's own odds - and the machines and the
   * packs were authored the same way for the same reason. What was missing was
   * that none of it was *visible*: a hauler frame at one raid in eight, seated
   * anywhere on a map of sixteen thousand tiles, is a thing nobody ever meets.
   * A prize is now seated in its own `district`, drawn with a light on it, and
   * named on the raid HUD from the moment it first comes into view - because
   * greed needs an object you can see costing you your clock, and a surprise
   * when you open a box is not a decision.
   */
  readonly chance?: number;
  /**
   * Kept in a landmark rather than laid on the ground (`Errand.keptIn`): the
   * landmark's search holds it this raid, with one or two of `keepsakes` beside
   * it, and it lies nowhere else (`RunPlan.cacheFinds`).
   */
  readonly keptIn?: { readonly landmark: string; readonly keepsakes: readonly ItemId[] };
  /**
   * Held by somebody rather than lying loose (`Errand.heldBy`): a trainer
   * stands on its tile with it and hands it over when beaten
   * (`world/heldThings.ts`). Laid where none could stand, it lies loose.
   */
  readonly heldBy?: LootHolder;
  /**
   * The district (`./districts`) this piece is seated in, by id.
   *
   * Loot is a pool rather than a layout and every piece is re-seated every raid
   * (`generateLoot`), which is deliberate and is what stops a map being
   * memorised. For an ordinary supply that is the whole story: one Potion is
   * like another and where it lies does not mean anything. A prize is the
   * opposite - a Fire Stone is worth walking the length of Route 1 for because
   * it is in the charcoal burn where the Vulpix are, and a re-seat that could
   * put it ten steps from the landing throws that away. So a piece with a
   * district is still re-seated, but only within that district: the exact tile
   * moves every raid, the *place* does not.
   *
   * A district with no free tile this raid falls back to the whole map, which
   * is what it did before.
   */
  readonly district?: string;
  /**
   * The secret (`secrets.ts`) whose nook this spot is. It is no part of the
   * map's pool: the raid lays it, with what the secret holds, only while the
   * secret's condition holds, and nowhere but on its own tile.
   */
  readonly secret?: string;
}

/**
 * Whether this piece is a prize: something a raid can be *for*.
 *
 * It is derived from the piece's own odds rather than declared, because "rare
 * enough to be an event" is exactly what a `chance` says and a second field
 * saying it again is a second answer waiting to disagree with the first.
 */
export function isPrize(loot: WorldLoot): boolean {
  return loot.chance !== undefined;
}

/** A raid's stake (`raidStake.ts`): the piece whose taking is heard. */
export const isStake = (loot: Pick<WorldLoot, 'id'>): boolean => loot.id.endsWith('/stake');
/** The little money on the way to a stake. A prize to see and not one to rue. */
export const isStakeMoney = (loot: Pick<WorldLoot, 'id'>): boolean => loot.id.includes('/stake-money-');
/** The stake or the money on the way to it. */
export const isStakeTrail = (loot: Pick<WorldLoot, 'id'>): boolean => isStake(loot) || isStakeMoney(loot);

/** What a prize is called on the map, the chip and the result screen: a sum as a sum, several as several. */
export function prizeWords(loot: Pick<WorldLoot, 'itemId' | 'quantity'>): string {
  return loot.quantity > 1 || isCurrency(loot.itemId)
    ? itemAmountFor(loot.itemId, loot.quantity)
    : ITEMS[loot.itemId].displayName;
}

/**
 * What the chip says while the gold arrow is after the stake: the stake, and the
 * little money the arrow is leading to first when it is leading there. Said as
 * the stake alone, the arrow walked a newcomer to a pile that paid "You found ₽10!"
 * under a chip that still read TAKE ₽75, and they could not tell whether ₽75 was
 * a total to collect or what they had picked up was the wrong thing (AI
 * playtest, 20 Nov 2026, both newcomers on their first raid).
 */
export function stakeWayWords(
  stake: Pick<WorldLoot, 'itemId' | 'quantity'>,
  onTheWay?: Pick<WorldLoot, 'itemId' | 'quantity'>,
): string {
  const words = prizeWords(stake).toUpperCase();
  return onTheWay ? `TAKE ${prizeWords(onTheWay).toUpperCase()} ON THE WAY TO ${words}` : `TAKE ${words}`;
}

export type LootPickupResult = 'collected' | 'bag-full' | 'unavailable';

/**
 * Loot is visible only while an extraction raid is active and remains hidden
 * after its id has been collected during that raid.
 */
export function getVisibleLoot(
  loot: readonly WorldLoot[],
  isRunActive: boolean,
  collectedLootIds: ReadonlySet<string>,
): readonly WorldLoot[] {
  if (!isRunActive) {
    return [];
  }

  return loot.filter((item) => !collectedLootIds.has(item.id));
}

/**
 * Delegates inventory and run registration to WorldScene's collection seam.
 */
export function tryCollectLoot(
  loot: WorldLoot | undefined,
  isRunActive: boolean,
  collectedLootIds: Set<string>,
  collectRunItem: (itemId: ItemId, quantity: number) => boolean,
): LootPickupResult {
  if (!loot || !isRunActive || collectedLootIds.has(loot.id)) {
    return 'unavailable';
  }

  if (!collectRunItem(loot.itemId, loot.quantity)) {
    return 'bag-full';
  }

  collectedLootIds.add(loot.id);
  return 'collected';
}

/** The squares a find takes beyond what the pack already gives the same thing. */
export function squaresFindNeeds(itemId: ItemId, quantity: number, carried: number): number {
  return Math.max(1, cellsFor(itemId, carried + quantity) - cellsFor(itemId, carried));
}

/** A find on the ground as a line names it: MEDICINE BAG, 3 POTIONS, ₽40. */
export function findName(itemId: ItemId, quantity: number): string {
  return quantity === 1 && !isCurrency(itemId)
    ? fireRedCaps(ITEMS[itemId].displayName)
    : fireRedCaps(itemAmountFor(itemId, quantity));
}

/**
 * A find as the line that hands it over says it, as FireRed's item ball does:
 * "You found a GREAT BALL!", "You found 3 POTIONS!", "You found ₽40!". The
 * name is the one every other line uses (`findName`) - the catalogue's "Great
 * Ball" and "Medicine bag" were the only mixed-case names a raid said, beside
 * a battle's POKé BALL and a mission's MEDICINE BAG - and where it lay, under a
 * bush or in the open, is shown by the find, never said.
 */
export function foundLine(itemId: ItemId, quantity: number): string {
  return `You found ${findSaid(itemId, quantity)}!`;
}

/**
 * A find as a sentence says it: "a SUPER POTION", "3 POTIONS", "₽40". The
 * refusal says it as the find does - "No room for SUPER POTION" read as a
 * line with a word missing, straight after "You found a SUPER POTION!" (the
 * first session's look, 9 Dec 2026).
 */
function findSaid(itemId: ItemId, quantity: number): string {
  const name = findName(itemId, quantity);
  return quantity === 1 && !isCurrency(itemId) ? withArticle(name) : name;
}

/**
 * **An ordinary find never stops the walk.** Walked over, a Potion or a coil
 * of cable goes into the pack with its chime and flash, its icon pops up over
 * the player's head, and the corner says what it was for a moment
 * (`findChip`); the walk goes on. Every one of them used to be a box: three
 * in the first ten steps of a first raid, each a press before the next step,
 * and while a hunter was coming each one was time it had (first-session
 * critic, 7 Dec 2026). What is worth a box still gets one: the stake, a
 * prize, somebody's lost thing, a secret, a hidden one, a pack too full to
 * take it, and a pack that moved things round to fit it
 * (`WorldScene.collectLootHere`).
 */
export const FIND_CHIP_MS = 1_800;

/** The last ordinary find, for the corner (`findChip`); `n` counts finds, so two Potions in a row are two. */
export interface FindHeard {
  readonly words: string;
  /** Its picture, the icon it lay on the ground as (`ui/icons.ts` `itemIconName`). */
  readonly icon: string;
  readonly atMs: number;
  readonly n: number;
}

/** What the corner says of a find: "+ POTION", "+ 2 POKé BALLS", "+ ₽40". */
export function findChipWords(itemId: ItemId, quantity: number): string {
  return `+ ${findName(itemId, quantity)}`;
}

/** The find's chip while it is fresh, with how long it has been up; null once it has gone. */
export function findChip(
  found: FindHeard | null,
  nowMs: number,
): { readonly words: string; readonly icon: string; readonly ageMs: number } | null {
  if (!found) {
    return null;
  }
  const ageMs = nowMs - found.atMs;
  return ageMs >= 0 && ageMs < FIND_CHIP_MS ? { words: found.words, icon: found.icon, ageMs } : null;
}

/**
 * What ground loot says when it will not go into the pack: the find, and the
 * squares it needs.
 *
 * Priced as the whole find against what the pack already carries of it, because
 * a pile of three Potions is three squares rather than one, and ₽40 dropped
 * beside a bundle with room in it costs nothing at all - "it needs 1 square"
 * about a pile that needs three is a refusal that sends the player to put down
 * the wrong amount.
 */
export function lootRefusalLine(itemId: ItemId, quantity: number, carried: number): string {
  const squares = squaresFindNeeds(itemId, quantity, carried);
  return `No room for ${findSaid(itemId, quantity)} - it needs ${squares} ${squares === 1 ? 'square' : 'squares'}. Make room in your PACK, then take it.`;
}

/**
 * The rare things this raid laid eyes on and walked out without.
 *
 * The raid HUD asks about a prize for as long as it is on the map; this is the
 * question asked once more, on the result screen, after it is too late. That is
 * the other half of greed and the cheaper half: "you walked past a FIRE STONE"
 * is what makes the next raid have a destination, and it costs the player
 * nothing but the knowledge.
 *
 * Only what was *seen* - a prize the raid never came near was never a decision,
 * and naming it would be the screen telling the player what was on a map they
 * did not walk.
 */
export function prizesLeftBehind(
  lootByMap: Readonly<Record<string, readonly WorldLoot[]>>,
  seenPrizeIds: ReadonlySet<string>,
  collectedLootIds: ReadonlySet<string>,
): readonly PrizeLeftBehind[] {
  return Object.values(lootByMap)
    .flat()
    .filter(
      (loot) =>
        isPrize(loot) && !isStakeMoney(loot) && seenPrizeIds.has(loot.id) && !collectedLootIds.has(loot.id),
    )
    .map((loot) => ({ itemId: loot.itemId, quantity: loot.quantity, label: prizeWords(loot) }));
}

/**
 * A prize the raid saw and left on the ground: the thing itself, which the
 * result card draws as an empty cell beside what came home, and what the map
 * called it, which the full report names (`run/extractionReport.ts`).
 */
export interface PrizeLeftBehind {
  readonly itemId: ItemId;
  readonly quantity: number;
  /** In the map's own words (`prizeWords`). */
  readonly label: string;
}

/**
 * Something the player put down out of the pack, lying on the tile they were
 * standing on for the rest of this raid.
 *
 * It is ordinary ground loot in every way the world asks about - drawn as its
 * icon, picked up by stepping on it, refused when the pack has no room - but it
 * is the raid's own, never the map's: it lives on the run session
 * (`ActiveRunSession.droppedOnTheGround`), so a fight hands it back with
 * everything else and the next raid starts without it. It has no `chance`, so
 * it is never a prize, and no `district`, so nothing re-seats it.
 */
export const DROPPED_LOOT_PREFIX = 'dropped/';

export function droppedPiece(
  index: number,
  itemId: ItemId,
  quantity: number,
  position: GridPosition,
): WorldLoot {
  return { id: `${DROPPED_LOOT_PREFIX}${index}`, position: { x: position.x, y: position.y }, itemId, quantity };
}

/**
 * Lays a piece put down on one map's tile among everything this raid has put
 * down, and hands it back. Ids count every map's pieces, so none repeats.
 */
export function layDroppedPiece(
  byMap: Record<string, WorldLoot[]>,
  mapId: string,
  itemId: ItemId,
  quantity: number,
  position: GridPosition,
): WorldLoot {
  const index = Object.values(byMap).reduce((count, pieces) => count + pieces.length, 0);
  const piece = droppedPiece(index, itemId, quantity, position);
  (byMap[mapId] ??= []).push(piece);
  return piece;
}

/** Whether a piece is something this raid put down rather than something the map laid. */
export const isDroppedPiece = (loot: Pick<WorldLoot, 'id'>): boolean => loot.id.startsWith(DROPPED_LOOT_PREFIX);
