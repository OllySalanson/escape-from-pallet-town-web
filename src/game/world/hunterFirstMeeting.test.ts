import { describe, expect, it } from 'vitest';
import { Move, Pokemon } from '../pokemon';
import { MOVE_CATALOGUE, moveByIdentifier } from '../pokemon/moveCatalogue';
import { getSpeciesById, PIDGEY } from '../pokemon/species';
import { createTrainerBattleState, replacePlayerPokemon, resolveEnemyTurn, resolveTurn, slotRef, unitAt, type BattleCombatant, type BattleState } from '../pokemon/battle/battleEngine';
import { getTypeEffectiveness } from '../pokemon/battle/typeChart';
import { createSeededRng } from '../run/rng';
import { DEFAULT_HUNTER_TUNING, createHunterTrainer, HUNTER_TIERS } from './hunter';
import { applyHunterThreat, hunterThreatFor } from './hunterThreat';
import { EVERY_HUNTER, isFirstMeeting, type HunterRivalId } from './hunters';
import { partyOf, trainerMeasure } from './trainerMeasure';

/**
 * What a hunter brings the first time they catch a save (`HunterRival.firstMeeting`):
 * one Pokemon that asks something. LORELEI's was 33 to 57 seconds of one button
 * (22 Dec 2026), and BRUNO's five turns of it.
 */
const STARTERS = ['bulbasaur', 'charmander', 'squirtle'] as const;
const LORELEI = { ...DEFAULT_HUNTER_TUNING, rivalId: 'lorelei' as const, firstMeeting: true as const };
const BRUNO = { ...LORELEI, rivalId: 'bruno' as const };
const FIRSTS = EVERY_HUNTER.filter((each) => each.firstMeeting);
const facing = (...members: readonly (readonly [string, number])[]): Pokemon[] => members.map(([id, level]) => new Pokemon(getSpeciesById(id)!, level));

describe("a hunter's first meeting with a save", () => {
  it('is until they have caught it, whichever raid that is', () => {
    expect(isFirstMeeting('lorelei')).toBe(true);
    expect(isFirstMeeting('lorelei', ['blue', 'bruno'])).toBe(true);
    expect(isFirstMeeting('lorelei', ['blue', 'lorelei'])).toBe(false);
  });

  it('teaches nobody a move FireRed does not', () => {
    for (const { firstMeeting } of FIRSTS) {
      const species = getSpeciesById(firstMeeting!.species)!;
      const known = new Set(species.learnset.map((learned) => learned.move.name));
      for (const move of [...firstMeeting!.opens, ...firstMeeting!.then]) {
        expect(MOVE_CATALOGUE[move], move).toBeDefined();
        expect(known, `${species.name} and ${move}`).toContain(moveByIdentifier(move)!.name);
      }
    }
  });

  it('is a different Pokemon each time, opening on a different move', () => {
    expect(new Set(FIRSTS.map((each) => each.firstMeeting!.species)).size).toBe(FIRSTS.length);
    expect(new Set(FIRSTS.map((each) => each.firstMeeting!.opens[0])).size).toBe(FIRSTS.length);
  });

  it('is one JYNX for LORELEI, whoever is with you, at the level her lead would have had', () => {
    for (const party of [facing(['charmander', 8]), facing(['charmander', 8], ['pidgey', 2])]) {
      for (const { startsAtMs } of HUNTER_TIERS) {
        const usual = createHunterTrainer(startsAtMs, false, { ...LORELEI, firstMeeting: undefined }, party);
        const first = createHunterTrainer(startsAtMs, false, LORELEI, party);
        expect(usual.party.map((each) => each.base.id)).toEqual(['shellder', 'slowpoke'].slice(0, party.length));
        expect(usual.opensWith).toBeUndefined();
        expect(first.party.map((each) => [each.base.id, each.level])).toEqual([['jynx', usual.party[0].level]]);
        expect(first.party[0].moves.map((move) => [move.base.name, move.pp > 1])).toEqual([['Lovely Kiss', false], ['Lick', true]]);
      }
    }
  });

  it('is one SANDSHREW for BRUNO, two fifths of the level of whoever it faces and never over his lead', () => {
    const levelOf = (level: number): number[] => createHunterTrainer(0, false, BRUNO, facing(['charmander', level], ['pidgey', 2])).party.map((each) => each.level);
    expect([5, 8, 10, 20].map(levelOf)).toEqual([[2], [3], [4], [8]]);
    for (const { startsAtMs } of HUNTER_TIERS) {
      const party = facing(['squirtle', 6]);
      const [shrew] = createHunterTrainer(startsAtMs, false, BRUNO, party).party;
      expect(shrew.base.id).toBe('sandshrew');
      expect(shrew.level).toBeLessThanOrEqual(createHunterTrainer(startsAtMs, false, { ...BRUNO, firstMeeting: undefined }, party).party[0].level);
      expect(shrew.moves.map((move) => [move.base.name, Math.min(move.pp, 3)])).toEqual([['Defense Curl', 2], ['Scratch', 3]]);
    }
  });

  it('is never what comes at 0:00, nor what anybody without one brings', () => {
    const party = facing(['squirtle', 9], ['pidgey', 3]);
    const brought = (id: HunterRivalId, firstMeeting?: true, pastTime = false): string[] =>
      createHunterTrainer(0, pastTime, { ...LORELEI, rivalId: id, firstMeeting }, party).party.map((each) => each.base.id);
    for (const { id } of FIRSTS) {
      expect(brought(id, true, true)).toEqual(brought(id, undefined, true));
      expect(brought(id, true)).not.toEqual(brought(id));
    }
    expect(createHunterTrainer(0, false, LORELEI, party, true).party[0].base.id).toBe('shellder');
    for (const { id } of EVERY_HUNTER.filter((each) => !each.firstMeeting)) {
      expect(brought(id, true)).toEqual(brought(id));
    }
  });

  it('is named on the way in as it is met, and told to the raid', () => {
    const party = facing(['bulbasaur', 7], ['pidgey', 2]);
    const threat = hunterThreatFor(party, 0, 'lorelei', undefined, undefined, true);
    expect(threat.openingTeam.map((member) => member.species.id)).toEqual(['jynx']);
    expect(applyHunterThreat(DEFAULT_HUNTER_TUNING, threat).firstMeeting).toBe(true);
    const later = hunterThreatFor(party, 0, 'lorelei');
    expect(later.openingTeam.map((member) => member.species.id)).toEqual(['shellder', 'slowpoke']);
    expect(applyHunterThreat(DEFAULT_HUNTER_TUNING, later)).not.toHaveProperty('firstMeeting');
  });

  it('opens on the kiss, has one of it in it, and what follows cannot touch a PIDGEY', () => {
    const kisses: number[] = [];
    let slept = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const rng = createSeededRng(seed);
      const random = (): number => rng.next();
      const partner = facing(['squirtle', 10])[0];
      let state = createTrainerBattleState(partner, createHunterTrainer(0, false, LORELEI, [partner]));
      let used = 0;
      for (let turn = 0; turn < 40 && state.outcome === 'active'; turn += 1) {
        const before = unitAt(state, slotRef('enemy', 0))!.moves[0].pp;
        state = resolveTurn(state, [{ slot: 0, moveIndex: 0 }], random).state;
        const after = unitAt(state, slotRef('enemy', 0))?.moves[0].pp ?? before;
        used += before - after;
        expect(turn === 0 ? before - after : 1 - (before - after)).toBe(1);
        slept += turn === 0 && state.player.primaryStatus === 'sleep' ? 1 : 0;
      }
      kisses.push(used);
    }
    expect(new Set(kisses)).toEqual(new Set([1]));
    // LOVELY KISS lands three times in four, as FireRed has it.
    expect(slept / kisses.length).toBeGreaterThan(0.65);
    expect(getTypeEffectiveness(moveByIdentifier('lick')!.type, [PIDGEY.primaryType, PIDGEY.secondaryType!])).toBe(0);
  });

  it('curls BRUNO\'s up twice and then scratches, and a curl is no answer to the other move', () => {
    /** What a move takes off it on the third turn, over what it took on the first, across the dice. */
    const share = (moveIndex: number): number => {
      let first = 0;
      let third = 0;
      for (let seed = 1; seed <= 120; seed += 1) {
        const rng = createSeededRng(seed);
        const partner = facing(['charmander', 25])[0];
        partner.moves = ['scratch', 'ember'].map((id) => new Move(moveByIdentifier(id)!));
        // Big enough to stand three turns, so what is measured is the ball and not the end of it.
        const trainer = createHunterTrainer(0, false, BRUNO, facing(['charmander', 100]));
        let state = createTrainerBattleState(partner, trainer);
        const shrew = (): BattleCombatant => unitAt(state, slotRef('enemy', 0))!;
        const took: number[] = [];
        for (let turn = 0; turn < 3; turn += 1) {
          const curls = shrew().moves[0].pp;
          const before = shrew().currentHp;
          // Never low enough to miss, to be a critical hit or to burn it.
          state = resolveTurn(state, [{ slot: 0, moveIndex }], () => 0.4 + rng.next() * 0.55).state;
          took.push(before - shrew().currentHp);
          expect(curls - shrew().moves[0].pp).toBe(turn < 2 ? 1 : 0);
        }
        first += took[0];
        third += took[2];
      }
      return third / first;
    };
    expect(share(0)).toBeLessThan(0.75);
    expect(share(1)).toBeGreaterThan(0.9);
  });

  it('has AGATHA\'s ray muddle whoever is out, and calling them back clear their head', () => {
    const [partner, bird] = facing(['bulbasaur', 8], ['pidgey', 2]);
    const trainer = createHunterTrainer(0, false, { ...LORELEI, rivalId: 'agatha' }, [partner, bird]);
    expect(trainer.party.map((each) => [each.base.id, each.level])).toEqual([['zubat', 3]]);
    // GROWL, so that it is still there to muddle anybody.
    const growl = (state: BattleState): BattleState => resolveTurn(state, [{ slot: 0, moveIndex: 1 }], () => 0.5).state;
    let state = growl(createTrainerBattleState(partner, trainer));
    expect(state.player.confusionTurns).toBe(0);
    state = growl(state);
    expect(state.player.confusionTurns).toBeGreaterThan(0);
    expect(unitAt(state, slotRef('enemy', 0))!.moves.map((move) => [move.base.name, move.pp > 0])).toEqual([['Leech Life', false], ['Confuse Ray', false], ['Bite', true]]);
    for (const next of [bird, partner]) {
      state = resolveEnemyTurn(replacePlayerPokemon(state, next, 0).state, () => 0.5).state;
      expect(state.player.pokemon).toBe(next);
      expect(state.player.confusionTurns).toBe(0);
    }
  });

  it('has LANCE\'s DRATINI beam and then rest, turn about, so a POTION after the beam is free', () => {
    const partner = facing(['squirtle', 8])[0];
    const trainer = createHunterTrainer(0, false, { ...LORELEI, rivalId: 'lance' }, [partner]);
    expect(trainer.party.map((each) => [each.base.id, each.level])).toEqual([['dratini', 4]]);
    let state = createTrainerBattleState(partner, trainer);
    const took: number[] = [];
    for (let turn = 0; turn < 4; turn += 1) {
      partner.currentHp = partner.maxHp;
      // The partner's turn goes on the bag, so only the DRATINI does anything.
      state = resolveEnemyTurn({ ...state, player: { ...state.player, currentHp: partner.maxHp } }, () => 0.5).state;
      took.push(partner.maxHp - state.player.currentHp);
    }
    expect(took.map((damage) => damage > partner.maxHp / 5)).toEqual([true, false, true, false]);
    expect([took[1], took[3]]).toEqual([0, 0]);
  });

  it('is won by a starter on its own pressing one button, three times in four at the worst', () => {
    const faults = FIRSTS.flatMap(({ id }) => STARTERS.flatMap((starter) =>
      [5, 6, 7, 8, 9, 10, 11].flatMap((level) => {
        const party = partyOf(`${starter} ${level}`, [starter, level]);
        const trainer = createHunterTrainer(0, false, { ...LORELEI, rivalId: id }, party.build());
        const { winRate } = trainerMeasure(party, trainer, 300, 0x51ede, null, 0);
        return winRate >= 0.75 ? [] : [`${id}, ${party.name}: ${Math.round(winRate * 100)}%`];
      }),
    ));
    expect(faults).toEqual([]);
  });
});
