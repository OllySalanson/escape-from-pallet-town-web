export interface WildEncounterEntry {
  speciesId: string;
  minLevel: number;
  maxLevel: number;
  weight: number;
}

export interface WildEncounterTable {
  stepEncounterRate: number;
  entries: readonly WildEncounterEntry[];
}

/**
 * The shared early-route table, used by Pallet Town, Route 1 and the Floodplain
 * Relay.
 *
 * The Unity scene's MapArea holds two level-5 and three level-7 Bulbasaur
 * entries picked uniformly, but Unity fought them with a level-10 Jigglypuff
 * lead. Ported unchanged onto a level-5 starter it made 60% of encounters a
 * level-7 Bulbasaur, which no starter beats, and whose Vine Whip is 2x on
 * Squirtle and 0.25x on Bulbasaur - so the same roll was near-certain death for
 * one starter and survivable for another.
 *
 * This table keeps that level-7 Bulbasaur as the rare hard roll it should be
 * and puts rungs below it: Pidgey as neutral filler for every starter, and one
 * of each starter species so all three type advantages have somewhere to land.
 * The wild Squirtle was added for the Grass starter; the wild Charmander closes
 * the same gap for the Water one, which was otherwise the only starter whose
 * own move was never super effective against anything in the early game. It has
 * no step encounter rate in Unity, so 8% is a Gen-1-style fallback that
 * `varyEncounterTable` then shifts per raid.
 */
export const PALLET_TALL_GRASS: WildEncounterTable = {
  stepEncounterRate: 0.08,
  entries: [
    { speciesId: 'pidgey', minLevel: 3, maxLevel: 4, weight: 3 },
    { speciesId: 'bulbasaur', minLevel: 4, maxLevel: 6, weight: 3 },
    { speciesId: 'squirtle', minLevel: 4, maxLevel: 6, weight: 2 },
    { speciesId: 'charmander', minLevel: 4, maxLevel: 6, weight: 2 },
    { speciesId: 'bulbasaur', minLevel: 7, maxLevel: 7, weight: 1 },
  ],
};

/** Denser, more varied encounters reward reaching Viridian Forest. */
export const VIRIDIAN_FOREST_TALL_GRASS: WildEncounterTable = {
  stepEncounterRate: 0.1,
  entries: [
    { speciesId: 'pidgey', minLevel: 7, maxLevel: 9, weight: 4 },
    { speciesId: 'bulbasaur', minLevel: 8, maxLevel: 10, weight: 3 },
    { speciesId: 'pikachu', minLevel: 9, maxLevel: 10, weight: 2 },
  ],
};

/**
 * Wildlife is authored per place. `PALLET_TALL_GRASS` and
 * `VIRIDIAN_FOREST_TALL_GRASS` above are what a map falls back to; each table
 * below is what one named district (`world/districts.ts`) rolls on, so the
 * reeds of a drowned town and the meadows of Route 1 no longer offer the same
 * wildlife. A place is described by what lives there, and a table is written
 * in the same units as the fallbacks: weights out of the table's own total,
 * levels before `varyEncounterTable` shifts them a level either way.
 *
 * Only species the game has are named. When the rest of Kanto's original 151
 * arrives, adding one is adding an entry to the table of the place it lives in
 * - nothing else reads this list. `districtEncounters.test.ts` asks each map
 * for the two things that must survive that: every starter's signature move
 * finds a target somewhere on the map, and no place drifts off its difficulty.
 *
 * The rates and levels of a place set its difficulty as surely as its layout
 * does: Pallet Town and the Floodplain's reeds sit at or under the level-5
 * partner, Route 1 reaches a level above it, and Viridian Forest climbs from
 * its north landing to the deep stand. `tools/encounters/report.mts` prints
 * what each place rolls and how a starter fares against it.
 */
const wildlife = (
  stepEncounterRate: number,
  entries: readonly WildEncounterEntry[],
): WildEncounterTable => ({ stepEncounterRate, entries });

// -- Pallet Town ------------------------------------------------------------

/**
 * Open pasture: the gentlest ground in the game, and the plainest wildlife -
 * and the rare Ekans and Drowzee of FireRed's Route 11, the open road the two
 * share (pret/pokefirered `wild_encounters.json`), so each has a home on the
 * vale's fields (the endgame bug hunt, 12 Nov 2026: neither had one anywhere).
 * Ekans at these levels knows only Leer, Wrap being one of the moves the
 * engine leaves out: a free catch rather than a fight. Against a level-5
 * starter (400 fights) the two took the field from 70/89/82% to 74/90/84%
 * won for Bulbasaur, Charmander and Squirtle; at FireRed's own stat and
 * damage formulas (22 Nov 2026) the field is 81/93/92%.
 */
export const PALLET_FIELD_WILDLIFE = wildlife(0.08, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 4, weight: 3 },
  { speciesId: 'meowth', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'spearow', minLevel: 3, maxLevel: 4, weight: 1 },
  { speciesId: 'ekans', minLevel: 3, maxLevel: 4, weight: 1 },
  { speciesId: 'drowzee', minLevel: 3, maxLevel: 4, weight: 1 },
]);

/**
 * Vegetable plots and dug rows: the one place in the game that is mostly Grass,
 * which is also the one place a Water starter has to think. Oddish and
 * Bellsprout both answer a Squirtle with a super-effective Absorb before it has
 * a Water move of its own, so they are the rare roll rather than the common
 * one - and Diglett is in the rows because the rows are dug.
 */
export const PALLET_ALLOTMENT_WILDLIFE = wildlife(0.08, [
  { speciesId: 'caterpie', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'diglett', minLevel: 4, maxLevel: 5, weight: 3 },
  { speciesId: 'oddish', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'bellsprout', minLevel: 3, maxLevel: 4, weight: 1 },
  { speciesId: 'bulbasaur', minLevel: 4, maxLevel: 5, weight: 1 },
]);

/**
 * The rows after dark. The night's own rule gives a Caterpie's slot to an
 * Oddish (Crystal's Ilex Forest and Routes 24 and 25), which here would make
 * the rare roll the common one: the rows went from 70% to 34% for a level-5
 * Squirtle over the real engine, under the half every starting place is held
 * to. So the caterpillars give way to Venonat instead - Crystal's other answer
 * for a Caterpie by night, in the National Park and on Route 24 - and the
 * Oddish keep the share they have by day. Measured back at 68% for that
 * Squirtle (`world/encounterMeasure.ts`), against 70% by day; 65% against 72%
 * at FireRed's own stat and damage formulas (22 Nov 2026).
 */
export const PALLET_ALLOTMENT_NIGHT_WILDLIFE = wildlife(0.08, [
  { speciesId: 'venonat', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'diglett', minLevel: 4, maxLevel: 5, weight: 3 },
  { speciesId: 'oddish', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'bellsprout', minLevel: 3, maxLevel: 4, weight: 1 },
  { speciesId: 'bulbasaur', minLevel: 4, maxLevel: 5, weight: 1 },
]);

/** The flooded lane: standing water, and what a flood brings with it. */
export const PALLET_FLOOD_WILDLIFE = wildlife(0.08, [
  { speciesId: 'psyduck', minLevel: 4, maxLevel: 5, weight: 3 },
  { speciesId: 'magikarp', minLevel: 4, maxLevel: 6, weight: 3 },
  { speciesId: 'poliwag', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'squirtle', minLevel: 4, maxLevel: 5, weight: 1 },
]);

/** Sheds, hutches and wire: warm corners, and things that like a cable. */
export const PALLET_YARD_WILDLIFE = wildlife(0.08, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'pikachu', minLevel: 4, maxLevel: 4, weight: 3 },
  { speciesId: 'magnemite', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'meowth', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'charmander', minLevel: 4, maxLevel: 5, weight: 1 },
]);

/**
 * The wood above the valley - the ride, the charcoal hearth and the hanger.
 * A deer wood in a farming parish is caterpillars and birds and nothing that
 * would frighten a level-5 partner, which is the whole of what Pallet is for.
 */
export const PALLET_WOOD_WILDLIFE = wildlife(0.08, [
  { speciesId: 'caterpie', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'weedle', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'spearow', minLevel: 3, maxLevel: 4, weight: 1 },
]);

/**
 * Hay meadows and hedged closes: grazing, and what lives in a hedge bottom.
 * JIGGLYPUFF can hit from its first level now, and so can MACHOP (22 Dec 2026),
 * so both stand a level or two lower wherever a newcomer meets them: a level 5
 * partner beat a JIGGLYPUFF of 5 only one time in three.
 */
export const PALLET_MEADOW_WILDLIFE = wildlife(0.08, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'jigglypuff', minLevel: 2, maxLevel: 3, weight: 2 },
  { speciesId: 'nidoran-f', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'caterpie', minLevel: 3, maxLevel: 4, weight: 1 },
]);

/**
 * Osier beds and salt marsh - standing water all the way to the tide. It is
 * the Flood's own mix moved down the valley and thinned: a Poliwag takes a
 * Charmander to nil, so the marsh is the one southern place a Fire lead has to
 * read before it walks in.
 */
export const PALLET_MARSH_WILDLIFE = wildlife(0.08, [
  { speciesId: 'poliwag', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'venonat', minLevel: 3, maxLevel: 4, weight: 3 },
  { speciesId: 'psyduck', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'magikarp', minLevel: 4, maxLevel: 5, weight: 2 },
]);

/**
 * Under the quarry hill: the one table on this map that is not a field, a wood
 * or a water, and the reason to go into THE DELVE at all (`interiors.ts`).
 *
 * It is Kanto's own cave roster minus the part of it this map cannot hold.
 * **Geodude and Onix are deliberately out**, and both for the same measured
 * reason: 100 and 160 base Defence against a level-5 starter whose only move is
 * Tackle is 0-7% over sixty fights for all three starters
 * (`world/encounterMeasure.ts`). That is not a rare hard roll, it is a fight
 * that cannot be finished, and the only move left to a player who meets one is
 * to flee - which is the trap `PALLET_TALL_GRASS`'s own header was written
 * about. A rock-type cave belongs on a map whose starters are past level 7 with
 * a typed move in hand; this one is Zubat, Diglett and a Sandshrew. At
 * FireRed's own stat and damage formulas (22 Nov 2026) a level-5 Sandshrew's
 * Defence of 13 turned a fresh starter's Tackle into the same wall - 0-2% for
 * all three - so it stands at 3-4, and its worst roll is a Sandshrew at 4 on
 * 72% for every starter: a fight that can be lost, which is what the rock
 * types were not.
 *
 * The rate is lower than any grass table because a cave floor rolls on **every
 * step** (`MapInterior.floorRolls`), not only on tall grass: at 0.05, through
 * FireRed's breather after each fight (`world/encounterCooldown.ts`), that is a
 * fight every twenty-six steps or so and almost never two within five, as
 * FireRed's Mt. Moon has them. A cave here is dangerous by how often it stops
 * you, not by any single thing in it.
 */
export const PALLET_DELVE_WILDLIFE = wildlife(0.05, [
  { speciesId: 'zubat', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'diglett', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'sandshrew', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'zubat', minLevel: 6, maxLevel: 6, weight: 1 },
]);

/** The hard and the tide line: gulls, cats on the quay, and what the sea puts up. */
export const PALLET_SHORE_WILDLIFE = wildlife(0.08, [
  { speciesId: 'spearow', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'meowth', minLevel: 3, maxLevel: 4, weight: 3 },
  { speciesId: 'krabby', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'shellder', minLevel: 4, maxLevel: 5, weight: 1 },
]);

// -- Route 1 ----------------------------------------------------------------

/** The long meadows: Kanto's own roadside pair, and a level above is the rare roll. */
export const ROUTE_MEADOW_WILDLIFE = wildlife(0.09, [
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'jigglypuff', minLevel: 2, maxLevel: 3, weight: 2 },
  { speciesId: 'caterpie', minLevel: 4, maxLevel: 6, weight: 2 },
]);

/**
 * Roadside verge on the sunny side, which is where the heat is: a Vulpix has
 * an Ember from level one and it is 2x on a Grass starter, so it is one roll in
 * nine and the verge is still the hardest ground on the road for Bulbasaur.
 */
export const ROUTE_WEST_VERGE_WILDLIFE = wildlife(0.08, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'spearow', minLevel: 3, maxLevel: 4, weight: 3 },
  { speciesId: 'meowth', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'vulpix', minLevel: 4, maxLevel: 5, weight: 1 },
]);

/** Roadside verge along the ditch, which holds water all year. */
export const ROUTE_EAST_VERGE_WILDLIFE = wildlife(0.08, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'psyduck', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'poliwag', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'magikarp', minLevel: 4, maxLevel: 6, weight: 1 },
  { speciesId: 'squirtle', minLevel: 4, maxLevel: 6, weight: 1 },
]);

/**
 * The steading's fenced fields, north of the farmyard: warm corners, a fence to
 * sit on and whatever gets in under it. The short way south from the orchard
 * runs between them, and the tall grass inside is what a player pays to cut the
 * corner rather than walk round by the road.
 */
export const ROUTE_PADDOCK_WILDLIFE = wildlife(0.09, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'meowth', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'jigglypuff', minLevel: 2, maxLevel: 3, weight: 1 },
]);

/** The old stock pen off the road, gone to seed and holding what a pen holds. */
export const ROUTE_POUND_WILDLIFE = wildlife(0.1, [
  { speciesId: 'rattata', minLevel: 4, maxLevel: 5, weight: 4 },
  { speciesId: 'meowth', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'diglett', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'spearow', minLevel: 3, maxLevel: 4, weight: 1 },
]);

/**
 * The common between the two southern roads: gorse, rock and open sky, which is
 * the same bargain THE MEADOWS makes at the other end of the map and a
 * different set of birds making it.
 */
export const ROUTE_COMMON_WILDLIFE = wildlife(0.09, [
  { speciesId: 'spearow', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'pidgey', minLevel: 4, maxLevel: 5, weight: 3 },
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'jigglypuff', minLevel: 2, maxLevel: 3, weight: 2 },
  { speciesId: 'caterpie', minLevel: 3, maxLevel: 5, weight: 1 },
]);

/** Reed and standing water below the brook: the wet end of the route. */
export const ROUTE_WATER_MEADOW_WILDLIFE = wildlife(0.09, [
  { speciesId: 'psyduck', minLevel: 4, maxLevel: 5, weight: 3 },
  { speciesId: 'poliwag', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'magikarp', minLevel: 4, maxLevel: 6, weight: 2 },
  { speciesId: 'caterpie', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'squirtle', minLevel: 4, maxLevel: 5, weight: 1 },
]);

// -- Viridian Forest ---------------------------------------------------------
// The forest runs from level 6 at its edge to level 10 in its deep stand, and
// it is the one map that is mostly Bug - which is what Viridian Forest is.

export const FOREST_EDGE_WILDLIFE = wildlife(0.09, [
  { speciesId: 'caterpie', minLevel: 6, maxLevel: 7, weight: 4 },
  { speciesId: 'weedle', minLevel: 6, maxLevel: 8, weight: 3 },
  { speciesId: 'pidgey', minLevel: 6, maxLevel: 7, weight: 3 },
]);

export const FOREST_FIRE_TOWER_WILDLIFE = wildlife(0.1, [
  { speciesId: 'spearow', minLevel: 7, maxLevel: 8, weight: 3 },
  { speciesId: 'rattata', minLevel: 6, maxLevel: 8, weight: 2 },
  { speciesId: 'charmander', minLevel: 6, maxLevel: 8, weight: 2 },
  { speciesId: 'vulpix', minLevel: 6, maxLevel: 8, weight: 1 },
]);

/**
 * The cocoon ground. Metapod and Kakuna learn Harden and nothing else in
 * FireRed, so meeting one is a free catch rather than a fight - which is what
 * a cocoon is, and why they are here rather than nowhere.
 */
export const FOREST_BEETLE_HOLLOW_WILDLIFE = wildlife(0.11, [
  { speciesId: 'metapod', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'kakuna', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'venonat', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'butterfree', minLevel: 8, maxLevel: 9, weight: 2 },
  { speciesId: 'beedrill', minLevel: 8, maxLevel: 9, weight: 1 },
]);

export const FOREST_WATERSIDE_WILDLIFE = wildlife(0.1, [
  { speciesId: 'psyduck', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'poliwag', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'squirtle', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'magikarp', minLevel: 7, maxLevel: 10, weight: 1 },
]);

export const FOREST_TRAIL_WILDLIFE = wildlife(0.1, [
  { speciesId: 'pidgey', minLevel: 7, maxLevel: 9, weight: 4 },
  { speciesId: 'rattata', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'jigglypuff', minLevel: 7, maxLevel: 9, weight: 2 },
]);

export const FOREST_WARDEN_WILDLIFE = wildlife(0.1, [
  { speciesId: 'pikachu', minLevel: 9, maxLevel: 10, weight: 3 },
  { speciesId: 'caterpie', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'bulbasaur', minLevel: 8, maxLevel: 10, weight: 2 },
]);

export const FOREST_RISE_WILDLIFE = wildlife(0.1, [
  { speciesId: 'spearow', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'pidgey', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'pikachu', minLevel: 9, maxLevel: 10, weight: 1 },
]);

export const FOREST_DEEP_WILDLIFE = wildlife(0.12, [
  { speciesId: 'butterfree', minLevel: 9, maxLevel: 10, weight: 2 },
  { speciesId: 'beedrill', minLevel: 9, maxLevel: 10, weight: 2 },
  // A level under the rest since FireRed's own stat and damage formulas: at
  // 9-10 a Lv 8 Squirtle won 10% of the stand, under the forest's 12% floor.
  { speciesId: 'pikachu', minLevel: 8, maxLevel: 9, weight: 2 },
  { speciesId: 'venonat', minLevel: 9, maxLevel: 10, weight: 1 },
  { speciesId: 'oddish', minLevel: 9, maxLevel: 10, weight: 1 },
]);

export const FOREST_CLEARING_WILDLIFE = wildlife(0.08, [
  { speciesId: 'jigglypuff', minLevel: 8, maxLevel: 10, weight: 3 },
  { speciesId: 'clefairy', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'pidgey', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'pikachu', minLevel: 9, maxLevel: 9, weight: 1 },
]);

/**
 * THE COPPICE, behind the CUT door: wood that was cut once and grew back, so it
 * is the one place on this map that is mostly *growth* rather than bugs or
 * birds. Oddish and Bellsprout are here because a coppice is exactly where they
 * would be, and because they are two of the eight catchable species FireRed
 * lets read HM01 - the clearing a Cut opens is where the next Cut is standing.
 * They are still the minority of the table: AGENTS.md records that both take a
 * Squirtle to nil before it has a Water move, and this is a place a Water
 * starter has to come to on somebody else's legs.
 */
export const FOREST_COPPICE_WILDLIFE = wildlife(0.1, [
  { speciesId: 'caterpie', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'oddish', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'venonat', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'bellsprout', minLevel: 8, maxLevel: 10, weight: 1 },
  { speciesId: 'pikachu', minLevel: 9, maxLevel: 10, weight: 1 },
]);

/**
 * The east and south of the wood, added when the forest turned out to be four
 * times the size anybody had walked. Everything here obeys the two rules the
 * old tables set: it is mostly Bug, and nothing on this map goes over level 10
 * (`districtEncounters.test.ts` holds both). What changes place to place is
 * what the *ground* is - burnt earth, still water, fallen timber, worked rock -
 * because on a wood the table is most of what tells one screen from the next.
 */

/** Twenty years of scrub on burnt ground: birds, rats, and one thing with fire. */
export const FOREST_BURN_WILDLIFE = wildlife(0.1, [
  { speciesId: 'spearow', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'rattata', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'vulpix', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'growlithe', minLevel: 8, maxLevel: 9, weight: 1 },
]);

/** Still water under trees. */
export const FOREST_TARN_WILDLIFE = wildlife(0.1, [
  { speciesId: 'poliwag', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'psyduck', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'magikarp', minLevel: 7, maxLevel: 10, weight: 2 },
  { speciesId: 'venonat', minLevel: 8, maxLevel: 10, weight: 1 },
]);

/** The split oak. The one place on the map where the hornets are the table. */
export const FOREST_HORNET_WILDLIFE = wildlife(0.12, [
  { speciesId: 'weedle', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'kakuna', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'beedrill', minLevel: 9, maxLevel: 10, weight: 2 },
  { speciesId: 'venonat', minLevel: 8, maxLevel: 10, weight: 1 },
]);

/** Ten acres of fallen timber: what lives in rotten wood. */
export const FOREST_BLOWDOWN_WILDLIFE = wildlife(0.11, [
  { speciesId: 'caterpie', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'paras', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'metapod', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'venonat', minLevel: 8, maxLevel: 10, weight: 1 },
]);

/** A yard somebody keeps: the things that come to a camp. */
export const FOREST_KILN_WILDLIFE = wildlife(0.09, [
  { speciesId: 'rattata', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'meowth', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'vulpix', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'spearow', minLevel: 7, maxLevel: 9, weight: 1 },
]);

/** The crag the birds nest on. */
export const FOREST_ROOKERY_WILDLIFE = wildlife(0.1, [
  { speciesId: 'spearow', minLevel: 8, maxLevel: 10, weight: 4 },
  { speciesId: 'pidgey', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'zubat', minLevel: 8, maxLevel: 10, weight: 2 },
]);

/** Sawdust, cut ends and the things that live in a timber yard. */
export const FOREST_SAWPIT_WILDLIFE = wildlife(0.09, [
  { speciesId: 'caterpie', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'rattata', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'meowth', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'pikachu', minLevel: 9, maxLevel: 10, weight: 1 },
]);

/** The last clearing on the brook. */
export const FOREST_BROOK_FOOT_WILDLIFE = wildlife(0.1, [
  { speciesId: 'psyduck', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'poliwag', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'pidgey', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'caterpie', minLevel: 7, maxLevel: 9, weight: 2 },
]);

/** The wall, and the stony ground it was built out of. */
export const FOREST_STONE_ROW_WILDLIFE = wildlife(0.1, [
  { speciesId: 'rattata', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'spearow', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'sandshrew', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'geodude', minLevel: 8, maxLevel: 10, weight: 1 },
]);

/**
 * Worked rock. The one place in this forest that is not a wood at all, and the
 * only table on the map with Geodude as the common roll - which is also what
 * makes it the place a Fire starter brings somebody else to.
 */
export const FOREST_QUARRY_WILDLIFE = wildlife(0.1, [
  { speciesId: 'geodude', minLevel: 8, maxLevel: 10, weight: 3 },
  { speciesId: 'sandshrew', minLevel: 8, maxLevel: 10, weight: 3 },
  { speciesId: 'zubat', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'machop', minLevel: 8, maxLevel: 10, weight: 1 },
]);

/** A lane worn down between banks: out of the wind and out of the light. */
export const FOREST_HOLLOW_WILDLIFE = wildlife(0.1, [
  { speciesId: 'rattata', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'zubat', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'meowth', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'pikachu', minLevel: 9, maxLevel: 10, weight: 1 },
]);

/** Where the brook spreads out. */
export const FOREST_MERE_WILDLIFE = wildlife(0.1, [
  { speciesId: 'poliwag', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'psyduck', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'magikarp', minLevel: 7, maxLevel: 10, weight: 2 },
  { speciesId: 'oddish', minLevel: 8, maxLevel: 10, weight: 1 },
]);

/** A sand scarp riddled with burrows, and what dug them. */
export const FOREST_WARREN_WILDLIFE = wildlife(0.1, [
  { speciesId: 'sandshrew', minLevel: 8, maxLevel: 10, weight: 3 },
  { speciesId: 'rattata', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'diglett', minLevel: 7, maxLevel: 9, weight: 2 },
  { speciesId: 'meowth', minLevel: 7, maxLevel: 9, weight: 1 },
]);

/** The made road, and the verges either side of it. */
export const FOREST_SOUTH_ROAD_WILDLIFE = wildlife(0.09, [
  { speciesId: 'pidgey', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'rattata', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'jigglypuff', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'meowth', minLevel: 7, maxLevel: 9, weight: 1 },
]);

/** Big smooth trunks and nothing under them. */
export const FOREST_BEECH_WILDLIFE = wildlife(0.09, [
  { speciesId: 'caterpie', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'butterfree', minLevel: 9, maxLevel: 10, weight: 2 },
  { speciesId: 'oddish', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'clefairy', minLevel: 8, maxLevel: 10, weight: 1 },
]);

/**
 * The beeches after dark. The night's own rule gives the Caterpie's slot to an
 * Oddish, as it does in the allotments, and here that left an Oddish in five
 * rolls of eight beside a Butterfree that knows Confusion: a level-8 Squirtle
 * won 10% over the real engine, under the forest's floor. Venonat take the
 * caterpillars' slot instead - Crystal's other answer for a Caterpie by night,
 * as in the allotments - and the Squirtle is back on 26% (22% at FireRed's
 * own stat and damage formulas, 22 Nov 2026), the Oddish keeping the share
 * they have by day.
 */
export const FOREST_BEECH_NIGHT_WILDLIFE = wildlife(0.09, [
  { speciesId: 'venonat', minLevel: 7, maxLevel: 9, weight: 3 },
  { speciesId: 'butterfree', minLevel: 9, maxLevel: 10, weight: 2 },
  { speciesId: 'oddish', minLevel: 8, maxLevel: 10, weight: 2 },
  { speciesId: 'clefairy', minLevel: 8, maxLevel: 10, weight: 1 },
]);

// -- Floodplain Relay -------------------------------------------------------

/** The reeds: the first ground a new player walks, so at or under the partner. */
export const FLOODPLAIN_REED_WILDLIFE = wildlife(0.08, [
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 4, weight: 3 },
  { speciesId: 'magikarp', minLevel: 4, maxLevel: 6, weight: 2 },
  { speciesId: 'psyduck', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'poliwag', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'squirtle', minLevel: 4, maxLevel: 5, weight: 1 },
]);

/** Old Town: hearths, roofs, an empty market and what moved into them. */
export const FLOODPLAIN_TOWN_WILDLIFE = wildlife(0.08, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'meowth', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'grimer', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'charmander', minLevel: 4, maxLevel: 6, weight: 1 },
]);

/** The vault's ground, behind a boss: the hardest grass on the map. */
export const FLOODPLAIN_VAULT_WILDLIFE = wildlife(0.09, [
  // Pikachu reached level 5 here until its Static was real. Measured over the
  // engine, Static costs a level-5 starter 82% to 61% against a level-5 Pikachu
  // and 77% to 47% for Charmander, which took this table - on the map a fresh
  // save starts on - under the floor `districtEncounters.test.ts` holds the
  // starting maps to. Capping it at four is the composition answer rather than
  // a quieter ability.
  //
  // Then every Pikachu took FireRed's own learnset, which teaches Thunder Shock
  // at level 1, and a level-5 Squirtle won 43% here - under the floor again,
  // and a Water starter's lottery on the first map. A level-3 Pikachu, met
  // less often than the Rattata, puts the three starters on 55/73/54%
  // (Bulbasaur/Charmander/Squirtle; 52/67/52% at FireRed's own stat and
  // damage formulas, 22 Nov 2026): still the hardest grass on the map, and
  // still a Pikachu worth catching.
  { speciesId: 'pikachu', minLevel: 3, maxLevel: 3, weight: 2 },
  { speciesId: 'rattata', minLevel: 4, maxLevel: 5, weight: 3 },
  { speciesId: 'magnemite', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'spearow', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'butterfree', minLevel: 6, maxLevel: 6, weight: 1 },
]);

/**
 * THE SHOAL, across the SURF door: a sand bar standing in open river, so what
 * lives on it came up the water. Krabby is the shoal's own - it is the one
 * catchable species FireRed lets read both HM01 and HM03 - and the rest is what
 * the reeds have, a level or two up, because a place you can only reach on a
 * Pokemon's back is a place a player arrives at with one.
 */
/**
 * The ground the map grew into, east and south of the town. Five tables for
 * eight new places, because two places that are the same ground should hold the
 * same wildlife: the kilns and the point are both dry upland, and the saltings,
 * the hundred and the saltmarsh behind the wall are all grazing with the tide
 * in it. Every one is measured at the level a level-5 starter meets it
 * (`districtEncounters.test.ts`), because this is still the map a fresh save
 * deploys onto however far from the Landing the ground is.
 */

/** The kilns' heath and the point: the only dry upland east of the river. */
export const FLOODPLAIN_HEATH_WILDLIFE = wildlife(0.08, [
  { speciesId: 'spearow', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'geodude', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'meowth', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'sandshrew', minLevel: 3, maxLevel: 4, weight: 1 },
]);

/** Hollow Beck: a wooded cleft with running water in the bottom of it. */
export const FLOODPLAIN_BECK_WILDLIFE = wildlife(0.09, [
  { speciesId: 'caterpie', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'psyduck', minLevel: 3, maxLevel: 4, weight: 3 },
  { speciesId: 'zubat', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'poliwag', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'oddish', minLevel: 3, maxLevel: 4, weight: 1 },
]);

/** The cider yard: what an orchard gets when nobody picks it for a year. */
export const FLOODPLAIN_ORCHARD_WILDLIFE = wildlife(0.08, [
  { speciesId: 'caterpie', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'weedle', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'rattata', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'bellsprout', minLevel: 3, maxLevel: 4, weight: 1 },
]);

/** The levels and the withy beds: drained fen, and cut willow standing in it. */
export const FLOODPLAIN_FEN_WILDLIFE = wildlife(0.09, [
  { speciesId: 'venonat', minLevel: 3, maxLevel: 4, weight: 3 },
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'poliwag', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'paras', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'bellsprout', minLevel: 3, maxLevel: 4, weight: 1 },
]);

/** The saltings, the hundred and the saltmarsh: grazing with the tide in it. */
export const FLOODPLAIN_MARSH_WILDLIFE = wildlife(0.08, [
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 4, weight: 3 },
  { speciesId: 'psyduck', minLevel: 3, maxLevel: 4, weight: 3 },
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'poliwag', minLevel: 3, maxLevel: 4, weight: 2 },
  { speciesId: 'krabby', minLevel: 3, maxLevel: 4, weight: 1 },
]);

export const FLOODPLAIN_SHOAL_WILDLIFE = wildlife(0.09, [
  { speciesId: 'magikarp', minLevel: 4, maxLevel: 6, weight: 3 },
  { speciesId: 'poliwag', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'krabby', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'psyduck', minLevel: 4, maxLevel: 5, weight: 1 },
]);

// -- Viridian City ----------------------------------------------------------
// The crossroads, and its three roads are three of Kanto's own routes, so each
// holds what that route holds in FireRed: Route 2's roadside pair and the
// caterpillars that come down out of the Forest, Route 22's Mankey and
// Spearow, and Route 1's Pidgey and Rattata and nothing else. The town between
// them has no tall grass at all.

/** Route 2's grass beds, on the way up to the Forest gatehouse. */
export const VIRIDIAN_FOREST_ROAD_WILDLIFE = wildlife(0.09, [
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'caterpie', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'weedle', minLevel: 3, maxLevel: 5, weight: 2 },
]);

/** Route 22 round the pond, below the League gate. */
export const VIRIDIAN_LEAGUE_ROAD_WILDLIFE = wildlife(0.09, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 4 },
  { speciesId: 'spearow', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'mankey', minLevel: 3, maxLevel: 5, weight: 3 },
]);

/**
 * The fields at the west edge of Route 22, under the rock: the same road's
 * birds and Mankey, and the Nidoran that FireRed puts on it, which is a Poison
 * sting a starter can read off the ground before walking in.
 */
export const VIRIDIAN_BORDER_WILDLIFE = wildlife(0.09, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'spearow', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'nidoran-m', minLevel: 3, maxLevel: 5, weight: 2 },
  { speciesId: 'mankey', minLevel: 4, maxLevel: 5, weight: 2 },
]);

/** Route 1's terraces: Pidgey and Rattata, exactly as the road from Pallet has always had. */
export const VIRIDIAN_TERRACE_WILDLIFE = wildlife(0.09, [
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 5, weight: 5 },
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 5 },
]);

/**
 * The ranger's rough ground in the south-west corner, dug through by what lives
 * under the hut's garden: a Diglett is the one Ground type on the map, and the
 * one thing here a Water or Grass starter's first typed move is built for.
 */
export const VIRIDIAN_RANGER_WILDLIFE = wildlife(0.09, [
  { speciesId: 'rattata', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'pidgey', minLevel: 3, maxLevel: 5, weight: 3 },
  { speciesId: 'diglett', minLevel: 4, maxLevel: 5, weight: 2 },
  { speciesId: 'nidoran-m', minLevel: 3, maxLevel: 4, weight: 1 },
]);

// -- The Power Plant ----------------------------------------------------------

/**
 * A power station left to run down: FireRed's own Power Plant table
 * (`sPowerPlant_FireRed` in pret/pokefirered's `wild_encounters.json`) brought
 * from its 22-35 to the level band of the places beside it. FireRed's slots are
 * a third Voltorb, a third Magnemite, a quarter Pikachu, a tenth Magneton and a
 * twentieth Electabuzz; the Magneton is left out, because a Magneton below the
 * level Magnemite becomes one at is a thing this game never fields, and its
 * share goes to the two that make it up. Electabuzz stays as the rare roll: it
 * evolves from nothing in the 151, so it may stand at any level.
 *
 * It is a Water starter's hard ground and is meant to be - every Electric hit
 * is 2x on Squirtle and Bubble is resisted by Magnemite's Steel - measured at
 * 59% for a level-8 Squirtle against 93% and 94% for the other two (55, 87
 * and 95% at the Unity formulas this game used until 22 Nov 2026), which is
 * above the floor `districtEncounters.test.ts` holds the later maps to.
 */
export const POWER_PLANT_WILDLIFE = wildlife(0.1, [
  { speciesId: 'voltorb', minLevel: 7, maxLevel: 8, weight: 7 },
  { speciesId: 'magnemite', minLevel: 7, maxLevel: 8, weight: 5 },
  { speciesId: 'pikachu', minLevel: 7, maxLevel: 8, weight: 4 },
  { speciesId: 'electabuzz', minLevel: 8, maxLevel: 8, weight: 1 },
]);

/**
 * Ice: FireRed's Seafoam Islands and Four Island's Icefall Cave - Shellder and
 * Seel off the ice, the Zubat of its caves and the Psyduck and Slowpoke of its
 * pools, and Jynx, which FireRed keeps for Icefall Cave alone - brought down
 * from its 30s and 40s to a route's levels, as the Power Plant is. Dewgong is
 * the one of Seafoam's own left out: it becomes one at level 34, and nothing
 * is fielded below the level it evolves at. Measured over the real engine
 * with a level-8 starter of each kind (`tools/encounters/report.mts`): 67% to
 * 91% (Charmander the 67, its Ember resisted by the Water here, since this
 * game took FireRed's own stat and damage formulas on 22 Nov 2026; 74-90%
 * before), the vale's own band, because what is hard about the ice is getting
 * there and getting across it, never the fights.
 */
export const ICEFALL_WILDLIFE = wildlife(0.1, [
  { speciesId: 'shellder', minLevel: 7, maxLevel: 8, weight: 6 },
  { speciesId: 'seel', minLevel: 6, maxLevel: 6, weight: 5 },
  { speciesId: 'zubat', minLevel: 7, maxLevel: 8, weight: 4 },
  { speciesId: 'psyduck', minLevel: 7, maxLevel: 7, weight: 3 },
  { speciesId: 'slowpoke', minLevel: 7, maxLevel: 7, weight: 3 },
  { speciesId: 'jynx', minLevel: 6, maxLevel: 6, weight: 1 },
]);

/**
 * A volcano: FireRed and LeafGreen's Mt. Ember, on One Island - Ponyta, the
 * Spearow of its slopes and the Geodude and Machop of its crags, and Magmar,
 * which LeafGreen keeps for Mt. Ember alone - brought from their 30s and 40s
 * down to the vale's levels, a level above the summit, because Ember Isle is
 * the vale's worst ground. Rapidash, Fearow, Graveler and Machoke are the ones
 * of Mt. Ember's own left out: each becomes one at 25 or more, and nothing is
 * fielded below the level it evolves at; Magmar evolves from nothing in the
 * 151 and stands as the rare roll, as Electabuzz does in the Power Plant.
 *
 * Ponyta and Magmar live nowhere else in the game. Measured over the real
 * engine with a level-8 starter of each kind (`tools/encounters/report.mts`,
 * `volcanoHabitat.test.ts`): Bulbasaur 63%, Charmander 53% and Squirtle 79%
 * at FireRed's own stat and damage formulas (58/62/82% at the Unity ones)
 * - Ember on a Grass starter and Geodude and Machop on a Fire one, and the
 * Water starter's ground, as a volcano should be. Its Ponyta and Spearow (and
 * the night's Rattata) came down a level when foes stopped wasting turns (22 Dec
 * 2026), which is 71/53/87% by day.
 */
export const VOLCANO_WILDLIFE = wildlife(0.1, [
  { speciesId: 'ponyta', minLevel: 8, maxLevel: 9, weight: 8 },
  { speciesId: 'spearow', minLevel: 8, maxLevel: 9, weight: 5 },
  { speciesId: 'geodude', minLevel: 9, maxLevel: 11, weight: 5 },
  { speciesId: 'machop', minLevel: 7, maxLevel: 8, weight: 4 },
  { speciesId: 'magmar', minLevel: 10, maxLevel: 10, weight: 1 },
]);

/**
 * The volcano by night, slot for slot: Spearow give their slots to Rattata as
 * the night's own rule has them (`nightRaids.ts`), and Ponyta keep theirs.
 * Crystal gives a Ponyta's slot to a Poliwhirl by night, on Route 28 under Mt.
 * Silver; on a volcano with no water in it that is nonsense, and a Poliwhirl at
 * these levels is fifteen below the level a Poliwag becomes one.
 */
export const VOLCANO_NIGHT_WILDLIFE = wildlife(0.1, [
  { speciesId: 'ponyta', minLevel: 8, maxLevel: 9, weight: 8 },
  { speciesId: 'rattata', minLevel: 8, maxLevel: 9, weight: 5 },
  { speciesId: 'geodude', minLevel: 9, maxLevel: 11, weight: 5 },
  { speciesId: 'machop', minLevel: 7, maxLevel: 8, weight: 4 },
  { speciesId: 'magmar', minLevel: 10, maxLevel: 10, weight: 1 },
]);

/**
 * The Safari Zone, run as a warden's reserve: FireRed's own Safari Zone species
 * (the Nidoran, Exeggcute, Venonat, Paras and Rhyhorn of its grass, and
 * the Chansey, Kangaskhan, Scyther, Pinsir and Tauros it is famous for), brought
 * from its 22-33 down to a route's levels, as the Power Plant is. Nothing is
 * fielded below the level it evolves at, and the five FireRed keeps rare are
 * the rare rolls here: Pokemon a raid cannot meet anywhere else in the game.
 * Doduo is left out because by night its slot would go to a Golbat
 * (`nightRaids.ts`), fielded far below the level a Zubat becomes one at.
 *
 * The Nidoran, Exeggcute and Venonat stand a level lower than they did since
 * this game took FireRed's own stat and damage formulas (22 Nov 2026): at
 * 7-9 a level-8 Squirtle won 41% of the reserve, under the 45% a level-8
 * starter of each kind is held to, and a level lower it wins 54%.
 */
export const SAFARI_ZONE_WILDLIFE = wildlife(0.1, [
  { speciesId: 'nidoran-f', minLevel: 6, maxLevel: 8, weight: 7 },
  { speciesId: 'nidoran-m', minLevel: 6, maxLevel: 8, weight: 6 },
  { speciesId: 'exeggcute', minLevel: 6, maxLevel: 7, weight: 4 },
  { speciesId: 'venonat', minLevel: 6, maxLevel: 8, weight: 6 },
  { speciesId: 'paras', minLevel: 7, maxLevel: 8, weight: 6 },
  { speciesId: 'rhyhorn', minLevel: 8, maxLevel: 9, weight: 2 },
  { speciesId: 'chansey', minLevel: 8, maxLevel: 8, weight: 1 },
  { speciesId: 'kangaskhan', minLevel: 8, maxLevel: 8, weight: 1 },
  { speciesId: 'scyther', minLevel: 8, maxLevel: 8, weight: 1 },
  { speciesId: 'pinsir', minLevel: 8, maxLevel: 8, weight: 1 },
  { speciesId: 'tauros', minLevel: 8, maxLevel: 8, weight: 1 },
]);

/**
 * A storm-struck summit: FireRed's climb to the Indigo Plateau, Route 23's
 * Spearow and Mankey in the grass and Victory Road's Geodude, Machop and Onix
 * on the crags, brought from their 32-46 down to the vale's levels as the Power
 * Plant is. Nothing evolved is fielded, because every one of Route 23's and
 * Victory Road's second stages (Fearow, Primeape, Graveler, Machoke) evolves
 * above these levels; Onix evolves from nothing in the 151 and stands as the
 * rare roll. Ekans is left out because by night its slot would go to a
 * Raticate (`nightRaids.ts`) fielded far below the level a Rattata becomes one.
 *
 * It is the deepest ground in the vale and is fought in the rain (Stormcrown),
 * measured at FireRed's own stat and damage formulas (22 Nov 2026): a level-8
 * Bulbasaur wins 74%, Charmander 88% and Squirtle 77% in the clear; in the
 * rain Charmander falls to 47%, and by night, when Rattata take Spearow's
 * slots, to 37% (at the Unity formulas: 58/91/75%, then 57% and 43%) - the
 * storm is the place's price, and the Water starter's ground. Its Spearow and
 * Mankey stand at 8 and no higher since foes stopped wasting turns (22 Dec 2026).
 */
export const SUMMIT_WILDLIFE = wildlife(0.1, [
  { speciesId: 'spearow', minLevel: 8, maxLevel: 8, weight: 7 },
  { speciesId: 'mankey', minLevel: 8, maxLevel: 8, weight: 5 },
  { speciesId: 'geodude', minLevel: 8, maxLevel: 10, weight: 5 },
  { speciesId: 'machop', minLevel: 7, maxLevel: 8, weight: 4 },
  { speciesId: 'onix', minLevel: 10, maxLevel: 10, weight: 1 },
]);

// -- The Lost Garden -----------------------------------------------------------

/**
 * A station master's garden gone wild, behind the falls: the vale's grass
 * Pokemon, and the rarest of them. Tangela lives nowhere else in the game and
 * Exeggcute only in the Safari's reeds; FireRed keeps the one on Route 21 and
 * the other in the Safari Zone, at 17-28, brought here to a route's levels as
 * the Safari's are. And one encounter in a hundred and five is a wild
 * Bulbasaur, which no other table has. Oddish and Bellsprout are its commons, as they are on
 * FireRed's grassy routes, with the Paras and Venonat a garden's beds are
 * eaten by. Nothing here keeps daylight hours (`nightRaids.ts`), so the garden
 * is the same garden after dark.
 *
 * It is a Water starter's hard ground and is meant to be - Absorb and Vine
 * Whip are 2x on Squirtle and Bubble is resisted by every grass - so Oddish
 * and Bellsprout are held to a third of the table between them, and a
 * level-8 Squirtle wins 51% of what it meets against 79% and 100% for the
 * other two (`tools/encounters/report.mts`; `districtEncounters.test.ts` holds
 * the vale's places to 45%). FireRed's own stat and damage formulas (22 Nov
 * 2026) took that 49% to 41%, because at FireRed's scale an Oddish's Absorb
 * is 10-12 of a Lv 8 Squirtle's 25 HP, so the four commonest are a level
 * lower than they were. Paras, Tangela and Exeggcute came down again when foes
 * stopped wasting turns (22 Dec 2026): a Paras throws its Stun Spore once and
 * attacks after, and the garden is 82/100/57% (Bulbasaur/Charmander/Squirtle).
 */
export const LOST_GARDEN_WILDLIFE = wildlife(0.1, [
  { speciesId: 'oddish', minLevel: 6, maxLevel: 7, weight: 16 },
  { speciesId: 'bellsprout', minLevel: 6, maxLevel: 7, weight: 16 },
  { speciesId: 'paras', minLevel: 5, maxLevel: 7, weight: 28 },
  { speciesId: 'venonat', minLevel: 6, maxLevel: 8, weight: 24 },
  { speciesId: 'exeggcute', minLevel: 5, maxLevel: 5, weight: 12 },
  { speciesId: 'tangela', minLevel: 6, maxLevel: 7, weight: 8 },
  // The captain's call (13 Oct): a starter met in the wild, once in a hundred
  // of the garden's encounters - the one place in the game a Bulbasaur grows
  // wild, and the station master's garden is where it would.
  { speciesId: 'bulbasaur', minLevel: 6, maxLevel: 7, weight: 1 },
]);

/**
 * Haunted ground: FireRed's Pokemon Tower, whose upper floors are ninety parts
 * Gastly, nine Cubone and one Haunter, slot for slot as the game weighs them.
 * Brought from the tower's 13-19 down to the level of the vale's far places
 * (they stood at 10-13 until foes stopped wasting turns, 22 Dec 2026: a Gastly
 * no longer puts a sleeper to sleep, and a level-8 Squirtle fell from 59% to
 * 38%, where it is 78% now): nothing is
 * fielded below the level it evolves at, so the one Haunter in a hundred is a
 * Haunter at 25 - the thing the fell is feared for. Nobody walks it by day,
 * and no night swap touches a ghost, so it is the night's table as it stands.
 */
export const HAUNTED_WILDLIFE = wildlife(0.07, [
  { speciesId: 'gastly', minLevel: 7, maxLevel: 9, weight: 90 },
  { speciesId: 'cubone', minLevel: 9, maxLevel: 10, weight: 9 },
  { speciesId: 'haunter', minLevel: 25, maxLevel: 25, weight: 1 },
]);

/**
 * The Bunker under the Greystone power station, gone dark: the Rocket
 * Hideout's floors with nobody in them, where what lives on the current and
 * on what was left behind lives now. FireRed's Pokemon Mansion gives it its
 * Grimer and Koffing, its Growlithe and the rare Ditto of its basement, and
 * the Power Plant above it its Voltorb and Magnemite, brought to a route's
 * levels as the Power Plant is. Growlithe and Ditto were nowhere else a raid
 * goes (the endgame bug hunt, 12 Nov 2026). Ditto knows no move here -
 * Transform is one the engine leaves out - so it only stands there, a free
 * catch, as a cocoon is (`districtEncounters.test.ts`). Measured over the
 * real engine with a level-8 starter of each kind (`world/encounterMeasure.ts`,
 * 400 fights): Bulbasaur 86%, Charmander 90%, Squirtle 53% at FireRed's own
 * stat and damage formulas (83/91/70% at the Unity ones, until 22 Nov 2026),
 * and 86/90/58% since foes stopped wasting turns (22 Dec 2026), its Grimer and
 * Koffing a level or two down for it -
 * the Power Plant's own band (93%, 94%, 59%), the Mansion's Growlithe a Grass
 * starter's hard roll, on floors reached only behind the Card Key.
 */
export const HIDEOUT_WILDLIFE = wildlife(0.1, [
  { speciesId: 'grimer', minLevel: 6, maxLevel: 7, weight: 6 },
  { speciesId: 'koffing', minLevel: 6, maxLevel: 7, weight: 6 },
  { speciesId: 'voltorb', minLevel: 7, maxLevel: 8, weight: 4 },
  { speciesId: 'magnemite', minLevel: 7, maxLevel: 8, weight: 4 },
  { speciesId: 'growlithe', minLevel: 7, maxLevel: 8, weight: 3 },
  { speciesId: 'ditto', minLevel: 7, maxLevel: 8, weight: 1 },
]);

// -- THE COAST, behind Misty ---------------------------------------------------

/**
 * THE COAST, the quarter Misty's gym holds shut (`world/valeQuarters.ts`): the
 * drowned port and the smugglers' cove, every place of it in the rain. Its
 * threat is said on the notice at the jetty - rain all day, swimmers move
 * first - and its wildlife is that threat, a fight at a time: Horsea and
 * Goldeen swim at twice their Speed in the rain (Swift Swim), Tentacool
 * confuses with Supersonic, Poliwag puts you to sleep with Hypnosis, and
 * Staryu throws a Water Gun the rain lifts. FireRed's own sea routes and
 * Cerulean's water, brought to the level band the quarter is met at - a little
 * under Misty's 13-15, because her doors are what a team that reaches them has
 * already beaten. Poliwhirl is the rare roll, at 25 where a Poliwag becomes
 * one, because nothing is fielded below the level it evolves at: the thing the
 * reeds are feared for, as the Haunter is on the fell.
 *
 * It is a Fire starter's hard ground and is meant to be (the plan's "no
 * starter is good everywhere"): measured over the real engine in the rain, a
 * level-15 starter alone wins Bulbasaur 98%, Charmander 67% and Squirtle 78%
 * of what it meets at FireRed's own stat and damage formulas (92/52/74% at
 * the Unity ones, until 22 Nov 2026) (`coastHabitat.test.ts`, `districtEncounters.test.ts` holds a
 * gym's quarter at its leader's level). The team that beat Misty walks it.
 */
export const COAST_WILDLIFE = wildlife(0.1, [
  { speciesId: 'tentacool', minLevel: 11, maxLevel: 13, weight: 8 },
  { speciesId: 'horsea', minLevel: 11, maxLevel: 13, weight: 6 },
  { speciesId: 'goldeen', minLevel: 11, maxLevel: 13, weight: 6 },
  { speciesId: 'staryu', minLevel: 11, maxLevel: 12, weight: 4 },
  { speciesId: 'poliwag', minLevel: 11, maxLevel: 12, weight: 3 },
  { speciesId: 'poliwhirl', minLevel: 25, maxLevel: 25, weight: 1 },
]);

// -- THE MARSH, behind Koga ----------------------------------------------------

/**
 * THE MARSH, the quarter Koga's gym holds shut (`world/valeQuarters.ts`): the
 * Safari reserve and the wreck's cape. Its threat is said on the notice at
 * each of his doors - touch anything here and it poisons you back - and its
 * wildlife is that threat, a fight at a time: the Nidoran's Poison Point
 * poisons one touch in three, the Paras's Effect Spore can poison, paralyse or
 * put to sleep whatever touches it, the Venonat's Compound Eyes land its
 * Supersonic, Koga's own Koffing and Grimer drift in off the wreck's oil, and
 * the Tauros's Intimidate takes the edge off the first hit. FireRed's Safari
 * Zone, its Exeggcute and Rhyhorn too, and its Fuchsia neighbours, brought to
 * the band the quarter is met at - a little under Koga's 18-20, because his
 * doors are what a team that reaches them has already beaten - with the
 * Safari's famous Chansey, Kangaskhan, Scyther and Pinsir kept as its rare
 * rolls, as the reserve's own table keeps them, and a Nidorina at 16, where a
 * Nidoran becomes one.
 *
 * Measured over the real engine at Koga's lead's level, a starter alone
 * (`marshHabitat.test.ts`; `districtEncounters.test.ts` holds a gym's quarter
 * at its leader's level): Bulbasaur 84%, Charmander 93%, Squirtle 93% a fight,
 * at FireRed's own stat and damage formulas as at the Unity ones.
 * One fight is never the danger here; the poison carried out of each one into
 * the next is.
 */
export const MARSH_WILDLIFE = wildlife(0.1, [
  { speciesId: 'nidoran-f', minLevel: 15, maxLevel: 17, weight: 7 },
  { speciesId: 'nidoran-m', minLevel: 15, maxLevel: 17, weight: 6 },
  { speciesId: 'paras', minLevel: 15, maxLevel: 17, weight: 6 },
  { speciesId: 'venonat', minLevel: 15, maxLevel: 17, weight: 6 },
  { speciesId: 'koffing', minLevel: 15, maxLevel: 17, weight: 4 },
  { speciesId: 'grimer', minLevel: 15, maxLevel: 17, weight: 4 },
  { speciesId: 'exeggcute', minLevel: 15, maxLevel: 16, weight: 3 },
  { speciesId: 'tauros', minLevel: 16, maxLevel: 17, weight: 2 },
  { speciesId: 'rhyhorn', minLevel: 16, maxLevel: 17, weight: 2 },
  { speciesId: 'nidorina', minLevel: 16, maxLevel: 16, weight: 1 },
  { speciesId: 'chansey', minLevel: 17, maxLevel: 17, weight: 1 },
  { speciesId: 'scyther', minLevel: 17, maxLevel: 17, weight: 1 },
  { speciesId: 'pinsir', minLevel: 17, maxLevel: 17, weight: 1 },
  { speciesId: 'kangaskhan', minLevel: 17, maxLevel: 17, weight: 1 },
]);
