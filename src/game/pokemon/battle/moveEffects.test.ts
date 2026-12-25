import { describe, expect, it } from 'vitest';
import { MoveBase, MoveCategory, MoveCharge, MoveTarget } from '../MoveBase';
import { Move } from '../Move';
import { Pokemon } from '../Pokemon';
import { PokemonBase } from '../PokemonBase';
import { PokemonType } from '../PokemonType';
import {
  AGILITY,
  BITE,
  BODY_SLAM,
  DOUBLE_EDGE,
  DOUBLE_SLAP,
  DOUBLE_TEAM,
  METAL_CLAW,
  QUICK_ATTACK,
  SMOKESCREEN,
  SOLAR_BEAM,
  SYNTHESIS,
  TACKLE,
  THUNDER_WAVE,
} from '../moves';
import { BULBASAUR, CHARMANDER, JIGGLYPUFF, PIDGEY, PIKACHU, SQUIRTLE, getSpeciesById } from '../species';
import { MOVE_CATALOGUE } from '../moveCatalogue';
import { eventToMessage } from '../../scenes/battlePresentation';
import {
  createBattleState,
  createTrainerBattleState,
  lockedMove,
  replacePlayerPokemon,
  resolveEnemyTurn,
  resolveTurn,
  rollHitCount,
  type BattleEvent,
} from './battleEngine';
import { PrimaryStatus } from './status';
import { stagedAccuracy } from './statStages';

/**
 * What a move can now *say about itself*, and what the resolver does with it.
 *
 * Every one of these was unrepresentable before: a `MoveBase` was eight fields,
 * and the one status a move could inflict was found by matching its **name**
 * against a table of four strings inside `applyMove`. Nothing here names a move
 * in the engine - each behaviour is a data row on the move and a branch that
 * reads the row.
 *
 * No Phaser, as with the rest of the engine's tests: `resolveTurn` is pure and
 * returns `{ state, events }`, and that is the whole reason this file can exist.
 */

/**
 * A random source addressed by draw number, so a test can pin the one roll it
 * is about and leave the rest on a value that hits, does not crit and rolls the
 * middle of the damage spread. A turn draws in a fixed order - the enemy's move
 * choice, then for each side in turn order its accuracy, its critical roll, its
 * damage roll, and then one roll per secondary - so the index of the roll a test
 * cares about is stated beside it.
 */
const at = (overrides: Readonly<Record<number, number>>, fallback = 0.5): (() => number) => {
  let index = 0;
  return () => overrides[index++] ?? fallback;
};
const always = (): number => 0;
const never = (): number => 0.999999;

/** Every `used-move` line one side put out, in order. */
const movesUsedBy = (events: readonly BattleEvent[], user: 'player' | 'enemy'): string[] =>
  events
    .filter((event): event is Extract<BattleEvent, { type: 'used-move' }> => event.type === 'used-move')
    .filter((event) => event.user === user)
    .map((event) => event.move);

const moveOrder = (events: readonly BattleEvent[]): ('player' | 'enemy')[] =>
  events
    .filter((event): event is Extract<BattleEvent, { type: 'used-move' }> => event.type === 'used-move')
    .map((event) => event.user);

const types = (events: readonly BattleEvent[]): string[] => events.map((event) => event.type);
const find = <T extends BattleEvent['type']>(
  events: readonly BattleEvent[],
  type: T,
): Extract<BattleEvent, { type: T }> | undefined =>
  events.find((event): event is Extract<BattleEvent, { type: T }> => event.type === type);

/**
 * A Pokemon holding exactly the moves this test is about, in this order.
 *
 * Passing no moves gives a Pokemon that cannot act: `chooseEnemyMove` returns
 * null before it draws, so the turn is the player's alone and the draw numbers
 * above start at the player's accuracy roll. That is how a test about what one
 * move does keeps a second Pokemon's turn out of its arithmetic.
 */
const armed = (species: typeof BULBASAUR, level: number, ...moves: readonly MoveBase[]): Pokemon => {
  const pokemon = new Pokemon(species, level);
  pokemon.moves.splice(0, pokemon.moves.length, ...moves.map((move) => new Move(move)));
  return pokemon;
};

describe('the move data model', () => {
  it('normalizes every optional into something the resolver never has to guard', () => {
    expect(TACKLE.priority).toBe(0);
    expect(TACKLE.alwaysHits).toBe(false);
    expect(TACKLE.target).toBe(MoveTarget.Foe);
    expect(TACKLE.hits).toBeNull();
    expect(TACKLE.critStage).toBe(0);
    expect(TACKLE.effects.boosts).toEqual([]);
    expect(TACKLE.secondaries).toEqual([]);
    expect(TACKLE.hasEffects).toBe(false);
  });

  it('gives a secondary the move’s own target unless it names one', () => {
    // Bite's flinch lands on whoever was bitten; Metal Claw's Attack raise lands
    // on the user, which is the whole reason `MoveTarget` was ported.
    expect(BITE.secondaries[0]).toMatchObject({ chance: 30, flinch: true, target: MoveTarget.Foe });
    expect(METAL_CLAW.secondaries[0]).toMatchObject({ chance: 10, target: MoveTarget.Self });
    expect(METAL_CLAW.secondaries[0]?.boosts).toEqual([{ stat: 'attack', stages: 1 }]);
  });
});

describe('status declared on the move', () => {
  it('inflicts what the move says it inflicts, with no name in the engine', () => {
    const paralyser = new MoveBase({
      name: 'Nothing The Engine Has Heard Of',
      type: PokemonType.Normal,
      power: 0,
      accuracy: 100,
      pp: 10,
      category: MoveCategory.Status,
      effects: { status: PrimaryStatus.Paralysis },
    });
    const player = armed(PIKACHU, 20, paralyser);
    const result = resolveTurn(createBattleState(player, armed(PIDGEY, 5, TACKLE)), 0, always);

    expect(result.state.enemy.primaryStatus).toBe(PrimaryStatus.Paralysis);
  });

  it('respects type immunity, which the name-matching table never did', () => {
    // Thunder Wave is Electric, so a Ground type is immune - and used to be
    // paralysed anyway, because the status branch never asked the type chart
    // the damage branch was already asking. Nothing shipped is Ground, so this
    // is asserted against a made-up defender rather than a species.
    const diglett = new Pokemon(
      new PokemonBase({
        id: 'ground-thing',
        dexId: 0,
        name: 'Ground Thing',
        primaryType: PokemonType.Ground,
        baseStats: { hp: 40, attack: 40, defense: 40, spAttack: 40, spDefense: 40, speed: 40 },
        learnset: [{ level: 1, move: TACKLE }],
      }),
      10,
    );
    // Charmander rather than Pikachu: Pikachu's Static would paralyse the
    // Ground type from the other end when it tackled back, which is correct -
    // an ability is not a move and a Ground type is not immune to one - and
    // would prove nothing about the move's own type immunity.
    const player = armed(CHARMANDER, 20, THUNDER_WAVE);

    const result = resolveTurn(createBattleState(player, diglett), 0, always);

    expect(result.state.enemy.primaryStatus).toBeNull();
    expect(find(result.events, 'effectiveness')?.multiplier).toBe(0);
  });
});

describe('effect chance', () => {
  it('rolls each secondary on its own, and lands it on the roll that passes', () => {
    const player = armed(JIGGLYPUFF, 40, BODY_SLAM);
    const enemy = armed(PIDGEY, 40, TACKLE);
    // Pidgey outruns Jigglypuff, so the player acts second: draw 7 is its
    // Body Slam's one secondary, and 30 is the chance on it.
    const landed = resolveTurn(createBattleState(player, enemy), 0, at({ 7: 0.29 }));

    expect(landed.state.enemy.primaryStatus).toBe(PrimaryStatus.Paralysis);
  });

  it('does not land it on the roll that fails, and nothing else changes', () => {
    const player = armed(JIGGLYPUFF, 40, BODY_SLAM);
    const enemy = armed(PIDGEY, 40, TACKLE);
    const missed = resolveTurn(createBattleState(player, enemy), 0, at({ 7: 0.31 }));

    expect(missed.state.enemy.primaryStatus).toBeNull();
    expect(types(missed.events)).toContain('used-move');
  });
});

describe('a stat stage on the user', () => {
  it('raises the user’s own stat, which every boost used to be unable to do', () => {
    const player = armed(PIKACHU, 40, AGILITY);
    const result = resolveTurn(createBattleState(player, armed(PIDGEY, 5, TACKLE)), 0, always);

    expect(result.state.player.statStages.speed).toBe(2);
    expect(result.state.enemy.statStages.speed).toBe(0);
    expect(find(result.events, 'stat-stage-changed')).toMatchObject({ user: 'player', stat: 'speed', stages: 2 });
  });

  it('lands a secondary on the user when the secondary says so', () => {
    const player = armed(CHARMANDER, 30, METAL_CLAW);
    const enemy = armed(PIDGEY, 30, TACKLE);
    // Charmander outruns Pidgey, so it acts first and draw 4 is its secondary.
    const result = resolveTurn(createBattleState(player, enemy), 0, at({ 4: 0.05 }));

    expect(result.state.player.statStages.attack).toBe(1);
  });
});

describe('accuracy and evasion', () => {
  it("uses FireRed's own accuracy ratios, not the damage ladder, in whole numbers", () => {
    // +1 accuracy is FireRed's 133/100, not the damage table's 1.5.
    expect(stagedAccuracy(75, 1, 0)).toBe(99);
    expect(stagedAccuracy(100, 0, 1)).toBe(75);
    expect(stagedAccuracy(100, 0, 6)).toBe(33);
    expect(stagedAccuracy(100, 6, 6)).toBe(100);
    expect(stagedAccuracy(70, 0, 2)).toBe(42);
  });

  it('reads accuracy and evasion as one stage, as FireRed does', () => {
    // +1 accuracy against -1 evasion is one stage of +2: 166/100, where two
    // ladders applied one after the other made it 16/9.
    expect(stagedAccuracy(50, 1, -1)).toBe(83);
    // Stage for stage they cancel, and the stage is held to six either way.
    expect(stagedAccuracy(90, 3, 3)).toBe(90);
    expect(stagedAccuracy(100, -6, 6)).toBe(33);
  });

  it('lowers the target’s accuracy and raises the user’s evasion', () => {
    const smoker = armed(CHARMANDER, 30, SMOKESCREEN);
    // Not a Pidgey: its Keen Eye refuses the drop outright, which is its own
    // test further down.
    const smoked = resolveTurn(createBattleState(smoker, armed(BULBASAUR, 5, TACKLE)), 0, always);
    expect(smoked.state.enemy.statStages.accuracy).toBe(-1);

    const dodger = armed(PIKACHU, 30, DOUBLE_TEAM);
    const dodged = resolveTurn(createBattleState(dodger, armed(PIDGEY, 5, TACKLE)), 0, always);
    expect(dodged.state.player.statStages.evasion).toBe(1);
  });

  it('makes a move miss that would have hit at the printed accuracy', () => {
    const player = armed(PIDGEY, 30, TACKLE);
    const enemy = armed(PIDGEY, 5, TACKLE);
    const fresh = createBattleState(player, enemy);
    // Tackle is 100 accurate here; at -4 accuracy it is 100 / (7/3) = 42.9.
    const blinded = {
      ...fresh,
      player: { ...fresh.player, statStages: { ...fresh.player.statStages, accuracy: -4 } },
    };
    const result = resolveTurn(blinded, 0, at({}, 0.5));

    expect(types(result.events)).toContain('missed');
  });

  it('skips the roll entirely for a move that always hits', () => {
    const player = armed(PIKACHU, 30, AGILITY);
    const fresh = createBattleState(player, armed(PIDGEY, 5, TACKLE));
    const blinded = {
      ...fresh,
      player: { ...fresh.player, statStages: { ...fresh.player.statStages, accuracy: -6 } },
    };

    // The Pidgey's own Tackle may miss at the top of the roll; Agility may not.
    const missed = resolveTurn(blinded, 0, never).events.filter((event) => event.type === 'missed');
    expect(missed.filter((event) => event.user === 'player')).toEqual([]);
  });
});

describe('multi-hit', () => {
  it('hits two to five times on generation III’s weighting, not evenly', () => {
    expect(rollHitCount(DOUBLE_SLAP, () => 0)).toBe(2);
    expect(rollHitCount(DOUBLE_SLAP, () => 0.374)).toBe(2);
    expect(rollHitCount(DOUBLE_SLAP, () => 0.376)).toBe(3);
    expect(rollHitCount(DOUBLE_SLAP, () => 0.76)).toBe(4);
    expect(rollHitCount(DOUBLE_SLAP, () => 0.9)).toBe(5);
    expect(rollHitCount(TACKLE, () => 0.5)).toBe(1);
  });

  it('reports the hits it landed and totals their damage into one line', () => {
    const player = armed(JIGGLYPUFF, 40, DOUBLE_SLAP);
    const enemy = armed(PIDGEY, 40, TACKLE);
    // Draw 5 is the hit count: 0.5 falls in the three-hit band.
    const result = resolveTurn(createBattleState(player, enemy), 0, at({ 5: 0.5 }));

    const hits = find(result.events, 'multi-hit');
    expect(hits?.hits).toBeGreaterThan(1);
    // One `used-move` line carrying the whole total, not one line per hit.
    expect(movesUsedBy(result.events, 'player')).toEqual(['Double Slap']);
    const used = result.events.find(
      (event): event is Extract<BattleEvent, { type: 'used-move' }> =>
        event.type === 'used-move' && event.user === 'player',
    );
    expect(used?.damage).toBe(enemy.maxHp - result.state.enemy.currentHp);
  });

  it('stops early when the target falls, rather than hitting a fainted Pokemon', () => {
    const player = armed(JIGGLYPUFF, 50, DOUBLE_SLAP);
    const enemy = armed(PIDGEY, 3, TACKLE);
    const result = resolveTurn(createBattleState(player, enemy), 0, at({ 5: 0.9 }));

    expect(result.state.outcome).toBe('victory');
    expect(find(result.events, 'multi-hit')).toBeUndefined();
  });
});

describe('recoil, drain and healing', () => {
  it('charges the user a third of what Double-Edge dealt', () => {
    const player = armed(JIGGLYPUFF, 40, DOUBLE_EDGE);
    const enemy = armed(PIDGEY, 90);
    const result = resolveTurn(createBattleState(player, enemy), 0, at({}));

    const dealt = enemy.maxHp - result.state.enemy.currentHp;
    const paid = find(result.events, 'recoil');
    expect(dealt).toBeGreaterThan(0);
    expect(paid?.damage).toBe(Math.floor(dealt / 3));
    expect(result.state.player.currentHp).toBe(player.maxHp - (paid?.damage ?? 0));
  });

  it('heals half the damage dealt for a drain move', () => {
    // Nothing in this roster learns one by level in FRLG, so the drain share is
    // asserted on the model rather than on a shipped move.
    const absorb = new MoveBase({
      name: 'Absorb',
      type: PokemonType.Grass,
      power: 20,
      accuracy: 100,
      pp: 20,
      category: MoveCategory.Special,
      drain: 0.5,
    });
    const player = armed(BULBASAUR, 40, absorb);
    const enemy = armed(PIDGEY, 90);
    const fresh = createBattleState(player, enemy);
    const hurt = { ...fresh, player: { ...fresh.player, currentHp: 1 } };

    const result = resolveTurn(hurt, 0, at({}));

    const dealt = enemy.maxHp - result.state.enemy.currentHp;
    expect(find(result.events, 'drained')?.amount).toBe(Math.floor(dealt / 2));
    expect(result.state.player.currentHp).toBe(1 + Math.floor(dealt / 2));
  });

  it('says a drain in FireRed\'s words, naming the Pokemon whose energy was drained', () => {
    // FireRed's sText_PkmnEnergyDrained names the target of the drain, never
    // the drainer, and gives no number: the drainer's HP bar shows what it took.
    const player = armed(BULBASAUR, 40, MOVE_CATALOGUE.absorb);
    const fresh = createBattleState(player, armed(PIDGEY, 90));
    const hurt = { ...fresh, player: { ...fresh.player, currentHp: 1 } };

    const drained = find(resolveTurn(hurt, 0, at({})).events, 'drained')!;
    expect(eventToMessage(drained, 'Wild')).toBe('Wild PIDGEY had its energy drained!');
  });

  it('restores half of the user’s maximum HP, and says so when there is nothing to restore', () => {
    const player = armed(BULBASAUR, 40, SYNTHESIS);
    const fresh = createBattleState(player, armed(PIDGEY, 5));
    const hurt = { ...fresh, player: { ...fresh.player, currentHp: 1 } };

    const healed = resolveTurn(hurt, 0, always);
    expect(find(healed.events, 'healed')?.amount).toBe(Math.floor(player.maxHp / 2));

    const wasted = resolveTurn(fresh, 0, always);
    expect(types(wasted.events)).toContain('heal-failed');
    expect(wasted.state.player.currentHp).toBe(player.maxHp);
  });

  it('says a healing move in FireRed\'s words, with no number', () => {
    // FireRed's sText_PkmnRegainedHealth (BattleScript_EffectRestoreHp): the
    // HP bar shows how much came back.
    const player = armed(BULBASAUR, 40, SYNTHESIS);
    const fresh = createBattleState(player, armed(PIDGEY, 5));
    const hurt = { ...fresh, player: { ...fresh.player, currentHp: 1 } };

    const healed = find(resolveTurn(hurt, 0, always).events, 'healed')!;
    expect(eventToMessage(healed, 'Wild')).toBe('Your BULBASAUR regained health!');
  });
});

describe('priority', () => {
  it('moves first against a faster Pokemon, which Speed alone could not do', () => {
    // Pidgey outruns Bulbasaur at every level, so the order is never in doubt.
    const slow = armed(BULBASAUR, 20, QUICK_ATTACK);
    const fast = armed(PIDGEY, 20, TACKLE);
    const result = resolveTurn(createBattleState(slow, fast), 0, at({}));

    expect(moveOrder(result.events)[0]).toBe('player');
  });

  it('outranks a Quick Claw, which only ever broke a tie inside its own bracket', () => {
    const slow = armed(BULBASAUR, 20, QUICK_ATTACK);
    const fast = armed(PIDGEY, 20, TACKLE);
    fast.giveHeldItem('quick-claw');
    // Draw 1 is the enemy's claw, and it fires - and still does not get in
    // front of a priority move.
    const result = resolveTurn(createBattleState(slow, fast), 0, at({ 1: 0 }));

    expect(moveOrder(result.events)[0]).toBe('player');
  });
});

describe('flinch', () => {
  it('takes the turn of whoever had not moved yet', () => {
    // Squirtle's Bite, flinching a slower Bulbasaur before it acts.
    const biter = armed(SQUIRTLE, 30, BITE);
    const victim = armed(BULBASAUR, 20, TACKLE);
    // Squirtle at 30 outruns a level-20 Bulbasaur and does not knock it out.
    // Draw 4 is Bite's one secondary, and 30 is the chance on it.
    const result = resolveTurn(createBattleState(biter, victim), 0, at({ 4: 0.29 }));

    expect(types(result.events)).toContain('flinched');
    expect(moveOrder(result.events)).toEqual(['player']);
  });

  it('is cleared at the top of every turn, so it can never last two', () => {
    const biter = armed(SQUIRTLE, 30, BITE);
    const victim = armed(BULBASAUR, 20, TACKLE);
    const first = resolveTurn(createBattleState(biter, victim), 0, at({ 4: 0.29 }));

    expect(first.state.enemy.flinching).toBe(false);
  });

  // FireRed asks sleep and ice before a flinch (`AtkCanceller_UnableToUseMove`).
  it('is never said of a Pokemon asleep, whose sleep is counted down all the same', () => {
    const opening = createBattleState(armed(SQUIRTLE, 30, BITE), armed(BULBASAUR, 20, TACKLE));
    const asleep = {
      ...opening,
      enemy: { ...opening.enemy, primaryStatus: PrimaryStatus.Sleep, sleepTurns: 3 },
    };
    const result = resolveTurn(asleep, 0, at({ 4: 0 }));

    expect(types(result.events)).toContain('status-prevented');
    expect(types(result.events)).not.toContain('flinched');
    expect(result.state.enemy).toMatchObject({ sleepTurns: 2, flinching: false });
  });

  it('is never said of a Pokemon frozen through', () => {
    const opening = createBattleState(armed(SQUIRTLE, 30, BITE), armed(BULBASAUR, 20, TACKLE));
    const frozen = { ...opening, enemy: { ...opening.enemy, primaryStatus: PrimaryStatus.Freeze } };
    const result = resolveTurn(frozen, 0, at({ 4: 0 }));

    expect(types(result.events)).toContain('status-prevented');
    expect(types(result.events)).not.toContain('flinched');
  });
});

/** A move of the game's own, by the name it is written with in a fight. */
const move = (name: string): MoveBase => {
  const found = Object.values(MOVE_CATALOGUE).find((one) => one.name.toUpperCase() === name);
  expect(found, name).toBeDefined();
  return found!;
};

describe('a move that asks how things stand', () => {
  it('False Swipe leaves one HP, however strong, and never knocks out', () => {
    const state = createBattleState(armed(CHARMANDER, 60, move('FALSE SWIPE')), armed(PIDGEY, 5));
    const first = resolveTurn(state, 0, at({}));
    expect(first.state.enemy.currentHp).toBe(1);
    expect(types(first.events)).not.toContain('fainted');

    const second = resolveTurn(first.state, 0, at({}));
    expect(second.state.enemy.currentHp).toBe(1);
    expect(second.state.outcome).toBe('active');
  });

  it('Snore goes ahead asleep, and fails awake', () => {
    const opening = createBattleState(armed(JIGGLYPUFF, 40, move('SNORE')), armed(CHARMANDER, 20));
    const asleep = {
      ...opening,
      player: { ...opening.player, primaryStatus: PrimaryStatus.Sleep, sleepTurns: 3 },
    };
    const snored = resolveTurn(asleep, 0, at({}));
    expect(types(snored.events).slice(0, 2)).toEqual(['status-prevented', 'used-move']);
    expect(snored.state.enemy.currentHp).toBeLessThan(opening.enemy.currentHp);
    expect(snored.state.player.primaryStatus).toBe(PrimaryStatus.Sleep);

    const awake = resolveTurn(opening, 0, at({}));
    expect(awake.state.enemy.currentHp).toBe(opening.enemy.currentHp);
    expect(awake.events.map((event) => eventToMessage(event))).toContain('But it failed!');
  });
});

describe('moves that turn on how the fight has gone', () => {
  const sturdy = (...moves: readonly MoveBase[]): Pokemon => armed(getSpeciesById('snorlax')!, 60, ...moves);

  it('Fake Out works in the first turn, and only fails after it', () => {
    const opening = createBattleState(armed(PIKACHU, 20, move('FAKE OUT')), sturdy(TACKLE));
    const first = resolveTurn(opening, 0, at({}));
    expect(first.state.enemy.currentHp).toBeLessThan(opening.enemy.currentHp);
    expect(types(first.events)).toContain('flinched');

    const second = resolveTurn(first.state, 0, at({}));
    expect(second.state.enemy.currentHp).toBe(first.state.enemy.currentHp);
    expect(second.events.map((event) => eventToMessage(event))).toContain('But it failed!');
    expect(types(second.events)).not.toContain('flinched');
  });

  it('Fake Out works again for one that has just come out', () => {
    const opening = createBattleState(armed(PIKACHU, 20, move('FAKE OUT')), sturdy());
    const played = resolveTurn(resolveTurn(opening, 0, at({})).state, 0, at({})).state;
    // Sent in as the turn's own action: the foe still acts, and the next turn is its first.
    const cameIn = replacePlayerPokemon(played, armed(PIKACHU, 20, move('FAKE OUT'))).state;
    const afterTheSwitch = resolveEnemyTurn(cameIn, at({})).state;
    const swung = resolveTurn(afterTheSwitch, 0, at({}));
    expect(swung.state.enemy.currentHp).toBeLessThan(afterTheSwitch.enemy.currentHp);

    const late = resolveTurn(swung.state, 0, at({}));
    expect(late.state.enemy.currentHp).toBe(swung.state.enemy.currentHp);
  });

  it('a kick that misses costs its user, and one a Ghost lets by costs nothing', () => {
    const kick = move('HIGH JUMP KICK');
    const opening = createBattleState(armed(SQUIRTLE, 30, kick), sturdy());
    const missed = resolveTurn(opening, 0, at({ 0: 0.999 }));
    const crash = find(missed.events, 'recoil');
    expect(types(missed.events)).toContain('missed');
    expect(crash?.crashed).toBe(true);
    expect(missed.state.player.currentHp).toBe(opening.player.currentHp - crash!.damage);
    expect(eventToMessage(crash!)).toBe('Your SQUIRTLE kept going and crashed!');

    const landed = resolveTurn(opening, 0, at({}));
    expect(find(landed.events, 'recoil')).toBeUndefined();

    const ghost = createBattleState(armed(SQUIRTLE, 30, kick), armed(getSpeciesById('gastly')!, 30));
    const through = resolveTurn(ghost, 0, at({ 0: 0.999 }));
    expect(through.state.player.currentHp).toBe(ghost.player.currentHp);
  });

  it('a kick that misses can be its user’s last', () => {
    const opening = createBattleState(armed(SQUIRTLE, 30, move('HIGH JUMP KICK')), sturdy());
    const frail = { ...opening, player: { ...opening.player, currentHp: 1 } };
    const missed = resolveTurn(frail, 0, at({ 0: 0.999 }));
    expect(missed.state.player.currentHp).toBe(0);
    expect(types(missed.events)).toContain('fainted');
  });

  it('a Pokemon in a rage grows angrier with every hit, until it does something else', () => {
    // Faster than it, and sturdy enough to be hit three times.
    const opening = createBattleState(armed(PIKACHU, 100, TACKLE), sturdy(move('RAGE')));
    const first = resolveTurn(opening, 0, at({}));
    // Hit before it had raged at all: nothing builds.
    expect(first.state.enemy.statStages.attack).toBe(0);
    const second = resolveTurn(first.state, 0, at({}));
    expect(second.state.enemy.statStages.attack).toBe(1);
    expect(second.events.map((event) => eventToMessage(event, 'Wild'))).toContain("Wild SNORLAX's RAGE is building!");
    expect(second.state.outcome).toBe('active');
    expect(resolveTurn(second.state, 0, at({})).state.enemy.statStages.attack).toBe(2);

    const calm = createBattleState(armed(PIKACHU, 60, TACKLE), sturdy(TACKLE));
    const calmer = resolveTurn(resolveTurn(calm, 0, at({})).state, 0, at({}));
    expect(calmer.state.enemy.statStages.attack).toBe(0);
  });

  it('Fury Cutter doubles with each hit running, up to the fifth, and starts again after a miss', () => {
    // A Bug type, so the first and smallest hit is big enough to see doubled.
    const opening = createBattleState(armed(getSpeciesById('scyther')!, 30, move('FURY CUTTER'), TACKLE), sturdy());
    let state = opening;
    const dealt: number[] = [];
    for (let turn = 0; turn < 6; turn += 1) {
      const before = state.enemy.currentHp;
      state = resolveTurn(state, 0, at({})).state;
      dealt.push(before - state.enemy.currentHp);
    }
    // Not quite double at the bottom: every hit has the formula's own two on top.
    expect(dealt[1]).toBeGreaterThan(dealt[0] * 1.2);
    expect(dealt[4]).toBeGreaterThan(dealt[3] * 1.7);
    expect(dealt[5]).toBe(dealt[4]);

    const twice = resolveTurn(resolveTurn(opening, 0, at({})).state, 0, at({})).state;
    const whiffed = resolveTurn(twice, 0, at({ 0: 0.999 })).state;
    expect(whiffed.enemy.currentHp - resolveTurn(whiffed, 0, at({})).state.enemy.currentHp).toBe(dealt[0]);
    const asleep = { ...twice, player: { ...twice.player, primaryStatus: PrimaryStatus.Sleep, sleepTurns: 2 } };
    const slept = resolveTurn(asleep, 0, at({})).state;
    const woken = { ...slept, player: { ...slept.player, primaryStatus: null, sleepTurns: 0 } };
    expect(woken.enemy.currentHp - resolveTurn(woken, 0, at({})).state.enemy.currentHp).toBe(dealt[0]);
    const elsewhere = resolveTurn(twice, 1, at({})).state;
    expect(elsewhere.enemy.currentHp - resolveTurn(elsewhere, 0, at({})).state.enemy.currentHp).toBe(dealt[0]);
  });

  it('Revenge hits twice as hard on whoever has hurt its user this turn', () => {
    const revenge = move('REVENGE');
    const hurtFirst = createBattleState(sturdy(revenge), sturdy(TACKLE));
    const leftAlone = createBattleState(sturdy(revenge), sturdy());
    const answered = hurtFirst.enemy.currentHp - resolveTurn(hurtFirst, 0, at({})).state.enemy.currentHp;
    const plain = leftAlone.enemy.currentHp - resolveTurn(leftAlone, 0, at({})).state.enemy.currentHp;
    expect(answered).toBeGreaterThan(plain * 1.8);
  });

  it('is judged by a trainer too: a Fake Out that can only fail is never chosen', () => {
    const fakeOut = move('FAKE OUT');
    const opening = createBattleState(sturdy(move('GROWL')), armed(PIKACHU, 20, TACKLE, fakeOut));
    const chosenIn = (state: typeof opening): string[] =>
      [0.01, 0.3, 0.6, 0.99].flatMap((roll) => movesUsedBy(resolveTurn(state, 0, () => roll).events, 'enemy'));
    expect(chosenIn(opening)).toContain(fakeOut.name);
    expect(chosenIn({ ...opening, turnsPlayed: 3 })).not.toContain(fakeOut.name);
  });
});

describe('two-turn moves', () => {
  it.each([PrimaryStatus.Sleep, PrimaryStatus.Freeze])(
    'are broken off by %s, so the fight is the player’s again',
    (status) => {
      const holds = new MoveBase({
        name: 'Holds Them',
        type: PokemonType.Normal,
        power: 0,
        accuracy: 100,
        pp: 10,
        category: MoveCategory.Status,
        alwaysHits: true,
        effects: { status },
      });
      // Pidgey is the slower, so the charge has begun when it is put under.
      const player = armed(BULBASAUR, 50, SOLAR_BEAM, TACKLE);
      const result = resolveTurn(createBattleState(player, armed(PIDGEY, 5, holds)), 0, at({}));

      expect(result.state.player.primaryStatus).toBe(status);
      expect(lockedMove(result.state, 'player')).toBeNull();
    },
  );

  it('spends a turn charging, then fires the same move without being asked', () => {
    const player = armed(BULBASAUR, 50, SOLAR_BEAM, TACKLE);
    const enemy = armed(PIDGEY, 50, TACKLE);
    const first = resolveTurn(createBattleState(player, enemy), 0, at({}));

    expect(types(first.events)).toContain('charging');
    expect(first.state.enemy.currentHp).toBe(enemy.maxHp);
    expect(first.state.player.moves[0]?.pp).toBe(SOLAR_BEAM.pp - 1);
    // The choice is no longer the player's, and `BattleScene` asks exactly this.
    expect(lockedMove(first.state, 'player')).toBe(0);

    // The second turn is driven with a *different* move index; the charge wins.
    const second = resolveTurn(first.state, 1, at({}));

    expect(movesUsedBy(second.events, 'player')).toEqual(['Solar Beam']);
    expect(second.state.enemy.currentHp).toBeLessThan(enemy.maxHp);
    // The charge turn paid the PP; the firing turn does not pay it twice.
    expect(second.state.player.moves[0]?.pp).toBe(SOLAR_BEAM.pp - 1);
    expect(lockedMove(second.state, 'player')).toBeNull();
  });

  it('loses the turn after a move that has to recharge', () => {
    const hyperBeam = new MoveBase({
      name: 'Hyper Beam',
      type: PokemonType.Normal,
      power: 150,
      accuracy: 90,
      pp: 5,
      category: MoveCategory.Physical,
      charge: MoveCharge.Recharge,
    });
    const player = armed(JIGGLYPUFF, 50, hyperBeam, TACKLE);
    const enemy = armed(PIDGEY, 100);
    const first = resolveTurn(createBattleState(player, enemy), 0, at({}));

    expect(first.state.enemy.currentHp).toBeLessThan(enemy.maxHp);
    expect(lockedMove(first.state, 'player')).toBe(0);

    const second = resolveTurn(first.state, 1, at({}));

    expect(types(second.events)).toContain('recharging');
    // The recharge is spent, so it can never cost two turns in a row.
    expect(lockedMove(second.state, 'player')).toBeNull();
  });
});

describe('raised critical-hit rate', () => {
  it('crits on a roll a stage-0 move would not have', () => {
    const razor = new MoveBase({
      name: 'Razor Test',
      type: PokemonType.Normal,
      power: 55,
      accuracy: 100,
      pp: 25,
      category: MoveCategory.Physical,
      critStage: 1,
    });
    const plain = new MoveBase({ ...razorInit(razor), critStage: 0 });
    const enemy = () => armed(PIDGEY, 90);
    // Draw 1 is the critical roll: 0.10 is inside 12.5% and outside 6.25%.
    const rollSet = () => at({ 1: 0.1 });

    const sharp = resolveTurn(createBattleState(armed(PIKACHU, 30, razor), enemy()), 0, rollSet());
    const blunt = resolveTurn(createBattleState(armed(PIKACHU, 30, plain), enemy()), 0, rollSet());

    expect(types(sharp.events)).toContain('critical-hit');
    expect(types(blunt.events)).not.toContain('critical-hit');
  });
});

function razorInit(move: MoveBase) {
  return {
    name: move.name,
    type: move.type,
    power: move.power,
    accuracy: move.accuracy,
    pp: move.pp,
    category: move.category,
  };
}

/**
 * Playtest 22, W1: the generator sent the stat change of every "hits, then
 * changes the user's stats" attack to the foe, because it asked PokeAPI's
 * `target` (always the foe for an attack) rather than its `meta.category`. A
 * Venomoth's Silver Wind raised its opponent's five stats and a Nidoqueen's
 * Superpower lowered her opponent's Attack and Defence. FireRed's effects -
 * EFFECT_ALL_STATS_UP_HIT, EFFECT_ATTACK_UP_HIT, EFFECT_SUPERPOWER - all act on
 * the attacker, and its Rapid Spin changes no stat at all.
 */
describe("attacks that change their user's stats", () => {
  it('never raise a stat of the foe they hit, anywhere in the catalogue', () => {
    const generous = Object.entries(MOVE_CATALOGUE).flatMap(([id, move]) =>
      move.category === MoveCategory.Status
        ? []
        : move.secondaries
            .filter((secondary) => secondary.target !== MoveTarget.Self)
            .filter((secondary) => secondary.boosts.some((boost) => boost.stages > 0))
            .map(() => id),
    );
    expect(generous).toEqual([]);
  });

  it.each(['ancient-power', 'meteor-mash', 'silver-wind', 'superpower', 'metal-claw'])(
    '%s changes the user, as FireRed does',
    (id) => {
      const move = MOVE_CATALOGUE[id];
      expect(move.secondaries.filter((secondary) => secondary.boosts.length > 0).map((secondary) => secondary.target)).toEqual([
        MoveTarget.Self,
      ]);
    },
  );

  it('gives Rapid Spin no Speed raise, which is generation VIII', () => {
    expect(MOVE_CATALOGUE['rapid-spin'].secondaries).toEqual([]);
  });

  it("lowers a Superpower user's own Attack and Defence, and leaves the foe's alone", () => {
    const result = resolveTurn(
      createBattleState(
        armed(getSpeciesById('nidoqueen')!, 50, MOVE_CATALOGUE.superpower),
        armed(getSpeciesById('snorlax')!, 70),
      ),
      0,
      () => 0.5,
    );
    expect(result.state.enemy.currentHp).toBeGreaterThan(0);
    expect(result.state.player.statStages.attack).toBe(-1);
    expect(result.state.player.statStages.defense).toBe(-1);
    expect(result.state.enemy.statStages.attack).toBe(0);
    expect(result.state.enemy.statStages.defense).toBe(0);
  });

  it('still costs the Superpower user its stats when the hit knocks the foe out', () => {
    // A trainer's lead, so the fight goes on after the knockout.
    const state = createTrainerBattleState(
      armed(getSpeciesById('nidoqueen')!, 50, MOVE_CATALOGUE.superpower),
      { id: 'w1', name: 'TESTER', party: [armed(PIDGEY, 5), armed(PIDGEY, 5)] },
    );
    const result = resolveTurn(state, 0, () => 0.5);
    expect(result.events.some((event) => event.type === 'fainted' && event.user === 'enemy')).toBe(true);
    expect(result.state.player.statStages.attack).toBe(-1);
    expect(result.state.player.statStages.defense).toBe(-1);
  });

  it("raises a Silver Wind user's own stats when the 10% lands", () => {
    const result = resolveTurn(
      createBattleState(armed(getSpeciesById('venomoth')!, 50, MOVE_CATALOGUE['silver-wind']), armed(SQUIRTLE, 60)),
      0,
      always,
    );
    expect(result.state.player.statStages.speed).toBe(1);
    expect(result.state.enemy.statStages.speed).toBe(0);
  });
});

describe('a move that does nothing at all', () => {
  it('is Splash and nothing else in the catalogue', () => {
    // Read off the move's own data, so the resolver never has to know its name -
    // and a move left with no expressible effect would show up here first.
    const inert = Object.entries(MOVE_CATALOGUE)
      .filter(([, move]) => move.doesNothing)
      .map(([id]) => id);
    expect(inert).toEqual(['splash']);
  });

  it('says "But nothing happened!" when it is used, as FireRed does (playtest 38, row 72)', () => {
    const splash = MOVE_CATALOGUE.splash;
    const magikarp = armed(getSpeciesById('magikarp')!, 9, splash);
    const result = resolveTurn(createBattleState(magikarp, new Pokemon(PIDGEY, 3)), 0, at({}));
    const own = result.events.filter((event) => 'user' in event && event.user === 'player');
    expect(types(own)).toEqual(['used-move', 'nothing-happened']);
    expect(result.state.player.moves[0].pp).toBe(splash.pp - 1);
  });
});
