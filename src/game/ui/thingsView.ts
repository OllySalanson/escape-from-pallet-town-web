/**
 * What the player owns between raids: which pocket each kind of thing is read
 * in, what can be done with it at home, and where everything else is used. BAG
 * (`ui/bagView.ts`, `scenes/ThingsScene.ts`) lays the chest out by it.
 *
 * There is one store, the vault (the overnight plan's first decision): two would
 * mean carrying things between them, and re-kitting must never become a walk.
 *
 * Two kinds of thing can be used at home: a disc, read to one of the player's
 * Pokémon, and an evolution stone. The risk in either was always in carrying it
 * out of a raid; one already home has paid it (the bag plan's pick C1). Of
 * everything else it is said where it is used.
 *
 * Phaser-free, so the pockets and the words are tested without a browser.
 */
import { errandForItem, giverCalled } from '../hub/errands';
import { levelText } from '../pokemon/levelText';
import {
  getItemById,
  isFoundOnly,
  ItemCategory,
  machineForItem,
  type ItemDefinition,
} from '../items';
import { canLearnFromMachine } from '../pokemon/machines';
import { evolutionByStone, stoneUsers, type Pokemon } from '../pokemon';
import { escapeAttribute, pixelColumns, pixelWindow, COLUMN_MEASURES } from './pixelUi';

/**
 * The pockets storage is read in, in the order they are read. Each is named by
 * one word a new player knows at a glance (the captain, 28 Nov 2026: "Held"
 * and "Found" meant nothing), and there are seven, near FireRed's handful,
 * where there were ten: a disc and a stone are both used on a Pokémon here, so
 * they share TRAINING; a pack is raid kit, so it is with the TOOLS; and
 * furniture and clothes are both for looking good at home, so they are STYLE.
 */
export const THINGS_POCKETS = ['medicine', 'balls', 'training', 'gear', 'tools', 'salvage', 'style'] as const;

export type ThingsPocket = (typeof THINGS_POCKETS)[number];

/** Tools are things a raid is worked with by facing something, and a pack is worn on it: they are not salvage. */
const TOOL_EFFECTS = new Set(['rod', 'pickaxe', 'lockpick', 'bike', 'key']);

/** Which pocket a thing is kept in. A disc and a stone share one: they are the two used here. */
export function pocketOf(item: ItemDefinition): ThingsPocket {
  if (item.effect.type === 'machine' || item.effect.type === 'evolution-stone') return 'training';
  if (TOOL_EFFECTS.has(item.effect.type)) return 'tools';
  switch (item.category) {
    case ItemCategory.Medicine:
      return 'medicine';
    case ItemCategory.PokeBall:
      return 'balls';
    case ItemCategory.Held:
      return 'gear';
    case ItemCategory.Pack:
      return 'tools';
    case ItemCategory.Furniture:
    case ItemCategory.Wearable:
      return 'style';
    default:
      return 'salvage';
  }
}

/**
 * What U does to a thing at home: read a disc, use a stone, give a piece of
 * gear to one of the team on TEAM, or nothing but
 * say where it is used. Gear had no button, and U said MY PC and BILL'S PC,
 * which open nothing any more: a newcomer handed JOY's LEFTOVERS at the end of
 * the first mission was told a holder heals and never where to hand them over
 * (missions first-hour playtest, 6 Dec 2026).
 */
export type HomeUse = 'teach' | 'evolve' | 'give' | null;

export function homeUseOf(item: ItemDefinition): HomeUse {
  if (machineForItem(item)) return 'teach';
  if (item.effect.type === 'evolution-stone') return 'evolve';
  return item.category === ItemCategory.Held ? 'give' : null;
}

/**
 * Where a hurt Pokémon is mended at base: the POKÉMON CENTER, for nothing -
 * HP and status are free between raids, and only a faint costs raid time
 * (`hub/recovery.ts`), which no medicine undoes. So a medicine at home is for
 * packing. This used to send a player to THE BENCH's care chips, which went
 * with the bench when it became YOUR TEAM (#919).
 */
export const MEDICINE_AT_BASE = 'the POKÉMON CENTER';

/**
 * Where a thing is used, in one sentence, for every thing that is not used here.
 * Each names the place in the harbour or the raid it goes to, because the
 * vault is read most by somebody who has found a thing and does not know yet
 * what it is for.
 */
export function whereItIsUsed(item: ItemDefinition): string {
  if (item.category === ItemCategory.Medicine) {
    return `Pack it to use in a raid. At home, ${MEDICINE_AT_BASE} heals for nothing.`;
  }
  switch (item.effect.type) {
    case 'machine':
      return 'Press ENTER to read it to one of your Pokémon, here or in a raid.';
    case 'evolution-stone':
      return 'Press ENTER to use it on one of your Pokémon it would evolve.';
    case 'capture-modifier':
      return 'Pack it at the rack in THE RAID ARENA to throw it in a raid.';
    case 'material':
      return 'Brock takes it at his workshop, for the rungs of his ladder.';
    case 'currency':
      return "Spent at Bill's shelf and his berth, and at the boutique.";
    case 'rod':
      return 'Pack it to fish in a raid. In the harbour, face the sea and press SPACE.';
    case 'pickaxe':
      return 'Pack it to dig out a buried exit in a raid.';
    case 'lockpick':
      return 'Pack it to open a locked crate in a raid.';
    case 'key':
      return 'Pack it: it turns its own locked gate in a raid.';
    case 'bike':
      return 'Pack it at the rack and ride it in a raid.';
    case 'pack':
      return 'Wear it into a raid: the pack is chosen at the rack in THE RAID ARENA.';
    case 'errand': {
      // The giver by name, as the PACK says it in a raid (the phone tester, 7 Dec 2026).
      const errand = errandForItem(item.id);
      return errand ? `Take it to ${giverCalled(errand)}.` : 'Take it to whoever asked for it.';
    }
    case 'furniture':
      return 'Put it out in THE BOLTHOLE: DECORATE (H) in the house.';
    case 'wearable':
      return 'Worn from YOUR WARDROBE, upstairs in THE BOLTHOLE.';
    default:
      if (item.category === ItemCategory.Held) {
        return 'Give it to one of your Pokémon on your TEAM (P).';
      }
      return 'Pack it at the rack in THE RAID ARENA to use it in a raid.';
  }
}

/** How many of the player's Pokémon a disc or a stone would do something for. */
export function ableCount(item: ItemDefinition, pokemon: readonly Pokemon[]): number {
  const machine = machineForItem(item);
  if (machine) {
    return pokemon.filter(
      (one) => canLearnFromMachine(one.base.id, machine.move) && !one.moves.some((known) => known.base === machine.move),
    ).length;
  }
  if (item.effect.type === 'evolution-stone') {
    return pokemon.filter((one) => evolutionByStone(one.base.id, item.id) !== undefined).length;
  }
  return 0;
}

/** One kind of thing in storage. */
export interface StoredThing {
  readonly item: ItemDefinition;
  readonly count: number;
}

/** The vault's contents, sorted into pockets, emptied pockets left out. Unknown ids are left out too. */
export function storedPockets(
  contents: Readonly<Record<string, number>>,
): readonly { readonly pocket: ThingsPocket; readonly things: readonly StoredThing[] }[] {
  const byPocket = new Map<ThingsPocket, StoredThing[]>();
  for (const [itemId, count] of Object.entries(contents)) {
    const item = getItemById(itemId);
    if (!item || count <= 0) continue;
    const pocket = pocketOf(item);
    byPocket.set(pocket, [...(byPocket.get(pocket) ?? []), { item, count }]);
  }
  return THINGS_POCKETS.flatMap((pocket) => {
    const things = byPocket.get(pocket);
    return things ? [{ pocket, things }] : [];
  });
}

/**
 * Whether a thing can never be carried into a raid: found goods for Brock,
 * clothes, furniture, an errand's parcel. A pack is worn rather than packed,
 * so it is not one of these.
 */
export function staysHome(itemId: string): boolean {
  return isFoundOnly(itemId) && getItemById(itemId)?.effect.type !== 'pack';
}

/** Who a stone would go to: every Pokémon the player has, with whether it would work, best first. */
export function stoneTargetsBody(item: ItemDefinition, pokemon: readonly { readonly pokemon: Pokemon }[]): string {
  const rows = pokemon
    .map(({ pokemon: one }, index) => {
      const species = evolutionByStone(one.base.id, item.id);
      const help = species
        ? `Use ${item.displayName} on ${one.name}: it would evolve into ${species.name}.`
        : `${one.name}: it won't have any effect.`;
      return `<button class="px-row" data-target="${index}"${species ? '' : ' aria-disabled="true"'} data-help="${escapeAttribute(help)}"><span class="px-row-main"><span class="px-row-line"><strong class="px-name">${one.name}</strong><small>${levelText(one.level)}</small></span></span><span class="px-tag">${species ? 'Able' : 'Not able'}</span></button>`;
    })
    .join('');
  const able = pokemon.filter(({ pokemon: one }) => evolutionByStone(one.base.id, item.id) !== undefined).length;
  // With nobody able the cursor has no row to stand on, so no row's help is
  // ever shown and the list just said NOT ABLE twice with no reason (a Fire
  // Stone with a Charmander and a Raichu, scenario loop, 23 Nov 2026).
  const users = stoneUsers(item.id).map((species) => species.name.toUpperCase());
  const whoFor =
    able === 0 && pokemon.length > 0 && users.length > 0
      ? `<p class="px-wrap px-empty">Nobody you have can use a ${escapeAttribute(item.displayName)}. It evolves ${
          users.length === 1 ? users[0] : `${users.slice(0, -1).join(', ')} and ${users[users.length - 1]}`
        }.</p>`
      : '';
  return `<main class="px-body raid-party-layout">${pixelWindow(
    `<div class="px-list px-scroll" ${pixelColumns(COLUMN_MEASURES.pokemon)}>${rows || '<p class="px-empty">You have no Pokémon.</p>'}</div>${whoFor}`,
    { className: 'raid-pockets', heading: `Use ${item.displayName} on`, note: `${able} able` },
  )}</main>`;
}
