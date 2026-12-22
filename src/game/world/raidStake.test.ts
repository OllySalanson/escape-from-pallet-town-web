import { describe, expect, it } from 'vitest';
import { FIRST_RAID_CHASE_MS, generateRunPlan, insertionsOn, type RunInsertionId } from '../run/runGeneration';
import { hunterThreatFor } from './hunterThreat';
import { getWorldMap } from '../worldMap';
import { isStake, isStakeMoney, isStakeTrail, prizeWords, stakeWayWords } from './loot';
import { stepDistances } from './mapStructure';
import { playerLinks } from './sailing';
import { linkKey } from '../movement/gridMovement';
import {
  IN_SIGHT,
  STAKE_LEAST_WALK,
  STAKE_LEAST_WALK_OUT,
  STAKE_MOST_WALK,
  WALK_OUT_TRIP_STEPS,
  aheadOnWalk,
  hasRaidStake,
} from './raidStake';
import { quarterOfLanding } from './valeQuarters';

const MAP_ID = 'greystone-vale';
const SEEDS = [1, 2, 3, 7, 11, 19, 31, 53, 89, 144];
const landings = insertionsOn(MAP_ID);

/**
 * What a save that can land here has beaten: a landing inside a gym's quarter is
 * only offered once its leader is (`valeQuarters.ts`), so that is the raid it starts.
 */
const beatenFor = (id: string): readonly string[] => {
  const gym = quarterOfLanding(id)?.gym;
  return gym ? [gym.bossId] : [];
};
const planFrom = (seed: number, id: RunInsertionId) =>
  generateRunPlan(seed, undefined, id, undefined, hunterThreatFor([]), beatenFor(id));

const openExitsOf = (plan: ReturnType<typeof generateRunPlan>) =>
  plan.extractionPoints.filter(
    (point) => point.mapId === MAP_ID && (point.requirement?.kind === 'always' || (point.requirement === undefined && point.unlockAtMs === 0)),
  );

describe('what a raid on the vale is for', () => {

  it('is on the only map a save is offered, and not on a player map', () => {
    expect(hasRaidStake(MAP_ID)).toBe(true);
    expect(hasRaidStake('player-anything')).toBe(false);
  });

  it.each(landings.map((landing) => landing.id))('lays a stake a good walk from %s and a little too far from any way out', (id) => {
    const insertion = landings.find((landing) => landing.id === id)!;
    const map = getWorldMap(MAP_ID, beatenFor(id));
    const steps = stepDistances(map.collision, insertion.position);
    const faults: string[] = [];
    for (const seed of SEEDS) {
      const plan = planFrom(seed, id);
      const stake = plan.loot[MAP_ID].find((loot) => isStake(loot));
      if (!stake) {
        faults.push(`seed ${seed} has no stake`);
        continue;
      }
      const walk = steps[stake.position.y][stake.position.x];
      if (walk < STAKE_LEAST_WALK || walk > STAKE_MOST_WALK) {
        faults.push(`seed ${seed}: the stake is ${walk} steps off`);
      }
      const back = stepDistances(map.collision, stake.position);
      const out = Math.min(...openExitsOf(plan).map((exit) => back[exit.position.y][exit.position.x]).filter((each) => each >= 0));
      if (out < STAKE_LEAST_WALK_OUT) {
        faults.push(`seed ${seed}: a way out only ${out} steps from the stake`);
      }
    }
    expect(faults).toEqual([]);
  });

  it('puts the first money in sight of the landing, and every piece of the trail on its own tile', () => {
    for (const landing of landings) {
      for (const seed of SEEDS.slice(0, 4)) {
        const plan = planFrom(seed, landing.id);
        const loot = plan.loot[MAP_ID];
        const first = loot.find((piece) => piece.id.endsWith('/stake-money-1'));
        expect(first, `${landing.id} ${seed}`).toBeDefined();
        expect(Math.abs(first!.position.x - landing.position.x)).toBeLessThanOrEqual(IN_SIGHT.across);
        expect(Math.abs(first!.position.y - landing.position.y)).toBeLessThanOrEqual(IN_SIGHT.down);
        const tiles = loot.map((piece) => `${piece.position.x},${piece.position.y}`);
        expect(new Set(tiles).size, `${landing.id} ${seed}`).toBe(tiles.length);
      }
    }
  });

  it('lays nothing ordinary on the ground a walk straight out could call in on', () => {
    const insertion = landings[0];
    const map = getWorldMap(MAP_ID, []);
    const steps = stepDistances(map.collision, insertion.position);
    for (const seed of SEEDS) {
      const plan = generateRunPlan(seed, undefined, insertion.id);
      const near = plan.loot[MAP_ID].filter(
        (piece) => !isStakeTrail(piece) && piece.chance === undefined && piece.district === undefined,
      ).filter((piece) => {
        const walk = steps[piece.position.y]?.[piece.position.x] ?? -1;
        if (walk < 0) {
          return false;
        }
        const back = stepDistances(map.collision, piece.position);
        const out = Math.min(...openExitsOf(plan).map((exit) => back[exit.position.y][exit.position.x]).filter((each) => each >= 0));
        return walk + out < WALK_OUT_TRIP_STEPS;
      });
      expect(near, `seed ${seed}`).toEqual([]);
    }
  });

  it('moves no other roll of a seed', () => {
    const plain = generateRunPlan(5, undefined, 'greystone-vale');
    const first = generateRunPlan(5, undefined, 'greystone-vale', undefined, undefined, [], { firstRaid: true });
    const withoutTrail = (plan: typeof plain) => plan.loot[MAP_ID].filter((piece) => !isStakeTrail(piece));
    expect(withoutTrail(first)).toEqual(withoutTrail(plain));
    expect(first.trainers.map((trainer) => trainer.position)).toEqual(plain.trainers.map((trainer) => trainer.position));
    expect(first.extractionPoints).toEqual(plain.extractionPoints);
  });

  it('is the same stake for the same seed, and not the same stake every seed', () => {
    const stakeOf = (seed: number) => generateRunPlan(seed, undefined, 'greystone-vale').loot[MAP_ID].find((piece) => isStake(piece))!;
    expect(stakeOf(9)).toEqual(stakeOf(9));
    expect(new Set(SEEDS.map((seed) => `${stakeOf(seed).position.x},${stakeOf(seed).position.y}`)).size).toBeGreaterThan(5);
    expect(new Set(SEEDS.map((seed) => stakeOf(seed).itemId)).size).toBeGreaterThan(1);
  });

  // ₽75, until 22 Dec 2026: nobody that new had anywhere to spend it.
  it('is a Potion on a save’s first two raids, for the pack of the raid after', () => {
    for (const seed of SEEDS) {
      for (const outfitting of [{ firstRaid: true }, { secondRaid: true }]) {
        const plan = generateRunPlan(seed, undefined, 'greystone-vale', undefined, undefined, [], outfitting);
        const stake = plan.loot[MAP_ID].find((piece) => isStake(piece));
        expect(stake, `seed ${seed}`).toMatchObject({ itemId: 'potion', quantity: 1 });
      }
    }
  });

  it('chases a new save’s first raid at forty seconds, and stages nothing after that', () => {
    const first = generateRunPlan(5, undefined, 'greystone-vale', undefined, undefined, [], { firstRaid: true });
    expect(first.stagedChase).toBe(true);
    expect(first.hunter.spawnDelayMs).toBe(FIRST_RAID_CHASE_MS);
    const later = generateRunPlan(5, undefined, 'greystone-vale');
    expect(later.stagedChase).toBeUndefined();
    expect(later.hunter.spawnDelayMs).toBeGreaterThan(FIRST_RAID_CHASE_MS);
  });

  it('has nothing on MISSION 1 but the PIDGEY: nobody to fight, nothing staked, no hunter staged', () => {
    for (const seed of SEEDS) {
      const plan = generateRunPlan(seed, undefined, 'greystone-vale', undefined, undefined, [], { pidgeyMission: true });
      expect([plan.pidgeyMission, plan.catchLesson, plan.stagedChase]).toEqual([true, true, undefined]);
      expect(plan.trainers, `seed ${seed}`).toEqual([]);
      expect(plan.loot[MAP_ID].filter((piece) => isStakeTrail(piece)), `seed ${seed}`).toEqual([]);
      expect(plan.omen).toBeUndefined();
    }
  });

  it('teaches the catch again to a save that still owes it, with no chase and no first raid’s stake', () => {
    const again = generateRunPlan(5, undefined, 'greystone-vale', undefined, undefined, [], { catchLesson: true });
    const plain = generateRunPlan(5, undefined, 'greystone-vale');
    expect(again.catchLesson).toBe(true);
    expect(again.stagedChase).toBeUndefined();
    expect(again.hunter).toEqual(plain.hunter);
    expect(again.loot).toEqual(plain.loot);
    // An old save out for JOY's bag that never caught one: the PIDGEY first, and then the bag.
    expect(generateRunPlan(5, undefined, 'greystone-vale', undefined, undefined, [], { firstRaid: true, catchLesson: true }).catchLesson).toBe(true);
  });

  it('tells the money on the way to the stake from the stake, and names the stake in its own words', () => {
    const money = { id: 'greystone-vale/stake-money-1', position: { x: 1, y: 1 }, itemId: 'money', quantity: 10, chance: 1 } as const;
    const stake = { id: 'greystone-vale/stake', position: { x: 2, y: 2 }, itemId: 'money', quantity: 90, chance: 1 } as const;
    expect(isStakeMoney(money)).toBe(true);
    expect(isStakeMoney(stake)).toBe(false);
    expect(prizeWords(stake)).toBe('₽90');
  });

  it('names the money the arrow is leading to on the way to the stake, and the stake alone once it is not', () => {
    const money = { itemId: 'money', quantity: 10 } as const;
    expect(stakeWayWords({ itemId: 'money', quantity: 75 }, money)).toBe('TAKE ₽10 ON THE WAY TO ₽75');
    expect(stakeWayWords({ itemId: 'money', quantity: 75 })).toBe('TAKE ₽75');
  });

  it('points along the walk rather than straight at a wall', () => {
    const open = [
      [false, false, false, false, false],
      [true, true, true, true, false],
      [false, false, false, false, false],
    ];
    const field = stepDistances(open, { x: 0, y: 2 });
    // Straight down is a wall: the walk goes right, round the end of it, and
    // the mark shows that straight run to its end rather than a spot beyond the bend.
    expect(aheadOnWalk(field, { x: 0, y: 0 }, { x: 0, y: 2 })).toEqual({ x: 4, y: 0 });
    // Off the field altogether it can only point at the thing itself.
    expect(aheadOnWalk(field, { x: 0, y: 1 }, { x: 0, y: 2 })).toEqual({ x: 0, y: 2 });
  });
});

describe('the way mark shows a key that moves you', () => {
  // The critic held the key the chevron showed and walked into a bank where
  // the road jogged: the mark aimed eight steps along the walk, a diagonal,
  // and the chevron rounded it to the wrong key (review, problem 12).
  const open = [
    [false, false, false, false, false, false],
    [true, false, false, false, false, false],
    [true, true, true, false, false, false],
  ];
  const goal = { x: 5, y: 2 };
  const field = stepDistances(open, goal);

  it('points along the first straight run of the walk, never on a diagonal', () => {
    expect(aheadOnWalk(field, { x: 0, y: 0 }, goal)).toEqual({ x: 5, y: 0 });
  });

  it('keeps to the way the player faces while that still shortens the walk', () => {
    expect(aheadOnWalk(field, { x: 3, y: 0 }, goal, undefined, 'down')).toEqual({ x: 3, y: 2 });
    expect(aheadOnWalk(field, { x: 3, y: 0 }, goal, undefined, 'right')).toEqual({ x: 5, y: 0 });
    // Facing a way that does not shorten it (into the wall) is no reason to point there.
    expect(aheadOnWalk(field, { x: 1, y: 1 }, goal, undefined, 'down')).toEqual({ x: 5, y: 1 });
  });

  it('shows a key that steps nearer from every tile round THE QUARRY landing', () => {
    // The critic's own case: landed at THE QUARRY (184,77), the mark aimed at
    // (180,81) and the chevron said LEFT, into the rock.
    const vale = getWorldMap(MAP_ID);
    const links = playerLinks(vale);
    const caveMouth = { x: 170, y: 86 };
    const walk = stepDistances(vale.collision, caveMouth, new Set(), links);
    let checked = 0;
    for (let y = 60; y <= 100; y += 1) {
      for (let x = 160; x <= 200; x += 1) {
        const here = walk[y]?.[x] ?? -1;
        if (here <= 0) {
          continue;
        }
        const ahead = aheadOnWalk(walk, { x, y }, caveMouth, links);
        const dx = Math.sign(ahead.x - x);
        const dy = Math.sign(ahead.y - y);
        expect(dx === 0 || dy === 0, `diagonal from ${x},${y}`).toBe(true);
        const step = walk[y + dy]?.[x + dx] ?? -1;
        // A step onto a doorway's tile is the press through it; anything else steps nearer.
        expect(step === here - 1 || step < 0, `from ${x},${y}`).toBe(true);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});

describe('the way to a stop the walk only reaches through a doorway', () => {
  /**
   * Veteran playtest (20 Nov 2026): SURVEY STAKE 1 at 184,42 is reached from
   * the Stone Carts (171,90) only through a doorway on the way. Walked over a
   * field without the map's doorways, the arrow's next step was the stake
   * itself, straight across the cliffs, and following it dead-ended.
   */
  const stake = { x: 184, y: 42 };
  const stoneCarts = { x: 171, y: 90 };

  it('is walked through the doorway rather than pointed straight at the stop', () => {
    const vale = getWorldMap(MAP_ID);
    const links = playerLinks(vale);
    expect(stepDistances(vale.collision, stake)[stoneCarts.y][stoneCarts.x]).toBe(-1);

    const field = stepDistances(vale.collision, stake, new Set(), links);
    expect(field[stoneCarts.y][stoneCarts.x]).toBeGreaterThan(0);
    // Down the walk however far it goes, and never off it: every tile the arrow
    // aims at from here on is one the player can walk to the stake from.
    let at = stoneCarts;
    for (let guard = 0; guard < 400 && !(at.x === stake.x && at.y === stake.y); guard += 1) {
      const ahead = aheadOnWalk(field, at, stake, links);
      expect(ahead, `from ${at.x},${at.y}`).not.toEqual(at);
      const reached = field[ahead.y]?.[ahead.x] ?? -1;
      if (reached < 0) {
        // A doorway: the press is made from the tile beside it, and the walk
        // carries on from the far side, one step nearer than that tile.
        const width = field[0].length;
        const steps = [[0, 1], [0, -1], [1, 0], [-1, 0]] as const;
        const far = [0, 1, 2, 3]
          .map((direction) => {
            const from = { x: ahead.x + steps[direction][0], y: ahead.y + steps[direction][1] };
            const index = links?.get(linkKey(from.y * width + from.x, direction));
            const fromWalk = field[from.y]?.[from.x] ?? -1;
            return index !== undefined && fromWalk >= 0 && field[Math.floor(index / width)][index % width] === fromWalk - 1
              ? { x: index % width, y: Math.floor(index / width) }
              : undefined;
          })
          .find((tile) => tile !== undefined);
        expect(far, `a doorway at ${ahead.x},${ahead.y}`).toBeDefined();
        at = far!;
      } else {
        expect(reached).toBeLessThan(field[at.y][at.x]);
        at = ahead;
      }
    }
    expect(at).toEqual(stake);
  });
});
