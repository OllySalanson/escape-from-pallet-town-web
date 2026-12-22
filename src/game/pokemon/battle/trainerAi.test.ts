import { describe, expect, it } from 'vitest';
import { createSeededRng } from '../../run/rng';
import { createRunTrainerEncounters } from '../../world/trainers';
import { MISTY_BOSS_ID } from '../../world/valeQuarters';
import { Move } from '../Move';
import { MOVE_CATALOGUE } from '../moveCatalogue';
import { Pokemon } from '../Pokemon';
import { getSpeciesById } from '../species';
import { PrimaryStatus } from './status';
import { WeatherId } from './weather';
import {
  chooseEnemyMove,
  createBattleState,
  createTrainerBattleState,
  resolveEnemyTurn,
  resolveTurn,
  slotRef,
  unitAt,
  type BattleState,
  type TrainerBattle,
} from './battleEngine';
import { chooseTrainerMove, isUselessMove, makesYouWorse, movesWorthATurn } from './trainerAi';

/** A Pokemon knowing exactly these moves. */
const mon = (speciesId: string, level: number, moves: readonly string[]): Pokemon => {
  const pokemon = new Pokemon(getSpeciesById(speciesId)!, level);
  pokemon.moves = moves.map((name) => new Move(Object.values(MOVE_CATALOGUE).find((move) => move.name === name)!));
  return pokemon;
};

const trainer = (party: readonly Pokemon[], ai: TrainerBattle['ai'] | null = 'gym', unitCount = 1): TrainerBattle => ({
  id: 'test-trainer',
  name: 'TEST',
  party,
  unitCount,
  ...(ai ? { ai } : {}),
});

/** The move the trainer's lead picks, over many seeds. */
const picks = (state: BattleState, seeds = 60): readonly string[] =>
  Array.from({ length: seeds }, (_, seed) => {
    const rng = createSeededRng(seed + 1);
    const choice = chooseTrainerMove(state, slotRef('enemy', 0), () => rng.next())!;
    return unitAt(state, slotRef('enemy', 0))!.moves[choice.moveIndex].base.name;
  });

describe("a gym trainer's AI (FireRed's own, ported)", () => {
  it('never throws Water at a Water Absorb', () => {
    const state = createTrainerBattleState(
      mon('poliwag', 15, ['Bubble']),
      trainer([mon('staryu', 15, ['Water Gun', 'Tackle'])]),
    );
    expect(new Set(picks(state))).toEqual(new Set(['Tackle']));
  });

  it('never paralyses a Ground type, or a foe already carrying a status', () => {
    const ground = createTrainerBattleState(
      mon('geodude', 15, ['Tackle']),
      trainer([mon('pikachu', 15, ['Thunder Wave', 'Quick Attack'])]),
    );
    expect(picks(ground)).not.toContain('Thunder Wave');
    const asleep = createTrainerBattleState(
      mon('bulbasaur', 15, ['Tackle']),
      trainer([mon('pikachu', 15, ['Thunder Wave', 'Quick Attack'])]),
    );
    const sleeping: BattleState = { ...asleep, player: { ...asleep.player, primaryStatus: PrimaryStatus.Sleep } };
    expect(isUselessMove(sleeping, slotRef('enemy', 0), MOVE_CATALOGUE['thunder-wave'], slotRef('player', 0))).toBe(true);
    expect(picks(sleeping)).not.toContain('Thunder Wave');
  });

  it('takes the knockout when it is there, and the strongest hit when it is not', () => {
    const fresh = createTrainerBattleState(
      mon('pidgey', 15, ['Tackle']),
      trainer([mon('pikachu', 15, ['Thunder Shock', 'Quick Attack'])]),
    );
    expect(new Set(picks(fresh))).toEqual(new Set(['Thunder Shock']));
    // On its last legs a Quick Attack knocks it out first, which FireRed's
    // `AI_TryToFaint` scores above a slower knockout.
    const hurt: BattleState = { ...fresh, player: { ...fresh.player, currentHp: 1 } };
    expect(new Set(picks(hurt))).toEqual(new Set(['Quick Attack']));
  });

  it("sets Misty's rain on the battle's first turn, and never again in the rain", () => {
    const misty = createRunTrainerEncounters().find((one) => one.bossId === MISTY_BOSS_ID)!.trainer;
    const state = createTrainerBattleState(
      new Pokemon(getSpeciesById('charmander')!, 15),
      misty,
      null,
      new Pokemon(getSpeciesById('pidgey')!, 15),
    );
    expect(state.unitCount).toBe(2);
    expect(new Set(picks(state))).toEqual(new Set(['Rain Dance']));
    const raining: BattleState = { ...state, weather: { id: WeatherId.Rain, turnsRemaining: 4 }, turnsPlayed: 1 };
    expect(picks(raining)).not.toContain('Rain Dance');
    // And the turn really plays it: rain over the field after turn one.
    const rng = createSeededRng(7);
    const after = resolveTurn(state, [{ slot: 0, moveIndex: 0 }, { slot: 1, moveIndex: 0 }], () => rng.next()).state;
    expect(after.weather?.id).toBe(WeatherId.Rain);
    expect(after.turnsPlayed).toBe(1);
  });

  /**
   * FireRed's `AI_CV_SelfKO` and `AI_CBM_Explosion`: a Koffing that knows
   * Self-Destruct keeps it while it is healthy - it is not the strongest hit to
   * be chosen for being strong - reaches for it once its HP is low, never
   * throws it at a Ghost, and as the last one standing never throws itself
   * away while the other side has somebody to send in.
   */
  it('holds Self-Destruct back while healthy, and reaches for it when low', () => {
    const fresh = createTrainerBattleState(
      mon('sandshrew', 20, ['Scratch']),
      trainer([mon('koffing', 20, ['Self-Destruct', 'Smog']), mon('grimer', 19, ['Pound'])]),
    );
    const healthy = picks(fresh, 120);
    expect(healthy.filter((name) => name === 'Self-Destruct').length).toBeLessThan(healthy.length / 4);
    const low: BattleState = { ...fresh, enemy: { ...fresh.enemy, currentHp: 5 } };
    const late = picks(low, 120);
    expect(late.filter((name) => name === 'Self-Destruct').length).toBeGreaterThan(late.length / 2);
  });

  it('never blows up on a Ghost, nor as its last against a side with somebody behind', () => {
    const ghost = createTrainerBattleState(
      mon('gastly', 20, ['Lick']),
      trainer([mon('koffing', 20, ['Self-Destruct', 'Smog']), mon('grimer', 19, ['Pound'])]),
    );
    const lowOnAGhost: BattleState = { ...ghost, enemy: { ...ghost.enemy, currentHp: 5 } };
    expect(picks(lowOnAGhost)).not.toContain('Self-Destruct');
    const last = createTrainerBattleState(
      mon('sandshrew', 20, ['Scratch']),
      trainer([mon('koffing', 20, ['Self-Destruct', 'Smog'])]),
    );
    const lastLow: BattleState = {
      ...last,
      enemy: { ...last.enemy, currentHp: 5 },
      playerParty: [last.player.pokemon, mon('pidgey', 20, ['Tackle'])],
    };
    expect(picks(lastLow)).not.toContain('Self-Destruct');
  });

  it('leaves every trainer not marked for it choosing at random, among what does something', () => {
    const state = createTrainerBattleState(
      mon('poliwag', 15, ['Bubble']),
      trainer([mon('staryu', 15, ['Water Gun', 'Tackle', 'Harden'])], null),
    );
    // What the enemy spent PP on is what it chose, whatever the move then did.
    const used = new Set<string>();
    for (let seed = 1; seed <= 40; seed += 1) {
      const rng = createSeededRng(seed);
      const enemy = resolveTurn(state, 0, () => rng.next()).state.enemy;
      for (const move of enemy.moves) {
        if (move.pp < move.base.pp) {
          used.add(move.base.name);
        }
      }
    }
    expect(used).toEqual(new Set(['Tackle', 'Harden']));
  });
});

/** What a foe is left to choose from, by name. */
const worth = (state: BattleState): readonly string[] =>
  movesWorthATurn(state, slotRef('enemy', 0)).map((index) => state.enemy.moves[index].base.name);
const move = (name: string) => Object.values(MOVE_CATALOGUE).find((each) => each.name === name)!;

/** Every move the foe uses over a fight nobody ends, the player drinking all the while. */
const usedOver = (opening: BattleState, turns: number, seed: number): readonly string[] => {
  const rng = createSeededRng(seed);
  const used: string[] = [];
  let state = opening;
  for (let turn = 0; turn < turns; turn += 1) {
    const played = resolveEnemyTurn(state, () => rng.next());
    used.push(...played.events.flatMap((event) => (event.type === 'used-move' && event.user === 'enemy' ? [event.move] : [])));
    state = { ...played.state, player: { ...played.state.player, currentHp: played.state.player.pokemon.maxHp } };
  }
  return used;
};

/**
 * HIKER PELL's DIGLETT threw sand for five minutes into eyes that "won't go
 * lower!" (a new phone player, 22 Dec 2026). Every foe is held to this, however
 * it chooses.
 */
describe('no foe wastes a turn', () => {
  const diglett = () => mon('diglett', 7, ['Sand Attack', 'Growl', 'Scratch']);

  it.each([
    ['a wild one', () => createBattleState(mon('bulbasaur', 8, ['Tackle']), diglett())],
    ['a trainer choosing at random', () => createTrainerBattleState(mon('bulbasaur', 8, ['Tackle']), trainer([diglett()], null))],
    ['a gym trainer', () => createTrainerBattleState(mon('bulbasaur', 8, ['Tackle']), trainer([diglett()]))],
  ])('%s never uses the same makes-you-worse move twice running', (_who, open) => {
    for (let seed = 1; seed <= 20; seed += 1) {
      const used = usedOver(open(), 14, seed);
      expect(used).toHaveLength(14);
      const again = used.filter((name, index) => index > 0 && name === used[index - 1] && makesYouWorse(move(name)));
      expect(again, used.join(', ')).toEqual([]);
    }
  });

  it('hits as often as it did when it could growl twice running: every move still comes up as often as every other', () => {
    const { enemy, ...rest } = createBattleState(mon('bulbasaur', 8, ['Tackle']), diglett());
    const rng = createSeededRng(7);
    const used: Record<string, number> = {};
    let last = enemy.lastMove;
    for (let turn = 0; turn < 6000; turn += 1) {
      const state = { ...rest, enemy: { ...enemy, lastMove: last } };
      last = enemy.moves[chooseEnemyMove(state, slotRef('enemy', 0), () => rng.next())!].base;
      used[last.name] = (used[last.name] ?? 0) + 1;
    }
    for (const name of ['Sand Attack', 'Growl', 'Scratch']) {
      expect(used[name] / 6000, name).toBeCloseTo(1 / 3, 1);
    }
  });

  it('hits again and again if it likes, and may build itself up again', () => {
    const state = createBattleState(mon('bulbasaur', 8, ['Tackle']), mon('shellder', 8, ['Tackle', 'Withdraw']));
    for (const name of ['Tackle', 'Withdraw']) {
      expect(worth({ ...state, enemy: { ...state.enemy, lastMove: move(name) } })).toEqual(['Tackle', 'Withdraw']);
    }
  });

  it('never picks a move that can no longer do anything', () => {
    const state = createBattleState(mon('bulbasaur', 8, ['Tackle']), diglett());
    const { player, enemy } = state;
    const blind = { ...player, statStages: { ...player.statStages, accuracy: -6 } };
    expect(worth({ ...state, player: blind })).toEqual(['Growl', 'Scratch']);

    const shell = { ...enemy, moves: [{ base: move('Withdraw'), pp: 5 }, { base: move('Tackle'), pp: 5 }] };
    expect(worth({ ...state, enemy: { ...shell, statStages: { ...enemy.statStages, defense: 6 } } })).toEqual(['Tackle']);

    const spore = { ...enemy, moves: [{ base: move('Stun Spore'), pp: 5 }, { base: move('Tackle'), pp: 5 }] };
    expect(worth({ ...state, enemy: spore })).toEqual(['Stun Spore', 'Tackle']);
    expect(worth({ ...state, enemy: spore, player: { ...player, primaryStatus: PrimaryStatus.Poison } })).toEqual(['Tackle']);

    const eater = { ...enemy, moves: [{ base: move('Dream Eater'), pp: 5 }, { base: move('Tackle'), pp: 5 }] };
    expect(worth({ ...state, enemy: eater })).toEqual(['Tackle']);
    expect(worth({ ...state, enemy: eater, player: { ...player, primaryStatus: PrimaryStatus.Sleep } })).toEqual(['Dream Eater', 'Tackle']);
  });

  it('never throws a move at a type it cannot touch while it has another', () => {
    const state = createBattleState(mon('gastly', 15, ['Lick']), mon('pidgey', 15, ['Tackle', 'Gust']));
    expect(worth(state)).toEqual(['Gust']);
  });

  it('still takes its turn when there is nothing better: a foe that knows only LEER glares again', () => {
    const state = createBattleState(mon('bulbasaur', 8, ['Tackle']), mon('machop', 8, ['Leer']));
    const glared = { ...state, enemy: { ...state.enemy, lastMove: move('Leer') } };
    expect(chooseEnemyMove(glared, slotRef('enemy', 0), () => 0.5)).toBe(0);
    expect(worth({ ...glared, player: { ...glared.player, statStages: { ...glared.player.statStages, defense: -6 } } })).toEqual(['Leer']);
    expect(worth({ ...state, enemy: { ...state.enemy, moves: [{ base: move('Leer'), pp: 0 }] } })).toEqual([]);
  });

  it('may still blow itself up in the wild, where it is always its side\'s last', () => {
    const state = createBattleState(mon('bulbasaur', 20, ['Tackle']), mon('koffing', 20, ['Self-Destruct', 'Smog']));
    expect(worth(state)).toEqual(['Self-Destruct', 'Smog']);
  });

  it('leaves SPLASH alone: a MAGIKARP does nothing because that is the joke', () => {
    const state = createBattleState(mon('bulbasaur', 15, ['Tackle']), mon('magikarp', 15, ['Splash', 'Tackle']));
    expect(worth(state)).toEqual(['Splash', 'Tackle']);
  });

  it('aims a status at the one of two who can still take it', () => {
    const pair = createTrainerBattleState(
      mon('bulbasaur', 15, ['Tackle']),
      trainer([mon('pikachu', 15, ['Thunder Wave']), mon('rattata', 15, ['Tackle'])], null, 2),
      null,
      mon('squirtle', 15, ['Tackle']),
    );
    const state: BattleState = { ...pair, player: { ...pair.player, primaryStatus: PrimaryStatus.Paralysis } };
    for (let seed = 1; seed <= 30; seed += 1) {
      const rng = createSeededRng(seed);
      const said = resolveEnemyTurn(state, () => rng.next()).events;
      expect(said.some((event) => event.type === 'status-already')).toBe(false);
    }
  });
});
