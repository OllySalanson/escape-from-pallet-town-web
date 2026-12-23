import { Pokemon } from '../pokemon';
import { MAX_LEVEL } from '../pokemon/Pokemon';
import { EVOLUTIONS } from '../pokemon/evolution';
import { Move } from '../pokemon/Move';
import { moveByIdentifier } from '../pokemon/moveCatalogue';
import { getSpeciesById } from '../pokemon/species';
import type { PokemonBase } from '../pokemon/PokemonBase';
import type { TrainerBattle } from '../pokemon/battle/battleEngine';
import {
  DIRECTION_DELTAS,
  linkKey,
  type Direction,
  type GridBounds,
  type GridPosition,
} from '../movement/gridMovement';
import type { ActiveRunSession } from '../run/RunSession';
import type { RunResult } from '../run/RunManager';
import type { HunterTuning } from '../run/runGeneration';
import type { WorldMapId } from '../worldMap';
import { FIRST_HUNTER_RIVAL, hunterRival, isHardHunter, type HunterRivalId } from './hunters';

export const HUNTER_ID = 'rival-hunter';
export const HUNTER_SPAWN_MS = 60_000;
export const HUNTER_ENRAGED_STEPS_PER_PLAYER_STEP = 2;
/**
 * How far a successful escape throws the hunter back, in walkable tiles.
 *
 * Distance alone is not an escape: the hunter takes one tile per player step, so a
 * pushback only buys room while the player runs in a straight line, and an enraged
 * hunter (two tiles per player step) eats it in exactly this many steps. The gap is
 * what the player has to work with once HUNTER_SEARCH_MS runs out, not the escape.
 */
export const HUNTER_BREAKAWAY_DISTANCE = 6;
/**
 * How long a hunter that lost the trail holds position and cannot engage.
 *
 * Measured in raid time rather than player steps so standing still burns it too:
 * an escape buys a window to reposition or extract, never a safe place to idle.
 *
 * The length is not a feel: it is the walk it has to cover. An escape is bought
 * because the player cannot win the fight, so the least it can promise is the
 * walk to a way out. A tile costs about 0.23s of clock at the rate measured in
 * a headless browser, and the furthest any tile of any map sits from its
 * nearest extraction point is 82 (the Floodplain's fen, since that map grew to
 * 128 tiles square) - nineteen seconds of walking, which the old fifteen did
 * not cover. `hunterFlee.test.ts` recomputes that walk from the maps
 * themselves, so redrawing one that strands a corner fails there rather than in
 * a playtest.
 *
 * Twenty is the ceiling as well as the answer, and that is the point: what a
 * rung of the hunter ladder can spare after an escape has been paid for is
 * sixty seconds less the forty an escape costs, and `raidClock.test.ts` holds
 * the window to it. So a map cannot buy coverage by making the window longer -
 * a vast one buys it by having more doors, which is why the Floodplain has
 * twenty and the small maps have three apiece.
 */
export const HUNTER_SEARCH_MS = 20_000;
/**
 * How much raid clock a player may stand still for before the hunter takes a
 * step anyway.
 *
 * The hunter is step-locked: it takes its step when the player takes theirs,
 * which is what lets a player who keeps walking keep their lead. But a hunter
 * that moved *only* then made standing still a perfect defence - playtest 33
 * left one five tiles away for 231 seconds of clock and it never moved, so
 * any timed exit could be waited out in plain sight of it. The captain,
 * 2026-10-11: step-locked, but it also takes a step every few seconds the
 * player stands still.
 *
 * Six seconds, and both halves of that are measured. It has to let a player
 * stop to read: the 178 signs and people on the shipped maps say a median of
 * 145 characters and three in four say 185 or fewer, which the dialogue box
 * types at 40 a second - 3.6 and 4.6 seconds, plus the press that closes it.
 * So a pause to read one is never charged a step, and only the longest cost
 * one - which, from the five steps the hunter arrives at, is never a catch.
 * And it must never be a hiding place: from that same arrival distance a
 * player who stands still is caught in 24 seconds, and waiting out the longest
 * timed exit (90 seconds, Viridian's) beside it would need a hunter sixteen
 * steps off. Standing still only ever slows it down.
 *
 * Counted on the raid clock rather than in real time, and only while the
 * player is not mid-step: a step is the hunter's step already, so finishing
 * one starts the count again. Time the clock does not charge - the briefing, a
 * cutscene, a battle, the bag - is not standing still, and time it does charge
 * is, an open dialogue box included, because a box held open is otherwise the
 * one way left to stand still for free.
 */
export const HUNTER_IDLE_STEP_MS = 6_000;
export const DEFAULT_HUNTER_TUNING: HunterTuning = {
  spawnDelayMs: HUNTER_SPAWN_MS,
  aggressionStepsPerPlayerStep: 1,
  teamTierOffset: 0,
  rivalId: FIRST_HUNTER_RIVAL,
};

/** A move of the catalogue, freshly learned. */
const requiredMove = (identifier: string): Move => {
  const base = moveByIdentifier(identifier);
  if (!base) {
    throw new Error(`no move called '${identifier}'`);
  }
  return new Move(base);
};

const species = (id: string): PokemonBase => {
  const found = getSpeciesById(id);
  if (!found) {
    throw new Error(`${id} is not one of the 151`);
  }
  return found;
};

/**
 * **The hunter brings one Pokemon for each of yours, and it is easy to beat.**
 *
 * The captain, 2026-09-23: "when you've just got one Pokemon the Hunter should
 * also have one Pokemon ... it should be pretty easy to beat because the NPCs
 * in Escape from Tarkov are pretty easy to beat ... it's the other players
 * that are fairly difficult ... later down the line in single player mode I'll
 * introduce one who's harder to beat and keep everyone else easy."
 *
 * So the ladder is a mirror. The hunter fields as many Pokemon as the player
 * can fight with at the moment it catches them, and pairs them off
 * strongest first: its first against your strongest, its second against your
 * next, and so on, each a rung's `levelOffset` below the one it is paired
 * with. A lone starter meets one Pokemon; a veteran with two weak escorts
 * meets one strong Pokemon and two weak ones, never three strong ones.
 *
 * From 29 Oct to 22 Nov it paired in the party's own order, so that a strong
 * Pokemon in reserve (the explorer run's Lv 99 Charizard behind a Lv 50
 * Blastoise) did not set the hunter's lead. That made the order a way round
 * the hunter: a veteran led with a Lv 4 Drowzee, met a Lv 2 lead and switched
 * the Lv 20 Ivysaur in (the 20 Nov playtest), and the captain's answer was to
 * scale to the strongest. Every party measured below is listed highest
 * first, so the table did not move.
 *
 * The ladder it replaced grew the team instead - one Pokemon, then two, three
 * and four as the clock ran - and read only the strongest Pokemon deployed, so
 * a lone Lv 5 starter met a Lv 6 Pidgey and won it 1-14% of the time with no
 * Potions, and a lone veteran met four. Both measured below, both gone.
 *
 * Three measured choices, over the real engine on the FireRed base stats
 * (`npx vite-node tools/hunter/measure.mts`, 150 fights a cell, no items, the
 * player throwing its best move each turn, every rival on its own; early
 * parties of one starter at Lv 5-13, each starter's second stage at 16, a
 * starter with an escort, a trio at Lv 8-10 and a Lv 18 veteran with five
 * Lv 10 escorts, and late ones - a Lv 20-25 team of four before and after it
 * evolves, six evolved at Lv 20, and a Lv 36 Charizard with two at 30):
 *
 * - **The lead answers nobody's type.** A one-Pokemon hunter is one type
 *   against one starter, and a lead that resists one starter's own type or
 *   hits it hard is a starter lottery: a Pidgey a level under a Lv 10
 *   Bulbasaur wins every time, and against the Charmander and the Squirtle
 *   almost never. Each rival leads with their own Pokemon (`hunters.ts` says
 *   which and why), chosen from the ones that measure fair to all three. The
 *   escorts behind it are the rival's own and typed like them (the captain,
 *   22 Nov 2026), because they never meet a lone starter: only a party of
 *   two or more, which already has a second Pokemon to answer a type with.
 * - **The team evolves with its level** (`hunterSpeciesAt`), the captain's
 *   answer to playtest 33: a team that stayed first stages fielded a Rattata
 *   at 39 against a Charizard, so every evolved party beat even the enraged
 *   hunter 99-100% and the enrage stopped being one by mid-game.
 * - **Every rung sits below you.** Measured at each offset, all five rivals
 *   together, re-measured when the four after Blue became the Elite Four (22
 *   Nov 2026; the table for the gym leaders they replaced, already with their
 *   own escorts, in brackets; the early parties include a Lv 4 Drowzee
 *   leading a Lv 20 Ivysaur):
 *
 * | rung            | offset | early parties: wins (mean / worst), HP left | late parties: wins, HP left        |
 * | --------------- | ------ | ------------------------------------------- | ---------------------------------- |
 * | 1: 0-120s       | -4     | 100% / 99%, 88% (100% / 98%, 83%)           | 95% / 38%, 77% (94% / 46%, 76%)    |
 * | 2: 120-180s     | -3     | 100% / 83%, 83% (100% / 96%, 79%)           | 92% / 53%, 71% (95% / 70%, 72%)    |
 * | 3: 180-240s     | -2     | 99% / 87%, 75% (99% / 82%, 71%)             | 88% / 35%, 63% (92% / 45%, 66%)    |
 * | 4: 240s-end     | -1     | 96% / 58%, 68% (95% / 63%, 64%)             | 87% / 29%, 60% (91% / 40%, 62%)    |
 * | at your level   | 0      | 84% / 15%, 58% (80% / 1%, 55%)              | 79% / 5%, 51% (84% / 19%, 55%)     |
 * | enraged         | +3     | 47% / 0%, 43% (45% / 0%, 46%)               | 61% / 1%, 37% (63% / 0%, 43%)      |
 *
 * Typed escorts move only the late parties, and only where a type now lands:
 * a Lv 25 Charmander with three Normal and Flying birds is the worst late
 * cell, because Fighting and Rock answer the birds - AGATHA's Golbat-led team
 * on rung 4 (29%) and BRUNO's (39%), whose Hitmonchan second (45% for a
 * Squirtle with a Rattata) and Rock seconds (1%) were refused for it - and
 * LANCE's Aerodactyl is last for the same reason (3% as his second). The
 * enrage against late teams is harder, which is what the enrage is for.
 *
 * The means held. FireRed's scale spreads the species apart where the old one
 * squeezed them together, so the worst cells are the pairings that FireRed
 * itself makes hard: a FireRed Squirtle at 8-13, which fights with Tackle and
 * a 20-power Bubble until Water Gun at 13 and is slower than nearly every lead
 * (a lone Lv 10 one wins rung 4 against Blue's Eevee 65%), and a team of four
 * strong first stages against the late leads that evolve, Golbat and Arbok.
 * When the team first evolved with its level the late ladder got its
 * teeth back, which is what evolving was for: a team of four evolved at 20-25
 * beat the enrage 51-96% depending on who was hunting, where it had been 99%.
 * The enrage is the one thing a beaten hunter comes back for
 * (`hunterAtEnrage`).
 *
 * The clock still closes the gap, so staying late still costs, but no
 * ordinary rung is a wall, and `hunter.test.ts` holds every rival's rung 4 to
 * a floor against every lone starter. The three Potions a fresh save deploys
 * with lift rung 4's worst early cell to 81% and its mean to 99%. Level 2 is
 * the floor, which is what a Lv 5 starter meets on rung 1.
 *
 * **The one exception is GIOVANNI**, the hard hunter (`hunters.ts`), who
 * fights on `HARD_HUNTER_TIERS` below rather than this ladder. He is the only
 * hunter allowed at or above the party, and he is not a reason to raise any
 * of these: the five stay easy (the captain, 28 Nov 2026).
 */
export const HUNTER_TIERS = [
  { startsAtMs: 0, levelOffset: -4 },
  { startsAtMs: 120_000, levelOffset: -3 },
  { startsAtMs: 180_000, levelOffset: -2 },
  { startsAtMs: 240_000, levelOffset: -1 },
] as const;

/**
 * **GIOVANNI's ladder: a level above you, and two above you late.** The one
 * hunter worth fearing (the raid critic, 26 Nov 2026; the captain's yes, 28
 * Nov 2026), and still a fight a careful player can win or walk away from.
 * Measured on the parties the ladder above is (`npx vite-node
 * tools/hunter/measure.mts -- --rival=giovanni`, 150 fights a cell; the
 * three Potions a fresh save deploys with in brackets):
 *
 * | rung          | offset | early parties: wins (mean / worst), HP left | late parties: wins, HP left        |
 * | ------------- | ------ | ------------------------------------------- | ---------------------------------- |
 * | 1-2: 0-180s   | +1     | 76% / 17%, 49% (96% / 87%, 61%)             | 88% / 55%, 64% (88% / 55%, 64%)    |
 * | 3-4: 180s-end | +2     | 61% / 1%, 42% (88% / 47%, 54%)              | 85% / 45%, 60% (85% / 45%, 60%)    |
 * | enraged       | +3     | 52% / 1%, 43% (78% / 13%, 52%)              | 66% / 1%, 53% (66% / 1%, 53%)      |
 *
 * Against the ordinary ladder's 96-100% that is a fight a player can lose,
 * and the worst cells are FireRed's weak Squirtle at 8-10 again, which a
 * Meowth outspeeds. At your own level (offset 0) was 81% early and 94% late,
 * which is the ordinary ladder's unshipped "at your level" row and too close
 * to its rung 4 to be feared, and +3 is the enrage's own number. Careful is the word
 * that matters: Potions take the early fight from three in four to nearly
 * every one, the escape from a hunter never fails (`RunManager.registerHunterFlee`),
 * and the chip names him from `HARD_HUNTER_WARN_STEPS` off before he has seen
 * you, so a player who reads it can go round his patch.
 */
export const HARD_HUNTER_TIERS = [
  { startsAtMs: 0, levelOffset: 1 },
  { startsAtMs: 120_000, levelOffset: 1 },
  { startsAtMs: 180_000, levelOffset: 2 },
  { startsAtMs: 240_000, levelOffset: 2 },
] as const;

/** The ladder a hunter fights on: GIOVANNI's own, or everybody else's. */
export const hunterTiersFor = (rivalId: HunterRivalId): readonly { readonly startsAtMs: number; readonly levelOffset: number }[] =>
  isHardHunter(rivalId) ? HARD_HUNTER_TIERS : HUNTER_TIERS;

/**
 * The level a hunter's Pokemon takes an evolution that FireRed does not give
 * a level - a stone - at: the lowest level at which any FireRed trainer
 * fields the evolved form (pret/pokefirered `src/data/trainer_parties.h` at
 * 037335f: the first Cloyster is a Lv 28 one, the first Poliwrath Lv 49). A
 * trainer's team is the game's own answer to "when does somebody who could
 * have used the stone have used it", so it is the number taken rather than one
 * chosen. A stone evolution with no row is never taken: Blue's Eevee is the
 * one, because no FireRed trainer fields an Eeveelution. A trade evolution
 * is never taken either - a hunter trades with nobody - so Agatha's Haunter
 * and Bruno's Graveler stay as they are. `hunter.test.ts` holds the table
 * to exactly the stone evolutions a hunter line has.
 */
export const HUNTER_STONE_EVOLUTION_LEVELS: Readonly<Record<string, number>> = {
  cloyster: 28,
  poliwrath: 49,
  nidoking: 39,
  nidoqueen: 39,
};

/**
 * The species a hunter's Pokemon is at a level: its line, taken as far as
 * that level reaches - Rattata 19 and Raticate 20, Pidgeotto 18 and Pidgeot
 * 36, Cloyster 28 by the table above. Playtest 33 met a Rattata at 39 against
 * a Charizard: a team that never evolved fell further behind every evolved
 * party the higher it was levelled, so that every evolved party measured beat
 * even the enraged hunter, and the clock stopped being a threat by mid-game.
 */
export function hunterSpeciesAt(firstStage: PokemonBase, level: number): PokemonBase {
  let current = firstStage;
  for (;;) {
    const next = EVOLUTIONS.find(
      (rule) =>
        rule.from === current.id &&
        (rule.trigger.kind === 'level'
          ? level >= rule.trigger.level
          : level >= (HUNTER_STONE_EVOLUTION_LEVELS[rule.to] ?? Number.POSITIVE_INFINITY)),
    );
    if (!next) {
      return current;
    }
    current = species(next.to);
  }
}

/** Whether two first stages are the same line, so a rival's signature is not fielded twice. */
const sameLine = (a: PokemonBase, b: PokemonBase): boolean =>
  a.id === b.id || EVOLUTIONS.some((rule) => (rule.from === a.id && rule.to === b.id) || (rule.from === b.id && rule.to === a.id));

/**
 * A rival's team before levels: their signature, then their own escorts
 * (`HunterRival.escorts`), skipping the signature's own line should one of
 * them ever be it (none is today). With an `ace`, the ace leads and the
 * signature follows it: BLUE's best team (`createHunterTrainer`).
 */
export function hunterLineupFor(rivalId: HunterRivalId, ace?: string): readonly PokemonBase[] {
  const rival = hunterRival(rivalId);
  const signature = species(rival.signature);
  const lineup = [signature, ...rival.escorts.map(species).filter((escort) => !sameLine(escort, signature))];
  if (ace === undefined) {
    return lineup;
  }
  const lead = species(ace);
  return [lead, ...lineup.filter((member) => !sameLine(member, lead))];
}

/** The lowest level the hunter fields, which is what a Lv 5 starter meets on rung 1. */
export const HUNTER_MINIMUM_LEVEL = 2;
/**
 * A party whose strongest stands no higher than this is a newcomer's, and an
 * ordinary rival never comes closer under it than two levels, however late it is.
 * Foes stopped wasting turns (22 Dec 2026), and a lone Lv 5 Bulbasaur throwing
 * only Tackle fell from 88% to 71% against BLUE's last rung: foes get smarter,
 * never harder (`docs/screens/no-wasted-turns/`).
 */
export const NEWCOMER_PARTY_LEVEL = 8;

/**
 * What the hunter pairs with when it has nobody to read - a party that cannot
 * fight, which a live raid never hands it. A fresh starter's level.
 */
const UNKNOWN_OPPONENT_LEVEL = 5;

/**
 * What lands when the clock runs out, and the one rung that is not easy on
 * purpose: the enrage is the raid telling you it is over, and a reprieve would
 * be no reason to leave. Three levels *above* each of yours is won 48% of the
 * time by the early parties above and 72% by the late ones, with under half
 * the party's health left - and it is what a beaten hunter returns for.
 */
const HUNTER_ENRAGED_TIER = { levelOffset: 3 } as const;

export interface HunterState {
  readonly spawned: boolean;
  readonly defeated: boolean;
  readonly mapId?: WorldMapId;
  readonly position?: GridPosition;
  /** Raid time left before a hunter that lost the trail picks it back up. */
  readonly searchRemainingMs?: number;
  /**
   * The last tile the hunter knew the player on.
   *
   * It exists for one thing: an interior (`interiors.ts`) is roofed, and under
   * a roof the player cannot be seen. The hunter then hunts the tile it last
   * saw them on rather than the tile they are actually standing on, which is
   * why ducking into a cave breaks the trail - and it is *only* that. It is
   * never blinded and never frozen: a frozen figure in a cave mouth would be a
   * wall, and this game's rule is that a figure you may walk into is a price
   * and a figure you may not is never allowed on a door. So it may walk in
   * after you, and it catches you if it reaches you.
   */
  readonly lastSeen?: GridPosition;
  /**
   * Set by an escape in BattleScene and cleared by WorldScene, which is the only
   * place that knows the map well enough to choose where the hunter falls back to.
   */
  readonly pendingBreakaway?: boolean;
  /**
   * Set once the raid has enraged, and it is what makes a beaten hunter's one
   * return the only one: a hunter beaten before the enrage comes back for it
   * (`hunterAtEnrage`), and one beaten after it stays beaten.
   */
  readonly enrageAnswered?: boolean;
  /** Set on a beaten hunter re-armed for the enrage, so its arrival says it is back. */
  readonly returning?: boolean;
  /**
   * Set for good on a beaten hunter re-armed for the enrage: it is the hunter's
   * second life. A raid room shares it (`SharedHunter.returned`), so a defeat
   * said before the return does not hold the returned hunter down, and one said
   * after it does (`raidRoom/groupHunter.ts`).
   */
  readonly returned?: boolean;
}

/** A rung of the ladder: how far below each of yours its Pokemon stand. */
export interface HunterTier {
  readonly levelOffset: number;
}

/** The part of a player's Pokemon the hunter reads. `Pokemon` satisfies it. */
export interface HunterOpponent {
  readonly level: number;
  readonly isFainted: boolean;
}

/** One of the hunter's Pokemon, before it is built. */
export interface HunterTeamMember {
  readonly species: PokemonBase;
  readonly level: number;
}

export const createHunterState = (): HunterState => ({ spawned: false, defeated: false });

export const hunterTierFor = (
  elapsedMs: number,
  isEnraged: boolean,
  tuning: HunterTuning = DEFAULT_HUNTER_TUNING,
): HunterTier => {
  if (isEnraged) {
    return HUNTER_ENRAGED_TIER;
  }
  const tiers = hunterTiersFor(tuning.rivalId);
  const baseTierIndex = tiers.reduce(
    (selected, tier, index) => (elapsedMs >= tier.startsAtMs ? index : selected),
    0,
  );
  const tierIndex = Math.max(
    0,
    Math.min(tiers.length - 1, baseTierIndex + tuning.teamTierOffset),
  );
  return tiers[tierIndex];
};

/**
 * The hunter's team on a rung, against whoever it is facing: one Pokemon for
 * each of theirs that can still fight, paired in the party's order - the
 * rival's signature against their lead - and each evolved as far as its level
 * reaches. Only those
 * that can fight, because a fainted Pokemon cannot be revived in the field and
 * so is nobody the hunter has to answer.
 *
 * The first time they catch a save, a rival with something of their own to bring
 * (`HunterRival.firstMeeting`) brings that one Pokemon, whoever it faces, at the
 * level their lead would have had, or lower where theirs is held down (`most`).
 */
export function hunterTeamFor(
  tier: HunterTier,
  opponents: readonly HunterOpponent[],
  rivalId: HunterRivalId = FIRST_HUNTER_RIVAL,
  ace?: string,
  firstMeeting = false,
): readonly HunterTeamMember[] {
  const first = firstMeeting ? hunterRival(rivalId).firstMeeting : undefined;
  const lineup = first ? [species(first.species)] : hunterLineupFor(rivalId, ace);
  // Strongest first: the hunter's lead answers the party's strongest, whoever
  // walks in front. Paired in the party's own order, a Lv 4 Drowzee leading a
  // Lv 20 Ivysaur met a Lv 2 lead and the Ivysaur was switched in against it
  // (the 20 Nov playtest), so the order of the party was a way round the hunter.
  const levels = opponents
    .filter((pokemon) => !pokemon.isFainted)
    .map((pokemon) => pokemon.level)
    .sort((a, b) => b - a)
    .slice(0, lineup.length);
  const paired = levels.length > 0 ? levels : [UNKNOWN_OPPONENT_LEVEL];
  const offset = tier.levelOffset < 0 && paired[0] <= NEWCOMER_PARTY_LEVEL ? Math.min(tier.levelOffset, -2) : tier.levelOffset;
  return paired.map((opponentLevel, index) => {
    // A rung above the party stops at FireRed's level 100: answering a Lv 100
    // team, the enrage's +3 made a Lv 103 nobody can be, and the catch threw
    // and stopped the raid dead at 0:00 (found driving the time-up, 16 Dec 2026).
    const most = first?.most === undefined ? MAX_LEVEL : Math.floor(opponentLevel * first.most);
    const level = Math.min(MAX_LEVEL, Math.max(HUNTER_MINIMUM_LEVEL, Math.min(most, opponentLevel + offset)));
    return { species: hunterSpeciesAt(lineup[index], level), level };
  });
}

/**
 * The fight the hunter brings: this raid's rival, on the rung the clock is
 * at, against the party the player can fight with right now.
 *
 * BLUE, met once the clock has run out ("Time's up, loser! Now you get my best
 * team."), leads with the starter that beats the partner, which he took off
 * THE RAID ARENA's rail (`HunterTuning.rivalStarter`; the first-hour plan's
 * "BLUE takes the counter starter ... and can win"). Never before: on the
 * ordinary rungs he leads Eevee, because a typed lead against a lone starter
 * is a starter's lottery (`hunter.test.ts`), and a loss to him must come from
 * staying late.
 *
 * `pastTime` is that the clock has run out, and `isEnraged` that the best team
 * comes for it. They part on one raid only, a new save's first, where the
 * starter comes as he said it would but on the ordinary rung: he promised
 * "Stay past 0:00 and meet SQUIRTLE!", its face sat by the clock for two
 * minutes, and at 0:00 he sent the EEVEE again (two new players, 22 Dec 2026).
 */
export const createHunterTrainer = (
  elapsedMs: number,
  isEnraged: boolean,
  tuning: HunterTuning = DEFAULT_HUNTER_TUNING,
  opponents: readonly HunterOpponent[] = [],
  pastTime: boolean = isEnraged,
): TrainerBattle => {
  const rival = hunterRival(tuning.rivalId);
  const ace = pastTime && rival.id === 'blue' ? tuning.rivalStarter : undefined;
  // Staying past 0:00 is met by the team they always bring to it.
  const first = tuning.firstMeeting && !pastTime ? rival.firstMeeting : undefined;
  const party = hunterTeamFor(hunterTierFor(elapsedMs, isEnraged, tuning), opponents, rival.id, ace, first !== undefined).map(
    (member) => new Pokemon(member.species, member.level),
  );
  if (first) {
    party[0].moves = [...new Set([...first.opens, ...first.then])].map((identifier) => {
      const move = requiredMove(identifier);
      if (!first.then.includes(identifier)) {
        move.setPp(first.opens.filter((each) => each === identifier).length);
      }
      return move;
    });
  }
  return {
    id: HUNTER_ID,
    name: rival.name,
    frontPic: rival.id,
    party,
    defeatText: rival.defeat,
    ...(first ? { opensWith: first.opens.map((identifier) => requiredMove(identifier).base.name) } : {}),
  };
};

export const isHunterContactingPlayer = (hunter: GridPosition, player: GridPosition): boolean =>
  Math.abs(hunter.x - player.x) + Math.abs(hunter.y - player.y) <= 1;

/** Fixed N/S/W/E expansion order keeps every search result deterministic. */
const PURSUIT_STEP_DELTAS: readonly GridPosition[] = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];
const STEP_DX = [0, 0, -1, 1] as const;
const STEP_DY = [-1, 1, 0, 0] as const;

const UNREACHED = -1;

const isInsideBounds = (tile: GridPosition, bounds: GridBounds): boolean =>
  tile.x >= 0 && tile.y >= 0 && tile.x < bounds.width && tile.y < bounds.height;

const tileIndex = (tile: GridPosition, bounds: GridBounds): number => tile.y * bounds.width + tile.x;

const manhattanDistance = (from: GridPosition, to: GridPosition): number =>
  Math.abs(from.x - to.x) + Math.abs(from.y - to.y);

/**
 * `isBlocked` for one search, asked at most once a tile and answered by tile
 * index. Every search below walks the whole map and asks about each tile from
 * up to four sides, and the flee and pursuit rules in `mapStructure.testkit.ts` run
 * these searches from every tile of every map in every gate state - so the
 * callback, and the position object built to ask it, were most of the suite's
 * wall clock. The answers are the callback's own, so nothing a search returns
 * changes; off the map is blocked, as the searches always had it.
 */
interface BlockedLookup {
  readonly width: number;
  readonly height: number;
  /** Whether the tile at this index cannot be stood on. */
  readonly at: (index: number) => boolean;
  /** The index one step in direction `step` (0-3, N/S/W/E), or UNREACHED off the map or into a wall. */
  readonly step: (index: number, step: number) => number;
}

/**
 * Every tile's answer, worked out once, for the `isBlocked` functions made by
 * `collisionBlocker`. Keyed by the function, so nothing about the searches'
 * signatures changes: a caller hands over a function as it always did, and a
 * search that recognises one skips asking it sixteen thousand times.
 */
const PRECOMPUTED_BLOCKERS = new WeakMap<
  (tile: GridPosition) => boolean,
  {
    readonly width: number;
    readonly height: number;
    readonly mask: Uint8Array;
    /** Four entries a tile, N/S/W/E: the index one step that way, or UNREACHED. */
    readonly neighbours: Int32Array;
  }
>();

/**
 * `isBlocked` for a fixed collision grid - blocked unless the grid says the
 * tile is walkable, and blocked off it - with every tile's answer read once
 * up front.
 *
 * It is for callers that ask the same map the same question from every tile
 * of it: the structure and flee suites run a whole-map search per walkable tile
 * per gate state, and asking a callback per tile per search was the largest
 * cost left in them once the searches themselves were typed arrays. The grid is
 * read when this is called, so it is only for a grid that does not change
 * afterwards - which every built map is, a gate state being a different map.
 */
export const collisionBlocker = (
  collision: readonly (readonly boolean[])[],
): ((tile: GridPosition) => boolean) => {
  const height = collision.length;
  const width = collision[0]?.length ?? 0;
  /** 1 open, 2 blocked: the same encoding `blockedLookup` fills in lazily. */
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y += 1) {
    const row = collision[y];
    for (let x = 0; x < width; x += 1) {
      mask[y * width + x] = row[x] === false ? 1 : 2;
    }
  }
  // Where every step from every tile lands, worked out once, so a search's
  // inner loop is one read rather than a division and four bounds checks.
  const neighbours = new Int32Array(width * height * 4).fill(UNREACHED);
  for (let index = 0; index < width * height; index += 1) {
    const x = index % width;
    const y = (index / width) | 0;
    for (let direction = 0; direction < 4; direction += 1) {
      const nx = x + STEP_DX[direction];
      const ny = y + STEP_DY[direction];
      if (nx >= 0 && ny >= 0 && nx < width && ny < height && mask[ny * width + nx] === 1) {
        neighbours[index * 4 + direction] = ny * width + nx;
      }
    }
  }
  const isBlocked = (tile: GridPosition): boolean =>
    tile.x < 0 || tile.y < 0 || tile.x >= width || tile.y >= height
      ? true
      : mask[tile.y * width + tile.x] === 2;
  PRECOMPUTED_BLOCKERS.set(isBlocked, { width, height, mask, neighbours });
  return isBlocked;
};

const blockedLookup = (
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
): BlockedLookup => throughLinks(bounds, gridLookup(bounds, isBlocked));

/**
 * The same lookup with the grid's links in it (`GridBounds.links`): a step
 * pressed into a doorway lands on the far side of it, as the player's does, so
 * every search below follows the player through a door without knowing doors
 * exist. A link's far side can be stood on by somebody, so it is asked as any
 * other tile is. A map with no links is handed back untouched.
 */
const throughLinks = (bounds: GridBounds, lookup: BlockedLookup): BlockedLookup => {
  const links = bounds.links;
  if (!links || links.size === 0) {
    return lookup;
  }
  return {
    ...lookup,
    step: (index, direction) => {
      const through = links.get(linkKey(index, direction));
      if (through === undefined) {
        return lookup.step(index, direction);
      }
      return lookup.at(through) ? UNREACHED : through;
    },
  };
};

const gridLookup = (
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
): BlockedLookup => {
  const { width, height } = bounds;
  const found = PRECOMPUTED_BLOCKERS.get(isBlocked);
  const precomputed = found && found.width === width && found.height === height ? found : null;
  if (precomputed) {
    const { mask, neighbours } = precomputed;
    return {
      width,
      height,
      at: (index) => mask[index] === 2,
      step: (index, direction) => neighbours[index * 4 + direction],
    };
  }
  /** 0 not yet asked, 1 open, 2 blocked. */
  const known = new Uint8Array(width * height);
  const at = (index: number): boolean => {
    let answer = known[index];
    if (answer === 0) {
      answer = isBlocked({ x: index % width, y: (index / width) | 0 }) ? 2 : 1;
      known[index] = answer;
    }
    return answer === 2;
  };
  const step = (index: number, direction: number): number => {
    const x = (index % width) + STEP_DX[direction];
    const y = ((index / width) | 0) + STEP_DY[direction];
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return UNREACHED;
    }
    const next = y * width + x;
    return at(next) ? UNREACHED : next;
  };
  return { width, height, at, step };
};

const positionOf = (index: number, width: number): GridPosition => ({
  x: index % width,
  y: (index / width) | 0,
});

/**
 * Steps from every tile to the nearest goal tile, or UNREACHED where no route exists.
 * Flooding outwards from the goal answers the whole map in one pass, so a pursuit tick
 * that moves the hunter several tiles still only searches once.
 *
 * `stopAt` ends the flood the moment that tile is reached. Every tile nearer the
 * goals than it has its distance by then - a flood reaches tiles in order of
 * distance - and a walk down the field from it only ever reads nearer tiles, so
 * the route is exactly the one the whole field gives. It is what keeps a chase
 * cheap: flooded whole on Greystone Vale, every step the player took cost a
 * search of the whole map, and a chase walked at half pace.
 */
const buildDistanceField = (
  goals: readonly GridPosition[],
  bounds: GridBounds,
  blocked: BlockedLookup,
  stopAt?: GridPosition,
): Int32Array => {
  const size = bounds.width * bounds.height;
  const distances = new Int32Array(size).fill(UNREACHED);
  const queue = new Int32Array(size);
  let tail = 0;
  for (const tile of goals) {
    if (!isInsideBounds(tile, bounds)) {
      continue;
    }
    const index = tileIndex(tile, bounds);
    if (distances[index] !== UNREACHED || blocked.at(index)) {
      continue;
    }
    distances[index] = 0;
    queue[tail] = index;
    tail += 1;
  }

  const stop = stopAt && isInsideBounds(stopAt, bounds) ? tileIndex(stopAt, bounds) : UNREACHED;
  if (stop !== UNREACHED && distances[stop] !== UNREACHED) {
    return distances;
  }
  for (let head = 0; head < tail; head += 1) {
    const here = queue[head];
    const nextDistance = distances[here] + 1;
    for (let direction = 0; direction < 4; direction += 1) {
      const index = blocked.step(here, direction);
      if (index === UNREACHED || distances[index] !== UNREACHED) {
        continue;
      }
      distances[index] = nextDistance;
      if (index === stop) {
        return distances;
      }
      queue[tail] = index;
      tail += 1;
    }
  }

  return distances;
};

/**
 * Steps from the tiles of `first` to every other, a ring at a time, in the order
 * they are reached, until `enough` says the ring just reached is the last one
 * wanted. It is `buildDistanceField` for a question answered a few steps out: it
 * remembers only the tiles it walked, where a field is a number for every tile of
 * the map.
 */
const stepsOut = (
  first: readonly number[],
  blocked: BlockedLookup,
  enough?: (ring: readonly number[], distance: number, known: ReadonlyMap<number, number>) => boolean,
): ReadonlyMap<number, number> => {
  const known = new Map<number, number>();
  let ring = first;
  ring.forEach((tile) => known.set(tile, 0));
  for (let distance = 0; ring.length > 0 && !enough?.(ring, distance, known); distance += 1) {
    const next: number[] = [];
    for (const here of ring) {
      for (let direction = 0; direction < 4; direction += 1) {
        const index = blocked.step(here, direction);
        if (index !== UNREACHED && !known.has(index)) {
          known.set(index, distance + 1);
          next.push(index);
        }
      }
    }
    ring = next;
  }
  return known;
};

/** Reaching any tile that touches the player is contact, so all of them are goals. */
const contactGoals = (player: GridPosition): GridPosition[] => [
  player,
  ...PURSUIT_STEP_DELTAS.map((delta) => ({ x: player.x + delta.x, y: player.y + delta.y })),
];

/**
 * Ranks equally short routes so the hunter commits to the long axis of the chase first.
 * Closing the wide gap before the narrow one reads as a run at the player; alternating
 * between them reads as bobbing on the spot, even though both are shortest paths.
 */
const routePreference = (from: GridPosition, to: GridPosition, target: GridPosition): number => {
  const towardsX = target.x - from.x;
  const towardsY = target.y - from.y;
  const movesAlongX = to.x !== from.x;
  const stepsTowardsTarget = movesAlongX
    ? Math.sign(to.x - from.x) === Math.sign(towardsX)
    : Math.sign(to.y - from.y) === Math.sign(towardsY);
  const followsLongAxis = movesAlongX === (Math.abs(towardsX) >= Math.abs(towardsY));
  return (stepsTowardsTarget ? 0 : 2) + (followsLongAxis ? 0 : 1);
};

/**
 * Walks the distance field down to zero, so every tile of the route is a
 * shortest step. A step through a link is one step of the route like any
 * other, so a route can carry on in another room.
 */
const routeDownhill = (
  hunter: GridPosition,
  target: GridPosition,
  distances: Int32Array,
  bounds: GridBounds,
  blocked: BlockedLookup,
): GridPosition[] => {
  const route: GridPosition[] = [];
  let position = hunter;
  for (;;) {
    const current = distances[tileIndex(position, bounds)];
    const here = tileIndex(position, bounds);
    const step = [0, 1, 2, 3]
      .map((direction) => blocked.step(here, direction))
      .map((index, order) => ({ index, order }))
      .filter(({ index }) => index !== UNREACHED)
      .map(({ index, order }) => ({
        tile: positionOf(index, bounds.width),
        order,
        distance: distances[index],
      }))
      .filter((candidate) => candidate.distance !== UNREACHED && candidate.distance < current)
      .sort(
        (left, right) =>
          left.distance - right.distance ||
          routePreference(position, left.tile, target) -
            routePreference(position, right.tile, target) ||
          left.order - right.order,
      )[0];
    if (!step) {
      return route;
    }
    route.push(step.tile);
    position = step.tile;
  }
};

/**
 * The tile the hunter can actually stand on that sits closest to an unreachable player.
 * Ordering candidates by (distance, y, x) does not depend on where the hunter currently is,
 * so the target holds still while it walks there and the hunter settles against the obstacle
 * in its way instead of twitching in front of it.
 */
const findClosestApproachTile = (
  hunter: GridPosition,
  player: GridPosition,
  bounds: GridBounds,
  blocked: BlockedLookup,
): GridPosition => {
  const size = bounds.width * bounds.height;
  const visited = new Uint8Array(size);
  const reached = new Int32Array(size);
  const start = tileIndex(hunter, bounds);
  visited[start] = 1;
  reached[0] = start;
  let tail = 1;
  let best = hunter;

  for (let head = 0; head < tail; head += 1) {
    const here = reached[head];
    const tile = positionOf(here, bounds.width);
    const distance = manhattanDistance(tile, player);
    const bestDistance = manhattanDistance(best, player);
    if (
      distance < bestDistance ||
      (distance === bestDistance && (tile.y < best.y || (tile.y === best.y && tile.x < best.x)))
    ) {
      best = tile;
    }
    for (let direction = 0; direction < 4; direction += 1) {
      const index = blocked.step(here, direction);
      if (index === UNREACHED || visited[index] === 1) {
        continue;
      }
      visited[index] = 1;
      reached[tail] = index;
      tail += 1;
    }
  }

  return best;
};

/**
 * Shortest walkable route from the hunter to contact with the player, tile by tile.
 * When no route exists it heads for the closest tile it can reach instead, so it closes in
 * and holds position rather than jittering against whatever is in its way.
 * Returns an empty route when the hunter is already where it wants to be.
 */
export const findHunterPursuitPath = (
  hunter: GridPosition,
  player: GridPosition,
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
): GridPosition[] => {
  if (!isInsideBounds(hunter, bounds) || isHunterContactingPlayer(hunter, player)) {
    return [];
  }
  const blocked = blockedLookup(bounds, isBlocked);
  const contactDistances = buildDistanceField(contactGoals(player), bounds, blocked, hunter);
  if (contactDistances[tileIndex(hunter, bounds)] !== UNREACHED) {
    return routeDownhill(hunter, player, contactDistances, bounds, blocked);
  }

  const approach = findClosestApproachTile(hunter, player, bounds, blocked);
  if (approach.x === hunter.x && approach.y === hunter.y) {
    return [];
  }
  return routeDownhill(
    hunter,
    approach,
    buildDistanceField([approach], bounds, blocked, hunter),
    bounds,
    blocked,
  );
};

/**
 * How far from the player the hunter arrives, in walkable tiles.
 *
 * A fixed walking distance is the whole point of the hunter: the same lead time
 * every raid, so the appearance is a warning the player can act on rather than an
 * ambush. Walking distance, not straight-line distance, because that is the number
 * of steps the player actually has before contact.
 */
export const HUNTER_SPAWN_DISTANCE = 5;

/**
 * The closest the hunter may ever appear, in walkable tiles.
 *
 * Only an area too small to hold the full spawn distance can drop below it, and
 * below this floor there is no read and no counterplay - contact is one tile away
 * and an enraged hunter covers two tiles per player step - so the hunter waits for
 * the player to move somewhere it can arrive fairly instead of appearing on top of
 * them. No authored map reaches this case; `hunter.test.ts` pins that.
 */
export const HUNTER_MINIMUM_SPAWN_DISTANCE = 3;

const firstCandidate = (candidates: readonly GridPosition[]): GridPosition => candidates[0];

/**
 * Where the hunter appears when it joins the raid, or null when nowhere is fair.
 *
 * Every walkable tile exactly HUNTER_SPAWN_DISTANCE steps from the player is a
 * candidate, so the hunter arrives at the authored lead time from whichever side the
 * map allows, and always somewhere it can actually walk in from. An area too small
 * for that yields the furthest tile it does hold; an area smaller than
 * HUNTER_MINIMUM_SPAWN_DISTANCE yields nothing at all, because the only tiles left
 * are on top of the player.
 *
 * `mustReach` is this raid's exits, read the way `findHunterBreakawayTile` reads
 * them: a hunter that arrives in the one neck between the player and every way out
 * has turned its warning into a wall, and the only way on is to walk into it.
 * Measured before this rule, one Floodplain arrival in twenty-five did that. A
 * tile that does not seal is preferred, and only when every tile of the ring
 * seals - a pocket whose one way out is a lane - is the whole ring offered again.
 * The pick is still made once, so a seed spends the same randomness either way.
 */
export const findHunterSpawnTile = (
  player: GridPosition,
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
  pick: (candidates: readonly GridPosition[]) => GridPosition = firstCandidate,
  spawnDistance: number = HUNTER_SPAWN_DISTANCE,
  mustReach: readonly GridPosition[] = [],
): GridPosition | null => {
  if (!isInsideBounds(player, bounds)) {
    return null;
  }
  const blocked = blockedLookup(bounds, isBlocked);
  const visited = new Uint8Array(bounds.width * bounds.height);
  const start = tileIndex(player, bounds);
  visited[start] = 1;
  // Ring N holds every tile exactly N walkable steps out, so ring 0 is the player.
  let ring: number[] = [start];
  let furthestRing = 0;
  for (let distance = 0; distance < spawnDistance; distance += 1) {
    const nextRing: number[] = [];
    for (const here of ring) {
      for (let direction = 0; direction < 4; direction += 1) {
        const index = blocked.step(here, direction);
        if (index === UNREACHED || visited[index] === 1) {
          continue;
        }
        visited[index] = 1;
        nextRing.push(index);
      }
    }
    if (nextRing.length === 0) {
      break;
    }
    ring = nextRing;
    furthestRing = distance + 1;
  }

  if (furthestRing < HUNTER_MINIMUM_SPAWN_DISTANCE) {
    return null;
  }
  // With nothing to reach nothing can be sealed in, so the whole-map door walk
  // is only paid for when there are exits to protect.
  const { sealsIn } =
    mustReach.length === 0
      ? { sealsIn: new Set<number>() }
      : doorsFromLookup(player, bounds, blocked, mustReach);
  const open = ring.filter((index) => !sealsIn.has(index));
  return pick((open.length > 0 ? open : ring).map((index) => positionOf(index, bounds.width)));
};

/**
 * Selects the first step of the hunter's shortest walkable route to the player.
 * Fixed tie ordering keeps the hunter predictable and unit-testable.
 */
export const chooseHunterPursuitStep = (
  hunter: GridPosition,
  player: GridPosition,
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
): GridPosition | null => findHunterPursuitPath(hunter, player, bounds, isBlocked)[0] ?? null;

/**
 * What the hunter is actually walking towards.
 *
 * Out in the open that is the player, and the sighting is recorded as it goes.
 * Under a roof the player is out of sight, so it keeps hunting the last tile it
 * knew - which is the ground outside the mouth they went in by, and which is
 * therefore exactly where a player who doubles back walks into it. A hunter
 * under the *same* roof can see them perfectly well: a cave you are both
 * standing in is not a hiding place.
 */
export const hunterQuarry = (
  state: HunterState,
  player: GridPosition,
  playerIsHidden: boolean,
): { readonly target: GridPosition; readonly state: HunterState } => {
  if (!playerIsHidden) {
    return { target: player, state: { ...state, lastSeen: player } };
  }
  return { target: state.lastSeen ?? player, state };
};

/** Whether the hunter is walking towards a sighting that is no longer true. */
export const isHunterOffTheScent = (state: HunterState, player: GridPosition): boolean =>
  state.lastSeen !== undefined &&
  (state.lastSeen.x !== player.x || state.lastSeen.y !== player.y);

/**
 * How many steps a hunter owes a player who has been standing still, and
 * what is left of the count: `stillMs` is the raid clock already spent
 * standing, `chargedMs` what this frame adds. See `HUNTER_IDLE_STEP_MS`.
 */
export const hunterIdleSteps = (
  stillMs: number,
  chargedMs: number,
): { readonly stillMs: number; readonly steps: number } => {
  const total = Math.max(0, stillMs) + Math.max(0, chargedMs);
  const steps = Math.floor(total / HUNTER_IDLE_STEP_MS);
  return { stillMs: total - steps * HUNTER_IDLE_STEP_MS, steps };
};

/**
 * The hunter as the enrage finds it, asked on every frame of an enraged raid.
 *
 * A beaten hunter is gone for the raid - except for this. Playtest 33 found
 * the ladder only punished a player who *avoided* the hunter: rung one is
 * nearly always won, so beating it at minute one took the hunter and the
 * enrage off the raid together, and the optimal play was to walk into it the
 * moment it arrived. The captain, 2026-10-11: a beaten hunter never returns,
 * except for the enrage. So when the clock runs out a beaten hunter is
 * re-armed - not spawned, not beaten - to arrive again through the ordinary
 * arrival, on the enraged rung; and the enrage is answered once, so a hunter
 * beaten during it (the returned one, or one never beaten before) stays beaten.
 */
export const hunterAtEnrage = (state: HunterState): HunterState => {
  if (state.enrageAnswered) {
    return state;
  }
  return state.defeated
    ? { spawned: false, defeated: false, enrageAnswered: true, returning: true, returned: true }
    : { ...state, enrageAnswered: true };
};

/** A hunter that lost the trail holds position and cannot start a battle. */
export const isHunterSearching = (state: HunterState): boolean =>
  (state.searchRemainingMs ?? 0) > 0;

/**
 * Marks a hunter the player just escaped from. The search window starts immediately,
 * so the escape covers the return to the overworld; the fallback tile is chosen there.
 */
export const beginHunterDisengage = (
  state: HunterState,
  searchMs: number = HUNTER_SEARCH_MS,
): HunterState => ({
  ...state,
  searchRemainingMs: Math.max(0, searchMs),
  pendingBreakaway: true,
});

/** Burns raid time off the search window; at zero the hunter resumes pursuit. */
export const tickHunterSearch = (state: HunterState, deltaMs: number): HunterState => {
  if (!isHunterSearching(state)) {
    return state;
  }
  const remaining = Math.max(0, (state.searchRemainingMs ?? 0) - Math.max(0, deltaMs));
  return { ...state, searchRemainingMs: remaining };
};

/** What `doorsFrom` answers about a map, keyed by `doorIndex`. */
export interface MapDoors {
  /** Tiles that take ground away from `from` when somebody stands on them. */
  readonly doors: ReadonlySet<number>;
  /** Tiles that leave `from` unable to reach a single one of the goals. */
  readonly sealsIn: ReadonlySet<number>;
}

/**
 * The map read as doors, from where one person is standing.
 *
 * This is the question behind every figure that stops on walkable ground: a
 * person is collision, so wherever one stands is a door, and a door in the neck
 * of a pocket is a wall round whoever is inside it. It answers both halves of
 * that in one depth-first pass - which tiles are doors at all, and which of them
 * shut away every one of a named set of goals - because a flood fill per
 * candidate tile is a whole map walked thousands of times over.
 *
 * Rooted at `from`, a tile is a door exactly when it has a search-tree child
 * whose subtree reaches nothing above it (Tarjan's articulation rule, with the
 * root left out because that is the tile `from` is standing on). Counting the
 * goals inside each severed subtree as the walk unwinds gives the second half
 * for free. The walk is kept on an explicit stack: a 64x64 map is four thousand
 * tiles deep in the worst case.
 */
export const doorsFrom = (
  from: GridPosition,
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
  goals: readonly GridPosition[] = [],
): MapDoors => doorsFromLookup(from, bounds, blockedLookup(bounds, isBlocked), goals);

const doorsFromLookup = (
  from: GridPosition,
  bounds: GridBounds,
  blocked: BlockedLookup,
  goals: readonly GridPosition[],
): MapDoors => {
  const sealsIn = new Set<number>();
  if (!isInsideBounds(from, bounds) || blocked.at(tileIndex(from, bounds))) {
    return { doors: new Set<number>(), sealsIn };
  }
  const size = bounds.width * bounds.height;
  // The doors as flags and a list in the order they are found, not a set: on a
  // map of one-tile lanes nearly every tile is one, and most callers only want
  // `sealsIn`. The set is built from the list, in the same order, if asked for.
  const isDoor = new Uint8Array(size);
  const doorList = new Int32Array(size);
  let doorCount = 0;
  const discovered = new Int32Array(size).fill(UNREACHED);
  const lowest = new Int32Array(size);
  /** Goals inside a tile's search subtree, and goals its doors shut away. */
  const goalsBelow = new Int32Array(size);
  const goalsShut = new Int32Array(size);
  const isGoal = new Uint8Array(size);
  for (const goal of goals) {
    if (isInsideBounds(goal, bounds)) {
      isGoal[tileIndex(goal, bounds)] = 1;
    }
  }
  const root = tileIndex(from, bounds);
  let order = 0;

  // The explicit stack, one frame a tile: the tile, its parent, and which of
  // its four sides the walk has looked at so far.
  const tiles = new Int32Array(size);
  const parents = new Int32Array(size);
  const cursors = new Uint8Array(size);
  let depth = 1;
  tiles[0] = root;
  parents[0] = UNREACHED;
  cursors[0] = 0;
  discovered[root] = order;
  lowest[root] = order;
  goalsBelow[root] = isGoal[root];
  order += 1;

  while (depth > 0) {
    const top = depth - 1;
    const here = tiles[top];
    if (cursors[top] < 4) {
      const index = blocked.step(here, cursors[top]);
      cursors[top] += 1;
      if (index === UNREACHED) {
        continue;
      }
      if (discovered[index] === UNREACHED) {
        discovered[index] = order;
        lowest[index] = order;
        goalsBelow[index] = isGoal[index];
        order += 1;
        tiles[depth] = index;
        parents[depth] = here;
        cursors[depth] = 0;
        depth += 1;
      } else if (index !== parents[top]) {
        lowest[here] = Math.min(lowest[here], discovered[index]);
      }
      continue;
    }
    depth -= 1;
    const parent = parents[top];
    if (parent === UNREACHED) {
      continue;
    }
    lowest[parent] = Math.min(lowest[parent], lowest[here]);
    goalsBelow[parent] += goalsBelow[here];
    // Everything under `here` is reached only through `parent`, so standing on
    // `parent` shuts all of it away from `from`. The root is exempt: it is the
    // tile `from` is on, and nobody else can be standing there.
    if (parent !== root && lowest[here] >= discovered[parent]) {
      if (isDoor[parent] === 0) {
        isDoor[parent] = 1;
        doorList[doorCount] = parent;
        doorCount += 1;
      }
      goalsShut[parent] += goalsBelow[here];
    }
  }

  // Only goals `from` could reach in the first place are goals it can lose, and
  // a goal is lost by being stood on as surely as by being shut away.
  const within = goalsBelow[root];
  for (let place = 0; place < doorCount; place += 1) {
    const door = doorList[place];
    if (within > 0 && within - goalsShut[door] - isGoal[door] <= 0) {
      sealsIn.add(door);
    }
  }
  // The last way out is shut by standing on it as well as by shutting the way
  // to it: one exit and somebody on it is the same jar with a different lid.
  if (within === 1) {
    for (const goal of goals) {
      const index = isInsideBounds(goal, bounds) ? tileIndex(goal, bounds) : UNREACHED;
      if (index !== UNREACHED && discovered[index] !== UNREACHED) {
        sealsIn.add(index);
      }
    }
  }

  let doors: ReadonlySet<number> | undefined;
  return {
    get doors() {
      doors ??= new Set(doorList.subarray(0, doorCount));
      return doors;
    },
    sealsIn,
  };
};

/**
 * `doorsFrom(from, bounds, isBlocked, goals).sealsIn`, for every `from` on the
 * map from one walk of it.
 *
 * It is for the sweeps, which ask it from every tile of a map: one walk each was
 * the dearest thing left in them once Greystone Vale was 384 tiles square. The
 * walk is the same, but rooted at the way out instead of at the person: a single
 * place off the map that every goal leads to. A tile then shuts away everything
 * in a branch below it that has no other way back up, so each tile only has to
 * remember the nearest one above it that does (`shutBy`), and everything that
 * shuts a person in is read by following those up.
 *
 * The one thing left out is `from` itself, which `doorsFrom` names where it is
 * the only goal: nobody else can stand on it. `hunter.test.ts` holds the two to
 * the same answers.
 */
export const sealsInFromAnywhere = (
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
  goals: readonly GridPosition[],
): ((from: GridPosition) => ReadonlySet<number>) => {
  const blocked = blockedLookup(bounds, isBlocked);
  const size = bounds.width * bounds.height;
  const goalTiles = goals
    .filter((goal) => isInsideBounds(goal, bounds) && !blocked.at(tileIndex(goal, bounds)))
    .map((goal) => tileIndex(goal, bounds));
  /** The way out is found first, so no tile is ever found before it. */
  const WAY_OUT_ORDER = 0;
  const discovered = new Int32Array(size).fill(UNREACHED);
  const lowest = new Int32Array(size);
  const isGoal = new Uint8Array(size);
  goalTiles.forEach((goal) => (isGoal[goal] = 1));
  const parentOf = new Int32Array(size).fill(UNREACHED);
  const shutBy = new Int32Array(size).fill(UNREACHED);
  const found = new Int32Array(size);
  const tiles = new Int32Array(size);
  const cursors = new Uint8Array(size);
  let count = 0;
  const discover = (index: number, parent: number, depth: number): void => {
    found[count] = index;
    count += 1;
    discovered[index] = count;
    lowest[index] = isGoal[index] === 1 ? WAY_OUT_ORDER : count;
    parentOf[index] = parent;
    tiles[depth] = index;
    cursors[depth] = 0;
  };

  for (const goal of goalTiles) {
    if (discovered[goal] !== UNREACHED) {
      continue;
    }
    discover(goal, UNREACHED, 0);
    let depth = 1;
    while (depth > 0) {
      const top = depth - 1;
      const here = tiles[top];
      if (cursors[top] < 4) {
        const index = blocked.step(here, cursors[top]);
        cursors[top] += 1;
        if (index === UNREACHED) {
          continue;
        }
        if (discovered[index] === UNREACHED) {
          discover(index, here, depth);
          depth += 1;
        } else if (index !== parentOf[here]) {
          lowest[here] = Math.min(lowest[here], discovered[index]);
        }
        continue;
      }
      depth -= 1;
      const parent = parentOf[here];
      if (parent !== UNREACHED) {
        lowest[parent] = Math.min(lowest[parent], lowest[here]);
      }
    }
  }
  // In the order they were found, so a tile's parent is always settled first.
  for (let place = 0; place < count; place += 1) {
    const here = found[place];
    const parent = parentOf[here];
    if (parent !== UNREACHED) {
      shutBy[here] = lowest[here] >= discovered[parent] ? parent : shutBy[parent];
    }
  }

  return (from) => {
    const sealsIn = new Set<number>();
    if (isInsideBounds(from, bounds)) {
      for (let door = shutBy[tileIndex(from, bounds)]; door !== UNREACHED; door = shutBy[door]) {
        sealsIn.add(door);
      }
    }
    return sealsIn;
  };
};

/** The index `doorsFrom` keys a tile by, so a caller can ask about one. */
export const doorIndex = (tile: GridPosition, bounds: GridBounds): number =>
  tileIndex(tile, bounds);

/**
 * Where a hunter falls back to when the player breaks contact.
 *
 * Distance alone was never the thing an escape buys. Measured across every walkable
 * tile of all four rebuilt maps, a heading-blind fallback parked the hunter on the
 * player's own shortest route to an exit, landmark or contract stop about a third of
 * the time, and lengthened that route about a quarter of the time - so a quarter of
 * all escapes were paid for in raid time and then made the player's position worse.
 * That is why this takes the direction the player was walking: the hunter falls back
 * *behind* them, off the ground they are about to cross, and the window is spent
 * going somewhere instead of going round.
 *
 * It picks the tile that puts `breakawayDistance` walkable tiles between hunter and
 * player; among the tiles that manage that it prefers one that does not shut the
 * player away from every way out of the raid, then the one furthest behind the
 * player's heading, and among those the one the hunter can reach soonest - so it
 * backs off along ground it could have walked instead of teleporting across the map.
 * A cramped or enclosed area yields the best separation available rather than
 * failing, and the player's own tile is never chosen.
 *
 * `mustReach` is the second of those, and it is the raid's own exits: a hunter
 * that falls back across the only neck out of where the player is standing has
 * sold them a jar for `HUNTER_FLEE_BASE_PENALTY_MS` of clock. Measured over all
 * four maps in every gate state, that used to happen on 379 of the Floodplain's
 * tile-and-heading pairs alone, and preferring an unsealing tile costs nothing at
 * all: the full six tiles of separation are still available on every one of them.
 * It is only a preference, because a pocket whose one way out is a one-tile lane
 * has no unsealing tile at any distance - every tile of that lane is the lid. The
 * floor under it is that the player may always walk into the hunter and be caught
 * by it (`WorldScene.tryWalkIntoHunter`), so no arrangement of the two of them is
 * a wall. Pass no exits and the rule is simply inert, which is what keeps this
 * answerable about a bare grid.
 */
export const findHunterBreakawayTile = (
  hunter: GridPosition,
  player: GridPosition,
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
  breakawayDistance: number = HUNTER_BREAKAWAY_DISTANCE,
  heading: Direction | null = null,
  mustReach: readonly GridPosition[] = [],
  /**
   * The doors of the map as seen from the player, where the caller already has
   * them. This is the only whole-map search in the function that does not
   * depend on where the hunter is, so a caller asking about many hunters from
   * one tile hands over one answer instead of paying for it each time.
   */
  doors: Pick<MapDoors, 'sealsIn'> | null = null,
): GridPosition =>
  planHunterBreakaway(hunter, player, bounds, isBlocked, breakawayDistance, mustReach, doors)(
    heading,
  );

/**
 * `findHunterBreakawayTile` for every heading at once.
 *
 * The heading is the last thing the choice reads - it only breaks a tie between
 * tiles that are equal on everything else - so the two searches and the doors
 * behind it are the same whichever way the player was walking. The structure
 * rules ask what all four headings would do from every tile of every map, and
 * this is what lets them pay for the searches once rather than four times. The
 * answer for a heading is exactly `findHunterBreakawayTile`'s, which is this.
 */
export const planHunterBreakaway = (
  hunter: GridPosition,
  player: GridPosition,
  bounds: GridBounds,
  isBlocked: (tile: GridPosition) => boolean,
  breakawayDistance: number = HUNTER_BREAKAWAY_DISTANCE,
  mustReach: readonly GridPosition[] = [],
  doors: Pick<MapDoors, 'sealsIn'> | null = null,
): ((heading: Direction | null) => GridPosition) => {
  if (!isInsideBounds(hunter, bounds)) {
    return () => hunter;
  }
  const { width } = bounds;
  const blocked = blockedLookup(bounds, isBlocked);
  const start = tileIndex(hunter, bounds);
  const playerTile =
    isInsideBounds(player, bounds) && !blocked.at(tileIndex(player, bounds)) ? [tileIndex(player, bounds)] : [];
  // With nothing to reach nothing can be sealed in, so the whole-map door walk
  // is only paid for when there are exits to protect.
  const { sealsIn } =
    doors ??
    (mustReach.length === 0
      ? { sealsIn: new Set<number>() }
      : doorsFromLookup(player, bounds, blocked, mustReach));

  /**
   * Both walks stop where the answer is settled, which is six or so steps out,
   * and not at the far side of the map. What is wanted is most separation, then a
   * tile that seals nobody in, then the nearest of those to the player: so the
   * first ring out from the player that is far enough and has an unsealing tile in
   * it beats everything further out, whatever is there, and only the hunter's walk
   * to the tiles of that ring is left to know. Where no ring settles it - a pocket,
   * a lane that is all lid - neither walk stops early, and the whole of the ground
   * is weighed as it always was.
   */
  let settledBy: readonly number[] = [];
  let fromPlayer = stepsOut(playerTile, blocked, (ring, distance, known) => {
    if (settledBy.length === 0 && distance >= breakawayDistance) {
      settledBy = ring.filter((tile) => !sealsIn.has(tile));
    }
    return settledBy.length > 0 && known.has(start);
  });
  // In the order the hunter gets to them, with the steps it would have taken to
  // back off that far.
  const walk = stepsOut([start], blocked, (_ring, _distance, known) =>
    settledBy.length > 0 && settledBy.every((tile) => known.has(tile)),
  );
  if (settledBy.length > 0 && !settledBy.some((tile) => walk.has(tile))) {
    // The hunter cannot get to that ring, so it settles nothing.
    fromPlayer = stepsOut(playerTile, blocked);
  }

  /**
   * How far the hunter may walk back and still look like it retreated rather than
   * vanished. Every tile at full separation is within the hunter's own distance to
   * the player plus that separation plus one, so this rules nothing out - it only
   * stops "furthest behind the player" from reaching across the whole map when a
   * dozen tiles are tied on separation.
   */
  const walkLimit = (fromPlayer.get(start) ?? breakawayDistance) + breakawayDistance + 1;

  /**
   * Most separation first, because that is what the escape is for; then a tile
   * that leaves the player a way out of the raid, because an escape that seals
   * them in has sold them nothing; then the nearest tile that achieves both - so
   * the gap is `breakawayDistance` and not whatever the heading could be talked
   * into. Only then does the player's heading break the tie, which on a lane
   * running both ways is the whole question; a retreat the hunter could have
   * walked comes before it so a tie can never be settled by a tile across the
   * map, and the tile it reaches soonest settles what is left, deterministically.
   *
   * The first four of those do not depend on the heading, so they are settled
   * here, once: `tied` is every tile that is best on all four, in the order the
   * hunter reaches them.
   */
  // One pass, keeping every tile that is best so far on all four: first
  // `tied` holds whatever beat everything before it, and a tile that beats
  // the tied ones clears the list.
  let bestSeparation = -1;
  let bestSeals = 2;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestFar = 2;
  const tied: { readonly tile: number; readonly steps: number }[] = [];
  for (const [tile, steps] of walk) {
    const playerDistance = fromPlayer.get(tile) ?? Number.POSITIVE_INFINITY;
    const separation = playerDistance === Number.POSITIVE_INFINITY ? 0 : Math.min(playerDistance, breakawayDistance);
    if (separation < bestSeparation) {
      continue;
    }
    const seals = sealsIn.has(tile) ? 1 : 0;
    const far = steps > walkLimit ? 1 : 0;
    const order =
      bestSeparation - separation ||
      seals - bestSeals ||
      (playerDistance === bestDistance ? 0 : playerDistance < bestDistance ? -1 : 1) ||
      far - bestFar;
    if (order < 0) {
      tied.length = 0;
      bestSeparation = separation;
      bestSeals = seals;
      bestDistance = playerDistance;
      bestFar = far;
    }
    if (order <= 0) {
      tied.push({ tile, steps });
    }
  }

  return (heading) => {
    const delta = heading === null ? null : DIRECTION_DELTAS[heading];
    /** Positive is in front of the player, negative behind: smaller is a better retreat. */
    const aheadOfPlayer = (tile: number): number => {
      if (delta === null) {
        return 0;
      }
      return ((tile % width) - player.x) * delta.x + (((tile / width) | 0) - player.y) * delta.y;
    };
    // Compared in place, and the first of equals kept: `tied` is in the order
    // the hunter reaches its tiles, so that is the soonest.
    let best = tied[0];
    let bestAhead = aheadOfPlayer(best.tile);
    for (const candidate of tied) {
      const ahead = aheadOfPlayer(candidate.tile);
      if (ahead < bestAhead || (ahead === bestAhead && candidate.steps < best.steps)) {
        best = candidate;
        bestAhead = ahead;
      }
    }
    return positionOf(best.tile, width);
  };
};

/** Places a disengaged hunter on its fallback tile and clears the pending marker. */
export const applyHunterBreakaway = (
  state: HunterState,
  position: GridPosition,
): HunterState => ({ ...state, position: { ...position }, pendingBreakaway: false });

/**
 * First-contract players must reach the contract's own area, or commit to a
 * landmark, before pursuit starts. Staging areas the contract does not use stay
 * quiet; on the Floodplain the raid begins on the contract map, so the hunter's
 * seeded spawn delay is the grace period.
 */
export const isHunterEligibleForFirstContract = (
  mapId: WorldMapId,
  contractMapId: WorldMapId | undefined,
  hasVisitedFieldStation: boolean,
): boolean => contractMapId === undefined || mapId === contractMapId || hasVisitedFieldStation;

/** Keeps hunter defeats on the exact secure-slot run-resolution path. */
export const resolveHunterBattleLoss = (session: ActiveRunSession, carriedOut?: Readonly<Record<string, number>>): RunResult =>
  session.manager.resolveWipe(undefined, carriedOut);
