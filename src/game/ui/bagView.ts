/**
 * BAG's words and squares (Olly, 22 Dec 2026): the pack the player is wearing,
 * hung open, and the chest under it with everything that could go in. The room
 * they are in is painted (`base/bagRoomArt.ts`); this is what lies in them and
 * the one line along the foot. `scenes/ThingsScene.ts` answers the presses.
 *
 * There were five cards here, a strip of the team, a locker, a list of finds
 * and nine keys. Who comes home is chosen at RESCUE, on the player's own cap;
 * who goes is TEAM's; so all that is left is what is packed.
 *
 * Phaser-free, so what is on it is tested without a browser.
 */
import type { BagRoom, Box } from '../base/bagRoomArt';
import { canRotate, footprintOf, getItemById, packContents, type GridPacking, type ItemDefinition } from '../items';
import { fireRedCaps } from './fireRedCaps';
import { iconMarkup, itemIcon } from './icons';
import { boxAt, kitFoot, kitHouse, kitRoomScreen, kitSaid, type KitPress } from './kitRoomView';
import { escapeAttribute, pixelGrid, type PixelGridGhost } from './pixelUi';
import { homeUseOf, staysHome, storedPockets, whereItIsUsed } from './thingsView';

/** One kind of thing with a place in the chest. Its place is kept while all of it is in the bag. */
export interface ChestPlace {
  readonly itemId: string;
  readonly name: string;
  /** How many lie in the chest now: none when they are all in the bag. */
  readonly count: number;
}

export interface BagScreen {
  readonly title: string;
  readonly room: BagRoom;
  /** Played by finger: nothing is said of keys. */
  readonly touch: boolean;
  /** The places on the page of the chest that is open. */
  readonly chest: readonly ChestPlace[];
  /** The chest holds more than it shows: its last square is the arrow on to the rest. */
  readonly turnsPage: boolean;
  readonly pack: {
    readonly name: string;
    readonly layout: GridPacking;
    /** How many of each kind RESCUE brings home: the first of that kind's blocks wear the little house. */
    readonly safe: Readonly<Record<string, number>>;
  };
  readonly ghosts?: { readonly stash?: PixelGridGhost; readonly pack?: PixelGridGhost };
  readonly team: boolean;
  readonly rescue: boolean;
}

/**
 * The kinds the chest has a place for, what is used most first and what never
 * leaves home last (`THINGS_POCKETS`), each in the same place for as long as
 * the player owns one: packing the bicycle used to lay the whole chest again.
 */
export function chestPlaces(spare: Readonly<Record<string, number>>, packed: Readonly<Record<string, number>>): readonly ChestPlace[] {
  const owned = Object.fromEntries(
    [...new Set([...Object.keys(spare), ...Object.keys(packed)])].map((itemId) => [itemId, Math.max(0, spare[itemId] ?? 0) + (packed[itemId] ?? 0)]),
  );
  return storedPockets(owned).flatMap(({ things }) =>
    [...things]
      .sort((a, b) => a.item.displayName.localeCompare(b.item.displayName))
      .map(({ item }) => ({ itemId: item.id, name: item.displayName, count: Math.max(0, spare[item.id] ?? 0) })),
  );
}

/** The chest as squares, one to a kind however big it is: it is a chest, and nothing in it is short of room. */
export function chestLayout(places: readonly ChestPlace[], columns: number, rows: number): GridPacking {
  const across = Math.max(1, columns);
  const size = { width: across, height: Math.max(rows, Math.ceil(places.length / across)) };
  return packContents(
    {},
    size,
    places.map(({ itemId, name }) => ({ cargoId: itemId, name, width: 1, height: 1 })),
    { items: [], cargo: places.map(({ itemId }, at) => ({ cargoId: itemId, x: at % across, y: Math.floor(at / across), rotated: false })) },
  );
}

const at = (box: Box, room: BagRoom): string => `${boxAt(box)};--cell:${room.cell}`;

const big = (piece: { readonly width: number; readonly height: number }): string => (Math.min(piece.width, piece.height) >= 2 ? 'is-big' : '');
/** One square is a picture and its little house side by side. */
const small = (piece: { readonly width: number; readonly height: number }): string => (piece.width * piece.height === 1 ? 'is-small' : '');

function packGrid({ pack, room, ghosts }: BagScreen): string {
  const left = new Map(Object.entries(pack.safe));
  const grid = pixelGrid(pack.layout, (itemId) => itemIcon(itemId), {
    className: 'bag-squares',
    label: pack.name,
    arrange: { name: 'pack', ghost: ghosts?.pack },
    blockClass: (piece) => {
      const safe = left.get(piece.itemId) ?? 0;
      left.set(piece.itemId, safe - piece.quantity);
      return [safe > 0 ? 'is-safe' : '', big(piece), small(piece)].filter(Boolean).join(' ');
    },
  });
  return `<section class="bag-pack" style="${at(room.squares, room)}">${grid}</section>`;
}

function chestGrid({ chest, room, ghosts, turnsPage }: BagScreen): string {
  const counts = new Map(chest.map((place) => [place.itemId, place.count]));
  const grid = pixelGrid(chestLayout(chest, room.columns, room.rows), (itemId) => itemIcon(itemId), {
    className: 'bag-things',
    label: 'Chest',
    arrange: { name: 'stash', ghost: ghosts?.stash },
    cargoBody: ({ cargoId, name }) => {
      const count = counts.get(cargoId) ?? 0;
      return `${itemIcon(cargoId, name)}${count > 1 ? `<b>${count}</b>` : ''}`;
    },
    cargoClass: ({ cargoId }) => ((counts.get(cargoId) ?? 0) > 0 ? '' : 'is-gone'),
  });
  const more = turnsPage ? '<button type="button" class="kit-more" data-chest-page aria-label="More"></button>' : '';
  return `<section class="bag-chest" style="${at(room.inside, room)}">${grid}${more}</section>`;
}

/** The whole screen: what hangs from the rail, the bag, the chest, and the foot for the thing the cursor is on. */
export function bagScreen(view: BagScreen): string {
  const { room, touch } = view;
  return kitRoomScreen(
    room,
    {
      title: view.title,
      touch,
      cell: room.cell,
      boards: [
        ...(view.team ? [{ side: 'left', attribute: 'data-team-open', key: touch ? null : 'P', word: 'Team', icon: itemIcon('poke-ball') } as const] : []),
        ...(view.rescue ? [{ side: 'right', attribute: 'data-rescue-open', key: touch ? null : 'H', word: 'Rescue', icon: iconMarkup('home', '') } as const] : []),
      ],
    },
    `${packGrid(view)}${chestGrid(view)}`,
  );
}

/** Where the thing the foot answers for is. */
export type BagPlace = 'chest' | 'bag';

export interface FootOptions {
  /** How many lie in the chest. */
  readonly count?: number;
  /** One more would go in the bag. */
  readonly fits?: boolean;
  /** RESCUE brings this one home whatever happens. */
  readonly safe?: boolean;
  /** A piece of gear can be handed over on TEAM from here. */
  readonly canGive?: boolean;
  readonly touch: boolean;
  /** Something to be said of it, in place of what it does. */
  readonly said?: string;
}

function pressesFor(item: ItemDefinition, place: BagPlace, options: FootOptions): readonly KitPress[] {
  const turn: KitPress[] = canRotate(footprintOf(item.id)) ? [{ deed: 'turn', key: 'R', word: 'Turn', quiet: true }] : [];
  if (place === 'bag') {
    return [{ deed: 'out', key: 'ENTER', word: 'Put back', undoes: true }, ...turn];
  }
  if (staysHome(item.id)) {
    return [];
  }
  const use = homeUseOf(item);
  const said = use === 'teach' ? 'Teach' : use === 'evolve' ? 'Use' : 'Give';
  const uses: KitPress[] = use && (use !== 'give' || options.canGive !== false) && (options.count ?? 0) > 0 ? [{ deed: 'use', key: 'U', word: said, quiet: true }] : [];
  const gone = (options.count ?? 0) <= 0;
  if (item.effect.type === 'pack') {
    return [gone ? { deed: 'pack', key: 'ENTER', word: 'Wearing', off: true } : { deed: 'pack', key: 'ENTER', word: 'Wear' }];
  }
  return [
    gone
      ? { deed: 'pack', key: 'ENTER', word: 'In bag', off: true }
      : options.fits === false
        ? { deed: 'pack', key: 'ENTER', word: 'Bag full', off: true }
        : { deed: 'pack', key: 'ENTER', word: 'Put in bag' },
    ...uses,
  ];
}

/** What a thing does, as far as its first stop: the rest is for when it is used. */
export function whatItDoes(item: ItemDefinition): string {
  if (staysHome(item.id)) {
    return whereItIsUsed(item);
  }
  return /^.*?[.!?](?=\s|$)/.exec(item.description)?.[0] ?? item.description;
}

/** Along the foot: the thing the cursor is on, what it does, and the one press for it. */
export function bagFoot(itemId: string | undefined, place: BagPlace, options: FootOptions): string {
  const item = itemId ? getItemById(itemId) : undefined;
  if (!item) {
    return '';
  }
  const count = place === 'chest' && (options.count ?? 0) > 1 ? ` <small>×${options.count}</small>` : '';
  const house = options.safe ? kitHouse('Safe') : place === 'chest' && staysHome(item.id) ? kitHouse('Stays home') : '';
  return kitFoot(
    `${escapeAttribute(fireRedCaps(item.displayName))}${count}${house}`,
    options.said === undefined ? escapeAttribute(whatItDoes(item)) : kitSaid(options.said),
    pressesFor(item, place, options),
    options.touch,
  );
}
