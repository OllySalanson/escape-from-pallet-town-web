import { evolutionByStone, type Pokemon } from '../pokemon';
import { PokemonType } from '../pokemon/PokemonType';
import { PrimaryStatus } from '../pokemon/battle/status';
import { withArticle } from '../ui/article';
import { fireRedCaps } from '../ui/fireRedCaps';
import { POKEDOLLAR_SIGN } from '../ui/gameFont';

export { POKEDOLLAR_SIGN };

export const ItemCategory = {
  Medicine: 'medicine',
  PokeBall: 'pokeball',
  /**
   * Gear a Pokemon carries into a raid. It is a pocket rather than a use: a held
   * item is never spent from the bag, it is given to one Pokemon and then rides
   * with it - into the fight, and into the wipe that can take it away.
   */
  Held: 'held',
  /**
   * The pack a raid is carried in. It is a pocket of its own rather than a
   * corner of Other because it is the one kind of item a player *wears*: one of
   * them is chosen before every raid, and that one is lost with everything in
   * it if the raid is.
   */
  Pack: 'pack',
  /**
   * Something for the house (`../home/furniture`): found on a raid, carried out
   * in the pack, and put down in THE BOLTHOLE once it is home. A pocket of its
   * own because it is the one thing in the vault that is for looking at.
   */
  Furniture: 'furniture',
  /**
   * Something to wear (`../look/wearables`) that is never on a shelf: the
   * boutique's legendary and shiny colours, found only on a raid. Once home in
   * the vault it is in the wardrobe for good, and it is lost with the pack on
   * a raid that goes down, like any find.
   */
  Wearable: 'wearable',
  Misc: 'misc',
} as const;

export type ItemCategory = (typeof ItemCategory)[keyof typeof ItemCategory];

/** What a pocket is called on screen. The category values themselves are save-file slugs. */
export const ITEM_CATEGORY_LABELS: Readonly<Record<ItemCategory, string>> = {
  medicine: 'Medicine',
  pokeball: 'Poké Balls',
  held: 'Gear',
  pack: 'Packs',
  furniture: 'Furniture',
  wearable: 'Clothes',
  misc: 'Other',
};

/**
 * What a piece of gear does while it is being carried.
 *
 * The numbers live here, beside the item's own name and description, for the
 * same reason a Potion's 20 HP does: the catalogue is what a player is told, so
 * the catalogue is what the rule reads. How each one is *applied* is
 * `../pokemon/battle/heldItems.ts`, which is the only thing that switches on
 * these - and the one place the battle engine asks about gear at all.
 *
 * A fifth member belongs here when there is something for it to stop or start.
 * `prevent-evolution` is the obvious next one, and it is deliberately not here
 * yet: nothing in this game evolves, so an Everstone would be an item a player
 * gives away and never sees do anything.
 */
export type HeldItemEffect =
  /** Leftovers: a share of maximum HP back at the end of every turn. */
  | { readonly type: 'end-of-turn-heal'; readonly maxHpFraction: number }
  /** Focus Band: one knockout blow survived at 1 HP, once in a battle. */
  | { readonly type: 'survive-one-ko' }
  /** Life Orb: harder hits, paid for in the holder's own HP on every one. */
  | {
      readonly type: 'power-at-a-price';
      readonly damageMultiplier: number;
      readonly recoilMaxHpFraction: number;
    }
  /** Quick Claw: sometimes first, whatever the Speed says. */
  | { readonly type: 'first-strike'; readonly chance: number }
  /**
   * The Smoke Ball: FireRed's `HOLD_EFFECT_CAN_ALWAYS_RUN`. Its holder always
   * gets away from a wild Pokemon, before Run Away or a trapping ability is
   * asked (`../pokemon/battle/escape.ts`). The hunter's escape never fails
   * anyway and a trainer cannot be run from, so it buys clock and no fight.
   */
  | { readonly type: 'always-escape' }
  /**
   * FireRed's type-boosting hold items (the Miracle Seed and its kind): the
   * holder's moves of one type hit harder by `powerPercent`, FireRed's
   * `holdEffectParam` - ten for every one of them.
   */
  | { readonly type: 'type-power'; readonly moveType: PokemonType; readonly powerPercent: number }
  /**
   * A berry, held: FireRed's `HOLD_EFFECT_CURE_*`. It cures its one status the
   * moment it lands - after any move, and again at the end of the turn - and is
   * eaten doing it. Never authored on a row: it is read off the berry's own
   * `cure-status` effect (`heldItemEffect`), so the bag and the gear slot
   * cannot disagree about what a Cheri Berry cures.
   */
  | { readonly type: 'berry-cure'; readonly status: PrimaryStatus }
  /**
   * A berry, held: FireRed's `HOLD_EFFECT_RESTORE_HP`. At the end of a turn
   * that leaves the holder at half its maximum HP or less it is eaten for its
   * HP, read off the berry's own `heal` effect as `berry-cure` is.
   */
  | { readonly type: 'berry-heal'; readonly amount: number };

export type ItemEffect =
  | { readonly type: 'heal'; readonly amount: number }
  | { readonly type: 'cure-status'; readonly status: PrimaryStatus }
  | { readonly type: 'capture-modifier'; readonly multiplier: number }
  /**
   * Nothing to use: the item exists to be spent at Brock's Workshop, and no raid,
   * battle or bag screen may do anything with it.
   */
  | { readonly type: 'material' }
  /**
   * Money. It does nothing at all in the field, in a fight or at Brock's Workshop:
   * its only use is across Bill's counter (`../hub/trader`), which is
   * what keeps it loot rather than a score. It is found in a raid, never
   * packed, carried in the pack and destroyed with it on a wipe unless the
   * secure slot names it - the same shape as a material, and for the same
   * reason.
   */
  | { readonly type: 'currency' }
  /**
   * Evolves the Pokemon it is used on, if its line answers to this stone. The
   * stone is the item's own id rather than a field, because a second field
   * naming the same thing is a second answer waiting to disagree with the
   * first - `src/game/pokemon/evolution.ts` is the table both read.
   */
  | { readonly type: 'evolution-stone' }
  /**
   * A TM or an HM: one disc, one move, taught to a Pokemon that canon says can
   * learn it. Which move and whether the disc survives being read live in
   * `src/game/pokemon/machines.ts`, keyed by **this item's own id** - the same
   * reason the evolution stone carries no field naming its stone. A second
   * field naming the move would be a second answer waiting to disagree with the
   * learner list it is checked against.
   *
   * It is not used through `useFieldItem`: teaching can need the player to
   * choose a move to forget, which is a screen rather than a return value. See
   * `./teaching.ts`.
   */
  | { readonly type: 'machine' }
  /**
   * A pack: the squares a raid is carried in, and the whole of what one is.
   *
   * The grid is authored here beside the pack's own name for the same reason a
   * Potion's 20 HP is - how much a thing carries is what the player is told
   * about it - and it is the *only* place a pack size is written down. The
   * loadout, the raid bag, the wipe and the result screen all read it back
   * through `./packs`, so nothing can hold a second opinion about how big a
   * Ranger pack is.
   */
  | { readonly type: 'pack'; readonly grid: ItemFootprint }
  /**
   * A Pickaxe: nothing to use, only to carry. A map maker's exit that `opens`
   * when `dug` is rubble until somebody faces it with one in the pack
   * (`WorldScene.tryDigAt`), and dug out it is a way home for that raid only -
   * so it is packed, costs its squares and is lost with the pack, every raid
   * it is wanted.
   */
  | { readonly type: 'pickaxe' }
  /**
   * A fishing rod: nothing to use, only to carry, like the Pickaxe. Face open
   * water with one in the pack and press the interact key, and FireRed's own
   * cast is played out (`../world/fishing.ts`). Which rod it is - and so which
   * of the water's slots it reads - is the item's own id, for the reason a
   * stone's is. It is packed, costs its squares and is lost with the pack.
   */
  | { readonly type: 'rod' }
  /**
   * The Bicycle: ridden, not used up. Chosen in the raid's pack - FireRed's own
   * USE and WALK - it doubles how fast the player covers ground anywhere but
   * inside a building (`../world/bicycle.ts`). It is the biggest thing a pack
   * can carry, and lost with the pack like anything else.
   */
  | { readonly type: 'bike' }
  /**
   * The Poké Flute: played, never used up. From the raid's pack it plays
   * FireRed's catchy tune and nothing more; carried, it is something a raid
   * deployed with (`../world/secrets.ts`, `RaidConditions.carried`). Packed,
   * costs its squares and is lost with the pack.
   */
  | { readonly type: 'flute' }
  /**
   * A Repel: sprayed from the raid's pack, it keeps wild Pokémon weaker than the
   * lead away for `steps` steps, FireRed's own rule (`../world/repel.ts`). The
   * step count is the catalogue's for the reason a Potion's 20 HP is. Packed,
   * costs its square and is spent by the spray.
   */
  | { readonly type: 'repel'; readonly steps: number }
  /**
   * A Lockpick: opens one locked crate (`../world/pois.ts`, `WorldPoi.locked`)
   * and snaps in the lock doing it, so it is spent where a Pickaxe is not. Most
   * locks open with one; an exit with a key of its own does not.
   */
  | { readonly type: 'lockpick' }
  /**
   * A key: the one thing that opens one map's locked exit, for the raid it is
   * carried on. Which exit is authored on the exit (`ExtractionRequirement`
   * `key`, naming this item's id), not here, for the reason a stone names no
   * Pokemon: one answer, read from one place. Packed, costs its square and is
   * lost with the pack, so a key found once is a reason to come back and a
   * thing to lose doing it.
   */
  | { readonly type: 'key' }
  /**
   * Somebody's errand (`../hub/errands.ts`): a thing one of the four people at
   * base asked you to bring home to them. It does nothing in a raid but take
   * its squares, which is the whole of the favour - room in the pack that
   * loot does not get - and it is found, never packed, so a wipe takes it with
   * the pack unless the secure container kept room for it. Which errand it
   * belongs to is the errand's to say, by this item's id.
   */
  | { readonly type: 'errand' }
  /**
   * A piece of furniture for THE BOLTHOLE. Nothing to use anywhere but the
   * house, where it is put down rather than spent: owning one is having it in
   * the vault, and where it stands is `../home/arrangement`. Found on a raid,
   * never packed for one, and lost with the pack on a wipe like any loot.
   */
  | { readonly type: 'furniture' }
  /**
   * A piece to wear, found on a raid (`../look/wearables`): owning one is having
   * it in the vault, and it is worn from the wardrobe, never used.
   */
  | { readonly type: 'wearable' }
  /**
   * A find from one of the vale's secrets (`../world/secrets.ts`): a piece of
   * the torn chart, or a fossil. Nothing to use in a raid; found, never
   * packed, and lost with the pack on a wipe unless the secure container kept
   * room for it, as a material is. What it is for is at home: a piece of the
   * chart is pinned on the CHART ROOM's wall behind THE GREAT LIBRARY
   * (`../treasure/treasureMap.ts`), a fossil is woken by Oak's machine
   * (`../hub/fossils.ts`). `to` says whose it is: absent is Oak's.
   */
  | { readonly type: 'relic'; readonly to?: 'library' }
  | { readonly type: 'held'; readonly held: HeldItemEffect };

/**
 * The squares one of an item takes up in a container, in chequered cells.
 *
 * It is authored beside the item's name and its effect for the same reason a
 * Potion's 20 HP is: how big a thing is is something the player is told, so it
 * belongs where everything else they are told about it lives. How a footprint
 * is *seated* is `./itemGrid`, which is the only module that knows a grid has
 * corners.
 */
export interface ItemFootprint {
  readonly width: number;
  readonly height: number;
}

export interface ItemDefinition {
  readonly id: string;
  readonly displayName: string;
  readonly category: ItemCategory;
  /**
   * How many squares one of these takes. Nothing in the catalogue is more than
   * two squares on a side, which is what keeps the greedy packer in
   * `./itemGrid` honest and keeps a container legible at 320x240.
   *
   * The sizes are the design: a Potion is one square and a Super Potion is two,
   * so healing twice as hard costs twice the room; every material is at least
   * two and the three heaviest are four, so a good raid is the raid where the
   * pack runs out before the map does.
   */
  readonly footprint: ItemFootprint;
  /**
   * How many of this id share one square block. One for everything the game
   * ships, because a second Potion taking a second square is the whole point.
   *
   * It exists for the things that are counted in the hundreds rather than the
   * handful - the Pokedollars are the one - where one square per unit would be absurd
   * and one square for the lot is what a player expects.
   */
  readonly stackSize?: number;
  readonly description: string;
  readonly effect: ItemEffect;
  /**
   * A berry: medicine in the bag, and also something a Pokemon can hold, which
   * it eats by itself the moment it is needed (FireRed's own rule, and the
   * whole reason a berry is worth giving away). A flag rather than a second
   * effect, because what a held berry does is what the berry does - its
   * `effect` - and a second field naming it would be a second answer.
   */
  readonly holdable?: true;
}

export interface FieldItemUseResult {
  readonly used: boolean;
  readonly message: string;
}

export const ITEMS = {
  potion: {
    id: 'potion',
    displayName: 'Potion',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 1 },
    description: 'Restores 20 HP.',
    effect: { type: 'heal', amount: 20 },
  },
  'super-potion': {
    id: 'super-potion',
    displayName: 'Super Potion',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 2 },
    description: 'Restores 50 HP.',
    effect: { type: 'heal', amount: 50 },
  },
  antidote: {
    id: 'antidote',
    displayName: 'Antidote',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 1 },
    description: 'Cures poison.',
    effect: { type: 'cure-status', status: PrimaryStatus.Poison },
  },
  // The berries, generation III's own medicine: FireRed's numbers (an Oran
  // restores 10 HP and a Sitrus 30) and FireRed's cures, one status each. They
  // grow only on the berry trees a map maker plants (`world/berries.ts`), a
  // berry a tree, once a raid - so they are found, and carried home like any
  // other medicine.
  'oran-berry': {
    id: 'oran-berry',
    displayName: 'Oran Berry',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 1 },
    description: 'Restores 10 HP. Held, it is eaten by itself once its holder is down to half its HP.',
    effect: { type: 'heal', amount: 10 },
    holdable: true,
  },
  'sitrus-berry': {
    id: 'sitrus-berry',
    displayName: 'Sitrus Berry',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 1 },
    description: 'Restores 30 HP. Held, it is eaten by itself once its holder is down to half its HP.',
    effect: { type: 'heal', amount: 30 },
    holdable: true,
  },
  'pecha-berry': {
    id: 'pecha-berry',
    displayName: 'Pecha Berry',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 1 },
    description: 'Cures poison. Held, it is eaten the moment its holder is poisoned.',
    effect: { type: 'cure-status', status: PrimaryStatus.Poison },
    holdable: true,
  },
  'cheri-berry': {
    id: 'cheri-berry',
    displayName: 'Cheri Berry',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 1 },
    description: 'Cures paralysis. Held, it is eaten the moment its holder is paralysed.',
    effect: { type: 'cure-status', status: PrimaryStatus.Paralysis },
    holdable: true,
  },
  'rawst-berry': {
    id: 'rawst-berry',
    displayName: 'Rawst Berry',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 1 },
    description: 'Heals a burn. Held, it is eaten the moment its holder is burned.',
    effect: { type: 'cure-status', status: PrimaryStatus.Burn },
    holdable: true,
  },
  'chesto-berry': {
    id: 'chesto-berry',
    displayName: 'Chesto Berry',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 1 },
    description: 'Wakes a sleeping Pokémon. Held, it is eaten the moment its holder falls asleep.',
    effect: { type: 'cure-status', status: PrimaryStatus.Sleep },
    holdable: true,
  },
  'aspear-berry': {
    id: 'aspear-berry',
    displayName: 'Aspear Berry',
    category: ItemCategory.Medicine,
    footprint: { width: 1, height: 1 },
    description: 'Thaws a frozen Pokémon. Held, it is eaten the moment its holder is frozen.',
    effect: { type: 'cure-status', status: PrimaryStatus.Freeze },
    holdable: true,
  },
  'poke-ball': {
    id: 'poke-ball',
    displayName: 'Poké Ball',
    category: ItemCategory.PokeBall,
    footprint: { width: 1, height: 1 },
    description: 'A device for catching wild Pokémon.',
    effect: { type: 'capture-modifier', multiplier: 1 },
  },
  'great-ball': {
    id: 'great-ball',
    displayName: 'Great Ball',
    category: ItemCategory.PokeBall,
    footprint: { width: 1, height: 1 },
    description: 'A high-performance Ball with a better catch rate.',
    effect: { type: 'capture-modifier', multiplier: 1.5 },
  },
  'radio-valve': {
    id: 'radio-valve',
    displayName: 'Radio Valve',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 2 },
    description: 'A glass valve pulled from a dead set. Brock wants it for the radio mast.',
    effect: { type: 'material' },
  },
  'cable-coil': {
    id: 'cable-coil',
    displayName: 'Cable Coil',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 2 },
    description: 'Copper cable, still good. Brock wires the beacon and Healing II with it.',
    effect: { type: 'material' },
  },
  'parts-crate': {
    id: 'parts-crate',
    displayName: 'Parts Crate',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 2 },
    description: 'Hinges, bolts and hasps. Brock builds the secure lockers out of them.',
    effect: { type: 'material' },
  },
  'lamp-oil': {
    id: 'lamp-oil',
    displayName: 'Lamp Oil',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 2 },
    description: 'A sealed tin of lamp oil. Brock burns it in the beacon and the ward.',
    effect: { type: 'material' },
  },
  'mooring-rope': {
    id: 'mooring-rope',
    displayName: 'Mooring Rope',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 2 },
    description: 'Tarred rope off a ferry post. Brock guys the mast and lashes the second locker with it.',
    effect: { type: 'material' },
  },
  'linen-roll': {
    id: 'linen-roll',
    displayName: 'Linen Roll',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 1 },
    description: 'Clean linen for beds and bandages. Brock fits the Pokémon Center and the ward with it.',
    effect: { type: 'material' },
  },
  /**
   * Money, and the whole of it. One item, one stack, a quantity - found in the
   * field, spent only at Bill's counter.
   *
   * It is deliberately in the same pocket and under the same found-only rules
   * as a material rather than in a wallet of its own: a wallet is a number that
   * survives everything, and the captain's ruling is that money is loot. In the
   * pack it can be dropped by a wipe, protected by the secure slot, and - once
   * the grid pack lands - it will cost cells like anything else.
   *
   * It is the Pokedollar because that is what these games pay in, and an amount
   * of it is always written the way they write one - `₽40`, through
   * `formatMoney` - never as a count of a thing. The id was `scrip` until the
   * captain asked for money that sounds like Pokemon (2026-09-23); a save that
   * still says `scrip` is read through `currentItemId`.
   */
  money: {
    id: 'money',
    displayName: 'Pokédollars',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    // A bundle to a square. Money has to cost room or it is a score with an
    // icon, and one square per note would be absurd - so it is counted in
    // bundles the size of Bill's berth, which is the thing a player is
    // most often saving for. A raid that finds every note on the richest map
    // carries a square of them; one that hoards four raids' worth gives up a
    // fifth of its pack to do it.
    stackSize: 250,
    description: 'League money, counted in ₽ and water-stained. Bill takes it, and so does THE HARBOUR BOUTIQUE.',
    effect: { type: 'currency' },
  },
  /* --- The stones ---------------------------------------------------------
     The five things in the pack that are neither a supply nor a material: a
     stone is spent on a Pokemon rather than at base, and what it buys is the
     one change this game makes that nothing can take back.

     They are **the prize the maps are walked for**. Every one is rolled on its
     own odds rather than drawn from a map's pool (`world/loot.ts`), seated in
     the one district its own species lives in (`worldMap.ts`), drawn with a
     light on it and named on the raid HUD from the moment it is seen - because
     a rarity nobody can see costing them their clock is not a decision, it is
     a surprise when you open a box. And it rides home in the pack like
     everything else, so a raid that does not walk out loses it.

     The stone names no stone: the item's own id *is* the key
     `pokemon/evolution.ts` matches a rule on, exactly as a machine's id is the
     key its move is looked up by. Thirteen evolution lines among the 151 are
     live because these five exist, and `evolution.test.ts` lists them.
     --------------------------------------------------------------------- */
  'thunder-stone': {
    id: 'thunder-stone',
    displayName: 'Thunder Stone',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A stone with a thunderbolt in it. Pikachu and Eevee answer to it.',
    effect: { type: 'evolution-stone' },
  },
  'fire-stone': {
    id: 'fire-stone',
    displayName: 'Fire Stone',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A stone with a flame trapped in it. Vulpix, Growlithe and Eevee answer to it.',
    effect: { type: 'evolution-stone' },
  },
  'water-stone': {
    id: 'water-stone',
    displayName: 'Water Stone',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A stone the colour of deep water. Shellder, Poliwhirl, Staryu and Eevee answer to it.',
    effect: { type: 'evolution-stone' },
  },
  'leaf-stone': {
    id: 'leaf-stone',
    displayName: 'Leaf Stone',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A stone with a leaf pattern in it. Gloom, Weepinbell and Exeggcute answer to it.',
    effect: { type: 'evolution-stone' },
  },
  'moon-stone': {
    id: 'moon-stone',
    displayName: 'Moon Stone',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A black stone with the moon in it. Clefairy, Jigglypuff and the Nidoran lines answer to it.',
    effect: { type: 'evolution-stone' },
  },
  /**
   * The machines: TMs, used up by the reading, and HMs, which never are -
   * the tutorial's own shape: one `reusable` flag, not two kinds of item.
   *
   * Every id here is also a key of `MACHINES` in `../pokemon/machines.ts`, and
   * `machines.test.ts` fails a disc on either side without the other. A machine
   * is found in the field or bartered off Bill; nothing restocks one,
   * and no contract, board or wipe hands one out.
   */
  'tm09-bullet-seed': {
    id: 'tm09-bullet-seed',
    displayName: 'TM09 Bullet Seed',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Bullet Seed: two to five seeds in one turn. Mostly Grass Pokémon can read it.',
    effect: { type: 'machine' },
  },
  'tm11-sunny-day': {
    id: 'tm11-sunny-day',
    displayName: 'TM11 Sunny Day',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Sunny Day: five turns of harsh sunlight. Fire hits harder, Water softer, and nothing freezes.',
    effect: { type: 'machine' },
  },
  'tm13-ice-beam': {
    id: 'tm13-ice-beam',
    displayName: 'TM13 Ice Beam',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Ice Beam: a beam of cold that may freeze. Grass, Ground, Flying and Dragon foes all fear it.',
    effect: { type: 'machine' },
  },
  'tm18-rain-dance': {
    id: 'tm18-rain-dance',
    displayName: 'TM18 Rain Dance',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Rain Dance: five turns of rain. Water hits harder, Fire softer.',
    effect: { type: 'machine' },
  },
  'tm23-iron-tail': {
    id: 'tm23-iron-tail',
    displayName: 'TM23 Iron Tail',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Iron Tail: heavy, inaccurate, and it often softens what it hits.',
    effect: { type: 'machine' },
  },
  'tm28-dig': {
    id: 'tm28-dig',
    displayName: 'TM28 Dig',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Dig: a turn underground, then the hit.',
    effect: { type: 'machine' },
  },
  'tm39-rock-tomb': {
    id: 'tm39-rock-tomb',
    displayName: 'TM39 Rock Tomb',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Rock Tomb: boulders hurled at the foe, and its Speed drops. Brock’s own.',
    effect: { type: 'machine' },
  },
  'tm40-aerial-ace': {
    id: 'tm40-aerial-ace',
    displayName: 'TM40 Aerial Ace',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Aerial Ace: a sweep too fast to dodge. It never misses.',
    effect: { type: 'machine' },
  },
  // The two HMs that are a route as well as a move. Read to a Pokemon that
  // FireRed lets read them, they open the doors `world/fieldMoves.ts` authors -
  // and being reusable is what makes that safe, because a door opened by a disc
  // that could run out would be a capability a player could lose.
  'hm01-cut': {
    id: 'hm01-cut',
    displayName: 'HM01 Cut',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Cut, and is never used up. A Pokémon that knows it can clear growth in the field.',
    effect: { type: 'machine' },
  },
  'hm03-surf': {
    id: 'hm03-surf',
    displayName: 'HM03 Surf',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Surf, and is never used up. A Pokémon that knows it can carry you over deep water.',
    effect: { type: 'machine' },
  },
  'hm04-strength': {
    id: 'hm04-strength',
    displayName: 'HM04 Strength',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Strength, and is never used up. A Pokémon that knows it can push boulders in the field.',
    effect: { type: 'machine' },
  },
  'hm06-rock-smash': {
    id: 'hm06-rock-smash',
    displayName: 'HM06 Rock Smash',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Teaches Rock Smash, and is never used up. A Pokémon that knows it can break cracked rocks in the field.',
    effect: { type: 'machine' },
  },
  pickaxe: {
    id: 'pickaxe',
    displayName: 'Pickaxe',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 2 },
    description: 'Digs out an exit buried under rubble, for the raid it is carried on. Never used up.',
    effect: { type: 'pickaxe' },
  },
  // FireRed's own Repel: 100 steps, and a wild Pokémon weaker than the lead
  // keeps away (`../world/repel.ts`). Bartered for at Bill's in lamp oil.
  repel: {
    id: 'repel',
    displayName: 'Repel',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Sprayed from the pack: wild Pokémon weaker than your lead keep away for 100 steps.',
    effect: { type: 'repel', steps: 100 },
  },
  lockpick: {
    id: 'lockpick',
    displayName: 'Lockpick',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'Opens one locked crate: face it and press SPACE. It snaps in the lock doing it.',
    effect: { type: 'lockpick' },
  },
  // The keys, one a map. Each opens that map's one locked exit and nothing
  // else - a Lockpick will not turn it - and is found on the map it opens, in
  // a place of its own (`../worldMap.ts`). Worded as FireRed words a key: what
  // it is the key to, and where.
  'weir-key': {
    id: 'weir-key',
    displayName: 'Weir Key',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "The key to the WEIR GATE in PALLET TOWN's water meadows. A way out for the raid it is carried on. Never used up.",
    effect: { type: 'key' },
  },
  'paddock-key': {
    id: 'paddock-key',
    displayName: 'Paddock Key',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "The key to the PADDOCK GATE at the east end of ROUTE 1's paddocks. A way out for the raid it is carried on. Never used up.",
    effect: { type: 'key' },
  },
  'forester-key': {
    id: 'forester-key',
    displayName: "Forester's Key",
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "The key to the FORESTER'S GATE at BROOK FOOT in VIRIDIAN FOREST. A way out for the raid it is carried on. Never used up.",
    effect: { type: 'key' },
  },
  'garden-key': {
    id: 'garden-key',
    displayName: 'Garden Key',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "The key to the GARDEN GATE on VIRIDIAN CITY's garden row. A way out for the raid it is carried on. Never used up.",
    effect: { type: 'key' },
  },
  'market-key': {
    id: 'market-key',
    displayName: 'Market Key',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "The key to the MARKET STAIRS on the FLOODPLAIN's market isle. A way out for the raid it is carried on. Never used up.",
    effect: { type: 'key' },
  },
  // FireRed's Card Key, which opens SILPH CO.'s doors there. Here it is the
  // key a map file locks an exit to (`opens: { when: 'key' }`): one card, and
  // it turns every gate locked to it, as one Card Key opens every door in
  // Silph - so a map maker locks a gate without minting a key of their own.
  'card-key': {
    id: 'card-key',
    displayName: 'Card Key',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A plastic card that opens a gate locked to a CARD KEY, on any map that has one. A way out for the raid it is carried on. Never used up.',
    effect: { type: 'key' },
  },
  // FireRed's two lower rods. Each reads its own slots of the water it is cast
  // into (`../world/fishing.ts`): the Old Rod only ever hooks a Magikarp, and
  // the Good Rod the Poliwag, Goldeen, Horsea and Krabby that live nowhere else.
  'old-rod': {
    id: 'old-rod',
    displayName: 'Old Rod',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 2 },
    description: 'Fishes open water: face it and press SPACE. Only ever hooks a Magikarp. Never used up.',
    effect: { type: 'rod' },
  },
  'good-rod': {
    id: 'good-rod',
    displayName: 'Good Rod',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 2 },
    description: 'Fishes open water for what lives in it: Poliwag and Goldeen in fresh water, Horsea and Krabby in the sea. Never used up.',
    effect: { type: 'rod' },
  },
  // The errands (`../hub/errands.ts`): one thing each of the four people at
  // base asks to have brought home. Each lies in one place on one map, takes
  // its squares in the pack like any find, and is lost with the pack.
  // FireRed's own where FireRed has one: OAK'S PARCEL is the errand that
  // starts every Kanto journey, and OLD AMBER the oddest thing in its museum.
  'oaks-parcel': {
    id: 'oaks-parcel',
    displayName: "Oak's Parcel",
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 1 },
    description: "A parcel for Professor Oak, lost off the drove road on High Moor. He has been waiting on it.",
    effect: { type: 'errand' },
  },
  'medicine-bag': {
    id: 'medicine-bag',
    displayName: 'Medicine Bag',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 2 },
    description: "The Pokémon Center's spare medicine bag. It went out to Millbrook and never came home. Joy wants it back.",
    effect: { type: 'errand' },
  },
  // The harbour's missions (`base/bankMissions.ts`): what the people of each
  // bank of the cloud want carried home, one thing a bank.
  'tackle-box': {
    id: 'tackle-box',
    displayName: 'Tackle Box',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 1 },
    description: "The ANGLER's tackle box, every lure in it, left at the Anglers' Stage when the cloud came down.",
    effect: { type: 'errand' },
  },
  'watering-can': {
    id: 'watering-can',
    displayName: 'Watering Can',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "The GARDENER's watering can, still out in the Kitchen Garden. The library's beds are parched without it.",
    effect: { type: 'errand' },
  },
  'ships-bell': {
    id: 'ships-bell',
    displayName: "Ship's Bell",
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 2 },
    description: "The S.S. Anne's brass bell, lost in a squall and washed up on Gull Strand. The DOCK WORKER wants her whole again.",
    effect: { type: 'errand' },
  },
  'champion-belt': {
    id: 'champion-belt',
    displayName: 'Champion Belt',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 1 },
    description: "THE BATTLE ARENA's champion belt, carried off by a sore loser to the Grey Stones.",
    effect: { type: 'errand' },
  },
  'coin-case': {
    id: 'coin-case',
    displayName: 'Coin Case',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "THE GAME CORNER's coin case, ever so full, last seen at the Honesty Box.",
    effect: { type: 'errand' },
  },
  'sun-hat': {
    id: 'sun-hat',
    displayName: 'Sun Hat',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A little girl\'s straw sun hat with a red ribbon, left behind at the Lost Picnic.',
    effect: { type: 'errand' },
  },
  'bolthole-key': {
    id: 'bolthole-key',
    displayName: 'Bolthole Key',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "The front-door key of THE BOLTHOLE, on a red tag. A MEOWTH ran off with it over the river.",
    effect: { type: 'errand' },
  },
  'pattern-book': {
    id: 'pattern-book',
    displayName: 'Pattern Book',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 1 },
    description: "THE BOUTIQUE's book of patterns, every look it makes pinned inside. Left at the Last House.",
    effect: { type: 'errand' },
  },
  'library-book': {
    id: 'library-book',
    displayName: 'Library Book',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "A book of THE GREAT LIBRARY's, forty years overdue. The hermit in Tanglewood never brought it back.",
    effect: { type: 'errand' },
  },
  'feed-sack': {
    id: 'feed-sack',
    displayName: 'Feed Sack',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 2 },
    description: "THE DAY-CARE's sack of feed, fallen off the drovers' cart at the Drovers' Rest. Heavy.",
    effect: { type: 'errand' },
  },
  'brocks-crate': {
    id: 'brocks-crate',
    displayName: "Brock's Crate",
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 2 },
    description: "Brock's own tools, in a crate stencilled PEWTER. He left it at the quarry in Greystone Peaks.",
    effect: { type: 'errand' },
  },
  // The vale's secrets (`../world/secrets.ts`). Three pieces of an old sea
  // chart, each found under a different sky, and FireRed's two fossils, which
  // Oak's machine wakes (`../hub/fossils.ts`).
  'chart-piece-1': {
    id: 'chart-piece-1',
    displayName: 'Torn Chart (Moor)',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A corner of an old sea chart, found where the Grey Stones\' shadow ends at dusk. There are more pieces.',
    effect: { type: 'relic', to: 'library' },
  },
  'chart-piece-2': {
    id: 'chart-piece-2',
    displayName: 'Torn Chart (Hollow)',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A strip of an old sea chart, left by the tappers\' pot on a Sunday. Somebody meant it to be found.',
    effect: { type: 'relic', to: 'library' },
  },
  'chart-piece-3': {
    id: 'chart-piece-3',
    displayName: 'Torn Chart (Fold)',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A piece of an old sea chart, tucked in the Lost Fold\'s wall. The bells only ring for it after dark.',
    effect: { type: 'relic', to: 'library' },
  },
  // THE TREASURE MAP (`../treasure/treasureMap.ts`): the chart's first piece,
  // washed up on THE BEACH in a bottle, and what the whole chart leads to.
  'bottled-chart': {
    id: 'bottled-chart',
    displayName: 'Bottled Chart',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A corner of an old sea chart, rolled up in a bottle that washed up on THE BEACH. Somebody at THE GREAT LIBRARY would want to see it.',
    effect: { type: 'relic', to: 'library' },
  },
  'sea-chest': {
    id: 'sea-chest',
    displayName: 'Sea Chest',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 2 },
    description: 'A smugglers\' chest, iron-bound and heavy, dug up where the chart\'s X was. Carry it to MARLOW at THE GREAT LIBRARY to open it.',
    effect: { type: 'relic', to: 'library' },
  },
  'helix-fossil': {
    id: 'helix-fossil',
    displayName: 'Helix Fossil',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A fossil of an ancient sea Pokémon, shaped like a seashell. Professor Oak\'s machine can wake it.',
    effect: { type: 'relic' },
  },
  'dome-fossil': {
    id: 'dome-fossil',
    displayName: 'Dome Fossil',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A fossil of an ancient sea Pokémon, shaped like a shell. Professor Oak\'s machine can wake it.',
    effect: { type: 'relic' },
  },
  'old-amber': {
    id: 'old-amber',
    displayName: 'Old Amber',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: 'A piece of amber with something very old inside. Bill wants a lump for his desk, and Professor Oak\'s machine can wake what is in the next.',
    effect: { type: 'errand' },
  },
  // Two for people out about THE HARBOUR, each FireRed's: the S.S. Anne
  // captain's, and the Safari Zone Warden's GOLD TEETH.
  'ships-log': {
    id: 'ships-log',
    displayName: "Ship's Log",
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 2 },
    description: "The log of the ship that is now THE WRECK, in Captain Hale's hand. He wants it home.",
    effect: { type: 'errand' },
  },
  'gold-teeth': {
    id: 'gold-teeth',
    displayName: 'Gold Teeth',
    category: ItemCategory.Misc,
    footprint: { width: 1, height: 1 },
    description: "The Safari Warden's gold teeth, lost in Safari Marsh. He cannot say a word without them.",
    effect: { type: 'errand' },
  },
  // The Bicycle: FireRed's own, which costs a million there and is a find or
  // Bill's dearest deal here. Three squares by two - the one thing in the
  // catalogue wider than two - so it is a third of a Raid pack, half a Satchel,
  // and too wide for the secure container until that has grown a column: riding
  // it is a bet on getting it home (`../world/bicycle.ts`).
  bicycle: {
    id: 'bicycle',
    displayName: 'Bicycle',
    category: ItemCategory.Misc,
    footprint: { width: 3, height: 2 },
    description: 'A folding bicycle: ride it from the pack and you go twice as fast as on foot, anywhere but indoors. Never used up - but lost with the pack.',
    effect: { type: 'bike' },
  },
  // FireRed's own key item, sold at THE GAME CORNER's prize window
  // (`../minigames/tickets.ts`). Two squares long, as a flute is.
  'poke-flute': {
    id: 'poke-flute',
    displayName: 'Poké Flute',
    category: ItemCategory.Misc,
    footprint: { width: 2, height: 1 },
    description: 'A sweet-sounding flute, FireRed\'s own. Play it from the pack for a catchy tune. Never used up - but lost with the pack.',
    effect: { type: 'flute' },
  },
  // The gear. Four pieces, four different kinds of answer, and every
  // description is the whole rule: a player who carries one into one fight can
  // say what it did without opening a menu again.
  leftovers: {
    id: 'leftovers',
    displayName: 'Leftovers',
    category: ItemCategory.Held,
    footprint: { width: 1, height: 1 },
    description: 'The holder recovers a little HP at the end of every turn.',
    effect: { type: 'held', held: { type: 'end-of-turn-heal', maxHpFraction: 16 } },
  },
  'focus-band': {
    id: 'focus-band',
    displayName: 'Focus Band',
    category: ItemCategory.Held,
    footprint: { width: 1, height: 1 },
    description: 'Once a battle, the holder survives a knockout blow on 1 HP.',
    effect: { type: 'held', held: { type: 'survive-one-ko' } },
  },
  'life-orb': {
    id: 'life-orb',
    displayName: 'Life Orb',
    category: ItemCategory.Held,
    footprint: { width: 1, height: 1 },
    description: "The holder's hits land a third harder and cost it a tenth of its own HP.",
    effect: {
      type: 'held',
      held: { type: 'power-at-a-price', damageMultiplier: 1.3, recoilMaxHpFraction: 10 },
    },
  },
  'quick-claw': {
    id: 'quick-claw',
    displayName: 'Quick Claw',
    category: ItemCategory.Held,
    footprint: { width: 1, height: 1 },
    description: 'Sometimes the holder strikes first, whatever the Speed says.',
    effect: { type: 'held', held: { type: 'first-strike', chance: 0.25 } },
  },
  // FireRed's own, and its words: sold at THE GAME CORNER's prize window and
  // nowhere else (`../minigames/tickets.ts`).
  'smoke-ball': {
    id: 'smoke-ball',
    displayName: 'Smoke Ball',
    category: ItemCategory.Held,
    footprint: { width: 1, height: 1 },
    description: 'A hold item that assures fleeing from wild POKéMON. The hunter and trainers pay it no mind.',
    effect: { type: 'held', held: { type: 'always-escape' } },
  },
  // The Lost Garden's, and found nowhere else: FireRed's own words for it.
  'miracle-seed': {
    id: 'miracle-seed',
    displayName: 'Miracle Seed',
    category: ItemCategory.Held,
    footprint: { width: 1, height: 1 },
    description: 'A hold item that raises the power of GRASS-type moves.',
    effect: {
      type: 'held',
      held: { type: 'type-power', moveType: PokemonType.Grass, powerPercent: 10 },
    },
  },
  // FireRed's own, and its words: found on Frostreef, the vale's island of
  // ice, and nowhere else. HOLD_EFFECT_ICE_POWER, ten in a hundred.
  'never-melt-ice': {
    id: 'never-melt-ice',
    displayName: 'NeverMeltIce',
    category: ItemCategory.Held,
    footprint: { width: 1, height: 1 },
    description: 'A hold item that raises the power of ICE-type moves.',
    effect: {
      type: 'held',
      held: { type: 'type-power', moveType: PokemonType.Ice, powerPercent: 10 },
    },
  },
  // FireRed's own, and its words: found in Ember Isle's crater, the vale's
  // volcano, and nowhere else. HOLD_EFFECT_FIRE_POWER, ten in a hundred.
  charcoal: {
    id: 'charcoal',
    displayName: 'Charcoal',
    category: ItemCategory.Held,
    footprint: { width: 1, height: 1 },
    description: 'A hold item that raises the power of FIRE-type moves.',
    effect: {
      type: 'held',
      held: { type: 'type-power', moveType: PokemonType.Fire, powerPercent: 10 },
    },
  },
  // Found only in the crypt under Greystone Vale's Moor Chapel, the one place
  // Ghost Pokemon live: FireRed's own words for it.
  'spell-tag': {
    id: 'spell-tag',
    displayName: 'Spell Tag',
    category: ItemCategory.Held,
    footprint: { width: 1, height: 1 },
    description: 'A sinister, eerie tag that raises the power of GHOST-type moves.',
    effect: {
      type: 'held',
      held: { type: 'type-power', moveType: PokemonType.Ghost, powerPercent: 10 },
    },
  },

  /* --- Furniture -----------------------------------------------------------
     Found on a raid, carried home in the pack and put down in THE BOLTHOLE
     (`../home/furniture`). Each shares its id with the piece it is, and is
     sized by how it travels: a mat rolls up to two squares, and nothing is more
     than two squares on a side. */
  'pika-cushion': {
    id: 'pika-cushion',
    displayName: 'Pika Cushion',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 1 },
    description: 'A cushion with PIKACHU on it. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'ball-cushion': {
    id: 'ball-cushion',
    displayName: 'Ball Cushion',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 1 },
    description: 'A cushion done up as a POKé BALL. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'fire-cushion': {
    id: 'fire-cushion',
    displayName: 'Fire Cushion',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 1 },
    description: 'A red cushion with a flame on it. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'water-cushion': {
    id: 'water-cushion',
    displayName: 'Water Cushion',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 1 },
    description: 'A blue cushion with a drop on it. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'pokemon-chair': {
    id: 'pokemon-chair',
    displayName: 'Pokémon Chair',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 1 },
    description: 'A chair with a POKé BALL on its back. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'comfort-chair': {
    id: 'comfort-chair',
    displayName: 'Comfort Chair',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 1 },
    description: 'A soft green chair. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'pokemon-desk': {
    id: 'pokemon-desk',
    displayName: 'Pokémon Desk',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 1 },
    description: 'A little desk a doll can stand on. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'heavy-desk': {
    id: 'heavy-desk',
    displayName: 'Heavy Desk',
    category: ItemCategory.Furniture,
    footprint: { width: 2, height: 2 },
    description: 'A big steel desk, three tiles across. Dolls stand on it. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'tropical-plant': {
    id: 'tropical-plant',
    displayName: 'Tropical Plant',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'A tall tropical plant in a pot. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'pretty-flowers': {
    id: 'pretty-flowers',
    displayName: 'Pretty Flowers',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'Pink flowers in a pot. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'big-plant': {
    id: 'big-plant',
    displayName: 'Big Plant',
    category: ItemCategory.Furniture,
    footprint: { width: 2, height: 2 },
    description: 'A big leafy plant in a big pot. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'surf-mat': {
    id: 'surf-mat',
    displayName: 'Surf Mat',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'A round mat printed with a wave, rolled up. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'thunder-mat': {
    id: 'thunder-mat',
    displayName: 'Thunder Mat',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'A round mat printed with lightning, rolled up. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'fire-blast-mat': {
    id: 'fire-blast-mat',
    displayName: 'Fire Blast Mat',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'A round mat printed with fire, rolled up. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'powder-snow-mat': {
    id: 'powder-snow-mat',
    displayName: 'Powder Snow Mat',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'A round mat printed with snowflakes, rolled up. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'cute-tv': {
    id: 'cute-tv',
    displayName: 'Cute TV',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 1 },
    description: 'A little pink television. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'glitter-mat': {
    id: 'glitter-mat',
    displayName: 'Glitter Mat',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 1 },
    description: 'A mat that glitters whichever way the light comes. Super rare. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'gorgeous-plant': {
    id: 'gorgeous-plant',
    displayName: 'Gorgeous Plant',
    category: ItemCategory.Furniture,
    footprint: { width: 2, height: 2 },
    description: 'A gorgeous plant in a carved pot. Super rare. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'gold-shield': {
    id: 'gold-shield',
    displayName: 'Gold Shield',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'A gold shield on a stand. Super rare. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'silver-shield': {
    id: 'silver-shield',
    displayName: 'Silver Shield',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'A silver shield on a stand. Super rare. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  // Emerald's own, and only ever dug up: THE DIG's top find on THE BEACH
  // (`minigames/dig.ts`). It was paid out by id before it existed, and the
  // vault held a thing nothing could name (the harbour critic tour).
  'sand-ornament': {
    id: 'sand-ornament',
    displayName: 'Sand Ornament',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'An ornament made of sand, dug up on THE BEACH. Furniture: put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },
  'glass-ornament': {
    id: 'glass-ornament',
    displayName: 'Glass Ornament',
    category: ItemCategory.Furniture,
    footprint: { width: 1, height: 2 },
    description: 'A glass ornament of a POKéMON. The rarest thing a raid can bring home. Furniture: bring it home and put it down in THE BOLTHOLE.',
    effect: { type: 'furniture' },
  },

  /* --- The packs -----------------------------------------------------------
     Four sizes, six squares apart, and one of them is chosen before every
     raid. A pack is not an upgrade: it is a thing you own, and a raid you do
     not walk out of takes the one you wore and everything that was in it.

     The ladder is 12, 18, 24, 30 rather than a doubling, because each step is
     exactly one more row of the picture the player already reads - a parts
     crate and two Potions, or two thirds of a Pokemon carried home - and a
     pack that doubled would make the step before it worthless.

     Every one is two squares on a side as *loot*, because that is what finding
     one in the field costs to carry out: four squares of the pack you are
     already wearing, which on the Satchel is a third of it.
     --------------------------------------------------------------------- */
  satchel: {
    id: 'satchel',
    displayName: 'Satchel',
    category: ItemCategory.Pack,
    footprint: { width: 2, height: 2 },
    description: 'Twelve squares of oilcloth. The last pack anyone wants, and the one nobody is ever without.',
    effect: { type: 'pack', grid: { width: 4, height: 3 } },
  },
  'raid-pack': {
    id: 'raid-pack',
    displayName: 'Raid Pack',
    category: ItemCategory.Pack,
    footprint: { width: 2, height: 2 },
    description: 'Eighteen squares, the pack every raider learns on. Enough for the kit and a little of what you find.',
    effect: { type: 'pack', grid: { width: 6, height: 3 } },
  },
  'ranger-pack': {
    id: 'ranger-pack',
    displayName: 'Ranger Pack',
    category: ItemCategory.Pack,
    footprint: { width: 2, height: 2 },
    description: 'Twenty-four squares on a canvas frame. A whole row more than the raid pack, and a whole row more to lose.',
    effect: { type: 'pack', grid: { width: 6, height: 4 } },
  },
  'hauler-frame': {
    id: 'hauler-frame',
    displayName: 'Hauler Frame',
    category: ItemCategory.Pack,
    footprint: { width: 2, height: 2 },
    description: 'Thirty squares of steel and strap. Carries a fortune home, and is a fortune to go down with.',
    effect: { type: 'pack', grid: { width: 6, height: 5 } },
  },

  /* --- Clothes -------------------------------------------------------------
     The boutique's raid finds (`../look/wearables`), each sharing its id with
     the piece it is: never sold, found only on a raid, and in the wardrobe
     once a raid brings one home. Folded, each is one square. */
  'articuno-wave': {
    id: 'articuno-wave',
    displayName: 'Articuno Crest',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'Ice-blue hair, like the legendary bird of Seafoam. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'zapdos-jacket': {
    id: 'zapdos-jacket',
    displayName: 'Zapdos Jacket',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'A jacket gold as the legendary bird of the Power Plant. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'moltres-tee': {
    id: 'moltres-tee',
    displayName: 'Moltres Tee',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'A flame-coloured tee, like the legendary bird of Mt. Ember. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'mewtwo-robe': {
    id: 'mewtwo-robe',
    displayName: 'Mewtwo Robe',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'A robe in psychic violet, for the Pokémon made on Cinnabar. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'mew-dress': {
    id: 'mew-dress',
    displayName: 'Mew Dress',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'A dress pink as the mythical Mew. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'shiny-charizard-jacket': {
    id: 'shiny-charizard-jacket',
    displayName: 'Shiny Charizard Jacket',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'A jet-black jacket, like a one-in-a-thousand Charizard. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'shiny-gyarados-cap': {
    id: 'shiny-gyarados-cap',
    displayName: 'Shiny Gyarados Cap',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'A cap red as the Gyarados nobody believes you saw. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'shiny-pikachu-crop': {
    id: 'shiny-pikachu-crop',
    displayName: 'Shiny Pikachu Crop',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'Hair gold a shade deeper than any Pikachu. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'shiny-mew-hair': {
    id: 'shiny-mew-hair',
    displayName: 'Shiny Mew Long Hair',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'Long hair in sky blue, the rarest Mew of all. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'shiny-onix-trousers': {
    id: 'shiny-onix-trousers',
    displayName: 'Shiny Onix Trousers',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'Gold trousers, like Crystal Onix of the Sevii rumours. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'legend-knit-hat': {
    id: 'legend-knit-hat',
    displayName: 'Legendary Knit Hat',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: 'An ice-blue knit hat nobody knows who knitted. Found only on a raid: bring it home and it is in YOUR WARDROBE.',
    effect: { type: 'wearable' },
  },
  'shiny-rocket-tunic': {
    id: 'shiny-rocket-tunic',
    displayName: 'Gold Rocket Tunic',
    category: ItemCategory.Wearable,
    footprint: { width: 1, height: 1 },
    description: "Giovanni's own, they say, gold where it should be black. Found only on a raid: bring it home and it is in YOUR WARDROBE.",
    effect: { type: 'wearable' },
  },
} as const satisfies Record<string, ItemDefinition>;

export type ItemId = keyof typeof ITEMS;

/**
 * The gear ids and the supply ids, derived from the catalogue rather than listed
 * beside it - a second list is a second answer waiting to disagree with this
 * one.
 *
 * `SupplyItemId` earns its keep immediately: Brock's prices and the
 * standing board's payouts are typed with it, so neither can ever ask for or
 * hand out gear. Gear that a contract handed out on a loop would not be gear
 * worth protecting.
 */
export type HeldItemId = {
  [K in ItemId]: (typeof ITEMS)[K]['category'] extends typeof ItemCategory.Held ? K : never;
}[ItemId];

/**
 * What a Pokemon may hold: a piece of gear, or a berry. A berry is still a
 * supply - it is medicine first, and picked off a tree every raid - so it is in
 * `SupplyItemId` and not in `HeldItemId`, which is the gear nothing that
 * repeats may hand out.
 */
export type HoldableItemId =
  | HeldItemId
  | {
      [K in ItemId]: (typeof ITEMS)[K] extends { readonly holdable: true } ? K : never;
    }[ItemId];

export type PackItemId = {
  [K in ItemId]: (typeof ITEMS)[K]['category'] extends typeof ItemCategory.Pack ? K : never;
}[ItemId];

/** The clothes a raid can find (`../look/wearables`). */
export type WearableItemId = {
  [K in ItemId]: (typeof ITEMS)[K]['category'] extends typeof ItemCategory.Wearable ? K : never;
}[ItemId];

/** The furniture a raid can find (`../home/furniture`). */
export type FurnitureItemId = {
  [K in ItemId]: (typeof ITEMS)[K]['category'] extends typeof ItemCategory.Furniture ? K : never;
}[ItemId];

/**
 * Somebody's errand, by id. Excluded from `SupplyItemId` for the reason a pack
 * is: an errand's thing is one particular object that one person asked for,
 * and nothing that repeats - a price, a payout, a barter - may name one.
 */
export type ErrandItemId = {
  [K in ItemId]: (typeof ITEMS)[K]['effect']['type'] extends 'errand' ? K : never;
}[ItemId];

/**
 * Everything that is neither gear, a pack, an errand nor furniture: what may
 * be packed, priced, bartered for or handed out by something that repeats.
 *
 * A pack is excluded for exactly the reason gear is. Gear must be carried out
 * of a raid to be owned, and a pack must be *survived* to be kept; either one
 * handed out on a loop by a contract, the standing board or Brock would
 * stop being the thing the loop is about. Furniture is the same: a piece in the
 * house is worth looking at because a raid carried it home.
 */
/** The finds of the vale's secrets (`../world/secrets.ts`): the torn chart's pieces and the fossils. */
export const RELIC_ITEM_IDS = [
  'chart-piece-1',
  'chart-piece-2',
  'chart-piece-3',
  'bottled-chart',
  'sea-chest',
  'helix-fossil',
  'dome-fossil',
] as const;
export type RelicItemId = (typeof RELIC_ITEM_IDS)[number];

/** Who a relic is carried home to: MARLOW at THE GREAT LIBRARY for the chart and its chest, else Professor Oak. */
export function relicKeeper(item: ItemDefinition): string {
  return item.effect.type === 'relic' && item.effect.to === 'library' ? 'MARLOW at THE GREAT LIBRARY' : 'Professor Oak';
}

export type SupplyItemId = Exclude<ItemId, HeldItemId | PackItemId | ErrandItemId | FurnitureItemId | WearableItemId | RelicItemId>;

export const ITEM_DEFINITIONS: readonly ItemDefinition[] = Object.values(ITEMS);

/** Materials are the Other pocket: found in a raid, spent only at Brock's Workshop’s Workshop. */
export const MATERIAL_IDS: readonly SupplyItemId[] = ITEM_DEFINITIONS.filter(
  (item) => item.effect.type === 'material',
).map((item) => item.id as SupplyItemId);

/** Money. One item, one id, and the only thing Bill's stock is priced in. */
export const CURRENCY_ITEM_ID = 'money';

/** An amount of money as these games print one: `₽40`, never "40 Pokedollars". */
export function formatMoney(amount: number): string {
  return `${POKEDOLLAR_SIGN}${amount}`;
}

/**
 * Ids a save may still carry for an item that has since been renamed.
 *
 * A save is wire format, so renaming an item is a migration rather than an
 * edit: every place the loader reads an item id asks `currentItemId` first,
 * and a save written before the rename keeps what it held.
 */
export const RETIRED_ITEM_IDS: Readonly<Record<string, ItemId>> = {
  scrip: 'money',
};

/** The id an item goes by now, for an id read out of a save. */
export function currentItemId(itemId: string): string {
  return Object.hasOwn(RETIRED_ITEM_IDS, itemId) ? RETIRED_ITEM_IDS[itemId] : itemId;
}

/** Every pack in the catalogue, smallest first. What one holds is `./packs`. */
export const PACK_ITEM_IDS: readonly PackItemId[] = ITEM_DEFINITIONS.filter(
  (item) => item.effect.type === 'pack',
).map((item) => item.id as PackItemId);

export function isPack(itemId: string): boolean {
  return getItemById(itemId)?.effect.type === 'pack';
}


/**
 * Everything that is found in a raid rather than packed for one: the materials,
 * the money, a spare pack, an errand somebody at base is waiting on, and
 * furniture for the house.
 *
 * They share one rule, not three. None may be carried *into* a raid - a
 * material and a note do nothing there, and you are already wearing a pack, so
 * a second one in the loadout is only a thing to lose. All of them arrive in
 * the pack as loot; all of them are destroyed with it on a wipe unless room was
 * reserved for their *kind* in the secure container, which is the only way
 * squares can be set aside for something that does not exist yet. Every
 * place that used to ask `isMaterial` for that reason asks this instead - and
 * `isMaterial` still means only "Brock takes it", which is a different
 * question with a different answer.
 *
 * The pack you are *wearing* is not in this list and is not in the bag at all:
 * it is the bag. See `./packs`.
 *
 * Furniture is the one found-only kind the secure container never keeps room
 * for (`HubScene`'s secure screen leaves it off): it is a trophy rather than
 * something the next raid runs on, and a super-rare piece that could be put
 * beyond the wipe in advance would be a prize with no risk in carrying it home.
 */
/** The kinds of thing found in a raid and never packed for one (`isFoundOnly`): defined before the list below, which asks it as the module loads. */
const FOUND_ONLY_EFFECTS: ReadonlySet<ItemEffect['type']> = new Set(['material', 'currency', 'pack', 'errand', 'furniture', 'wearable', 'relic']);

export const FOUND_ONLY_IDS: readonly ItemId[] = ITEM_DEFINITIONS.filter((item) =>
  isFoundOnly(item.id),
).map((item) => item.id as ItemId);

/** One of the errand things (`../hub/errands.ts`), by id. */
export function isErrandItem(itemId: string): itemId is ErrandItemId {
  return getItemById(itemId)?.effect.type === 'errand';
}

export function isMaterial(itemId: string): boolean {
  return getItemById(itemId)?.effect.type === 'material';
}

/** A TM or an HM, by id. What it teaches is `../pokemon/machines.ts`. */
export function isMachine(itemId: string): boolean {
  return getItemById(itemId)?.effect.type === 'machine';
}

/** Every machine in the catalogue, in catalogue order. */
export const MACHINE_ITEM_IDS: readonly SupplyItemId[] = ITEM_DEFINITIONS.filter(
  (item) => item.effect.type === 'machine',
).map((item) => item.id as SupplyItemId);

/** A key that opens one map's locked exit (`ExtractionRequirement` `key`). */
export function isKey(itemId: string): boolean {
  return getItemById(itemId)?.effect.type === 'key';
}

/** Every key in the catalogue, in catalogue order. */
export const KEY_ITEM_IDS: readonly SupplyItemId[] = ITEM_DEFINITIONS.filter(
  (item) => item.effect.type === 'key',
).map((item) => item.id as SupplyItemId);

/** An evolution stone, by id. Which line it answers is `../pokemon/evolution.ts`. */
export function isEvolutionStone(itemId: string): boolean {
  return getItemById(itemId)?.effect.type === 'evolution-stone';
}

/** Every stone in the catalogue, in catalogue order. */
export const EVOLUTION_STONE_IDS: readonly SupplyItemId[] = ITEM_DEFINITIONS.filter(
  (item) => item.effect.type === 'evolution-stone',
).map((item) => item.id as SupplyItemId);

/**
 * An item's name for a quantity: "3 Potions", but "Pokedollars".
 *
 * Money is a mass noun and every other item in the catalogue is a count noun,
 * so the rule is read off the item rather than guessed by the caller that is
 * printing it - the result screen said "Banked 40 Scrips" in a playtest, and
 * the same sentence is built in three places. An *amount* of money is not a
 * name at all: see `itemAmountFor`.
 */
export function itemNameFor(itemId: string, quantity: number): string {
  const item = getItemById(itemId);
  if (!item) {
    return itemId;
  }
  return item.effect.type === 'currency' || quantity === 1
    ? item.displayName
    : pluralName(item.displayName, item.effect.type === 'machine');
}

/**
 * An item's name for more than one: "Oran Berries", never "Oran Berrys", and
 * "Leftovers" or "Pretty Flowers" as they are. A disc is named for the move on
 * it, so "2 TM09 Bullet Seed" counts the discs rather than the seeds.
 */
function pluralName(name: string, isDisc: boolean): string {
  if (isDisc || /s$/i.test(name)) {
    return name;
  }
  if (/[^aeiou]y$/i.test(name)) {
    return `${name.slice(0, -1)}ies`;
  }
  return /(sh|ch|x|z)$/i.test(name) ? `${name}es` : `${name}s`;
}

/**
 * A quantity of an item as a sentence says it: "3 Potions", "1 Potion", and
 * for money the amount itself, "₽40".
 */
export function itemAmountFor(itemId: string, quantity: number): string {
  return isCurrency(itemId) ? formatMoney(quantity) : `${quantity} ${itemNameFor(itemId, quantity)}`;
}

/**
 * Several quantities as a sentence says them: "2 Parts crates and 1 Cable
 * coil". The `2× Parts crate` tag is for a price column or a row's count, where
 * it stands beside other figures; in a sentence it read as a stock list.
 */
export function itemAmountsFor(stacks: readonly { readonly itemId: string; readonly quantity: number }[]): string {
  return listed(stacks.map(({ itemId, quantity }) => itemAmountFor(itemId, quantity)));
}

/**
 * Several quantities as somebody says them in a dialogue box: in the game's
 * capitals, and one of a thing with its article - "a LINEN ROLL and a PARTS
 * CRATE", "3 PARTS CRATES". Bill's "I want 1 Linen Roll and 1 Parts Crate."
 * was the one mixed-case list a keeper said, and the box broke it "1 / Linen
 * Roll" across its rows, where a name in capitals is kept whole (the AI-stank
 * hunt, 7 Dec 2026). A screen's sentences keep `itemAmountsFor`.
 */
export function itemAmountsSaid(stacks: readonly { readonly itemId: string; readonly quantity: number }[]): string {
  return listed(
    stacks.map(({ itemId, quantity }) =>
      isCurrency(itemId)
        ? formatMoney(quantity)
        : quantity === 1
          ? withArticle(fireRedCaps(itemNameFor(itemId, 1)))
          : fireRedCaps(itemAmountFor(itemId, quantity)),
    ),
  );
}

/** "a, b and c". */
function listed(amounts: readonly string[]): string {
  return amounts.length <= 1 ? amounts.join('') : `${amounts.slice(0, -1).join(', ')} and ${amounts[amounts.length - 1]}`;
}

/**
 * How many of an item a row holds, in the tag beside its name: "×3", and for
 * money the amount, "₽40", because a count of Pokedollars is a sum.
 */
export function itemCountTag(itemId: string, quantity: number): string {
  return isCurrency(itemId) ? formatMoney(quantity) : `×${quantity}`;
}

/** Money, by id. Nothing else in the catalogue answers to it. */
export function isCurrency(itemId: string): boolean {
  return getItemById(itemId)?.effect.type === 'currency';
}

/** Found in a raid, never packed for one: a material, money, a spare pack, somebody's errand, or furniture. */
export function isFoundOnly(itemId: string): boolean {
  const type = getItemById(itemId)?.effect.type;
  return type !== undefined && FOUND_ONLY_EFFECTS.has(type);
}

/** A piece to wear, found on a raid (`../look/wearables`). */
export function isWearableItem(itemId: string): boolean {
  return getItemById(itemId)?.effect.type === 'wearable';
}

/** A piece of furniture for the house (`../home/furniture`). */
export function isFurniture(itemId: string): boolean {
  return getItemById(itemId)?.effect.type === 'furniture';
}

/** Every piece of gear, in catalogue order. */
export const HELD_ITEM_DEFINITIONS: readonly ItemDefinition[] = ITEM_DEFINITIONS.filter(
  (item) => item.category === ItemCategory.Held,
);

/**
 * Everything a Pokemon can be given to hold, in catalogue order: what a give
 * menu offers. The gear, then the berries - which are medicine in the bag and
 * something to hold on a Pokemon, as they are in FireRed.
 */
export const HOLDABLE_ITEM_DEFINITIONS: readonly ItemDefinition[] = [
  ...HELD_ITEM_DEFINITIONS,
  ...ITEM_DEFINITIONS.filter((item) => item.holdable === true),
];

export function getItemById(id: string): ItemDefinition | undefined {
  return ITEMS[id as ItemId];
}

/** Whether a Pokemon may hold this: a piece of gear, or a berry. */
export function isHeldItemId(id: string | null | undefined): id is HoldableItemId {
  if (typeof id !== 'string') {
    return false;
  }
  const item = getItemById(id);
  return item?.category === ItemCategory.Held || item?.holdable === true;
}

/** Whether this is a berry a Pokemon can hold: eaten by itself, and gone once it is. */
export function isHeldBerry(id: string | null | undefined): boolean {
  return typeof id === 'string' && getItemById(id)?.holdable === true;
}

/** What a Pokemon is holding, or undefined for nothing and for a stale id. */
export function getHeldItem(id: string | null | undefined): ItemDefinition | undefined {
  return isHeldItemId(id) ? getItemById(id) : undefined;
}

/**
 * What the held thing does, for the one module that applies it. Undefined for
 * a Pokemon holding nothing, so a caller never has to know what an empty slot
 * is. A berry's is read off its own effect, so it cures in a Pokemon's hand
 * exactly what it cures out of the bag.
 */
export function heldItemEffect(id: string | null | undefined): HeldItemEffect | undefined {
  const item = getHeldItem(id);
  const effect = item?.effect;
  if (effect?.type === 'held') {
    return effect.held;
  }
  if (item?.holdable) {
    if (effect?.type === 'cure-status') {
      return { type: 'berry-cure', status: effect.status };
    }
    if (effect?.type === 'heal') {
      return { type: 'berry-heal', amount: effect.amount };
    }
  }
  return undefined;
}

/** The name the battle screen and the party screen both print for a piece of gear. */
export function heldItemName(id: string | null | undefined): string | undefined {
  return getHeldItem(id)?.displayName;
}

/**
 * What is said when medicine gives HP back, in FireRed's party-menu words
 * (`gText_PkmnHPRestoredByVar2`), the same line in a fight and out of one -
 * with the plural worked out, where FireRed printed "point(s)" and a player
 * read it as unfinished (the overnight playtest of 20 Nov 2026).
 */
export function hpRestoredLine(name: string, amount: number): string {
  return `${name}'s HP was restored by ${amount} ${amount === 1 ? 'point' : 'points'}.`;
}

/**
 * What is said when medicine or a stone would do nothing to the Pokemon it is
 * pointed at, in FireRed's party-menu words (`gText_WontHaveEffect`), the same
 * line in a fight and out of one. Nothing is spent.
 */
export const WONT_HAVE_EFFECT_LINE = "It won't have any effect.";

/**
 * What is said when a status is cured, in FireRed's party-menu words for each
 * (`gText_PkmnCuredOfPoison` and its neighbours in pret's `strings.c`), the
 * same line in a fight and out of one: a berry cures five different things,
 * and "cured of poison" was once said of every one of them.
 */
export function curedLine(name: string, status: PrimaryStatus): string {
  switch (status) {
    case PrimaryStatus.Poison:
      return `${name} was cured of its poisoning.`;
    case PrimaryStatus.Paralysis:
      return `${name} was cured of paralysis.`;
    case PrimaryStatus.Burn:
      return `${name}'s burn was healed.`;
    case PrimaryStatus.Sleep:
      return `${name} woke up.`;
    case PrimaryStatus.Freeze:
      return `${name} was thawed out.`;
  }
}

export function useFieldItem(item: ItemDefinition, pokemon: Pokemon): FieldItemUseResult {
  // Medicine never revives: a Potion poured on a fainted Pokemon would have
  // been a revive at the price of a Potion, which is the Pokemon Center's job
  // and the one thing its revive price exists to charge for. The battle and the
  // base bench refused it already; this is the rule they share, so the raid pack
  // refuses it too.
  if (pokemon.isFainted && (item.effect.type === 'heal' || item.effect.type === 'cure-status')) {
    return { used: false, message: WONT_HAVE_EFFECT_LINE };
  }
  // FireRed's party menu names the Pokémon in its capitals, as the fight does.
  const name = pokemon.name.toUpperCase();
  switch (item.effect.type) {
    case 'heal': {
      const healed = pokemon.heal(item.effect.amount);
      return healed > 0
        ? { used: true, message: hpRestoredLine(name, healed) }
        : { used: false, message: WONT_HAVE_EFFECT_LINE };
    }
    case 'cure-status':
      if (pokemon.primaryStatus !== item.effect.status) {
        return { used: false, message: WONT_HAVE_EFFECT_LINE };
      }
      pokemon.primaryStatus = null;
      return { used: true, message: curedLine(name, item.effect.status) };
    case 'capture-modifier':
      return { used: false, message: `${item.displayName} can only be used in battle.` };
    case 'material':
      return { used: false, message: `${item.displayName} is for Brock’s Workshop, not the field.` };
    case 'currency':
      return { used: false, message: `${item.displayName} is only good at Bill's counter.` };
    case 'relic':
      return { used: false, message: `${item.displayName} is for ${relicKeeper(item)}. Carry it home.` };
    case 'pickaxe':
      return { used: false, message: `${item.displayName} digs out buried exits. Face the rubble and press the interact key.` };
    case 'rod':
      return { used: false, message: `${item.displayName} is cast into water. Face it and press the interact key.` };
    case 'bike':
      return { used: false, message: `${item.displayName} is ridden, not used on a Pokémon. Choose it in the raid's pack.` };
    case 'flute':
      return { used: false, message: `${item.displayName} is played, not used on a Pokémon. Choose it in the raid's pack.` };
    case 'repel':
      return { used: false, message: `${item.displayName} is sprayed, not used on a Pokémon. Choose it in the raid's pack.` };
    case 'lockpick':
      return { used: false, message: `${item.displayName} opens a locked crate. Face the crate and press the interact key.` };
    case 'key':
      return { used: false, message: `${item.displayName} opens its own locked gate. Face the gate and press the interact key.` };
    case 'errand':
      return { used: false, message: `${item.displayName} is for a favour. Carry it home to them.` };
    case 'furniture':
      return { used: false, message: `${item.displayName} is for your house. Bring it home and put it down in THE BOLTHOLE.` };
    case 'wearable':
      return { used: false, message: `${item.displayName} is for wearing: it goes in YOUR WARDROBE.` };
    case 'machine':
      // A machine is never spent here. Teaching can need a move chosen to be
      // forgotten, which is a screen rather than a return value, so `./teaching`
      // owns the whole of it and the bag asks that first. This line is the
      // answer for the two screens that only ever offer medicine - the battle's
      // ITEM command and the base treatment bench - if either is ever pointed
      // at a disc.
      return { used: false, message: `${item.displayName} is read to a Pokémon from the pack.` };
    case 'evolution-stone': {
      const species = evolutionByStone(pokemon.base.id, item.id);
      // Named as it was called before: a nickname, else the species it was.
      const was = pokemon.name;
      const evolution = species ? pokemon.evolveInto(species) : null;
      // FireRed's own line (`gText_CongratsPkmnEvolved`), the one a level
      // evolution in a fight says too, so a stone does not speak differently.
      return evolution
        ? { used: true, message: `Congratulations! Your ${was} evolved into ${evolution.to.name}!` }
        : { used: false, message: WONT_HAVE_EFFECT_LINE };
    }
    case 'pack':
      // A spare pack found in the field is cargo, nothing more. Which one is
      // worn is chosen at base, before the raid it is risked on.
      return {
        used: false,
        message: `${item.displayName} is chosen at base, before you deploy.`,
      };
    case 'held':
      // Gear is never spent out of the bag. It is given to one Pokemon and
      // carried, which is what makes it something a raid can take away.
      return {
        used: false,
        message: `${item.displayName} is given to a Pokémon to hold.`,
      };
  }
}
