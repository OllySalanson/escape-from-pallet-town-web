/**
 * A move FireRed teaches, taught sooner, and never a stat. The captain's ruling
 * (2026-09-23) is that every base stat is FireRed's, so a deviation has nowhere
 * to put one: the type is what keeps a guessed number out, not a reviewer.
 */
export interface SpeciesDeviation {
  /** A move out of FireRed's own list for it, and the level this game teaches it at. */
  readonly sooner: Readonly<Record<string, number>>;
}

/**
 * Every place the shipped game and generation III canon disagree, in one list.
 *
 * The seventeen species that were here before the import took FireRed's own
 * learnsets too on the captain's ruling of 2026-10-11, and the list was empty
 * until 22 Dec 2026, when a new phone player's first catches could not hurt
 * anything: **every catch in the first hour can hit**. These three are met below
 * the level FireRed teaches their first attack at, so each is taught that same
 * attack from the start, as another of the games does:
 *
 * - **Cubone** carries its club from level 1 in Red and Blue.
 * - **Ekans** has Poison Sting from level 1 in Let's Go; its FireRed attack
 *   there is Wrap, which this engine cannot play.
 * - **Jigglypuff** has Pound from level 1 in Sword and Shield.
 *
 * It is the one place a disagreement may be written: `speciesImport.test.ts`
 * holds that this list is *exactly* the set of differences between what the
 * game fields and what the snapshot says, so a new one cannot be silent.
 */
export const SHIPPED_DEVIATIONS: Readonly<Record<string, SpeciesDeviation>> = {
  cubone: { sooner: { 'bone-club': 1 } },
  ekans: { sooner: { 'poison-sting': 1 } },
  jigglypuff: { sooner: { pound: 1 } },
};

/**
 * What the seventeen were taught before they took FireRed's own learnsets,
 * by move, so a save made then keeps every move its Pokemon already know. A save is wire format: a
 * Bulbasaur that learned Supersonic, or a Pikachu that knows Tackle, learned
 * them in a game that taught them, and deleting a known move on load is the
 * quiet loss playtest 21 found with machines (`save/machineMovePersistence`).
 * Nothing is *taught* from this table - a new Pokemon, and every level-up,
 * follows canon - it only lets `knowableMoves` resolve a stored name, the way
 * `RETIRED_ITEM_IDS` lets a save's old item ids load.
 */
export const RETIRED_LEARNSETS: Readonly<Record<string, readonly string[]>> = {
  bulbasaur: ['tackle', 'supersonic', 'growl', 'vine-whip', 'synthesis', 'solar-beam'],
  ivysaur: ['tackle', 'growl', 'vine-whip', 'poison-powder', 'sleep-powder', 'razor-leaf', 'synthesis', 'solar-beam'],
  venusaur: ['tackle', 'growl', 'vine-whip', 'poison-powder', 'sleep-powder', 'razor-leaf', 'synthesis', 'solar-beam'],
  charmander: ['scratch', 'growl', 'ember', 'metal-claw', 'smokescreen'],
  charmeleon: ['scratch', 'growl', 'ember', 'metal-claw', 'smokescreen', 'scary-face', 'flamethrower', 'slash'],
  charizard: ['scratch', 'growl', 'ember', 'heat-wave', 'metal-claw', 'smokescreen', 'scary-face', 'flamethrower', 'wing-attack', 'slash'],
  squirtle: ['tackle', 'tail-whip', 'growl', 'water-gun', 'bite', 'rain-dance'],
  wartortle: ['tackle', 'tail-whip', 'bubble', 'water-gun', 'bite', 'rain-dance', 'hydro-pump'],
  blastoise: ['tackle', 'tail-whip', 'bubble', 'water-gun', 'bite', 'rain-dance', 'hydro-pump'],
  butterfree: ['tackle', 'poison-powder', 'psybeam'],
  pidgey: ['tackle', 'quick-attack', 'agility'],
  pidgeotto: ['tackle', 'gust', 'quick-attack', 'wing-attack', 'feather-dance', 'agility'],
  pidgeot: ['tackle', 'gust', 'quick-attack', 'wing-attack', 'feather-dance', 'agility'],
  pikachu: ['tackle', 'growl', 'thunder-wave', 'double-team', 'agility'],
  raichu: ['tail-whip', 'quick-attack', 'thunder-shock', 'thunderbolt'],
  jigglypuff: ['tackle', 'growl', 'sing', 'double-slap', 'body-slam', 'double-edge'],
  wigglytuff: ['sing', 'double-slap'],
};
