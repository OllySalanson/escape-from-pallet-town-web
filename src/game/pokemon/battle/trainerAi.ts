import { MoveCategory, MoveTarget, targetsTheOtherSide, type MoveBase } from '../MoveBase';
import { PokemonType } from '../PokemonType';
import { absorbs, blocksBoost, blocksCondition } from './abilityHooks';
import {
  abilityCarrier,
  effectiveWeather,
  engagedSlots,
  getCombatantTypes,
  opposing,
  unitAt,
  type BattleCombatant,
  type BattleState,
  type SlotRef,
} from './battleEngine';
import { calculateDamage, type RandomSource } from './damage';
import { PrimaryStatus, typeRefusesStatus } from './status';
import { STAT_STAGE_LIMIT } from './statStages';
import { getTypeEffectiveness } from './typeChart';
import { WeatherId } from './weather';

/**
 * How a foe chooses a move.
 *
 * **No foe wastes a turn** (Olly, 22 Dec 2026: a new phone player spent five
 * minutes and 250 taps on a roadside HIKER whose DIGLETT threw sand into eyes
 * that "won't go lower!", and there is no running from a trainer).
 * `movesWorthATurn` is that rule and every foe is held to it, wild or trainer,
 * whichever way it then chooses: never a move that can do nothing, and never
 * the same makes-you-worse move twice running.
 *
 * Past that, every enemy in this game picks at random from what is left
 * (`chooseEnemyMove`), which is right for a wild Pokemon and for the hunters,
 * whom Olly ruled easy - and wrong for a gym, whose whole design is a
 * combo the leader plays on purpose. A Staryu that might use Rain Dance on any
 * turn, or never, and throws Water at a Water Absorb Poliwag, is not a puzzle
 * anybody can be asked to read.
 *
 * So `gym` is a port of the first three of FireRed's own trainer AI scripts,
 * read off pret/pokefirered's `data/battle_ai_scripts.s` and run the way
 * `BattleAI_ChooseMoveOrAction` runs them: every move it could use starts on
 * 100, each script adds to or takes from that, and the highest score is used,
 * a tie broken at random.
 *
 *  1. **`AI_CheckBadMove`: never a move that will fail.** A move the target's
 *     type is immune to (-10); one an ability on the target swallows - Water
 *     Absorb, Volt Absorb, Flash Fire, Levitate, Soundproof (-12, -10); a
 *     status on a target already carrying one or refusing it (-10, confusion on
 *     the confused -5); a stat already at its cap, or held by Keen Eye, Hyper
 *     Cutter or Clear Body (-10); Rain Dance in the rain and Sunny Day in the
 *     sun (-8); Leech Seed on a Grass type or the already seeded (-10); and a
 *     move that faints the user (`AI_CBM_Explosion`) when it is the user's
 *     last and the target has somebody behind it (-10), or both are down to
 *     their last (-1). And from `AI_CheckViability`, Recover at full health
 *     (-3), and `AI_CV_SelfKO`: a move that faints the user is held back while
 *     it is healthy and slower, more so against a target that has raised its
 *     evasion, and reached for once its HP is low - so Koga's Koffing blows
 *     itself up as a parting shot, not on the turn it arrives.
 *  2. **`AI_TryToFaint`: the knockout when it is there.** A move expected to
 *     knock the target out is +4 (+6 for a move with priority, as FireRed's
 *     Quick Attack; nothing for one that faints the user); any other damaging
 *     move that is not the hardest hitting against that target is -1.
 *  3. **`AI_SetupFirstTurn`: set up on the battle's first turn.** A move whose
 *     effect is on FireRed's list - a stat raised or lowered, poison,
 *     paralysis, confusion, Leech Seed - is +2 on turn one, unless a roll under
 *     80 of 256 says not this time. And from `AI_CheckViability`, the one rule
 *     the gym's own combo needs: Rain Dance is +1 when the user is faster than
 *     its target or swims in the rain (Swift Swim), -1 when it is under 40% of
 *     its HP. In a double battle a partner that swims counts as the user
 *     swimming - FireRed's AI never thought about a partner, and the setter
 *     beside a swimmer is the point of the fight.
 *
 * In a double battle each foe is scored as a target and the best (move, target)
 * pair is used, as FireRed scores a move against the battler it would hit.
 *
 * Only trainers marked `ai: 'gym'` choose this way (`TrainerBattle.ai`).
 */

export type TrainerAi = 'gym';

export interface TrainerMoveChoice {
  readonly moveIndex: number;
  readonly target?: SlotRef;
}

const BASE_SCORE = 100;

/** `if_random_less_than 80`: the roll that skips the turn-one bonus. */
const SETUP_SKIP_BELOW = 80 / 256;

/**
 * Whether this move, used on this target now, would do nothing at all - the
 * question `AI_CheckBadMove` asks, answered as the engine would answer it.
 * Exported because the measuring harness asks it too: a measured player who
 * opens with Thunder Wave does not throw it at a Ground type or at a foe that
 * is already paralysed (`trainerMeasure.ts`).
 */
export function isUselessMove(
  state: BattleState,
  user: SlotRef,
  move: MoveBase,
  target: SlotRef | undefined,
): boolean {
  return badMoveScore(state, user, move, target) < 0;
}

/** What `AI_CheckBadMove` takes off a move, zero when it has nothing against it. */
function badMoveScore(
  state: BattleState,
  user: SlotRef,
  move: MoveBase,
  target: SlotRef | undefined,
): number {
  const self = unitAt(state, user);
  if (!self) {
    return 0;
  }
  // The field's own effects first: they land on nobody.
  const weather = state.weather?.id ?? null;
  if (move.effects.weather !== undefined && weather === move.effects.weather) {
    return -8;
  }
  // Recover at full health heals nothing (`AI_CV_Heal`, at full HP).
  if (move.healing > 0 && self.currentHp >= self.pokemon.maxHp) {
    return -3;
  }
  if (move.target === MoveTarget.Self) {
    for (const boost of move.effects.boosts) {
      const stage = self.statStages[boost.stat];
      if ((boost.stages > 0 && stage >= STAT_STAGE_LIMIT) || (boost.stages < 0 && stage <= -STAT_STAGE_LIMIT)) {
        return -10;
      }
    }
    return 0;
  }
  const foe = target ? unitAt(state, target) : null;
  if (!foe || foe.currentHp <= 0) {
    return 0;
  }
  // Snore out of its sleep only fails.
  if (move.whileAsleep && self.primaryStatus !== PrimaryStatus.Sleep) {
    return -8;
  }
  // So does Fake Out once its first turn is over.
  if (move.rule === 'first-turn' && (state.turnsPlayed ?? 0) > (self.newUntil ?? 0)) {
    return -8;
  }
  const types = getCombatantTypes(foe);
  const carrier = abilityCarrier(foe);
  const damaging = move.category !== MoveCategory.Status && move.power > 0;
  // A move that cannot touch the target at all, as the chart has it. A status
  // move is asked too where it carries a status, which is FireRed's Thunder
  // Wave on a Ground type; a stat change from Growl reaches a Ghost.
  if ((damaging || move.effects.status !== undefined) && !move.typeless && getTypeEffectiveness(move.type, types) === 0) {
    return -10;
  }
  // `AI_CBM_DreamEater`: nothing awake can be fed on.
  if (move.onlyAsleep && foe.primaryStatus !== PrimaryStatus.Sleep) {
    return -8;
  }
  const absorbed = absorbs(carrier, move);
  if (absorbed) {
    return absorbed.blocks ? -10 : -12;
  }
  if (damaging) {
    return 0;
  }
  const { status } = move.effects;
  if (status === 'confusion') {
    if (foe.confusionTurns > 0) {
      return -5;
    }
    if (blocksCondition(carrier, 'confusion')) {
      return -10;
    }
  } else if (status !== undefined) {
    if (foe.primaryStatus !== null || typeRefusesStatus(status, types) || blocksCondition(carrier, status)) {
      return -10;
    }
  }
  for (const boost of move.effects.boosts) {
    const stage = foe.statStages[boost.stat];
    if (boost.stages < 0 && (stage <= -STAT_STAGE_LIMIT || blocksBoost(carrier, boost.stat))) {
      return -10;
    }
    if (boost.stages > 0 && stage >= STAT_STAGE_LIMIT) {
      return -10;
    }
  }
  if (move.effects.seed) {
    if (foe.seededBy !== null || types.includes(PokemonType.Grass)) {
      return -10;
    }
  }
  return 0;
}

/**
 * `AI_CBM_Explosion`: the last one standing does not throw itself away while
 * the other side still has somebody to send in. Its own question rather than
 * part of `badMoveScore`, because a blast is never a move that does nothing: a
 * wild Voltorb, which is always its side's last, may still go off.
 */
function lastStandScore(state: BattleState, user: SlotRef, move: MoveBase, target: SlotRef | undefined): number {
  if (!move.userFaints || !target || aliveBehind(state, user.side) > 0) {
    return 0;
  }
  return aliveBehind(state, target.side) > 0 ? -10 : -1;
}

/**
 * A move whose whole point is to leave the other side worse off: a stat
 * lowered, a status, a seed. Twice running it is the same line read again.
 */
export const makesYouWorse = (move: MoveBase): boolean =>
  move.category === MoveCategory.Status &&
  targetsTheOtherSide(move.target) &&
  (move.effects.boosts.length > 0 || move.effects.status !== undefined || move.effects.seed);

/**
 * The moves a foe may choose from this turn, by their places in its moveset:
 * what it can pay for, less any that would do nothing to anybody it could be
 * aimed at (`isUselessMove`). A Pokemon with nothing else goes back to what it
 * has, because a foe that can only glare still has a turn to take. Empty means
 * nothing can be paid for, which is Struggle's turn.
 */
export function movesWorthATurn(state: BattleState, user: SlotRef): readonly number[] {
  const self = unitAt(state, user);
  if (!self) {
    return [];
  }
  const targets = engagedSlots(state, opposing(user.side));
  const payable = self.moves.flatMap((move, index) => (move.pp > 0 ? [index] : []));
  const useful = payable.filter(
    (index) => targets.length === 0 || targets.some((target) => !isUselessMove(state, user, self.moves[index].base, target)),
  );
  return useful.length > 0 ? useful : payable;
}

/**
 * One of several moves a foe would as soon use, at random, and never the same
 * makes-you-worse move twice running.
 *
 * **It hits as often as it would with no such rule**, which is the half that
 * matters: a foe that growled half its turns and may not growl twice would
 * otherwise attack two turns in three, and the first fights of the game are
 * won on the turns a foe spends growling (measured, 22 Dec 2026: THE APPLE
 * CART's DODUO fell from beaten eight times in ten to six). So the move used
 * last is left out of the hat whatever it was, and when an attack comes out of
 * it any of its attacks may be the one, the last included. Over a fight every
 * move still comes up as often as every other. A foe with one attack and one
 * growl turns and turns about.
 */
export function drawMove<T extends { readonly move: MoveBase }>(
  choices: readonly T[],
  last: MoveBase | null,
  random: RandomSource,
): T {
  const draw = (hat: readonly T[]): T => hat[Math.floor(Math.min(0.999999, Math.max(0, random())) * hat.length)];
  const others = choices.filter((choice) => choice.move !== last);
  if (others.length === 0 || others.length === choices.length) {
    return draw(choices);
  }
  const drawn = draw(others);
  if (makesYouWorse(drawn.move) || (last !== null && makesYouWorse(last))) {
    return drawn;
  }
  return draw(choices.filter((choice) => !makesYouWorse(choice.move)));
}

/**
 * `count_alive_pokemon`: how many of a side's party could still be sent in,
 * not counting whoever is on the field.
 */
function aliveBehind(state: BattleState, side: SlotRef['side']): number {
  const onField = engagedSlots(state, side).map((ref) => unitAt(state, ref)?.pokemon);
  if (side === 'enemy') {
    return (state.trainer?.party ?? []).slice(state.enemySentOut).filter((pokemon) => !pokemon.isFainted).length;
  }
  return (state.playerParty ?? []).filter((pokemon) => !pokemon.isFainted && !onField.includes(pokemon)).length;
}

/** A combatant's HP as FireRed's `if_hp_less_than` reads it: a whole percentage. */
const hpPercent = (combatant: BattleCombatant): number =>
  Math.floor((combatant.currentHp * 100) / Math.max(1, combatant.pokemon.maxHp));

/**
 * `AI_CV_SelfKO`, line for line: a move that faints the user is marked down
 * against a target that has raised its evasion, marked down while the user is
 * healthy (by three when it is also the faster, by one past half its HP), and
 * marked up once its HP is low. Each `if_random_less_than N` is a roll under
 * N of 256.
 */
function selfKoViability(
  state: BattleState,
  user: SlotRef,
  move: MoveBase,
  target: SlotRef | undefined,
  random: RandomSource,
): number {
  if (!move.userFaints) {
    return 0;
  }
  const self = unitAt(state, user)!;
  const foe = target ? unitAt(state, target) : null;
  const roll = (below: number): boolean => random() * 256 < below;
  let score = 0;
  const evasion = foe?.statStages.evasion ?? 0;
  if (evasion >= 1) {
    score -= 1;
    if (evasion >= 4 && !roll(128)) {
      score -= 1;
    }
  }
  const hp = hpPercent(self);
  const targetFaster = foe !== null && foe.pokemon.stats.speed > self.pokemon.stats.speed;
  if (hp >= 80 && !targetFaster) {
    return roll(50) ? score : score - 3;
  }
  if (hp > 50) {
    return roll(50) ? score : score - 1;
  }
  if (!roll(128)) {
    score += 1;
  }
  if (hp <= 30 && !roll(50)) {
    score += 1;
  }
  return score;
}

/** What one swing is expected to take off this target: a middling roll, no critical hit. */
function expectedDamage(state: BattleState, attacker: BattleCombatant, defender: BattleCombatant, move: MoveBase): number {
  if (move.category === MoveCategory.Status || move.power <= 0) {
    return 0;
  }
  if (absorbs(abilityCarrier(defender), move)) {
    return 0;
  }
  const hits = move.hits ? (move.hits.min + move.hits.max) / 2 : 1;
  return (
    calculateDamage(
      attacker.pokemon,
      defender.pokemon,
      move,
      () => 0.5,
      attacker.statStages,
      defender.statStages,
      effectiveWeather(state),
      { attacker: abilityCarrier(attacker), defender: abilityCarrier(defender) },
    ).damage * hits
  );
}

/** FireRed's list of effects `AI_SetupFirstTurn` encourages on turn one, read as this game's effects. */
function isSetupMove(move: MoveBase): boolean {
  if (move.category !== MoveCategory.Status) {
    return false;
  }
  const { boosts, status, seed } = move.effects;
  return boosts.length > 0 || status === 'poison' || status === 'paralysis' || status === 'confusion' || seed;
}

/** Whether anybody on this side swims in the rain. */
function sideSwims(state: BattleState, user: SlotRef): boolean {
  return engagedSlots(state, user.side).some((ref) => {
    const combatant = unitAt(state, ref);
    return combatant !== null && combatant.pokemon.base.abilityId === 'swift-swim';
  });
}

/** `AI_CV_RainDance` and `AI_CV_SunnyDay`, the part of them this game can say. */
function weatherViability(state: BattleState, user: SlotRef, move: MoveBase, target: SlotRef | undefined): number {
  const wanted = move.effects.weather;
  if (wanted === undefined) {
    return 0;
  }
  const self = unitAt(state, user)!;
  if (self.currentHp < self.pokemon.maxHp * 0.4) {
    return -1;
  }
  if (wanted !== WeatherId.Rain) {
    // Sunny Day's +1 is for clearing another weather, which no shipped fight has.
    const weather = state.weather?.id ?? null;
    return weather !== null && weather !== wanted ? 1 : 0;
  }
  const foe = target ? unitAt(state, target) : null;
  const faster = foe !== null && self.pokemon.stats.speed > foe.pokemon.stats.speed;
  return faster || sideSwims(state, user) ? 1 : 0;
}

/**
 * The move a trainer marked `gym` uses this turn, and who it is aimed at.
 * Null when it has nothing it can pay for, which the engine turns into
 * Struggle exactly as it does for a random chooser.
 */
export function chooseTrainerMove(
  state: BattleState,
  user: SlotRef,
  random: RandomSource,
): TrainerMoveChoice | null {
  const self = unitAt(state, user);
  if (!self) {
    return null;
  }
  const foes = engagedSlots(state, opposing(user.side));
  const targets: readonly (SlotRef | undefined)[] = foes.length > 0 ? foes : [undefined];
  const firstTurn = (state.turnsPlayed ?? 0) === 0;
  const scored: { readonly moveIndex: number; readonly move: MoveBase; readonly target?: SlotRef; readonly score: number }[] = [];
  const worth = movesWorthATurn(state, user);
  self.moves.forEach((move, moveIndex) => {
    if (!worth.includes(moveIndex)) {
      return;
    }
    const base = move.base;
    // A move that lands on the user or the field is scored once; one aimed at a
    // foe is scored against each, and a spread move against the worst of them.
    const aims: readonly (SlotRef | undefined)[] =
      base.target === MoveTarget.Self || base.effects.weather !== undefined ? [targets[0]] : targets;
    for (const target of aims) {
      let score = BASE_SCORE + badMoveScore(state, user, base, target) + lastStandScore(state, user, base, target);
      const foe = target ? unitAt(state, target) : null;
      if (foe && base.category !== MoveCategory.Status && base.power > 0) {
        const damage = expectedDamage(state, self, foe, base);
        if (damage >= foe.currentHp && damage > 0) {
          score += base.userFaints ? 0 : base.priority > 0 ? 6 : 4;
        } else if (!base.userFaints) {
          // `get_how_powerful_move_is` leaves a move that faints the user out of
          // the comparison both ways (`sDiscouragedPowerfulMoveEffects`): it is
          // never the strongest hit, and never marked down for not being it.
          const strongest = Math.max(
            ...self.moves
              .filter((other) => other.pp > 0 && !other.base.userFaints)
              .map((other) => expectedDamage(state, self, foe, other.base)),
          );
          if (damage < strongest) {
            score -= 1;
          }
        }
      }
      if (firstTurn && isSetupMove(base) && random() >= SETUP_SKIP_BELOW) {
        score += 2;
      }
      score += weatherViability(state, user, base, target);
      score += selfKoViability(state, user, base, target, random);
      scored.push({
        moveIndex,
        move: base,
        ...(base.target === MoveTarget.Self || base.effects.weather !== undefined || target === undefined
          ? {}
          : { target }),
        score,
      });
    }
  });
  if (scored.length === 0) {
    return null;
  }
  const bestOf = (entries: typeof scored): typeof scored => {
    const top = Math.max(...entries.map((entry) => entry.score));
    return entries.filter((entry) => entry.score === top);
  };
  // The best there is, unless that is only what it used last to make the
  // other side worse: then the next best.
  const again = (entry: (typeof scored)[number]): boolean => entry.move === self.lastMove && makesYouWorse(entry.move);
  const best = bestOf(scored);
  const fresh = scored.filter((entry) => !again(entry));
  const chosen = drawMove(best.every(again) && fresh.length > 0 ? bestOf(fresh) : best, self.lastMove, random);
  return { moveIndex: chosen.moveIndex, ...(chosen.target ? { target: chosen.target } : {}) };
}
