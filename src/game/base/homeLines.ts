import { raidsDeployed, type RestoredGame } from '../save/SaveManager';
import { STARTER_SPECIES } from '../stash/Stash';
import { PokemonType } from '../pokemon/PokemonType';
import { KANTO_POKEDEX_SIZE, dueMilestone, nextMilestone, pokedexOwned } from '../hub/pokedex';
import { GIOVANNI, hardHunterForRaid, hunterRival, rivalForRaid, type OrdinaryRivalId } from '../world/hunters';
import { worldMapName, type WorldMapId } from '../worldMap';
import { teamCondition } from '../hub/recovery';
import type { RaidLogEnding } from '../run/raidLog';

/**
 * What the things in THE BOLTHOLE say, worked out from the save.
 *
 * A house is where a player goes between raids to look at what they have done,
 * so everything in it that can be faced reads something real off the save
 * rather than a line of furniture: the telly is the forecast of who hunts you
 * next (the same rotation the hunter is drawn from, `rivalForRaid`), the PC is
 * storage and counts the Pokédex, the calendar counts the days and the raids, and the bed dreams of where you
 * keep going back to. Nothing here is stored and nothing here is a reward -
 * the bed in particular does not heal, because healing is Joy's and is priced
 * in raid time (`hub/recovery.ts`), and a free bed at home would price the
 * Pokémon Center at nothing.
 *
 * Phaser-free, so the words are held by `homeLines.test.ts`.
 */

/** Who hunts the next raid this save goes on. */
export function nextRival(game: RestoredGame): OrdinaryRivalId {
  return rivalForRaid(raidsDeployed(game.raidProgress));
}

/**
 * KANTO TONIGHT's report on each rival, in their own voice where the games
 * give them one. Each is what the telly says while that rival is next.
 */
const TONIGHT: Readonly<Record<OrdinaryRivalId, string>> = {
  // One box: "KANTO TONIGHT: BLUE," was cut off on a page of its own (the harbour critic tour).
  blue: 'KANTO TONIGHT: OAK’s grandson BLUE says he is "never more than one step behind you, loser."',
  lorelei: 'KANTO TONIGHT: a cold snap over the vale. LORELEI of the ELITE FOUR says it will "freeze the next one who comes out."',
  bruno: 'KANTO TONIGHT: BRUNO of the ELITE FOUR has been training in the caves of the vale all week. "Hoo hah!" was all he would tell us.',
  agatha: 'KANTO TONIGHT: AGATHA of the ELITE FOUR says PROFESSOR OAK is "an old duff" and his new helper "a child." We think she means you.',
  lance: 'KANTO TONIGHT: something with wings was seen over the vale. LANCE of the ELITE FOUR would only say "dragons never miss."',
};

export function tellyLines(game: RestoredGame): readonly string[] {
  const rival = hunterRival(nextRival(game));
  // A raid alone is hunted by one to every district, and this rival keeps the
  // landing (`hunterPack.ts`): "the one on your trail" promised a single hunter.
  // "There is one in every district" read as a LORELEI in every district, to a
  // player who had never heard the word (the harbour critic tour).
  const lines = [TONIGHT[rival.id], `Next raid, ${rival.name} hunts the spot you land in, and every other part of the vale has a hunter of its own.`];
  // From the sixth raid GIOVANNI keeps a district beside the landing, and the
  // telly is the first place a player hears it (`hardHunterForRaid`).
  return hardHunterForRaid(raidsDeployed(game.raidProgress)) ? [...lines, GIOVANNI_TONIGHT] : lines;
}

/** What the telly says while GIOVANNI, the one hard hunter, is out (`hunters.ts`). */
export const GIOVANNI_TONIGHT =
  `BREAKING: TEAM ROCKET's boss ${GIOVANNI.name} is in the vale, a district from wherever you land. Viewers are warned: he does not go easy.`;

/** The raids this save has gone on, map by map, read off the save's own record. */
function record(game: RestoredGame): {
  readonly raids: number;
  readonly home: number;
  readonly lost: number;
  readonly favourite: { readonly mapId: string; readonly raids: number } | null;
  readonly places: number;
} {
  const entries = Object.entries(game.raidProgress.raidRecord ?? {});
  const raids = raidsDeployed(game.raidProgress);
  const home = entries.reduce((total, [, each]) => total + each.extracted, 0);
  // Every raid that did not come home was lost, an abandoned one too: closing
  // the tab mid-raid costs the pack (`run/raidInFlight.ts`) but is never
  // written to the record as a wipe, so counting `wiped` alone left it out.
  const lost = raids - home;
  const best = entries
    .filter(([, each]) => each.deployed > 0)
    .sort((a, b) => b[1].deployed - a[1].deployed || a[0].localeCompare(b[0]))[0];
  const places = entries.filter(([, each]) => each.deployed > 0).length;
  return { raids, home, lost, favourite: best ? { mapId: best[0], raids: best[1].deployed } : null, places };
}

const times = (count: number): string =>
  count === 1 ? 'once' : count === 2 ? 'twice' : `${count} times`;

/**
 * The Pokédex as MY PC counts it, short enough for the title bar of the
 * storage screen: the kinds Oak counts (`hub/pokedex.ts`), and what he has for
 * it. Nothing else in the game says the count, so without this a player never
 * heard there was a Pokédex until the tenth kind.
 */
export function pokedexNote(game: RestoredGame): string {
  const owned = pokedexOwned(game.raidProgress.pokedexOwned, game.stash).length;
  if (owned >= KANTO_POKEDEX_SIZE) {
    return `Pokédex complete · ${KANTO_POKEDEX_SIZE}`;
  }
  const counted = `Pokédex ${owned}`;
  if (dueMilestone(owned, game.raidProgress.pokedexRewards)) {
    return `${counted} · Oak has a reward`;
  }
  const next = nextMilestone(owned);
  return next ? `${counted} · reward at ${next.kinds}` : counted;
}

/** The day the calendar is open on: one a raid, and today is the next. */
export function calendarDay(game: RestoredGame): number {
  return raidsDeployed(game.raidProgress) + 1;
}

export function calendarLines(game: RestoredGame): readonly string[] {
  const log = record(game);
  if (log.raids === 0) {
    return [`DAY 1. A calendar, pinned by the stairs. Nothing crossed off yet.`];
  }
  return [
    // What it shows, not the rule it keeps ("Every raid is a day on this
    // calendar", the harbour re-critic), and the last square said as what happened.
    `DAY ${calendarDay(game)}. ${log.raids} ${log.raids === 1 ? 'day' : 'days'} crossed off, one for each raid.`,
    ticks(log.home, log.raids),
    ...lastSquare(game),
    // The raid log the PC used to read, before the PC became storage: where
    // the player keeps going back to is written in the margin - once there is
    // more than one place to choose between. With one map it only said the
    // total again (the harbour critic tour, 26 Nov 2026).
    ...(log.favourite && log.places > 1
      ? [`In the margin: ${worldMapName(log.favourite.mapId as WorldMapId).toUpperCase()}, ${times(log.favourite.raids)}.`]
      : []),
  ];
}

/** Yesterday's square, from the raid log: what came home, or what ended it. */
function lastSquare(game: RestoredGame): readonly string[] {
  const last = game.raidProgress.raidLog?.at(-1);
  if (!last) return [];
  if (last.ending !== 'out') {
    return [`Yesterday's square: ${LOST_SQUARE[last.ending]}`];
  }
  // `home` is the team that got back as well as every find, so a catch is one that did not go.
  const went = new Set(last.took.pokemon.map((each) => each.id));
  const caught = last.home.pokemon.filter((each) => !went.has(each.id)).length;
  // And what came home packed is no find: three Potions taken out and brought
  // back read as "3 finds" (the harbour re-critic).
  const found = Object.entries(last.home.items).reduce(
    (total, [id, count]) => total + Math.max(0, count - (last.took.items[id] ?? 0)),
    0,
  );
  const said = [
    ...(found > 0 ? [`${found} ${found === 1 ? 'find' : 'finds'}`] : []),
    ...(caught > 0 ? [`${caught} ${caught === 1 ? 'catch' : 'catches'}`] : []),
  ];
  return [`Yesterday's square: a tick, ${said.length === 0 ? 'and empty hands' : `with ${said.join(' and ')}`}.`];
}

const LOST_SQUARE: Readonly<Record<Exclude<RaidLogEnding, 'out'>, string>> = {
  clock: 'a cross. The clock ran out.',
  fainted: 'a cross. Everybody fainted.',
  'walked-away': 'a cross. You walked away from it.',
};

/** How many of the crossed-off days are ticked, said as a sentence rather than as a count. */
function ticks(home: number, raids: number): string {
  if (raids === 1) return home === 1 ? 'It has a tick for coming home.' : 'It has no tick for coming home.';
  if (home === 0) return 'None of them has a tick for coming home.';
  if (home === raids) return 'Every one of them has a tick for coming home.';
  return `${home} of them ${home === 1 ? 'has' : 'have'} a tick for coming home.`;
}

/** What is dreamed in it: who comes after the player there, or the jump, for somebody with nowhere yet to dream of. */
export function dreamtHunter(game: RestoredGame): OrdinaryRivalId | null {
  return record(game).favourite ? nextRival(game) : null;
}

/** The end of every dream, in the words the bed shows it by (`base/bedtimeView.ts`). */
export const WAKING_WORDS = 'wake up.';

/** Lying down in your own bed: a dream, and waking up. Never a heal. */
export function bedLines(game: RestoredGame): readonly string[] {
  const log = record(game);
  const rival = hunterRival(nextRival(game));
  const dream = log.favourite
    // Said who she is: a newcomer had met the name only on the telly downstairs (the harbour re-critic).
    ? `You dream of ${worldMapName(log.favourite.mapId as WorldMapId).toUpperCase()}. ${rival.name}, the next hunter after you, is one step behind... and you wake up.`
    : `You dream of the jump. OAK's voice: "Come home with the pack on your back." And you wake up.`;
  // The last line reads the team: it sent a fully healed team to NURSE JOY
  // (the harbour critic tour, 26 Nov 2026).
  const partner = game.stash.partner()?.pokemon.name;
  const hurt = teamCondition(game.stash);
  return [
    'You lie down. Nobody hunts you here.',
    dream,
    // Said whose and what, and who mends it: "still need NURSE JOY for that"
    // pointed at nothing (the harbour re-critic).
    hurt !== null
      ? `You feel rested, but ${hurt}. NURSE JOY can see to that.`
      : partner
        ? `You feel rested. So does ${partner.toUpperCase()}.`
        : 'You feel rested.',
  ];
}

/**
 * The upstairs rug is the colour of the player's partner: red for a Charmander
 * save, blue for a Squirtle, and FireRed's own green for a Bulbasaur - or for a
 * save that has none.
 */
export type RugColour = 'green' | 'red' | 'blue';

export function partnerRug(game: RestoredGame): RugColour {
  const starter = STARTER_SPECIES.find((species) => species.id === game.starterSpeciesId);
  switch (starter?.primaryType) {
    case PokemonType.Fire:
      return 'red';
    case PokemonType.Water:
      return 'blue';
    default:
      return 'green';
  }
}
