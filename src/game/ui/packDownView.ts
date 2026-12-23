/**
 * What is on the ground when the pack is put down on a raid (Olly, 22 Dec 2026):
 * the player's own green bag open in the middle, their team stood round it, and
 * in front of it whatever is lying there. The ground and the bag are painted
 * (`base/packDownArt.ts`); this is what lies on them and the one line along the
 * foot. `scenes/BagScene.ts` answers the presses.
 *
 * There were two panels here, PACK on B and TEAM on P: a grid of the kinds over
 * a grid of the squares, a card of words under them, a list of who a thing was
 * for, a dossier each and two lines of keys. It is the same bag as BAG's at
 * home now, and the same team as TEAM's, so there is nothing new to learn in
 * the one place there is no time to.
 *
 * Phaser-free, so what is on it is tested without a browser.
 */
import { bubbleAside, type PackDown } from '../base/packDownArt';
import { errandForItem, giverCalled } from '../hub/errands';
import {
  canRotate,
  footprintOf,
  getHeldItem,
  getItemById,
  isCurrency,
  itemCountTag,
  lastBlockOf,
  relicKeeper,
  WONT_HAVE_EFFECT_LINE,
  type GridCargoPlacement,
  type GridPacking,
  type ItemDefinition,
} from '../items';
import { evolutionByStone, type Pokemon } from '../pokemon';
import { levelText } from '../pokemon/levelText';
import { whoToHealFirst } from '../pokemon/wear';
import { whatItDoes } from './bagView';
import { fireRedCaps } from './fireRedCaps';
import { itemIcon } from './icons';
import { boxAt, kitFoot, kitHouse, kitRoomScreen, kitSaid, type KitPress } from './kitRoomView';
import { dragSource, dropTarget } from './menuDrag';
import { pixelStatusBadge } from './monIcon';
import { escapeAttribute, pixelGrid, pixelHpBar, pixelPokemonName, pixelPortrait, type PixelGridGhost } from './pixelUi';
import { headOf, pokemonTypeBadges, standAt } from './teamView';

/** One kind of thing lying in front of the bag. */
export interface GroundThing {
  readonly row: number;
  readonly item: ItemDefinition;
  readonly quantity: number;
  /** It would go in as the pack now stands. */
  readonly fits: boolean;
}

export interface PackDownScreen {
  readonly room: PackDown;
  /** Played by finger: nothing is said of keys. */
  readonly touch: boolean;
  /** What the raid clock was stopped at. */
  readonly clock?: string;
  readonly layout: GridPacking;
  readonly ghost?: PixelGridGhost;
  /** Who is here, the one who goes out first first. */
  readonly team: readonly Pokemon[];
  /** The one who comes home whatever happens. */
  readonly partner?: Pokemon;
  /** Whose health is still drawn though it is full: it has just filled. */
  readonly healed?: number;
  /** What the ground in front of the bag is called: the cache it was opened over, or the ground. */
  readonly groundName?: string;
  readonly ground: readonly GroundThing[];
  /** More lies there than it shows: the last place is the arrow on to the rest. */
  readonly turnsGround?: boolean;
  /** A thing is held up for one of them, so pressing one is choosing who. */
  readonly giving?: ItemDefinition;
}

/** What the player calls it, in the capitals every name has. */
export const thingName = (item: ItemDefinition): string => fireRedCaps(item.displayName);

const spoken = (item: ItemDefinition, quantity: number): string => `${item.displayName} ${itemCountTag(item.id, quantity)}`;

// -- what a thing is for ------------------------------------------------------------------------------------

/**
 * Where a thing that does nothing in the pack is spent, in one short line; null
 * for one that is used from here. The money used to offer a live USE ITEM that
 * could only ever refuse itself, and a rod, a Pickaxe and a spare pack opened a
 * list of Pokémon to use them on.
 */
export function carriedFor(item: ItemDefinition): string | null {
  switch (item.effect.type) {
    case 'capture-modifier':
      return 'Thrown in a fight, from BALL.';
    case 'material':
      return 'Carry it home to BROCK.';
    case 'currency':
      return 'Carry it home to spend.';
    case 'rod':
      return 'Face open water to fish.';
    case 'pickaxe':
      return 'Face the rubble over a buried way out.';
    case 'pack':
      return 'Carry it home: it is worn from base.';
    case 'lockpick':
      return 'Face a locked crate.';
    case 'key':
      return 'Face its own locked gate.';
    case 'errand': {
      // The giver, named as the game names them (JOY, the POLICEMAN); a thing no errand asks for has nobody to name.
      const errand = errandForItem(item.id);
      return errand ? `Carry it home to ${giverCalled(errand)}.` : 'Carry it home to whoever asked for it.';
    }
    case 'furniture':
      return 'Carry it home for THE BOLTHOLE.';
    case 'wearable':
      return 'Carry it home for YOUR WARDROBE.';
    case 'relic':
      return `Carry it home to ${relicKeeper(item).toUpperCase()}.`;
    default:
      return null;
  }
}

/** Whether a thing is used or given by putting it on a Pokémon: medicine, a stone, a disc, a piece of gear. */
export function goesOntoAPokemon(item: ItemDefinition): boolean {
  const { type } = item.effect;
  return carriedFor(item) === null && type !== 'flute' && type !== 'bike' && type !== 'repel';
}

/**
 * Whether giving the item to this one would do anything: a heal for one hurt
 * and standing, a cure for one with that very status, a stone for one it
 * evolves - `useFieldItem`'s own rules, asked before it is spent - and a piece
 * of gear for one not holding the same. Undefined for an item that is not that
 * kind of question.
 */
export function itemWouldHelp(pokemon: Pokemon, item: ItemDefinition): boolean | undefined {
  const effect = item.effect;
  switch (effect.type) {
    case 'heal':
      return !pokemon.isFainted && pokemon.currentHp < pokemon.maxHp;
    case 'cure-status':
      return !pokemon.isFainted && pokemon.primaryStatus === effect.status;
    case 'evolution-stone':
      return evolutionByStone(pokemon.base.id, item.id) !== undefined;
    case 'held':
      return pokemon.heldItemId !== item.id;
    default:
      return undefined;
  }
}

/**
 * What one of them does with a thing held out to them: it works there and
 * then, or they hold it - gear, and a berry they have no need of, which is
 * eaten in a fight by itself the moment they do. Null where it is nothing to
 * them.
 */
export function takesItAs(item: ItemDefinition, pokemon: Pokemon): 'use' | 'hold' | null {
  if (item.effect.type !== 'held' && itemWouldHelp(pokemon, item) !== false) {
    return 'use';
  }
  const holds = item.effect.type === 'held' || (item.holdable === true && !pokemon.isFainted);
  return holds && pokemon.heldItemId !== item.id ? 'hold' : null;
}

/** Why it is not for this one, in the word its press has room for; null when it is. */
export function giveRefusal(item: ItemDefinition, pokemon: Pokemon): string | null {
  if (takesItAs(item, pokemon) !== null) {
    return null;
  }
  if (pokemon.heldItemId === item.id) {
    return 'Has one';
  }
  if (item.effect.type === 'evolution-stone') {
    return 'No effect';
  }
  return pokemon.isFainted ? 'Fainted' : item.effect.type === 'heal' ? 'Full HP' : 'Not needed';
}

/**
 * Who a thing is held up over first: the one it is for - for medicine that
 * heals, the first hurt in the team, who walks at the player's heel and fights
 * next (`whoToHealFirst`), the first it would cure or evolve otherwise, the
 * first with nothing to hold for a piece of gear, or for a berry nobody has
 * need of - and nobody in particular
 * when it would do nothing for anybody. It opened on the lead whatever the
 * item, so Oak's "give MEOWTH a POTION" and two presses of SPACE spent it on a
 * Charmander 4 HP down (the overnight retest's key masher, 23 Nov 2026).
 */
export function firstTargetFor(party: readonly Pokemon[], item: ItemDefinition): number | undefined {
  const helped =
    item.effect.type === 'heal'
      ? whoToHealFirst(party.map((pokemon) => ({ currentHp: pokemon.isFainted ? 0 : pokemon.currentHp, maxHp: pokemon.maxHp })))
      : party.findIndex((pokemon) => item.effect.type !== 'held' && itemWouldHelp(pokemon, item));
  if (helped !== undefined && helped !== -1) {
    return helped;
  }
  const holders = party.filter((pokemon) => takesItAs(item, pokemon) === 'hold');
  const holder = holders.find((pokemon) => !pokemon.heldItemId) ?? holders[0];
  return holder && party.indexOf(holder);
}

/** Said of a thing let go on somebody it is nothing to, asked before anything is spent: null when they would have it. */
export function letGoRefusal(item: ItemDefinition, pokemon: Pokemon): string | null {
  const no = giveRefusal(item, pokemon);
  return no === null ? null : no === 'Has one' ? `${pokemon.name.toUpperCase()} has one.` : WONT_HAVE_EFFECT_LINE;
}

/** What the cursor is put on as the bag is put down: the first thing that would do somebody good, else the first thing there is. */
export function reachesFor(carried: readonly ItemDefinition[], team: readonly Pokemon[]): string | undefined {
  const helps = carried.find((item) => (item.effect.type === 'heal' || item.effect.type === 'cure-status') && team.some((pokemon) => itemWouldHelp(pokemon, item)));
  return (helps ?? carried[0])?.id;
}

// -- the screen ---------------------------------------------------------------------------------------------

const big = (piece: { readonly width: number; readonly height: number }): string => (Math.min(piece.width, piece.height) >= 2 ? 'is-big' : '');

/** A Pokémon riding home: as it is on the RESCUE cap, or close up where it has nine squares. */
function rider({ art, iconCell, name, width, height }: GridCargoPlacement): string {
  if (iconCell && Math.min(width, height) < 3) {
    return `<span class="px-mon-icon is-still" aria-hidden="true" style="--icon-col:${iconCell.column};--icon-row:${iconCell.row}"></span>`;
  }
  return art ? `<img class="pack-rider" src="${art}" alt="" />` : `<em>${escapeAttribute(name.slice(0, 1))}</em>`;
}

/**
 * The bag's squares. However many squares a kind takes, it is one stop for the
 * cursor: its first block, and all of it lights up together.
 */
function packGrid({ layout, room, ghost }: PackDownScreen): string {
  const met = new Set<string>();
  const counts = new Map<string, number>();
  for (const { itemId, quantity } of layout.placements) {
    counts.set(itemId, (counts.get(itemId) ?? 0) + quantity);
  }
  const grid = pixelGrid(layout, (itemId) => itemIcon(itemId), {
    className: 'bag-squares',
    label: 'Pack',
    arrange: { name: 'pack', ghost },
    blockClass: big,
    blockAttributes: ({ itemId }) => {
      const first = !met.has(itemId);
      met.add(itemId);
      const item = getItemById(itemId);
      return `${first ? `data-item="${escapeAttribute(itemId)}"` : 'tabindex="-1"'} aria-label="${escapeAttribute(item ? spoken(item, counts.get(itemId) ?? 1) : itemId)}"`;
    },
    cargoBody: rider,
  });
  return `<section class="bag-pack" ${dropTarget('pack', 'squares')} style="${boxAt(room.squares)};--cell:${room.cell}">${grid}</section>`;
}

const even = (wide: number): number => wide - (wide % 2);

function oneMarkup(pokemon: Pokemon, index: number, view: PackDownScreen): string {
  const { room, giving, partner, healed } = view;
  const held = getHeldItem(pokemon.heldItemId);
  const classes = ['team-one', 'is-home', pokemon.isFainted ? 'is-fainted' : '', giving && giveRefusal(giving, pokemon) !== null ? 'is-no' : ''].filter(Boolean);
  const status = pixelStatusBadge(pokemon);
  const marks = [
    partner === pokemon ? kitHouse('Comes home') : '',
    held ? `<span class="team-holds">${itemIcon(held.id, held.displayName)}</span>` : '',
    pokemon.currentHp < pokemon.maxHp || healed === index ? pixelHpBar(pokemon.currentHp, pokemon.maxHp, 24) : '',
    status ? `<span class="pack-status">${status}</span>` : '',
  ].join('');
  const presses = giving ? `data-target="${index}"` : dragSource('member', index);
  return `<button type="button" class="${classes.join(' ')}" data-member="${index}" ${presses} ${dropTarget('member', index)} aria-label="${escapeAttribute(`${pokemon.name}, level ${pokemon.level}`)}" style="${standAt(room.places[index], even(room.pitch - 4), pokemon.base.dexId)}">${pixelPortrait(pokemon.base.dexId, pokemon.name, pokemon.shiny)}${marks}</button>`;
}

/** Nothing put down lies dead straight. */
const LIES = [0, 2, 1, 2, 0] as const;

function groundMarkup({ room, ground, turnsGround }: PackDownScreen): string {
  const box = room.ground;
  const places = ground.length + (turnsGround ? 1 : 0);
  const at = (index: number): string =>
    boxAt({ x: box.x + Math.round((box.width - places * room.cell) / 2) + index * room.cell, y: box.y + LIES[index % LIES.length], width: room.cell, height: room.cell });
  const things = ground
    .map(
      ({ row, item, quantity, fits }, index) =>
        `<button type="button" class="pack-find${fits ? '' : ' no-room'}" data-take="${row}" data-kind="${escapeAttribute(item.id)}" ${dragSource('find', row)} aria-label="${escapeAttribute(`${spoken(item, quantity)}, on the ground`)}" style="${at(index)}">${itemIcon(item.id)}${quantity > 1 && !isCurrency(item.id) ? `<b>${quantity}</b>` : ''}</button>`,
    )
    .join('');
  const more = turnsGround ? `<button type="button" class="kit-more pack-more" data-ground-page aria-label="More" style="${at(places - 1)};--cell:${room.cell}"></button>` : '';
  return things + more;
}

/** The whole screen: the X and the clock that has stopped, the bag, who is round it, what lies in front of it, and the foot to be written in. */
export function packDownScreen(view: PackDownScreen): string {
  const { room, touch, team, clock, groundName } = view;
  // All the floor there is behind everybody, for a mouse to let a thing go on.
  const floor = `<section class="pack-ground" data-pack-ground role="group" aria-label="${escapeAttribute(groundName ?? 'The ground')}"><i style="${boxAt(room.ground)}"></i></section>`;
  // Whoever stands further back is behind whoever does not.
  const ones = team
    .slice(0, room.places.length)
    .map((pokemon, index) => ({ y: room.places[index].y, markup: oneMarkup(pokemon, index, view) }))
    .sort((a, b) => a.y - b.y)
    .map(({ markup }) => markup)
    .join('');
  const stopped = clock ? `<p class="kit-clock" role="timer" aria-label="${escapeAttribute(`Raid clock stopped at ${clock}`)}"><i></i>${escapeAttribute(clock)}</p>` : '';
  return kitRoomScreen(
    room,
    { touch, cell: room.cell, boards: [] },
    `${floor}${stopped}${ones}${packGrid(view)}${groundMarkup(view)}<div class="team-mark" data-mark hidden></div>`,
  );
}

/** Where the gold corners go round one of them. */
export const markAt = (room: PackDown, index: number, dexId: number): string =>
  `${standAt(room.places[index], even(room.pitch - 4), dexId)};--aside:${bubbleAside(room, index, headOf(dexId))}`;

// -- along the foot -----------------------------------------------------------------------------------------

export interface PackFootOptions {
  readonly touch: boolean;
  /** Something to be said of it, in place of what it does. */
  readonly said?: string;
}

/** Back is a key everywhere but on a phone, which has no keys. */
const back = (touch: boolean): readonly KitPress[] => (touch ? [{ deed: 'back', key: 'ESC', word: 'Back', quiet: true }] : []);

/** What one press does with it, or why there is no point; null for a thing nothing is done with here. */
function usePress(item: ItemDefinition, team: readonly Pokemon[], riding: boolean): KitPress | null {
  const press = (word: string): KitPress => ({ deed: 'act', key: 'ENTER', word });
  switch (item.effect.type) {
    case 'bike':
      return press(riding ? 'Get off' : 'Ride');
    case 'flute':
      return press('Play');
    case 'repel':
      return press('Spray');
    case 'machine':
      return press('Teach');
    default:
      break;
  }
  if (!goesOntoAPokemon(item)) {
    return null;
  }
  return team.length > 0 && team.every((pokemon) => giveRefusal(item, pokemon) !== null) ? { ...press('Not needed'), off: true } : press(item.effect.type === 'evolution-stone' ? 'Use' : 'Give');
}

/** A thing in the bag: what it is, what it is for, and the presses for it. One `kept` for somebody has no DROP. */
export function thingFoot(
  item: ItemDefinition,
  { count, team, riding = false, kept = false, touch, said }: PackFootOptions & { readonly count: number; readonly team: readonly Pokemon[]; readonly riding?: boolean; readonly kept?: boolean },
): string {
  const use = usePress(item, team, riding);
  const dropped = isCurrency(item.id) ? `Drop ${itemCountTag(item.id, lastBlockOf(item.id, count))}` : 'Drop';
  return kitFoot(
    `${escapeAttribute(isCurrency(item.id) ? itemCountTag(item.id, count) : thingName(item))}${count > 1 && !isCurrency(item.id) ? ` <small>${itemCountTag(item.id, count)}</small>` : ''}`,
    said === undefined ? escapeAttribute(carriedFor(item) ?? whatItDoes(item)) : kitSaid(said),
    [
      ...(use ? [use] : []),
      ...(kept ? [] : [{ deed: 'drop', key: 'X', word: dropped, quiet: true }]),
      ...(canRotate(footprintOf(item.id)) ? [{ deed: 'turn', key: 'R', word: 'Turn', quiet: true }] : []),
    ],
    touch,
  );
}

/** A thing on the ground: one press puts it in. */
export function findFoot({ item, quantity, fits }: GroundThing, { touch, said }: PackFootOptions): string {
  return kitFoot(
    `${escapeAttribute(isCurrency(item.id) ? itemCountTag(item.id, quantity) : thingName(item))}${quantity > 1 && !isCurrency(item.id) ? ` <small>${itemCountTag(item.id, quantity)}</small>` : ''}`,
    said === undefined ? escapeAttribute(carriedFor(item) ?? whatItDoes(item)) : kitSaid(said),
    [fits ? { deed: 'act', key: 'ENTER', word: 'Put in bag' } : { deed: 'act', key: 'ENTER', word: 'No room', off: true }],
    touch,
  );
}

/** A Pokémon riding home in the bag. */
export function riderFoot(name: string, { touch, said }: PackFootOptions): string {
  return kitFoot(escapeAttribute(name.toUpperCase()), said === undefined ? 'Riding home. Yours once you are out.' : kitSaid(said), [], touch);
}

/** One of the team: how they are, and whether they go first - or, with a thing held up for them, whether they have it. */
export function oneFoot(pokemon: Pokemon, { index, giving, touch, said }: PackFootOptions & { readonly index: number; readonly giving?: ItemDefinition }): string {
  const look = (key: string, quiet: boolean): KitPress => ({ deed: quiet ? 'look' : 'act', key, word: 'Look', ...(quiet ? { quiet } : {}) });
  const no = giving ? giveRefusal(giving, pokemon) : null;
  const presses: readonly KitPress[] = giving
    ? [no === null ? { deed: 'act', key: 'ENTER', word: giving.effect.type === 'evolution-stone' ? 'Use' : giving.holdable && takesItAs(giving, pokemon) === 'hold' ? 'Hold' : 'Give' } : { deed: 'act', key: 'ENTER', word: no, off: true }, ...back(touch)]
    : index === 0
      ? [look('ENTER', false)]
      : [pokemon.isFainted ? { deed: 'act', key: 'ENTER', word: 'Fainted', off: true } : { deed: 'act', key: 'ENTER', word: 'Go first' }, look('E', true)];
  // Their bar is under them; what sort they are matters to who goes first, and to nobody holding out a POTION.
  const how = `<span class="team-how"><span class="pack-health">${pokemon.currentHp}/${pokemon.maxHp} HP</span>${giving ? '' : pokemonTypeBadges(pokemon)}</span>`;
  return kitFoot(
    `${pixelPokemonName(pokemon)} <small>${levelText(pokemon.level)}</small>`,
    said === undefined ? how : kitSaid(said),
    presses,
    touch,
  );
}
