import { describe, expect, it } from 'vitest';
import { errandLoot, ERRANDS } from '../hub/errands';
import { Pokemon } from '../pokemon';
import { createTrainerBattleState, resolveTurn } from '../pokemon/battle/battleEngine';
import { createSeededRng } from '../run/rng';
import { generateRunPlan } from '../run/runGeneration';
import { getWorldMap, isTallGrassInMap } from '../worldMap';
import { getSpeciesById } from '../pokemon/species';
import { getCharacterDesign } from './characterDesigns';
import { districtAt } from './districts';
import { stepDistances } from './mapStructure';
import { playerLinks } from './sailing';
import { VALE_CLOUD_STEPS } from './valeCloud';
import { heldTrainerId, holderEncounter, holderFacing, HOLDER_SIGHT, stillSays } from './heldThings';
import { partyOf, trainerMeasure } from './trainerMeasure';
import { TOLL_BAND } from './trainers';

const belt = ERRANDS.find((errand) => errand.id === 'champion-belt')!;

/** A field of walking steps from a landing, `-1` where nobody walks. */
const field = (rows: readonly (readonly number[])[]): readonly Int32Array[] => rows.map((row) => Int32Array.from(row));

describe('a thing somebody holds (the missions phone test, 10 Dec 2026)', () => {
  it('is the CHAMPION BELT, held by the sore loser the RECEPTIONIST says is hiding with it', () => {
    expect(belt.asks.join(' ')).toContain('sore loser');
    expect(belt.heldBy?.name).toBe('SORE LOSER RUFUS');
    // The only one: nobody else's thing is in anybody's hands.
    expect(ERRANDS.filter((errand) => errand.heldBy).map((errand) => errand.id)).toEqual(['champion-belt']);
  });

  it('has every holder fight with real Pokémon, wear a trainer’s look and speak a line each time', () => {
    for (const errand of ERRANDS.filter((each) => each.heldBy)) {
      const holder = errand.heldBy!;
      expect(holder.name).toBe(holder.name.toUpperCase());
      expect(getCharacterDesign(holder.look).kind).toBe('trainer');
      expect(holder.party.length).toBeGreaterThan(0);
      for (const [speciesId, level] of holder.party) {
        expect(getSpeciesById(speciesId), speciesId).toBeDefined();
        expect(level).toBeGreaterThan(0);
      }
      for (const line of [holder.says, holder.again.says, holder.beaten]) {
        expect(line.length).toBeGreaterThan(0);
      }
    }
  });

  it('stands him on the thing as a trainer who sees down his look, recorded beaten under the thing’s id', () => {
    const encounter = holderEncounter('errand-champion-belt', belt.heldBy!, 'greystone-vale', { x: 99, y: 82 }, 'left');
    expect(encounter).toMatchObject({
      mapId: 'greystone-vale',
      position: { x: 99, y: 82 },
      facing: 'left',
      fixedPosition: true,
      sightRange: HOLDER_SIGHT,
      design: 'rich-boy',
      introLines: [belt.heldBy!.says],
    });
    expect(encounter.trainer.id).toBe(heldTrainerId('errand-champion-belt'));
    expect(encounter.trainer.name).toBe('SORE LOSER RUFUS');
    expect(encounter.trainer.defeatText).toBe(belt.heldBy!.beaten);
    expect(encounter.trainer.party.map((pokemon) => `${pokemon.base.name} ${pokemon.level}`)).toEqual(['Mankey 6', 'Mankey 6']);
    // The one MANKEY, up again with what it has left, and him on the field through it all.
    const [first, upAgain] = encounter.trainer.party;
    expect(first.currentHp).toBe(first.maxHp);
    expect(upAgain.currentHp / upAgain.maxHp).toBeCloseTo(belt.heldBy!.again.health, 1);
    expect(encounter.trainer).toMatchObject({ frontPic: 'rufus', again: belt.heldBy!.again.says });
    // A fresh party each raid: a fight in one never hurts the next one's.
    const again = holderEncounter('errand-champion-belt', belt.heldBy!, 'greystone-vale', { x: 99, y: 82 }, 'left');
    expect(again.trainer.party[0]).not.toBe(encounter.trainer.party[0]);
  });

  it('turns him toward the tile beside him nearest the landing, and down with no walk from it', () => {
    // He stands at 1,1; the landing's walk comes in from the right.
    const steps = field([
      [-1, 9, -1],
      [9, -1, 7],
      [-1, 8, -1],
    ]);
    expect(holderFacing({ x: 1, y: 1 }, steps)).toBe('right');
    expect(holderFacing({ x: 1, y: 1 }, field([[-1, 4, -1], [9, -1, 9], [-1, 9, -1]]))).toBe('up');
    expect(holderFacing({ x: 1, y: 1 }, undefined)).toBe('down');
  });

  it('has nothing new to say for himself after, by his name', () => {
    expect(stillSays(belt.heldBy!)).toBe('RUFUS: "That one doesn\'t count either!"');
  });

  it('is a fight every starter can pay, at the level a team on the twelfth mission leads with', () => {
    const holder = belt.heldBy!;
    const trainer = holderEncounter('errand-champion-belt', holder, 'greystone-vale', { x: 0, y: 0 }, 'down').trainer;
    // Measured as a toll is (`TOLL_BAND`, `tools/trainers/tolls.mts`): each
    // starter alone at the level the vale's tolls are met at, with the pack's
    // three Potions. Every player on the ladder has to beat him once.
    const level = TOLL_BAND.levelOn('greystone-vale');
    const rates = (['bulbasaur', 'charmander', 'squirtle'] as const).map(
      (starter) => trainerMeasure(partyOf(starter, [starter, level]), trainer, 300, 0x7011, null, TOLL_BAND.potions).winRate,
    );
    expect(Math.min(...rates)).toBeGreaterThanOrEqual(TOLL_BAND.floor);
    expect(Math.max(...rates) - Math.min(...rates)).toBeLessThanOrEqual(TOLL_BAND.spread);
    // The team a ladder player really took to the twelfth mission (the
    // missions phone test's save, BULBASAUR not yet 7): it all but never
    // loses the raid to him, and the fight still costs about a Potion. His
    // MANKEY came down from 8 when LOW KICK began to hurt (22 Dec 2026), and
    // from 7 when it began to get up again (23 Dec 2026).
    const ladder = trainerMeasure(partyOf('the twelfth mission', ['bulbasaur', 6], ['pidgey', 3], ['eevee', 6]), trainer, 300, 0x7011, null, TOLL_BAND.potions);
    expect(ladder.winRate).toBeGreaterThanOrEqual(0.97);
    // This was 0.9 until 23 Dec 2026, when the one MANKEY cost 0.96 and getting
    // up again made it 0.84. One more HP to get up with costs 1.10, and is harder
    // on whoever only presses OK (below): there is nothing between the two.
    expect(ladder.potionsOnWin).toBeGreaterThanOrEqual(0.8);
  });

  it('is no harder on somebody who only presses OK than one MANKEY who stayed down', () => {
    const wins = (level: number, party: () => readonly Pokemon[]): number => {
      let won = 0;
      for (let fight = 0; fight < 500; fight += 1) {
        const mine = new Pokemon(getSpeciesById('bulbasaur')!, level);
        const first = mine.moves.findIndex((move) => move.base.power > 0);
        const rng = createSeededRng(0x7011 + fight * 7919);
        const random = (): number => rng.next();
        let state = createTrainerBattleState(mine, { id: 'held', name: 'RUFUS', party: [...party()] });
        for (let turn = 0; state.outcome === 'active' && turn < 60; turn += 1) {
          state = resolveTurn(state, first, random).state;
        }
        won += state.outcome === 'victory' ? 1 : 0;
      }
      return won / 500;
    };
    const his = () => holderEncounter('errand-champion-belt', belt.heldBy!, 'greystone-vale', { x: 0, y: 0 }, 'down').trainer.party;
    for (const level of [6, 8]) {
      expect(wins(level, his), `BULBASAUR ${level}`).toBeGreaterThanOrEqual(wins(level, () => [new Pokemon(getSpeciesById('mankey')!, 7)]));
    }
  });
});

/** A raid on the vale with every bank of cloud lifted, out for the belt (or for it lying loose). */
const beltPlan = (seed: number, held = true) => {
  const laid = errandLoot(belt);
  const loose = { ...laid, heldBy: undefined };
  return generateRunPlan(
    seed, undefined, 'greystone-vale', undefined, undefined, [],
    { missionsHome: VALE_CLOUD_STEPS.length + 1 },
    [], [], false, [], [held ? errandLoot(belt) : loose],
  );
};

describe('the raid out for the CHAMPION BELT', () => {
  it('stands RUFUS on the belt at THE GREY STONES, out of the grass with open ground all round him, looking the way in', () => {
    const map = getWorldMap('greystone-vale');
    const faults: string[] = [];
    for (let seed = 1; seed <= 8; seed += 1) {
      const plan = beltPlan(seed);
      const laid = plan.loot['greystone-vale']?.find((piece) => piece.id === `errand-${belt.id}`);
      if (!laid) {
        faults.push(`seed ${seed}: not laid`);
        continue;
      }
      if (districtAt('greystone-vale', laid.position)?.name !== 'THE GREY STONES') faults.push(`seed ${seed}: at ${districtAt('greystone-vale', laid.position)?.name}`);
      if (laid.heldBy?.name !== 'SORE LOSER RUFUS') faults.push(`seed ${seed}: lies loose`);
      const holders = plan.trainers.filter((trainer) => trainer.trainer.id === heldTrainerId(laid.id));
      if (holders[0]?.trainer.party[1]?.currentHp === holders[0]?.trainer.party[1]?.maxHp) faults.push(`seed ${seed}: his MANKEY gets up as good as new`);
      if (holders.length !== 1 || holders[0].position.x !== laid.position.x || holders[0].position.y !== laid.position.y) {
        faults.push(`seed ${seed}: holders ${JSON.stringify(holders.map((holder) => holder.position))} for the belt at ${JSON.stringify(laid.position)}`);
        continue;
      }
      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (map.collision[laid.position.y + dy]?.[laid.position.x + dx] !== false) faults.push(`seed ${seed}: ${dx},${dy} round him is shut`);
        }
      }
      // Out of the tall grass, so he is seen whole (THE GREY STONES has open ground for him every raid).
      if (isTallGrassInMap(map, laid.position)) faults.push(`seed ${seed}: in tall grass`);
      const steps = stepDistances(map.collision, plan.insertion.position, undefined, playerLinks(map));
      if (holders[0].facing !== holderFacing(laid.position, steps)) faults.push(`seed ${seed}: looks ${holders[0].facing}`);
      if (plan.trainers.some((trainer) => trainer !== holders[0] && trainer.position.x === laid.position.x && trainer.position.y === laid.position.y)) faults.push(`seed ${seed}: shares his tile`);
    }
    expect(faults).toEqual([]);
  });

  it('moves nothing else the raid lays, rolls or stands up', () => {
    for (const seed of [2, 7]) {
      const held = beltPlan(seed);
      const loose = beltPlan(seed, false);
      const others = (plan: typeof held) => Object.values(plan.loot).flat().filter((piece) => piece.itemId !== belt.itemId);
      expect(others(held)).toEqual(others(loose));
      expect(held.trainers.filter((trainer) => !trainer.trainer.id.startsWith('held-'))).toEqual(loose.trainers);
      expect(held.hunter).toEqual(loose.hunter);
      expect(held.roadsideTrainers).toEqual(loose.roadsideTrainers);
    }
  });
});
