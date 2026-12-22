import { publicAssetUrl } from '../publicAssetUrl';
import type { ExitVehicle } from '../world/exitVehicles';

/**
 * The one place a pixel icon is named. Every icon is a 16x16 PNG under
 * `public/assets/icons`, so both the DOM menus and the Phaser world draw the
 * same file and a replacement only has to match that size.
 */
export const ICON_SIZE = 16;

/** Icons the DOM menus draw, keyed by the item id they stand for. */
export const ITEM_ICONS = {
  potion: 'potion',
  'super-potion': 'super-potion',
  antidote: 'antidote',
  // The seven berries, redrawn at 16x16 after FireRed's own item icons and in
  // their colours (`scripts/draw-berry-icons.mjs`).
  'oran-berry': 'oran-berry',
  'sitrus-berry': 'sitrus-berry',
  'pecha-berry': 'pecha-berry',
  'cheri-berry': 'cheri-berry',
  'rawst-berry': 'rawst-berry',
  'chesto-berry': 'chesto-berry',
  'aspear-berry': 'aspear-berry',
  'poke-ball': 'poke-ball',
  'great-ball': 'great-ball',
  'radio-valve': 'radio-valve',
  'cable-coil': 'cable-coil',
  'parts-crate': 'parts-crate',
  'lamp-oil': 'lamp-oil',
  'mooring-rope': 'mooring-rope',
  'linen-roll': 'linen-roll',
  money: 'money',
  // The five stones, one hue and one mark each: a bolt, a flame, a drop, a
  // leaf and a crescent. A stone is drawn on the ground as well as in a list,
  // so which one it is has to read at 16px from across a clearing.
  'thunder-stone': 'thunder-stone',
  'fire-stone': 'fire-stone',
  'water-stone': 'water-stone',
  'leaf-stone': 'leaf-stone',
  'moon-stone': 'moon-stone',
  // One disc, eight hues: a machine is drawn in the type colour of the move it
  // teaches, which is how these games have always told one TM from another, and
  // an HM carries a slot where a TM has a pinhole.
  'tm09-bullet-seed': 'tm09-bullet-seed',
  'tm11-sunny-day': 'tm11-sunny-day',
  'tm13-ice-beam': 'tm13-ice-beam',
  'tm18-rain-dance': 'tm18-rain-dance',
  'tm23-iron-tail': 'tm23-iron-tail',
  'tm28-dig': 'tm28-dig',
  'tm39-rock-tomb': 'tm39-rock-tomb',
  'tm40-aerial-ace': 'tm40-aerial-ace',
  'hm01-cut': 'hm01-cut',
  'hm03-surf': 'hm03-surf',
  'hm04-strength': 'hm04-strength',
  pickaxe: 'pickaxe',
  // FireRed's two lower rods, told apart as FireRed tells them: plain cane, and
  // blue with a red reel (`scripts/draw-rod-icons.mjs`).
  'old-rod': 'old-rod',
  'good-rod': 'good-rod',
  'hm06-rock-smash': 'hm06-rock-smash',
  // FireRed's Bicycle, side on in its own icon's colours, redrawn at 16x16
  // (`scripts/draw-bicycle-icon.mjs`).
  bicycle: 'bicycle',
  // A spray can, teal so it is never the purple Antidote
  // (`scripts/draw-repel-icon.mjs`).
  repel: 'repel',
  // A hooked pick and five brass keys, each key's bow in a colour of its own
  // so five of them in one vault are five things (`scripts/draw-lock-icons.mjs`).
  lockpick: 'lockpick',
  'weir-key': 'weir-key',
  'paddock-key': 'paddock-key',
  'forester-key': 'forester-key',
  'garden-key': 'garden-key',
  'market-key': 'market-key',
  // FireRed's Card Key, the key a map file's locked exits open to.
  'card-key': 'card-key',
  // Four sizes of one silhouette: which pack you are wearing has to be legible
  // at a glance on the loadout, because it is the decision that screen is for.
  satchel: 'satchel',
  'raid-pack': 'raid-pack',
  'ranger-pack': 'ranger-pack',
  'hauler-frame': 'hauler-frame',
  // The errands' things (`scripts/draw-errand-icons.mjs`): Oak's parcel,
  // Joy's bag, Brock's crate, Bill's amber, the captain's log and the Warden's
  // teeth, each read at 16px on the ground.
  'oaks-parcel': 'oaks-parcel',
  'medicine-bag': 'medicine-bag',
  'brocks-crate': 'brocks-crate',
  'old-amber': 'old-amber',
  'ships-log': 'ships-log',
  'gold-teeth': 'gold-teeth',
  // The harbour's missions (`base/bankMissions.ts`), the same script: the
  // ANGLER's tackle box, the GARDENER's can, the S.S. Anne's bell, THE BATTLE
  // ARENA's belt, THE GAME CORNER's coin case and a little girl's sun hat.
  'tackle-box': 'tackle-box',
  'watering-can': 'watering-can',
  'ships-bell': 'ships-bell',
  'champion-belt': 'champion-belt',
  'coin-case': 'coin-case',
  'sun-hat': 'sun-hat',
  // The ladder's other four: THE BOLTHOLE's key, the boutique's pattern book,
  // the library's book and the Day-Care's feed sack.
  'bolthole-key': 'bolthole-key',
  'pattern-book': 'pattern-book',
  'library-book': 'library-book',
  'feed-sack': 'feed-sack',
  // The vale's secret finds (`scripts/draw-relic-icons.mjs`): three torn
  // corners of one chart, and FireRed's two fossils.
  'chart-piece-1': 'chart-piece-1',
  'chart-piece-2': 'chart-piece-2',
  'chart-piece-3': 'chart-piece-3',
  // The treasure map's (`../treasure/treasureMap.ts`): the bottle off THE
  // BEACH and the chest the whole chart leads to.
  'bottled-chart': 'bottled-chart',
  'sea-chest': 'sea-chest',
  'helix-fossil': 'helix-fossil',
  'dome-fossil': 'dome-fossil',
  leftovers: 'leftovers',
  'focus-band': 'focus-band',
  'life-orb': 'life-orb',
  'quick-claw': 'quick-claw',
  'miracle-seed': 'miracle-seed',
  'never-melt-ice': 'never-melt-ice',
  charcoal: 'charcoal',
  'spell-tag': 'spell-tag',
  // The prize window's two (`scripts/draw-gear-icons.mjs`), in FireRed's own palettes.
  'smoke-ball': 'smoke-ball',
  'poke-flute': 'poke-flute',
  // The boutique's raid finds, each a little person in it, drawn from the cut
  // pieces by `scripts/draw-wearable-icons.mts`.
  'articuno-wave': 'articuno-wave',
  'zapdos-jacket': 'zapdos-jacket',
  'moltres-tee': 'moltres-tee',
  'mewtwo-robe': 'mewtwo-robe',
  'mew-dress': 'mew-dress',
  'shiny-charizard-jacket': 'shiny-charizard-jacket',
  'shiny-gyarados-cap': 'shiny-gyarados-cap',
  'shiny-pikachu-crop': 'shiny-pikachu-crop',
  'shiny-mew-hair': 'shiny-mew-hair',
  'shiny-onix-trousers': 'shiny-onix-trousers',
  'legend-knit-hat': 'legend-knit-hat',
  'shiny-rocket-tunic': 'shiny-rocket-tunic',
  // Furniture for the house, each its own Secret Base piece drawn at 16x16 -
  // shrunk by a whole factor where it is bigger than a tile
  // (`scripts/cut-home-furniture.mjs`), so a find reads as the thing it is.
  'pika-cushion': 'pika-cushion',
  'ball-cushion': 'ball-cushion',
  'fire-cushion': 'fire-cushion',
  'water-cushion': 'water-cushion',
  'pokemon-chair': 'pokemon-chair',
  'comfort-chair': 'comfort-chair',
  'pokemon-desk': 'pokemon-desk',
  'heavy-desk': 'heavy-desk',
  'tropical-plant': 'tropical-plant',
  'pretty-flowers': 'pretty-flowers',
  'big-plant': 'big-plant',
  'surf-mat': 'surf-mat',
  'thunder-mat': 'thunder-mat',
  'fire-blast-mat': 'fire-blast-mat',
  'powder-snow-mat': 'powder-snow-mat',
  'cute-tv': 'cute-tv',
  'glitter-mat': 'glitter-mat',
  'gorgeous-plant': 'gorgeous-plant',
  'gold-shield': 'gold-shield',
  'silver-shield': 'silver-shield',
  'glass-ornament': 'glass-ornament',
  'sand-ornament': 'sand-ornament',
} as const satisfies Record<string, string>;

/** Icons the raid draws on the map, plus the objective icon the menus reuse. */
export const WORLD_ICONS = {
  fieldKit: 'field-kit',
  supplyCrate: 'supply-crate',
  supplyCache: 'supply-cache',
  /** The same with its lid coming up, and tipped back (`world/worldReactions.ts`). */
  supplyCacheAjar: 'supply-cache-ajar',
  supplyCacheOpen: 'supply-cache-open',
  radioMast: 'radio-mast',
  /** A landmark a banked contract finished with: the mast, standing, switched on. */
  landmarkWorked: 'landmark-worked',
  signPost: 'sign-post',
  /** One of Oak's signposts, painted red over white as a Poké Ball is: a THREE POSTS job's place, never a map's own wooden sign. */
  oakPost: 'oak-post',
  /** The drowned church's spire and its bell rope: THE DROWNED BELL's nook (`world/secrets.ts`). */
  bellRope: 'bell-rope',
  extractionOpen: 'extraction-open',
  /** A map maker's exit buried until a Pickaxe digs it out (`MapFileOpens`). */
  rubble: 'rubble',
  /** An exit behind a gate only its own key opens (`ExtractionRequirement` `key`). */
  lockedGate: 'locked-gate',
  /** A cache with a lock on it, which a Lockpick opens (`WorldPoi.locked`). */
  lockedCrate: 'locked-crate',
  lockedCrateAjar: 'locked-crate-ajar',
  lockedCrateOpen: 'locked-crate-open',
  /** A beaten trainer's bag, lying where they fell with its things spilling out (`world/trainerBags.ts`). */
  trainerBag: 'trainer-bag',
  /** Somebody with a favour to ask: the "!" over their head (`hub/favourList.ts`). */
  favourAsk: 'favour-ask',
  /**
   * YOUR THINGS as a sack, and its front alone from the lip down, which the
   * result card drops a raid's haul into (`run/resultMoment.ts`).
   */
  thingsBag: 'things-bag',
  thingsBagFront: 'things-bag-front',
} as const satisfies Record<string, string>;

/**
 * What a raid is got ready with, in pictures drawn by
 * `scripts/draw-briefing-icons.mjs`: the raid clock, the three skies a raid
 * can jump under, the padlock beside whatever a wipe cannot take, and the
 * house beside whatever is not going at all, or comes home whatever happens.
 */
export const BRIEFING_ICONS = {
  raidClock: 'raid-clock',
  day: 'sky-day',
  dusk: 'sky-dusk',
  night: 'sky-night',
  padlock: 'padlock',
  home: 'home',
} as const satisfies Record<string, string>;

/**
 * A raid's rides home as the compass and Oak's wireless show them
 * (`scripts/draw-ride-icons.mjs`), each in the colours it stands on the map in.
 * The bike was the Bicycle's own pink icon and the other three a house, and the
 * ride followed there was a red motorbike (a non-gamer's playtest, 22 Dec 2026).
 */
export const RIDE_ICONS = {
  bike: 'ride-bike',
  boat: 'ride-boat',
  minecart: 'ride-minecart',
  bird: 'ride-bird',
} as const satisfies Record<ExitVehicle, string>;

/** Every icon file that has to exist, in one list so a test can check them. */
export const ICON_NAMES: readonly string[] = [
  ...Object.values(ITEM_ICONS),
  ...Object.values(WORLD_ICONS),
  ...Object.values(BRIEFING_ICONS),
  ...Object.values(RIDE_ICONS),
];

/** The Phaser texture key for an icon, so the world and the loader agree. */
export function iconTextureKey(name: string): string {
  return `icon-${name}`;
}

export function iconUrl(name: string): string {
  return publicAssetUrl(`assets/icons/${name}.png`);
}

/**
 * Markup for one icon in a menu. The `item-icon` class carries the box and the
 * `image-rendering: pixelated` that keeps a 16px source crisp when it is drawn
 * at a whole multiple of its own size.
 */
export function iconMarkup(name: string, label: string): string {
  return `<span class="item-icon"><img src="${iconUrl(name)}" alt="" aria-hidden="true" /><span class="visually-hidden">${label}</span></span>`;
}

/**
 * The icon for a bag or stash item. An item with no icon of its own falls back
 * to the supply crate rather than disappearing, so adding an item can never
 * leave a menu row with an empty slot.
 */
export function itemIcon(itemId: string, label = ''): string {
  return iconMarkup(itemIconName(itemId), label);
}

/**
 * The icon file an item resolves to, for the one surface that draws an item
 * outside a menu row and needs its own box: the search panel's rows, and the
 * result cards' flights and cells.
 */
export function itemIconName(itemId: string): string {
  return (ITEM_ICONS as Record<string, string | undefined>)[itemId] ?? WORLD_ICONS.supplyCrate;
}

/** The run objective's icon: the field kit the first contract asks for. */
export function objectiveIcon(label = 'Objective'): string {
  return iconMarkup(WORLD_ICONS.fieldKit, label);
}
