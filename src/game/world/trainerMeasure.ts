import { Pokemon } from '../pokemon';
import {
  createTrainerBattleState,
  engagedSlots,
  opposing,
  playerCombatants,
  replacePlayerPokemon,
  resolveEnemyTurn,
  resolveTurn,
  slotsOf,
  unitAt,
  type BattleEvent,
  type BattleState,
  type SlotRef,
  type TrainerBattle,
} from '../pokemon/battle/battleEngine';
import { getSpeciesById } from '../pokemon/species';
import type { WeatherId } from '../pokemon/battle/weather';
import { isUselessMove } from '../pokemon/battle/trainerAi';
import { createSeededRng } from '../run/rng';
import { bestPlayFor } from './bestPlay';

/**
 * What an authored trainer costs, measured over the real engine rather than
 * argued.
 *
 * `encounterMeasure.ts` does this for a table of wild Pokemon; this does it for
 * a whole trainer fight, which is the other half of what a map charges. The
 * player plays it the generous way - always the best damaging move, the next
 * Pokemon in on a faint, never a switch - so a win rate here is a *ceiling* on
 * how hard the fight is and a floor on how hard it feels.
 *
 * A boss is the one fight a map cannot be finished without, so the two numbers
 * that matter are the ladder (is this boss harder than the one the player met
 * before it) and the spread (can every starter win it, or only one). Both are
 * printed by `tools/trainers/report.mts` and held in `trainerLadder.test.ts`.
 *
 * The one thing it will play if asked is the pack: see `potions` below.
 */

/** A party the measurement is run against, rebuilt fresh for every trial. */
export interface MeasuredParty {
  readonly name: string;
  readonly build: () => readonly Pokemon[];
  /**
   * How the party means to play, member by member in `build`'s order: the move
   * each one opens with (`PartyPlan`). Absent, every member just hits.
   */
  readonly plan?: PartyPlan;
}

/**
 * A plan for a measured party: the one thing a player with a synergy team does
 * that the generous best-hit player never would. Each member may name an
 * **opening move** - Thunder Wave, Hypnosis, Rain Dance - which it uses once,
 * the first turn it is out and the move would do something (`isUselessMove`:
 * not on a foe already paralysed, not into a Ground type, not rain into rain),
 * aimed at the fastest foe it would land on; after that, and whenever it would
 * not land, it throws its best hit as every measured Pokemon does.
 *
 * Without it the harness cannot measure a team whose point is a setter and a
 * payoff, because a measured Pikachu never paralyses anything.
 */
export interface PartyPlan {
  readonly openers: readonly (string | undefined)[];
}

/**
 * How one member of a measured party comes: the moves the player kept, if not
 * the ones its level hands it (a Pikachu at 12 has walked Thunder Shock off the
 * end of its moveset, which no player lets happen), and the move it opens with.
 */
export interface MeasuredMember {
  readonly moves?: readonly string[];
  readonly opens?: string;
}

export const partyOf = (
  name: string,
  ...members: readonly (readonly [string, number] | readonly [string, number, MeasuredMember])[]
): MeasuredParty => {
  const openers = members.map((member) => member[2]?.opens);
  return {
    name,
    build: () =>
      members.map(([speciesId, level, how]) => {
        const pokemon = new Pokemon(getSpeciesById(speciesId)!, level);
        if (how?.moves) {
          const before = pokemon.moves.map((move) => move.base.name);
          pokemon.restoreMoveset(how.moves, []);
          const kept = pokemon.moves.map((move) => move.base.name);
          if (how.moves.some((move) => !kept.includes(move))) {
            throw new Error(`${speciesId} cannot know ${how.moves.join(', ')} (it knows ${before.join(', ')})`);
          }
        }
        return pokemon;
      }),
    ...(openers.some((opener) => opener !== undefined) ? { plan: { openers } } : {}),
  };
};

/**
 * A Potion, as the catalogue has it. The number is repeated rather than read
 * off `items.ts` because this harness must stay free of the bag, the loadout
 * and everything else a raid carries: it is a fight and a pack, nothing more.
 */
const POTION_HP = 20;
/**
 * How low the Pokemon is let get before the pack is opened, and how much of a
 * Potion must not be wasted to be worth a turn. A player who drinks at a
 * scratch throws the raid's medicine away; one who waits for the red loses to
 * the next hit. Between those, the exact threshold moves a measured win rate
 * by a point or two and nothing here is pitched that finely.
 */
const DRINK_BELOW = 0.42;
const DRINK_WORTH = 0.45;

export interface TrainerBattleResult {
  readonly won: boolean;
  /**
   * The share of the party's own maximum HP still standing at the end. It is
   * what says whether a fight was a rung or a mauling: two fights won at the
   * same rate can leave a party at 60% and at 6%, and the hunter ladder is
   * pitched on "a win costing a third to a half". Zero on a loss.
   */
  readonly healthLeft: number;
  /** Potions drunk out of the pack, which is the other half of what a win cost. */
  readonly potionsUsed: number;
  /** How many turns it took, a turn spent drinking counted. */
  readonly turns: number;
}

/** Told of every turn as it is played: the fight as it stood, and what the turn said. */
export type TurnWatcher = (before: BattleState, events: readonly BattleEvent[]) => void;

/**
 * One whole trainer fight, played to the end. The engine sends the next enemy in.
 *
 * `potions` is how many Potions the raid pack is carrying, and zero - the
 * default - is the bare fight the boss ladder is measured in. It is not a
 * refinement: a trainer standing on a route is paid for in supplies as much as
 * in health, and a toll measured with an empty pack is measured against a
 * player who does not exist. A fresh save deploys with three (`MINIMUM_SUPPLIES`
 * in `stash/Stash.ts`), and a Potion costs the turn it is drunk in, which the
 * Pokemon across the field spends hitting you - exactly as `battleItems.ts`
 * charges it in a real fight.
 */
export function playTrainerBattle(
  party: readonly Pokemon[],
  trainer: TrainerBattle,
  seed: number,
  /** The weather of the place the fight is in, as a raid would supply it. */
  weather: WeatherId | null = null,
  potions = 0,
  plan?: PartyPlan,
  onTurn?: TurnWatcher,
): TrainerBattleResult {
  return playOut(party, trainer, seed, weather, potions, plan, onTurn).result;
}

/**
 * Fights in a row, as a way past several trainers is walked: the party carries
 * the health each fight left it with, and the pack its Potions, into the next.
 * Nobody levels between fights, which leans the other way, and nothing heals
 * but the pack. The answer is how many of the trainers were beaten, in order,
 * before the party was.
 */
export function playTrainerSeries(
  party: readonly Pokemon[],
  trainers: readonly TrainerBattle[],
  seed: number,
  potions = 0,
): { readonly beaten: number; readonly won: boolean } {
  let left = potions;
  for (const [index, trainer] of trainers.entries()) {
    const standing = party.filter((pokemon) => !pokemon.isFainted);
    if (standing.length === 0) {
      return { beaten: index, won: false };
    }
    const fight = playOut(standing, trainer, seed + index * 104_729, null, left);
    if (!fight.result.won) {
      return { beaten: index, won: false };
    }
    left -= fight.result.potionsUsed;
    // Whoever is out leaves with what the fight left them; whoever went out
    // and is not out any more fainted, because only a faint replaces anybody.
    const out = new Map(
      playerCombatants(fight.state).map((combatant) => [combatant.pokemon, combatant.currentHp]),
    );
    for (const pokemon of fight.sentOut) {
      pokemon.currentHp = out.get(pokemon) ?? 0;
    }
  }
  return { beaten: trainers.length, won: true };
}

/** One whole fight, and the state and who was sent out at its end. */
function playOut(
  party: readonly Pokemon[],
  trainer: TrainerBattle,
  seed: number,
  weather: WeatherId | null,
  potions: number,
  plan?: PartyPlan,
  onTurn?: TurnWatcher,
): {
  readonly result: TrainerBattleResult;
  readonly state: BattleState;
  readonly sentOut: ReadonlySet<Pokemon>;
} {
  const rng = createSeededRng(seed);
  const random = (): number => rng.next();
  const maximum = party.reduce((total, pokemon) => total + pokemon.maxHp, 0);
  // A trainer who fields two is fielded against two, because a raid deploys a
  // party and the engine refuses the second slot when there is nobody for it.
  let state = createTrainerBattleState(party[0], trainer, weather, party[1] ?? null);
  const sentOut = new Set<Pokemon>(
    playerCombatants(state).map((combatant) => combatant.pokemon),
  );
  // The engine counts the bench, as the game's battle screen hands it the
  // party: a Pokemon that has been out is never sent again here and its own HP
  // is never written back, so the bench is whoever has not been out yet.
  const benched = (): readonly Pokemon[] => party.filter((pokemon) => !sentOut.has(pokemon));
  state = { ...state, playerParty: benched() };
  let left = potions;
  let turns = 0;
  // A combatant owns its HP while it is out and this harness never writes it
  // back to the Pokemon, so the party's own `currentHp` is not the fight's:
  // whoever is out is read off the state, anyone who has been out and is not is
  // at zero (this harness only ever replaces a Pokemon that fainted), and
  // everyone still on the bench is untouched. Reading the party object instead
  // reported a wiped team as three quarters healthy.
  const healthLeft = (): number => {
    if (maximum === 0) {
      return 0;
    }
    const standing = playerCombatants(state).reduce(
      (total, combatant) => total + combatant.currentHp,
      0,
    );
    const bench = party
      .filter((pokemon) => !sentOut.has(pokemon))
      .reduce((total, pokemon) => total + pokemon.maxHp, 0);
    return (standing + bench) / maximum;
  };
  const ended = (result: TrainerBattleResult) => ({ result, state, sentOut });
  const lost = () => ended({ won: false, healthLeft: 0, potionsUsed: potions - left, turns });
  /** Whoever on the field most wants the Potion, if anybody is worth one. */
  const drinker = (): SlotRef | null => {
    let worst: SlotRef | null = null;
    let worstShare = 1;
    for (const ref of engagedSlots(state, 'player')) {
      const combatant = unitAt(state, ref)!;
      const max = combatant.pokemon.maxHp;
      const share = combatant.currentHp / max;
      const wouldRestore = Math.min(POTION_HP, max - combatant.currentHp);
      if (share <= DRINK_BELOW && wouldRestore >= max * DRINK_WORTH && share < worstShare) {
        worst = ref;
        worstShare = share;
      }
    }
    return worst;
  };

  // The plan's opening moves, by the Pokemon that opens with each, and who has
  // used theirs: a move a member opens with is used once.
  const openers = new Map<Pokemon, string>();
  party.forEach((pokemon, index) => {
    const opener = plan?.openers[index];
    if (opener !== undefined) {
      openers.set(pokemon, opener);
    }
  });
  const opened = new Set<Pokemon>();
  const openingPlay = (current: BattleState, ref: SlotRef): { moveIndex: number; target?: SlotRef } | null => {
    const combatant = unitAt(current, ref);
    const opener = combatant ? openers.get(combatant.pokemon) : undefined;
    if (!combatant || opener === undefined || opened.has(combatant.pokemon)) {
      return null;
    }
    const moveIndex = combatant.moves.findIndex((move) => move.base.name === opener && move.pp > 0);
    if (moveIndex < 0) {
      return null;
    }
    const move = combatant.moves[moveIndex].base;
    const landsOn = engagedSlots(current, opposing(ref.side))
      .filter((foe) => !isUselessMove(current, ref, move, foe))
      .sort((left, right) => (unitAt(current, right)?.pokemon.stats.speed ?? 0) - (unitAt(current, left)?.pokemon.stats.speed ?? 0));
    if (landsOn.length === 0) {
      return null;
    }
    opened.add(combatant.pokemon);
    return { moveIndex, target: landsOn[0] };
  };

  for (let turn = 0; turn < 400 && state.outcome === 'active'; turn += 1) {
    const before = state;
    let said: readonly BattleEvent[];
    const thirsty = left > 0 ? drinker() : null;
    if (thirsty) {
      const combatant = unitAt(state, thirsty)!;
      const max = combatant.pokemon.maxHp;
      left -= 1;
      state = healSlot(state, thirsty, Math.min(max, combatant.currentHp + POTION_HP));
      ({ state, events: said } = resolveEnemyTurn(state, random));
    } else {
      const choices = engagedSlots(state, 'player').map((ref) => ({
        slot: ref.slot,
        ...(openingPlay(state, ref) ?? bestPlayFor(state, ref)),
      }));
      ({ state, events: said } = resolveTurn(state, choices, random));
    }
    turns += 1;
    onTurn?.(before, said);
    // Anybody who went down is replaced from the bench, slot by slot. The
    // battle is only lost once there is nobody for any empty slot.
    for (const ref of slotsOf(state, 'player')) {
      const combatant = unitAt(state, ref);
      if (!combatant || combatant.currentHp > 0 || state.outcome === 'victory') {
        continue;
      }
      const next = party.find((pokemon) => !sentOut.has(pokemon) && !pokemon.isFainted);
      if (!next) {
        continue;
      }
      sentOut.add(next);
      state = replacePlayerPokemon({ ...state, playerParty: benched() }, next, ref.slot).state;
      state = { ...state, playerParty: benched() };
    }
    if (state.outcome === 'defeat') {
      return lost();
    }
    // A turn that changed nothing - everything out of PP - is a stalemate.
    if (state === before) {
      return lost();
    }
  }
  return state.outcome === 'victory'
    ? ended({ won: true, healthLeft: healthLeft(), potionsUsed: potions - left, turns })
    : lost();
}

/** A Potion drunk, written straight onto the slot that drank it. */
const healSlot = (state: BattleState, ref: SlotRef, currentHp: number): BattleState => {
  const combatant = unitAt(state, ref)!;
  const healed = { ...combatant, currentHp };
  return ref.slot === 0
    ? { ...state, player: healed }
    : { ...state, playerPartner: healed };
};

/** The share of `trials` this party wins, seeded so the answer never moves. */
export function trainerWinRate(
  party: MeasuredParty,
  trainer: TrainerBattle,
  trials = 200,
  seed = 0x51ede,
  weather: WeatherId | null = null,
  potions = 0,
): number {
  return trainerMeasure(party, trainer, trials, seed, weather, potions).winRate;
}

/** The same fight, with what winning it cost as well as how often it is won. */
export function trainerMeasure(
  party: MeasuredParty,
  trainer: TrainerBattle,
  trials = 200,
  seed = 0x51ede,
  weather: WeatherId | null = null,
  potions = 0,
): {
  readonly winRate: number;
  readonly healthLeftOnWin: number;
  readonly potionsOnWin: number;
} {
  let wins = 0;
  let health = 0;
  let drunk = 0;
  for (let trial = 0; trial < trials; trial += 1) {
    const result = playTrainerBattle(
      [...party.build()],
      trainer,
      seed + trial * 7919,
      weather,
      potions,
      party.plan,
    );
    if (result.won) {
      wins += 1;
      health += result.healthLeft;
      drunk += result.potionsUsed;
    }
  }
  return {
    winRate: wins / trials,
    healthLeftOnWin: wins === 0 ? 0 : health / wins,
    potionsOnWin: wins === 0 ? 0 : drunk / wins,
  };
}
