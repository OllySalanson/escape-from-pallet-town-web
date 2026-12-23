import { describe, expect, it } from 'vitest';
import { Pokemon } from '../pokemon';
import { MOVE_CATALOGUE, moveByIdentifier } from '../pokemon/moveCatalogue';
import { getSpeciesById, PIDGEY } from '../pokemon/species';
import { createTrainerBattleState, resolveTurn, slotRef, unitAt } from '../pokemon/battle/battleEngine';
import { getTypeEffectiveness } from '../pokemon/battle/typeChart';
import { createSeededRng } from '../run/rng';
import { DEFAULT_HUNTER_TUNING, createHunterTrainer, HUNTER_TIERS } from './hunter';
import { applyHunterThreat, hunterThreatFor } from './hunterThreat';
import { EVERY_HUNTER, HUNTER_RIVALS, isFirstTurnRound, rivalForRaid } from './hunters';
import { partyOf, trainerMeasure } from './trainerMeasure';

/**
 * What a hunter brings to their first turn of a save (`HunterRival.firstTurn`):
 * LORELEI's was 33 to 57 seconds of one button (22 Dec 2026), and is now one
 * JYNX that asks something.
 */
const STARTERS = ['bulbasaur', 'charmander', 'squirtle'] as const;
const LORELEI = { ...DEFAULT_HUNTER_TUNING, rivalId: 'lorelei' as const, firstTurn: true as const };
const facing = (...members: readonly (readonly [string, number])[]): Pokemon[] => members.map(([id, level]) => new Pokemon(getSpeciesById(id)!, level));

describe("a hunter's first turn of a save", () => {
  it('is the first five raids that anybody hunts, and LORELEI has the second of them', () => {
    const round = [1, 2, 3, 4, 5].map((raids) => [rivalForRaid(raids), isFirstTurnRound(raids)]);
    expect(round).toEqual(HUNTER_RIVALS.map((rival) => [rival.id, true]));
    expect([6, 7, 40].map(isFirstTurnRound)).toEqual([false, false, false]);
  });

  it('teaches nobody a move FireRed does not', () => {
    for (const rival of EVERY_HUNTER) {
      if (!rival.firstTurn) {
        continue;
      }
      const species = getSpeciesById(rival.firstTurn.species)!;
      const known = new Set(species.learnset.map((learned) => learned.move.name));
      for (const move of [rival.firstTurn.opens, ...rival.firstTurn.then]) {
        expect(MOVE_CATALOGUE[move], move).toBeDefined();
        expect(known, `${species.name} and ${move}`).toContain(moveByIdentifier(move)!.name);
      }
    }
  });

  it('is one JYNX for LORELEI, whoever is with you, at the level her lead would have had', () => {
    for (const party of [facing(['charmander', 8]), facing(['charmander', 8], ['pidgey', 2])]) {
      for (const { startsAtMs } of HUNTER_TIERS) {
        const usual = createHunterTrainer(startsAtMs, false, { ...LORELEI, firstTurn: undefined }, party);
        const first = createHunterTrainer(startsAtMs, false, LORELEI, party);
        expect(usual.party.map((each) => each.base.id)).toEqual(['shellder', 'slowpoke'].slice(0, party.length));
        expect(usual.opensWith).toBeUndefined();
        expect(first.party.map((each) => [each.base.id, each.level])).toEqual([['jynx', usual.party[0].level]]);
        expect(first.party[0].moves.map((move) => [move.base.name, move.pp > 1])).toEqual([['Lovely Kiss', false], ['Lick', true]]);
      }
    }
  });

  it('is never what comes at 0:00, nor what anybody without one brings', () => {
    const party = facing(['squirtle', 9], ['pidgey', 3]);
    expect(createHunterTrainer(0, true, LORELEI, party).party[0].base.id).toBe('shellder');
    expect(createHunterTrainer(0, false, LORELEI, party, true).party[0].base.id).toBe('shellder');
    for (const rival of EVERY_HUNTER.filter((each) => !each.firstTurn)) {
      const ids = (firstTurn?: true): string[] => createHunterTrainer(0, false, { ...LORELEI, rivalId: rival.id, firstTurn }, party).party.map((each) => each.base.id);
      expect(ids(true)).toEqual(ids());
    }
  });

  it('is named on the way in as it is met, and told to the raid', () => {
    const party = facing(['bulbasaur', 7], ['pidgey', 2]);
    const threat = hunterThreatFor(party, 0, 'lorelei', undefined, undefined, true);
    expect(threat.openingTeam.map((member) => member.species.id)).toEqual(['jynx']);
    expect(applyHunterThreat(DEFAULT_HUNTER_TUNING, threat).firstTurn).toBe(true);
    const later = hunterThreatFor(party, 0, 'lorelei');
    expect(later.openingTeam.map((member) => member.species.id)).toEqual(['shellder', 'slowpoke']);
    expect(applyHunterThreat(DEFAULT_HUNTER_TUNING, later)).not.toHaveProperty('firstTurn');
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

  it('is won by a starter on its own pressing one button, three times in four at the worst', () => {
    const faults = STARTERS.flatMap((starter) =>
      [5, 6, 7, 8, 9, 10, 11].flatMap((level) => {
        const party = partyOf(`${starter} ${level}`, [starter, level]);
        const trainer = createHunterTrainer(0, false, LORELEI, party.build());
        const { winRate } = trainerMeasure(party, trainer, 300, 0x51ede, null, 0);
        return winRate >= 0.75 ? [] : [`${party.name}: ${Math.round(winRate * 100)}%`];
      }),
    );
    expect(faults).toEqual([]);
  });
});
