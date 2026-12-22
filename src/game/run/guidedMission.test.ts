import { describe, expect, it } from 'vitest';
import { guidedMission, GUIDED_MISSIONS } from '../base/bankMissions';
import { errandLoot, ERRANDS } from '../hub/errands';
import { stepDistances } from '../world/mapStructure';
import { playerLinks } from '../world/sailing';
import { getWorldMap, isTallGrassInMap } from '../worldMap';
import { LOST_HAUL_BAG_ID } from './lostHaul';
import { frontDoorFor, generateRunPlan, GUIDED_SEAT_STEPS, runInsertion } from './runGeneration';
import { extractionPointsOn } from '../world/extractionPoints';
import { cloudOver, VALE_CLOUD_KEY } from '../world/valeCloud';
import { isStake, isStakeTrail } from '../world/loot';
import { IN_SIGHT, PAST_THE_THING_DETOUR, PAST_THE_THING_STEPS, PAST_THE_THING_WIDER_STEPS } from '../world/raidStake';
import { firstCatchFigures } from '../world/firstCatch';
import valeFile from '../world/maps/greystoneVale.json';

const bag = ERRANDS.find((errand) => errand.id === 'medicine-bag')!;
const key = ERRANDS.find((errand) => errand.id === 'bolthole-key')!;

/** A raid out for Joy's bag, as the hub deploys a new save's first. */
const guidedPlan = (seed: number, guided = true) =>
  generateRunPlan(
    seed, undefined, 'greystone-vale', undefined, undefined, [],
    { firstRaid: true, ...(guided ? { guidedMission: { errandId: bag.id, held: true } } : {}) },
    [], [], false, [], [errandLoot(bag)],
  );

describe('the ladder’s guided mission (the guided-missions plan, mission 1)', () => {
  it('is Joy’s bag while it is in hand and her Center is still under cloud, and nothing after', () => {
    expect(GUIDED_MISSIONS).toBe(2);
    const given = { errands: [{ id: bag.id, status: 'started' as const, found: 0, lossesHeard: 0, told: true as const }] };
    expect(guidedMission(given)?.id).toBe(bag.id);
    // Not given yet, never said by JOY, home already, or handed over: nothing is guided.
    expect(guidedMission({ errands: [] })).toBeUndefined();
    expect(guidedMission({ errands: [{ id: bag.id, status: 'started', found: 0, lossesHeard: 0 }] })).toBeUndefined();
    expect(guidedMission({ ...given, cloudEarned: 1 })).toBeUndefined();
    expect(guidedMission({ errands: [{ ...given.errands[0], status: 'completed' }] })).toBeUndefined();
  });

  it('lays the bag a short walk from the landing, out of the tall grass, and says so on the plan', () => {
    const faults: string[] = [];
    for (let seed = 1; seed <= 8; seed += 1) {
      const plan = guidedPlan(seed);
      const map = getWorldMap(plan.insertion.mapId);
      const steps = stepDistances(map.collision, plan.insertion.position, undefined, playerLinks(map));
      const laid = plan.loot[plan.insertion.mapId].find((piece) => piece.id === `errand-${bag.id}`);
      if (!laid) {
        faults.push(`seed ${seed}: not laid`);
        continue;
      }
      const walk = steps[laid.position.y][laid.position.x];
      if (walk < GUIDED_SEAT_STEPS.least || walk > GUIDED_SEAT_STEPS.most) faults.push(`seed ${seed}: ${walk} steps`);
      if (isTallGrassInMap(map, laid.position)) faults.push(`seed ${seed}: in tall grass`);
      if (plan.guidedMission?.itemId !== bag.itemId || plan.guidedMission.errandId !== bag.id) faults.push(`seed ${seed}: plan says ${JSON.stringify(plan.guidedMission)}`);
    }
    expect(faults).toEqual([]);
  });

  it('moves nothing else the raid lays, and is absent on a raid not out for it', () => {
    for (const seed of [3, 11]) {
      const guided = guidedPlan(seed);
      const plain = guidedPlan(seed, false);
      expect(plain.guidedMission).toBeUndefined();
      const others = (plan: typeof guided) => plan.loot[plan.insertion.mapId].filter((piece) => piece.itemId !== bag.itemId);
      expect(others(guided)).toEqual(others(plain));
      expect(guided.trainers).toEqual(plain.trainers);
      expect(guided.hunter).toEqual(plain.hunter);
    }
  });
});

/** A raid out for THE BOLTHOLE KEY, as the hub deploys a save's second: THE CROSSING open, the rest of the vale under cloud. */
const keyPlan = (seed: number, guided = true) =>
  generateRunPlan(
    seed, undefined, 'greystone-vale', undefined, undefined, [],
    { missionsHome: 1, ...(guided ? { guidedMission: { errandId: key.id, held: true } } : {}) },
    [], [], false, [], [errandLoot(key)],
  );

describe('the ladder’s second guided mission (the guided-missions plan, mission 2)', () => {
  const hoard = getWorldMap('greystone-vale').pois.find((poi) => poi.label === 'MEOWTH’S HOARD')!;

  it('is THE BOLTHOLE KEY once Joy’s bag is home and the key is in hand', () => {
    const given = { cloudEarned: 1, errands: [{ id: key.id, status: 'started' as const, found: 0, lossesHeard: 0, told: true as const }] };
    expect(guidedMission(given)?.id).toBe(key.id);
    // The POLICEMAN stood at his shore with it still to say (Olly's rule, 22 Dec 2026).
    expect(guidedMission({ cloudEarned: 1, errands: [{ id: key.id, status: 'started', found: 0, lossesHeard: 0 }] })).toBeUndefined();
    expect(guidedMission({ ...given, cloudEarned: 2 })).toBeUndefined();
  });

  it('keeps the key in MEOWTH’S HOARD with one of the house’s pieces, and lays it nowhere else', () => {
    expect(hoard).toBeDefined();
    const keepsakes = key.keptIn!.keepsakes;
    const faults: string[] = [];
    for (let seed = 1; seed <= 12; seed += 1) {
      const plan = keyPlan(seed);
      if (Object.values(plan.loot).flat().some((piece) => piece.itemId === key.itemId)) faults.push(`seed ${seed}: laid on the ground`);
      const finds = plan.cacheFinds?.[hoard.id] ?? [];
      if (finds[0]?.itemId !== key.itemId) faults.push(`seed ${seed}: the hoard holds ${JSON.stringify(finds)}`);
      const pieces = finds.slice(1).map((find) => find.itemId);
      if (pieces.length < 1 || pieces.length > 2 || new Set(pieces).size !== pieces.length || pieces.some((piece) => !keepsakes.includes(piece))) {
        faults.push(`seed ${seed}: keepsakes ${pieces.join(', ')}`);
      }
      if (plan.guidedMission?.itemId !== key.itemId || plan.guidedMission.cache !== hoard.id) faults.push(`seed ${seed}: plan says ${JSON.stringify(plan.guidedMission)}`);
    }
    expect(faults).toEqual([]);
  });

  // The first-session critic, round 3, 9 Dec 2026: the hoard rolled a BALL
  // CUSHION, and the POLICEMAN gave the player another off the step.
  it('never holds the piece the POLICEMAN gives for the key, nor anything else the errand pays', () => {
    const paid = new Set<string>(key.reward.items.map((item) => item.itemId));
    expect(paid.size).toBeGreaterThan(0);
    expect(key.keptIn!.keepsakes.filter((piece) => paid.has(piece))).toEqual([]);
    const held = new Set<string>();
    for (let seed = 1; seed <= 200; seed += 1) {
      for (const find of keyPlan(seed).cacheFinds?.[hoard.id] ?? []) held.add(find.itemId);
    }
    expect([...held].filter((piece) => paid.has(piece))).toEqual([]);
  });

  it('holds a second piece about one raid in two, and the same one every time for the same raid', () => {
    const seeds = Array.from({ length: 200 }, (_, index) => index + 1);
    const seconds = seeds.filter((seed) => (keyPlan(seed).cacheFinds?.[hoard.id]?.length ?? 0) === 3).length;
    expect(seconds).toBeGreaterThan(70);
    expect(seconds).toBeLessThan(130);
    expect(keyPlan(7).cacheFinds).toEqual(keyPlan(7).cacheFinds);
  });

  it('moves nothing else the raid lays, and keeps the key there on a raid not guided to it', () => {
    for (const seed of [3, 11]) {
      const guided = keyPlan(seed);
      const plain = keyPlan(seed, false);
      expect(plain.guidedMission).toBeUndefined();
      expect(plain.cacheFinds).toEqual(guided.cacheFinds);
      expect(guided.loot).toEqual(plain.loot);
      expect(guided.trainers).toEqual(plain.trainers);
      expect(guided.hunter).toEqual(plain.hunter);
    }
  });

  // Five fresh players, 12 Dec 2026: the landing was called STEPPING STONES, and
  // the river beside it has a row of posts. Pat and Rosa walked at the posts
  // and lost raid time to a fishing-rod box. The landing is named for what
  // stands there - the heron hide - and its card says nothing of stones.
  it('lands at a place named for what stands there, so nobody goes looking for stones to walk', () => {
    const landing = runInsertion(key.landsAt!)!;
    expect(landing.label).toBe('The Heron Hide');
    expect(`${landing.label} ${landing.description}`).not.toMatch(/stone/i);
    const drawn = valeFile.dropIns.find((point) => point.x === landing.position.x && point.y === landing.position.y);
    expect(drawn, 'the vale file draws the same landing').toMatchObject({ name: landing.label, description: landing.description });
  });

  // The first-session critic, 7 Dec 2026: the key's raid landed at Millbrook
  // again and its ride came to WESTWARD ROAD, back past the landing.
  it('lands at THE HERON HIDE, a short walk from the hoard, and runs on to a way out the far side of it with the rest of the vale under cloud', () => {
    const landing = runInsertion(key.landsAt!)!;
    expect(landing.mapId).toBe('greystone-vale');
    const map = getWorldMap('greystone-vale', [VALE_CLOUD_KEY]);
    const links = playerLinks(map);
    const from = (tile: { x: number; y: number }) => stepDistances(map.collision, tile, undefined, links);
    const walk = (steps: readonly Int32Array[], tile: { x: number; y: number }) => steps[tile.y]?.[tile.x] ?? -1;
    const beside = (tile: { x: number; y: number }) =>
      [{ x: 0, y: 1 }, { x: 0, y: -1 }, { x: 1, y: 0 }, { x: -1, y: 0 }].map((step) => ({ x: tile.x + step.x, y: tile.y + step.y }));

    const fromLanding = from(landing.position);
    const atTheHoard = beside(hoard.position)
      .filter((tile) => walk(fromLanding, tile) >= 0)
      .sort((a, b) => walk(fromLanding, a) - walk(fromLanding, b))[0];
    expect(atTheHoard, 'the hoard can be walked to from THE HERON HIDE').toBeDefined();
    const toTheHoard = walk(fromLanding, atTheHoard);
    const fromTheFrontDoor = walk(from(frontDoorFor('greystone-vale')!.position), atTheHoard);
    expect(toTheHoard).toBeLessThan(fromTheFrontDoor);

    const fromHoard = from(atTheHoard);
    const out = extractionPointsOn('greystone-vale')
      .filter((exit) => walk(fromHoard, exit.position) >= 0)
      .sort((a, b) => walk(fromHoard, a.position) - walk(fromHoard, b.position))[0];
    expect(out, 'a way out can be walked to from the hoard').toBeDefined();
    // On, not back: the way out lies further from where the raid fell than the hoard does.
    expect(walk(fromLanding, out.position)).toBeGreaterThan(toTheHoard);
  });

  // The key went down with the pack and waits in the bag where the player
  // fell: the next raid is still out for it, and the compass goes to that bag
  // (missions first-hour playtest, 6 Dec 2026: the rim offered THE CASE).
  it('goes on to the bag the last raid lost when the key went down with it, and lays the key nowhere', () => {
    for (const seed of [3, 11]) {
      const plan = generateRunPlan(
        seed, undefined, 'greystone-vale', undefined, undefined, [],
        { missionsHome: 1, guidedMission: { errandId: key.id, held: true, inTheLostHaul: key.itemId } },
        [], [], false, [], [],
      );
      expect(plan.guidedMission).toEqual({ errandId: key.id, itemId: key.itemId, cache: LOST_HAUL_BAG_ID, held: true });
      expect(Object.values(plan.loot).flat().some((piece) => piece.itemId === key.itemId)).toBe(false);
      expect(Object.values(plan.cacheFinds ?? {}).flat().some((find) => find.itemId === key.itemId)).toBe(false);
    }
  });
});

// Under the portal's cloud a new save's first raid is MILLBROOK alone, which
// has no seat for a stake a long walk out and far from a way out, so it laid
// nothing worth stopping for between Joy's bag and the ride (first-session
// critic, round 2, 7 Dec 2026). Its stake lies a few steps past the bag.
describe('a new save’s first raid under the cloud, and the stake past Joy’s bag', () => {
  const firstPlan = (seed: number) =>
    generateRunPlan(
      seed, undefined, 'greystone-vale', undefined, undefined, [],
      { firstRaid: true, missionsHome: 0, guidedMission: { errandId: bag.id, held: true } },
      [], [], false, [], [errandLoot(bag)],
    );
  const SEEDS = Array.from({ length: 40 }, (_, index) => index + 1);

  /** The bag and the stake of one first raid, and the walk out from a tile on the bare ground. */
  const firstStake = (seed: number) => {
    const plan = firstPlan(seed);
    const map = getWorldMap(plan.insertion.mapId, cloudOver(0));
    const links = playerLinks(map);
    const pieces = plan.loot[plan.insertion.mapId];
    const thing = pieces.find((piece) => piece.id === `errand-${bag.id}`)!.position;
    const open = plan.extractionPoints.filter(
      (point) => point.mapId === plan.insertion.mapId && (point.requirement?.kind === 'always' || (point.requirement === undefined && point.unlockAtMs === 0)),
    );
    const out = (tile: { readonly x: number; readonly y: number }) => {
      const field = stepDistances(map.collision, tile, undefined, links);
      return Math.min(...open.map((point) => field[point.position.y][point.position.x]).filter((steps) => steps >= 0));
    };
    // Going by a tile on the way from `from` to the bag: how many steps it adds.
    const detour = (from: { readonly x: number; readonly y: number }, tile: { readonly x: number; readonly y: number }) => {
      const field = stepDistances(map.collision, from, undefined, links);
      const back = stepDistances(map.collision, thing, undefined, links);
      return field[tile.y][tile.x] + back[tile.y][tile.x] - field[thing.y][thing.x];
    };
    // Where the player walks to the bag from: the landing, and the square's PIDGEY the raid sends them to first.
    const comingFrom = [plan.insertion.position, ...firstCatchFigures(map.entities, plan.insertion.position).map((figure) => figure.position)];
    return { pieces, thing, stake: pieces.find((piece) => isStake(piece)), walk: stepDistances(map.collision, thing, undefined, links), out, detour, comingFrom };
  };

  // Where the way out is the way the player came in, every seat a few steps on
  // from the bag lies on the walk in, and the stake is a few more steps off to
  // the side (`onTheWayIn`).
  const FURTHER_ASIDE = [36];

  it('lays a Potion on every raid, in sight of the bag, a few steps on from it, the wrong way from every open way out', () => {
    const faults: string[] = [];
    for (const seed of SEEDS) {
      const { pieces, thing, stake, walk, out } = firstStake(seed);
      if (!stake) {
        faults.push(`seed ${seed}: no stake`);
        continue;
      }
      // No money on the way: the stake is the one piece of its trail.
      if (pieces.some((piece) => isStakeTrail(piece) && !isStake(piece))) faults.push(`seed ${seed}: money on the way`);
      if (stake.itemId !== 'potion' || stake.quantity !== 1) faults.push(`seed ${seed}: ${stake.quantity} ${stake.itemId}`);
      if (Math.abs(stake.position.x - thing.x) > IN_SIGHT.across || Math.abs(stake.position.y - thing.y) > IN_SIGHT.down) {
        faults.push(`seed ${seed}: out of sight of the bag`);
      }
      const steps = walk[stake.position.y][stake.position.x];
      const most = FURTHER_ASIDE.includes(seed) ? PAST_THE_THING_WIDER_STEPS.most : PAST_THE_THING_STEPS.most;
      if (steps < 1 || steps > most) faults.push(`seed ${seed}: ${steps} steps from the bag`);
      if (out(stake.position) <= out(thing)) faults.push(`seed ${seed}: no further from the way out than the bag`);
    }
    expect(faults).toEqual([]);
  });

  // Measured from the landing alone, the stake lay on the road from the PIDGEY
  // to the bag on one first raid in twenty, and a newcomer walking to the bag
  // picked the stake up on the way, with nothing chosen (the first-hour real-speed
  // pass, 9 Dec 2026: "You found ₽75!" a step before "You found the MEDICINE BAG!").
  it('lies off every walk in to the bag - from the landing, and from the PIDGEY the raid sends them to first', () => {
    const faults: string[] = [];
    for (const seed of [...SEEDS, ...HARD_SEEDS]) {
      const { stake, detour, comingFrom } = firstStake(seed);
      if (!stake) {
        continue;
      }
      expect(comingFrom.length).toBeGreaterThan(1);
      for (const from of comingFrom) {
        const steps = detour(from, stake.position);
        if (steps < PAST_THE_THING_DETOUR) faults.push(`seed ${seed}: ${steps} steps aside on the way in from ${from.x},${from.y}`);
      }
    }
    expect(faults).toEqual([]);
  });

  // Fresh saves whose first raid laid no stake before every first raid laid
  // one (the first-hour tester, 7 Dec 2026: 9 in 40): nothing in sight of the
  // bag lies the wrong way, the ground's few seats were taken, the bag lies
  // where a townsperson strolls, or strollers either side of it shut it in.
  const HARD_SEEDS = [2140813768, 465361024, 613287549, 1761778540, 3162959683, 2027808452, 417100055];

  it('lays it even where nothing in sight is the wrong way or who walks past shuts the bag in', () => {
    const faults: string[] = [];
    for (const seed of HARD_SEEDS) {
      const { thing, stake, walk } = firstStake(seed);
      if (!stake) {
        faults.push(`seed ${seed}: no stake`);
        continue;
      }
      if (stake.itemId !== 'potion' || stake.quantity !== 1) faults.push(`seed ${seed}: ${stake.quantity} ${stake.itemId}`);
      if (Math.abs(stake.position.x - thing.x) > IN_SIGHT.across || Math.abs(stake.position.y - thing.y) > IN_SIGHT.down) {
        faults.push(`seed ${seed}: out of sight of the bag`);
      }
      const steps = walk[stake.position.y][stake.position.x];
      if (steps < 1 || steps > PAST_THE_THING_WIDER_STEPS.most) faults.push(`seed ${seed}: ${steps} steps from the bag`);
    }
    expect(faults).toEqual([]);
  });

  it('is the first raid’s alone: a raid whose ground has a seat for a stake lays its trail as ever', () => {
    const plan = generateRunPlan(
      3, undefined, key.landsAt, undefined, undefined, [],
      { missionsHome: 1, guidedMission: { errandId: key.id, held: true } },
      [], [], false, [], [errandLoot(key)],
    );
    const trail = plan.loot[plan.insertion.mapId].filter((piece) => isStakeTrail(piece)).map((piece) => piece.id.split('/').pop());
    expect(trail).toEqual(['stake-money-1', 'stake-money-2', 'stake']);
  });
});
