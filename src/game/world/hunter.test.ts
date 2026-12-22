import { RAID_DURATION_MS } from '../run/raidClock';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { describe, expect, it } from 'vitest';
import { Pokemon } from '../pokemon';
import { EVOLUTIONS } from '../pokemon/evolution';
import { CHARMANDER, getSpeciesById, PIDGEY } from '../pokemon/species';
import { RunManager } from '../run/RunManager';
import { RUN_INSERTIONS } from '../run/runGeneration';
import { createActiveRunSession } from '../run/RunSession';
import { WORLD_MAPS, type WorldMapId, getWorldMap } from '../worldMap';
import { extractionPointsOn } from './extractionPoints';
import { gatesForMap, gateStatesToVerify } from './gates';
import { walkableTiles } from './mapStructure';
import { EVERY_HUNTER, FIRST_HUNTER_RIVAL, GIOVANNI, HUNTER_RIVALS, type HunterRivalId } from './hunters';
import { PokemonType } from '../pokemon/PokemonType';
import { partyOf, trainerMeasure } from './trainerMeasure';
import {
  collisionBlocker,
  HUNTER_BREAKAWAY_DISTANCE,
  HUNTER_SEARCH_MS,
  applyHunterBreakaway,
  beginHunterDisengage,
  chooseHunterPursuitStep,
  createHunterState,
  findHunterBreakawayTile,
  findHunterPursuitPath,
  findHunterSpawnTile,
  HUNTER_MINIMUM_SPAWN_DISTANCE,
  HUNTER_SPAWN_DISTANCE,
  hunterQuarry,
  hunterAtEnrage,
  hunterIdleSteps,
  hunterLineupFor,
  hunterSpeciesAt,
  hunterTeamFor,
  hunterTierFor,
  createHunterTrainer,
  DEFAULT_HUNTER_TUNING,
  HUNTER_IDLE_STEP_MS,
  HUNTER_MINIMUM_LEVEL,
  NEWCOMER_PARTY_LEVEL,
  HUNTER_STONE_EVOLUTION_LEVELS,
  HARD_HUNTER_TIERS,
  HUNTER_TIERS,
  hunterTiersFor,
  type HunterState,
  isHunterOffTheScent,
  isHunterContactingPlayer,
  isHunterSearching,
  resolveHunterBattleLoss,
  tickHunterSearch,
  doorsFrom,
  doorIndex,
  planHunterBreakaway,
  sealsInFromAnywhere,
} from './hunter';

const RATTATA = getSpeciesById('rattata')!;

const mapBlocker = (mapId: WorldMapId) => {
  const map = getWorldMap(mapId);
  return {
    bounds: { width: map.width, height: map.height },
    // Read once up front: the sweeps below search the whole map from every tile.
    isBlocked: collisionBlocker(map.collision),
    walkableTiles: map.collision.flatMap((row, y) =>
      row.flatMap((blocked, x) => (blocked ? [] : [{ x, y }])),
    ),
  };
};

/** Independent flood fill, so the pursuit's own search is not its own oracle. */
const tilesConnectedTo = (
  origin: { x: number; y: number },
  bounds: { width: number; height: number },
  isBlocked: (tile: { x: number; y: number }) => boolean,
): Set<string> => {
  const connected = new Set([`${origin.x},${origin.y}`]);
  const frontier = [origin];
  while (frontier.length > 0) {
    const tile = frontier.pop()!;
    for (const delta of [
      { x: 0, y: -1 },
      { x: 0, y: 1 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
    ]) {
      const next = { x: tile.x + delta.x, y: tile.y + delta.y };
      const key = `${next.x},${next.y}`;
      if (
        next.x < 0 || next.y < 0 || next.x >= bounds.width || next.y >= bounds.height ||
        connected.has(key) || isBlocked(next)
      ) {
        continue;
      }
      connected.add(key);
      frontier.push(next);
    }
  }
  return connected;
};

/** Walks the hunter one chosen step at a time, exactly as the world tick does. */
const runPursuit = (
  start: { x: number; y: number },
  player: { x: number; y: number },
  bounds: { width: number; height: number },
  isBlocked: (tile: { x: number; y: number }) => boolean,
  maxSteps = 400,
) => {
  const visited: { x: number; y: number }[] = [start];
  let position = start;
  for (let step = 0; step < maxSteps; step += 1) {
    if (isHunterContactingPlayer(position, player)) {
      return { contacted: true, steps: step, visited };
    }
    const next = chooseHunterPursuitStep(position, player, bounds, isBlocked);
    if (!next) {
      return { contacted: false, steps: step, visited };
    }
    position = next;
    visited.push(position);
  }
  return { contacted: false, steps: maxSteps, visited };
};

describe('chooseHunterPursuitStep', () => {
  it('chooses the best legal route around a wall', () => {
    expect(
      chooseHunterPursuitStep(
        { x: 2, y: 2 },
        { x: 5, y: 2 },
        { width: 8, height: 8 },
        (tile) => tile.x === 3 && tile.y === 2,
      ),
    ).toEqual({ x: 2, y: 1 });
  });

  it('walks around a barrier the greedy step used to stick against', () => {
    // A wall spanning the direct approach, open only at the very top.
    const isBlocked = (tile: { x: number; y: number }) => tile.x === 4 && tile.y > 0;
    const bounds = { width: 9, height: 9 };
    const pursuit = runPursuit({ x: 2, y: 6 }, { x: 6, y: 6 }, bounds, isBlocked);

    expect(pursuit.contacted).toBe(true);
    // Six up, four across the gap, five back down: the only legal route there.
    expect(pursuit.steps).toBe(15);
    expect(pursuit.visited).toContainEqual({ x: 4, y: 0 });
  });

  it('commits to the long axis of the chase when routes are the same length', () => {
    const bounds = { width: 16, height: 16 };
    const open = () => false;

    // Six tiles west and one north: the westward run is the readable step, and taking it
    // keeps the hunter closing instead of bobbing between two equally short routes.
    expect(chooseHunterPursuitStep({ x: 11, y: 2 }, { x: 5, y: 3 }, bounds, open)).toEqual({
      x: 10,
      y: 2,
    });
    expect(chooseHunterPursuitStep({ x: 5, y: 11 }, { x: 4, y: 5 }, bounds, open)).toEqual({
      x: 5,
      y: 10,
    });
  });

  it('keeps closing on a player who steps back and forth on the spot', () => {
    const { bounds, isBlocked } = mapBlocker('pallet-town');
    // The hunter on the north bank of the leat, between the bridge and the east
    // ford; the player pacing the road down to the South Gate, across the
    // water. The two crossings are the same walk from here, so every pace the
    // player takes changes which of them is the short way round - and a pursuit
    // that answered each pace by turning for the other crossing would walk the
    // bank for ever. What the tiles mean is asserted, so a redrawn town fails
    // here saying so rather than leaving this test strolling down an open road.
    let hunter = { x: 18, y: 26 };
    const patrol = [
      { x: 16, y: 36 },
      { x: 16, y: 37 },
    ];
    const [toTheBridge, toTheFord] = patrol.map(
      (player) => chooseHunterPursuitStep(hunter, player, bounds, isBlocked)!,
    );
    expect(toTheBridge.x).toBeLessThan(hunter.x);
    expect(toTheFord.x).toBeGreaterThan(hunter.x);

    for (let step = 0; step < 40; step += 1) {
      const player = patrol[step % patrol.length];
      if (isHunterContactingPlayer(hunter, player)) {
        expect(step).toBeLessThan(40);
        return;
      }
      hunter = chooseHunterPursuitStep(hunter, player, bounds, isBlocked)!;
      expect(hunter).not.toBeNull();
    }
    throw new Error(`hunter never reached the patrolling player, stopped at ${JSON.stringify(hunter)}`);
  });

  it('closes on the barrier when the player is unreachable, even while they shuffle', () => {
    // A full-height wall the hunter cannot cross, with the player on the far side.
    const isBlocked = (tile: { x: number; y: number }) => tile.x === 9;
    const bounds = { width: 16, height: 16 };
    const patrol = [
      { x: 5, y: 2 },
      { x: 5, y: 3 },
    ];
    let hunter = { x: 14, y: 2 };
    const visited: string[] = [];

    for (let step = 0; step < 20; step += 1) {
      const player = patrol[step % patrol.length];
      const next = chooseHunterPursuitStep(hunter, player, bounds, isBlocked);
      if (next) {
        hunter = next;
      }
      visited.push(`${hunter.x},${hunter.y}`);
    }

    // It reaches the wall rather than bobbing in place four tiles short of it,
    // and then holds the wall, only tracking the player along it.
    expect(hunter.x).toBe(10);
    expect(visited.slice(6).every((tile) => tile.startsWith('10,'))).toBe(true);
  });

  it('reaches the player from the traced Floodplain Relay failure case', () => {
    // Roadmap B1: greedy pursuit walked 200 steps, changed direction 187 times and
    // never arrived, ending up bouncing between two tiles pinned against a wall.
    // The map has been redrawn since, so the case is restated on the ground that
    // now sets the same trap, and sets it harder: a hunter in the reeds with the
    // player five tiles due south of it has the flooded cut between them, and the only way round the cut is at its west
    // end - away from the player. Anything that closes the distance greedily
    // walks into the water and stays there.
    const { bounds, isBlocked } = mapBlocker('floodplain-relay');
    // The last tile of reeds north of the lone tree and the cut, and the first
    // tile south of them, in one column (the tile under the tree's crown is
    // thicket - nobody stands unseen under a crown). Nothing in the map's data
    // lies across the cut, so these are named - and what they mean is asserted,
    // so that a redrawn marsh fails here saying so rather than leaving this
    // test chasing across open ground.
    const hunter = { x: 13, y: 18 };
    const player = { x: 13, y: 24 };
    expect(isBlocked(hunter)).toBe(false);
    expect(isBlocked(player)).toBe(false);
    for (let y = hunter.y + 1; y < player.y; y += 1) {
      expect(`${hunter.x},${y} is in the way: ${isBlocked({ x: hunter.x, y })}`).toBe(
        `${hunter.x},${y} is in the way: true`,
      );
    }
    const pursuit = runPursuit(hunter, player, bounds, isBlocked);

    expect(pursuit.contacted).toBe(true);
    // It walks the map's own shortest route - round the head of the cut -
    // rather than wandering the length of the marsh.
    expect(pursuit.steps).toBeLessThanOrEqual(walkDistance(hunter, player, bounds, isBlocked));
    // And that route really does double back: it is far longer than the gap.
    expect(pursuit.steps).toBeGreaterThan(2 * (player.y - hunter.y));
  });

  it('is deterministic for the same map, hunter and player positions', () => {
    const { bounds, isBlocked } = mapBlocker('pallet-town');
    // From the North Field to the Green: close together on the map, and never a
    // straight walk, because the square and its hedges stand between them.
    const hunter = { x: 16, y: 5 };
    const player = { x: 7, y: 16 };
    const first = findHunterPursuitPath(hunter, player, bounds, isBlocked);

    // A real route, or the same nothing five times over would pass this too.
    expect(isBlocked(hunter)).toBe(false);
    expect(isBlocked(player)).toBe(false);
    expect(first.length).toBeGreaterThan(Math.abs(hunter.x - player.x) + Math.abs(hunter.y - player.y));
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(findHunterPursuitPath(hunter, player, bounds, isBlocked)).toEqual(first);
    }
  });

  it('searches only as far as the hunter is, never the whole map, on every step of a chase', () => {
    // Greystone Vale's size. Flooded whole, the search behind every step of a
    // chase there cost about a tenth of a second, and walking with the hunter
    // on your tail went at half pace (the captain, 29 Oct: "lagging me out").
    const bounds = { width: 384, height: 384 };
    const asked = new Set<number>();
    const isBlocked = (tile: { x: number; y: number }) => {
      asked.add(tile.y * bounds.width + tile.x);
      return false;
    };
    const player = { x: 192, y: 192 };
    const hunter = { x: 192, y: 198 };

    const path = findHunterPursuitPath(hunter, player, bounds, isBlocked);

    // The same shortest route the whole map gives: straight up to beside the player.
    expect(path).toEqual([193, 194, 195, 196, 197].reverse().map((y) => ({ x: 192, y })));
    // Six steps out is a diamond of under a hundred tiles; the map is 147,456.
    expect(asked.size).toBeLessThan(200);
  });

  it('holds position instead of jittering when the player is walled off', () => {
    // A sealed room around the player: no legal route exists at all.
    const isBlocked = (tile: { x: number; y: number }) =>
      Math.abs(tile.x - 6) <= 2 && Math.abs(tile.y - 6) <= 2 && !(tile.x === 6 && tile.y === 6);
    const bounds = { width: 12, height: 12 };
    const pursuit = runPursuit({ x: 1, y: 6 }, { x: 6, y: 6 }, bounds, isBlocked);

    expect(pursuit.contacted).toBe(false);
    // It closes to the nearest tile it can actually stand on, then stops for good.
    expect(pursuit.visited.at(-1)).toEqual({ x: 6, y: 3 });
    expect(chooseHunterPursuitStep({ x: 6, y: 3 }, { x: 6, y: 6 }, bounds, isBlocked)).toBeNull();
    // No tile is ever revisited: it approaches once and settles.
    expect(new Set(pursuit.visited.map((tile) => `${tile.x},${tile.y}`)).size).toBe(
      pursuit.visited.length,
    );
  });

  it('either reaches the player or correctly reports no route, from every tile of every map', () => {
    const mapIds: WorldMapId[] = ['pallet-town', 'route-1', 'viridian-forest', 'floodplain-relay'];

    for (const mapId of mapIds) {
      const { bounds, isBlocked, walkableTiles } = mapBlocker(mapId);
      const player = walkableTiles[Math.floor(walkableTiles.length / 2)];
      const reachable = tilesConnectedTo(player, bounds, isBlocked);

      for (const start of walkableTiles) {
        const path = findHunterPursuitPath(start, player, bounds, isBlocked);
        const end = path.at(-1) ?? start;
        expect({ mapId, start, contacted: isHunterContactingPlayer(end, player) }).toEqual({
          mapId,
          start,
          contacted: reachable.has(`${start.x},${start.y}`),
        });
      }
    }
  });

  it('actually walks each route to its end, sampled across every map', () => {
    const mapIds: WorldMapId[] = ['pallet-town', 'route-1', 'viridian-forest', 'floodplain-relay'];

    for (const mapId of mapIds) {
      const { bounds, isBlocked, walkableTiles } = mapBlocker(mapId);
      const player = walkableTiles[Math.floor(walkableTiles.length / 2)];
      const reachable = tilesConnectedTo(player, bounds, isBlocked);

      // Sampled, and sampled to a count rather than a stride: walking a route
      // to its end is a search per step, so a fixed stride asks the vast map
      // for a hundred and eighty walks and the small ones for a dozen. Every
      // tile of every map is covered by the test above, which computes each
      // route once; this is the one that proves the walk actually converges.
      const stride = Math.max(37, Math.ceil(walkableTiles.length / 24));
      for (let index = 0; index < walkableTiles.length; index += stride) {
        const start = walkableTiles[index];
        const pursuit = runPursuit(start, player, bounds, isBlocked, bounds.width * bounds.height);
        expect({ mapId, start, contacted: pursuit.contacted }).toEqual({
          mapId,
          start,
          contacted: reachable.has(`${start.x},${start.y}`),
        });
        // Never a tile twice: the walk closes in and stops rather than oscillating.
        expect(new Set(pursuit.visited.map((tile) => `${tile.x},${tile.y}`)).size).toBe(
          pursuit.visited.length,
        );
      }
    }
  });
});

describe('hunterTierFor', () => {
  it('climbs a level closer to the party with elapsed raid time, and past it while enraged', () => {
    expect(HUNTER_TIERS.map((tier) => hunterTierFor(tier.startsAtMs, false).levelOffset)).toEqual([-4, -3, -2, -1]);
    expect(hunterTierFor(119_999, false).levelOffset).toBe(-4);
    expect(hunterTierFor(10_000, true).levelOffset).toBeGreaterThan(0);
  });

  /**
   * Every ordinary rung sits below the party it is paired with, because the
   * captain wants the hunter easy to beat (`hunter.ts`). A rung at or above
   * zero is the harder hunter, which is a rival's `temperament`, not a rung.
   */
  it('keeps every scheduled rung below the party, and never lets one step back', () => {
    HUNTER_TIERS.forEach((tier, index) => {
      expect(tier.levelOffset).toBeLessThan(0);
      if (index > 0) {
        expect(tier.levelOffset).toBeGreaterThan(HUNTER_TIERS[index - 1].levelOffset);
      }
    });
  });

  /**
   * GIOVANNI is the one exception, on purpose (the captain, 28 Nov 2026): his
   * ladder stands above the party on every rung, it never steps back, and the
   * enrage is still above it. Every other hunter stays on the easy ladder.
   */
  it('puts GIOVANNI alone above the party, on the same schedule, under the enrage', () => {
    expect(HARD_HUNTER_TIERS.map((tier) => tier.startsAtMs)).toEqual(HUNTER_TIERS.map((tier) => tier.startsAtMs));
    HARD_HUNTER_TIERS.forEach((tier, index) => {
      expect(tier.levelOffset).toBeGreaterThan(0);
      expect(tier.levelOffset).toBeLessThan(hunterTierFor(0, true).levelOffset);
      if (index > 0) {
        expect(tier.levelOffset).toBeGreaterThanOrEqual(HARD_HUNTER_TIERS[index - 1].levelOffset);
      }
    });
    const hard = { ...DEFAULT_HUNTER_TUNING, rivalId: GIOVANNI.id };
    expect(HUNTER_TIERS.map((tier) => hunterTierFor(tier.startsAtMs, false, hard).levelOffset)).toEqual(
      HARD_HUNTER_TIERS.map((tier) => tier.levelOffset),
    );
    expect(hunterTierFor(0, true, hard)).toEqual(hunterTierFor(0, true));
    for (const rival of HUNTER_RIVALS) {
      expect(hunterTiersFor(rival.id)).toBe(HUNTER_TIERS);
    }
    const party = [new Pokemon(CHARMANDER, 10)];
    expect(createHunterTrainer(0, false, hard, party).party[0].level).toBe(11);
    expect(createHunterTrainer(0, false, { ...DEFAULT_HUNTER_TUNING, rivalId: 'blue' }, party).party[0].level).toBe(6);
  });

  /**
   * Nothing about the enrage is a rung, so it is held to the one thing it has to
   * be: harder than everything the schedule can reach. An enrage below the top
   * rung would make running out of clock a reprieve.
   */
  it('enrages into something above every scheduled rung', () => {
    const enraged = hunterTierFor(0, true);
    for (const tier of HUNTER_TIERS) {
      expect(enraged.levelOffset).toBeGreaterThan(tier.levelOffset);
    }
  });
});

describe('hunterTeamFor', () => {
  const rung = (index: number) => HUNTER_TIERS[index];

  it('brings one Pokemon to a party of one, and one each to a party of three', () => {
    expect(hunterTeamFor(rung(0), [new Pokemon(CHARMANDER, 5)])).toHaveLength(1);
    expect(
      hunterTeamFor(rung(0), [new Pokemon(CHARMANDER, 10), new Pokemon(PIDGEY, 7), new Pokemon(RATTATA, 6)]),
    ).toHaveLength(3);
  });

  it('pairs its team off strongest first, each a rung below the one it answers', () => {
    const team = hunterTeamFor(rung(2), [
      new Pokemon(PIDGEY, 7),
      new Pokemon(CHARMANDER, 12),
      new Pokemon(RATTATA, 9),
    ]);
    expect(team.map((member) => member.level)).toEqual([10, 7, 5]);
    expect(team.map((member) => member.species.id)).toEqual(
      hunterLineupFor(FIRST_HUNTER_RIVAL).slice(0, 3).map((species) => species.id),
    );
  });

  /**
   * The captain, 22 Nov: the hunter scales to the strongest in the party, not
   * the lead. Paired in the party's order, a veteran led with a weak Pokemon
   * to make every hunter trivial and switched the real one in (the 20 Nov
   * playtest, a Lv 4 Drowzee in front of a Lv 20 Ivysaur met a Lv 2 lead). So
   * a Lv 99 Charizard behind a Lv 50 Blastoise is answered first, at 95.
   */
  it('never fields a Pokemon past level 100, however strong the party and however late the rung', () => {
    // A Lv 100 team met the enrage's +3 as a Lv 103, and the catch threw (16 Dec 2026).
    const charizard = getSpeciesById('charizard')!;
    for (const tier of [...HUNTER_TIERS, ...HARD_HUNTER_TIERS, hunterTierFor(0, true)]) {
      const team = hunterTeamFor(tier, [new Pokemon(charizard, 100), new Pokemon(charizard, 99)]);
      expect(Math.max(...team.map((member) => member.level))).toBeLessThanOrEqual(100);
    }
    expect(() => createHunterTrainer(RAID_DURATION_MS, true, DEFAULT_HUNTER_TUNING, [new Pokemon(charizard, 100)])).not.toThrow();
  });

  it("leads against the party's strongest, whoever walks in front", () => {
    const blastoise = getSpeciesById('blastoise')!;
    const charizard = getSpeciesById('charizard')!;
    const team = hunterTeamFor(rung(0), [
      new Pokemon(blastoise, 50),
      new Pokemon(charizard, 99),
      new Pokemon(blastoise, 50),
    ]);
    expect(team.map((member) => member.level)).toEqual([95, 46, 46]);
    expect(team[0].species.id).toBe(hunterSpeciesAt(hunterLineupFor(FIRST_HUNTER_RIVAL)[0], 95).id);
    // The playtest's own party: the weak lead no longer sets the hunter's.
    const drowzeeFirst = hunterTeamFor(rung(0), [new Pokemon(getSpeciesById('drowzee')!, 4), new Pokemon(getSpeciesById('ivysaur')!, 20)]);
    expect(drowzeeFirst.map((member) => member.level)).toEqual([16, HUNTER_MINIMUM_LEVEL]);
  });

  it('answers only the Pokemon that can still fight, so a raid that lost two meets one', () => {
    const fainted = new Pokemon(CHARMANDER, 14);
    fainted.takeDamage(fainted.maxHp);
    const team = hunterTeamFor(rung(0), [fainted, new Pokemon(PIDGEY, 8), (() => {
      const down = new Pokemon(RATTATA, 9);
      down.takeDamage(down.maxHp);
      return down;
    })()]);
    expect(team).toEqual([{ species: hunterLineupFor(FIRST_HUNTER_RIVAL)[0], level: 4 }]);
  });

  it('never fields a Pokemon below the floor, however low the party', () => {
    expect(hunterTeamFor(rung(0), [new Pokemon(CHARMANDER, 2)])[0].level).toBe(HUNTER_MINIMUM_LEVEL);
    expect(hunterTeamFor(rung(0), [new Pokemon(CHARMANDER, 5)])[0].level).toBe(HUNTER_MINIMUM_LEVEL);
  });

  it('never comes closer than two levels under a newcomer, however late, and still comes for everybody once the clock runs out', () => {
    const at = (level: number) => [new Pokemon(CHARMANDER, level)];
    const late = HUNTER_TIERS[HUNTER_TIERS.length - 1];
    expect(hunterTeamFor(late, at(NEWCOMER_PARTY_LEVEL))[0].level).toBe(NEWCOMER_PARTY_LEVEL - 2);
    expect(hunterTeamFor(late, at(NEWCOMER_PARTY_LEVEL + 1))[0].level).toBe(NEWCOMER_PARTY_LEVEL);
    expect(hunterTeamFor(hunterTierFor(0, true), at(NEWCOMER_PARTY_LEVEL))[0].level).toBe(NEWCOMER_PARTY_LEVEL + 3);
  });

  /**
   * The captain, 2026-10-11 (playtest 33): each rival leads with a signature
   * Pokemon instead of the shared Rattata, and the rest of the team follows.
   */
  it("leads with each rival's own Pokemon, then their own escorts, never one line twice", () => {
    const leads = HUNTER_RIVALS.map((rival) => hunterLineupFor(rival.id)[0].id);
    expect(leads).toEqual(HUNTER_RIVALS.map((rival) => rival.signature));
    expect(new Set(leads).size).toBe(HUNTER_RIVALS.length);
    expect(leads).not.toContain('rattata');
    for (const rival of HUNTER_RIVALS) {
      const lineup = hunterLineupFor(rival.id);
      // A full party is six, so every rival has a Pokemon for every one of them.
      expect(lineup.length).toBeGreaterThanOrEqual(6);
      const families = lineup.map((species) => evolutionFamilyKey(species.id));
      expect(new Set(families).size).toBe(lineup.length);
      expect(lineup.slice(1).map((escort) => escort.id)).toEqual(rival.escorts);
    }
    // The captain, 22 Nov 2026: each hunter its own second Pokemon, typed like
    // them. The 20 Nov playtest met the same Raticate behind three hunters, and
    // a water trainer with a Raticate read as Blue's team.
    const seconds = HUNTER_RIVALS.map((rival) => hunterLineupFor(rival.id)[1]);
    expect(new Set(seconds.map((second) => evolutionFamilyKey(second.id))).size).toBe(HUNTER_RIVALS.length);
    const typeOf = (id: HunterRivalId) => [hunterLineupFor(id)[1].primaryType, hunterLineupFor(id)[1].secondaryType];
    expect(typeOf('lorelei')).toContain(PokemonType.Water);
    expect(typeOf('bruno')).toContain(PokemonType.Water);
    expect(typeOf('agatha')).toContain(PokemonType.Poison);
    expect(typeOf('lance')).toContain(PokemonType.Water);
  });

  /**
   * An escort meets the party's second strongest and on, and one that knows
   * only Barrier or Splash is a Pokemon there for nothing. Every escort can
   * hurt by Lv 8, which is about where FireRed's first trainers field theirs
   * (an Ekans has only Wrap and Leer until its Poison Sting at 8).
   */
  it('fields nobody who cannot attack by Lv 8', () => {
    const faults = EVERY_HUNTER.flatMap((rival) =>
      hunterLineupFor(rival.id)
        .filter((first) => !new Pokemon(first, 8).moves.some((move) => move.base.power > 0))
        .map((first) => `${rival.name}'s ${first.name}`),
    );
    expect(faults).toEqual([]);
  });

  it('builds the fight with the rival of this raid, led by their signature', () => {
    const party = [new Pokemon(CHARMANDER, 10)];
    for (const rival of EVERY_HUNTER) {
      const trainer = createHunterTrainer(0, false, { ...DEFAULT_HUNTER_TUNING, rivalId: rival.id }, party);
      expect(trainer.name).toBe(rival.name);
      expect(trainer.party[0].base.id).toBe(rival.signature);
    }
  });

  /**
   * The lead meets a lone starter alone, so a lead whose type answers one
   * starter's own type is a starter lottery - Blue's Pidgey, measured at 0%
   * for a Lv 10 Bulbasaur a level under, is why he leads Eevee. Held on the
   * last ordinary rung, the hardest any ordinary rival fights: every lone
   * starter, at every level a first stage is measured at, wins at least this
   * often against every rival (`tools/hunter/measure.mts` prints the table).
   */
  /**
   * BLUE took the starter that beats the partner off THE RAID ARENA's rail
   * (`base/starterTable.ts`), and his best team - the one a raid that stayed
   * late meets ("Time's up, loser! Now you get my best team.") - leads with
   * it. Never before the clock runs out, which keeps the lottery below away
   * from every ordinary rung, and nobody else's best team does.
   */
  it("leads BLUE's best team with the starter that beats the partner, and only once the clock has run out", () => {
    const party = [{ level: 6, isFainted: false }];
    const blue = { ...DEFAULT_HUNTER_TUNING, rivalId: 'blue' as const, rivalStarter: 'squirtle' };
    expect(createHunterTrainer(0, false, blue, party).party[0].base.id).toBe('eevee');
    const late = createHunterTrainer(RAID_DURATION_MS, true, blue, party);
    expect(late.party[0].base.id).toBe('squirtle');
    // Two of yours, two of his: his own starter, then his signature.
    const two = createHunterTrainer(RAID_DURATION_MS, true, blue, [...party, { level: 5, isFainted: false }]);
    expect(two.party.map((each) => each.base.id)).toEqual(['squirtle', 'eevee']);
    expect(createHunterTrainer(RAID_DURATION_MS, true, { ...blue, rivalId: 'lorelei' }, party).party[0].base.id).toBe('shellder');
  });

  /**
   * A new save's first raid past 0:00: he promised it, so it comes, and gently -
   * two levels under and knowing no move of its own type yet.
   */
  it("sends that starter as easy as the EEVEE it stands in for when the best team stays at home", () => {
    for (const rivalStarter of ['bulbasaur', 'charmander', 'squirtle']) {
      const blue = { ...DEFAULT_HUNTER_TUNING, rivalId: 'blue' as const, rivalStarter };
      for (const level of [5, 6, 7, 8]) {
        const party = [{ level, isFainted: false }];
        const sent = createHunterTrainer(RAID_DURATION_MS, false, blue, party, true).party;
        expect(sent.map((each) => [each.base.id, each.level])).toEqual([[rivalStarter, createHunterTrainer(RAID_DURATION_MS, false, blue, party).party[0].level]]);
        expect(sent[0].level).toBeLessThanOrEqual(Math.max(2, level - 2));
        expect(sent[0].moves.every((move) => move.base.type === PokemonType.Normal)).toBe(true);
      }
    }
  });

  it("is no starter's lottery: every lone starter beats every rival's last rung", () => {
    const FLOOR = 0.6;
    const lastRung = HUNTER_TIERS[HUNTER_TIERS.length - 1];
    const faults: string[] = [];
    for (const rival of HUNTER_RIVALS) {
      const tuning = { ...DEFAULT_HUNTER_TUNING, rivalId: rival.id };
      for (const [starter, level] of LONE_STARTERS) {
        const party = partyOf(`${starter} ${level}`, [starter, level]);
        const trainer = createHunterTrainer(lastRung.startsAtMs, false, tuning, party.build());
        const over = (fights: number): number => trainerMeasure(party, trainer, fights, 0x51ede, null, 0).winRate;
        // Near the line a hundred and fifty fights are luck: those are fought again, ten times over.
        const quick = over(150);
        const winRate = quick < FLOOR + 0.1 ? over(1500) : quick;
        if (winRate < FLOOR) {
          faults.push(`${rival.name} vs ${party.name}: ${Math.round(winRate * 100)}%`);
        }
      }
    }
    expect(faults).toEqual([]);
  });
});

/** The lone starters `tools/hunter/measure.mts` measures: each first stage at 5-13, each second at 16. */
const LONE_STARTERS: readonly (readonly [string, number])[] = [
  ...['bulbasaur', 'charmander', 'squirtle'].flatMap((starter) =>
    [5, 8, 10, 13].map((level) => [starter, level] as const),
  ),
  ['ivysaur', 16],
  ['charmeleon', 16],
  ['wartortle', 16],
];

/** One key per evolution line, so two species of a line compare equal. */
const evolutionFamilyKey = (id: string): string => {
  let first = id;
  for (;;) {
    const rule = EVOLUTIONS.find((evolution) => evolution.to === first);
    if (!rule) {
      return first;
    }
    first = rule.from;
  }
};

describe('hunterSpeciesAt', () => {
  const at = (id: string, level: number) => hunterSpeciesAt(getSpeciesById(id)!, level).id;

  it('evolves a level line at the level FireRed evolves it', () => {
    expect(at('rattata', 19)).toBe('rattata');
    expect(at('rattata', 20)).toBe('raticate');
    expect(at('meowth', 28)).toBe('persian');
    expect(at('spearow', 20)).toBe('fearow');
    expect(at('pidgey', 17)).toBe('pidgey');
    expect(at('pidgey', 18)).toBe('pidgeotto');
    // All the way along a line, not one step.
    expect(at('pidgey', 36)).toBe('pidgeot');
    expect(at('drowzee', 26)).toBe('hypno');
    expect(at('koffing', 35)).toBe('weezing');
    expect(at('psyduck', 33)).toBe('golduck');
  });

  it('takes a stone at the lowest level a FireRed trainer fields the evolved form', () => {
    expect(at('shellder', 27)).toBe('shellder');
    expect(at('shellder', 28)).toBe('cloyster');
    // A trade evolution is never taken: a hunter trades with nobody.
    expect(at('gastly', 60)).toBe('haunter');
    expect(at('geodude', 60)).toBe('graveler');
    // No FireRed trainer fields an Eeveelution, and which stone is a choice.
    expect(at('eevee', 100)).toBe('eevee');
  });

  /** A row with no hunter line behind it is a number nobody reads, and a stone line with no row never evolves. */
  it('holds the stone table to exactly the stone evolutions a hunter line has, bar Eevee', () => {
    const lines = EVERY_HUNTER.flatMap((rival) => hunterLineupFor(rival.id));
    const stoneSteps = new Set<string>();
    let frontier = lines.map((species) => species.id);
    while (frontier.length > 0) {
      const rules = EVOLUTIONS.filter((rule) => frontier.includes(rule.from));
      rules
        .filter((rule) => rule.trigger.kind === 'stone' && rule.from !== 'eevee')
        .forEach((rule) => stoneSteps.add(rule.to));
      frontier = rules.map((rule) => rule.to);
    }
    expect(Object.keys(HUNTER_STONE_EVOLUTION_LEVELS).sort()).toEqual([...stoneSteps].sort());
  });

  /**
   * Playtest 33 met a Rattata at 39 against a Charizard: an evolved party beat
   * even the enraged hunter, so the team now evolves with the level it fields.
   */
  it('fields an evolved team against a late party', () => {
    const team = hunterTeamFor(HUNTER_TIERS[3], [
      new Pokemon(getSpeciesById('charizard')!, 36),
      new Pokemon(getSpeciesById('pidgeotto')!, 30),
      new Pokemon(getSpeciesById('raticate')!, 30),
    ], 'bruno');
    expect(team.map((member) => `${member.species.id} ${member.level}`)).toEqual([
      'primeape 35',
      'poliwhirl 29',
      'graveler 29',
    ]);
  });
});

describe('hunterIdleSteps', () => {
  it('takes nothing for a pause shorter than its interval, so a sign can be read', () => {
    expect(hunterIdleSteps(0, HUNTER_IDLE_STEP_MS - 1)).toEqual({ stillMs: HUNTER_IDLE_STEP_MS - 1, steps: 0 });
  });

  it('takes a step every interval a player stands still, frame by frame', () => {
    let stillMs = 0;
    let steps = 0;
    for (let frame = 0; frame < 3 * HUNTER_IDLE_STEP_MS / 16; frame += 1) {
      const idle = hunterIdleSteps(stillMs, 16);
      stillMs = idle.stillMs;
      steps += idle.steps;
    }
    expect(steps).toBe(3);
  });

  it('owes every step a long frame covered, and nothing for a frame the clock did not charge', () => {
    expect(hunterIdleSteps(1_000, 2 * HUNTER_IDLE_STEP_MS).steps).toBe(2);
    expect(hunterIdleSteps(1_000, 0)).toEqual({ stillMs: 1_000, steps: 0 });
  });

  /**
   * The two things the interval is chosen between (`HUNTER_IDLE_STEP_MS`):
   * a median sign or person (145 characters, typed at 40 a second) is read
   * without a step, and standing still from the arrival distance is caught
   * well inside the longest timed exit's wait.
   */
  it('lets a median sign be read for free, and catches a player who waits out a timed exit', () => {
    expect(HUNTER_IDLE_STEP_MS).toBeGreaterThan((145 / 40) * 1_000 + 1_000);
    expect((HUNTER_SPAWN_DISTANCE - 1) * HUNTER_IDLE_STEP_MS).toBeLessThan(90_000 / 2);
  });
});

describe('hunterAtEnrage', () => {
  const beaten: HunterState = {
    spawned: true,
    defeated: true,
    mapId: 'floodplain-relay',
    position: { x: 3, y: 4 },
  };

  it('brings a hunter beaten before the clock ran out back for the enrage, to arrive afresh', () => {
    // `returned` is for good - its second life, which a raid room shares
    // (`SharedHunter.returned`) - where `returning` only says its arrival.
    expect(hunterAtEnrage(beaten)).toEqual({
      spawned: false,
      defeated: false,
      enrageAnswered: true,
      returning: true,
      returned: true,
    });
  });

  it('brings it back only once: a hunter beaten during the enrage stays beaten', () => {
    const returned = hunterAtEnrage(beaten);
    const beatenAgain: HunterState = { ...returned, spawned: true, defeated: true, returning: false };
    expect(hunterAtEnrage(beatenAgain)).toBe(beatenAgain);
  });

  it('leaves a hunter still hunting where it is, and one beaten after that stays beaten', () => {
    const hunting: HunterState = { spawned: true, defeated: false, position: { x: 1, y: 1 } };
    const answered = hunterAtEnrage(hunting);
    expect(answered).toEqual({ ...hunting, enrageAnswered: true });
    const beatenInTheEnrage = { ...answered, defeated: true };
    expect(hunterAtEnrage(beatenInTheEnrage)).toBe(beatenInTheEnrage);
  });

  it('is asked every frame and changes nothing once answered', () => {
    const once = hunterAtEnrage(beaten);
    expect(hunterAtEnrage(once)).toBe(once);
  });
});

describe('resolveHunterBattleLoss', () => {
  it('uses the run secure slot when a hunter battle wipes the player', () => {
    const securePokemon = new Pokemon(CHARMANDER, 5);
    const lostPokemon = new Pokemon(CHARMANDER, 6);
    const loadout = {
      party: [securePokemon, lostPokemon],
      items: [{ itemId: 'potion' as const, quantity: 2 }],
    };
    const secureSlot = { pokemon: [securePokemon], items: [{ itemId: 'potion' as const, quantity: 1 }] };
    const manager = new RunManager();
    // A Charmander is four squares and the Potion a fifth, so the container is
    // a column wider than the one a save starts with.
    manager.startRun(
      loadout,
      { mapId: 'pallet-town', durationMs: 60_000, secureGrid: { width: 3, height: 2 } },
      secureSlot,
    );
    const session = createActiveRunSession(
      manager,
      secureSlot,
      { pokemonIds: ['charmander-1'], items: secureSlot.items },
      ['charmander-1', 'charmander-2'],
      loadout.items,
    );

    expect(resolveHunterBattleLoss(session)).toMatchObject({
      outcome: 'WIPED',
      bankedPokemon: [securePokemon],
      lostPokemon: [lostPokemon],
      bankedItems: [{ itemId: 'potion', quantity: 1 }],
      lostItems: [{ itemId: 'potion', quantity: 1 }],
    });
  });
});

/** Walkable path length between two tiles, independent of the hunter's own search. */
const walkDistance = (
  from: { x: number; y: number },
  to: { x: number; y: number },
  bounds: { width: number; height: number },
  isBlocked: (tile: { x: number; y: number }) => boolean,
): number => {
  const seen = new Set([`${from.x},${from.y}`]);
  let frontier = [from];
  for (let distance = 0; frontier.length > 0; distance += 1) {
    if (frontier.some((tile) => tile.x === to.x && tile.y === to.y)) {
      return distance;
    }
    const next: { x: number; y: number }[] = [];
    for (const tile of frontier) {
      for (const delta of [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
        { x: 1, y: 0 },
      ]) {
        const neighbour = { x: tile.x + delta.x, y: tile.y + delta.y };
        const key = `${neighbour.x},${neighbour.y}`;
        if (
          neighbour.x < 0 || neighbour.y < 0 ||
          neighbour.x >= bounds.width || neighbour.y >= bounds.height ||
          seen.has(key) || isBlocked(neighbour)
        ) {
          continue;
        }
        seen.add(key);
        next.push(neighbour);
      }
    }
    frontier = next;
  }
  return Number.POSITIVE_INFINITY;
};

describe('breaking contact with the hunter', () => {
  const open = () => false;

  it('puts the full breakaway gap between a contacting hunter and the player', () => {
    const bounds = { width: 20, height: 20 };
    const player = { x: 10, y: 10 };
    const hunter = { x: 10, y: 9 };

    const breakaway = findHunterBreakawayTile(hunter, player, bounds, open);

    expect(walkDistance(breakaway, player, bounds, open)).toBe(HUNTER_BREAKAWAY_DISTANCE);
  });

  it('falls back along the route it came by rather than teleporting across the map', () => {
    // A single corridor: every escape route is the way the hunter arrived.
    const bounds = { width: 20, height: 3 };
    const isBlocked = (tile: { x: number; y: number }) => tile.y !== 1;
    const player = { x: 10, y: 1 };

    expect(findHunterBreakawayTile({ x: 9, y: 1 }, player, bounds, isBlocked)).toEqual({
      x: 4,
      y: 1,
    });
    expect(findHunterBreakawayTile({ x: 11, y: 1 }, player, bounds, isBlocked)).toEqual({
      x: 16,
      y: 1,
    });
  });

  it('takes the best separation a cramped area allows instead of failing', () => {
    // A three-tile pocket: six tiles of separation simply do not exist here.
    const bounds = { width: 5, height: 3 };
    const isBlocked = (tile: { x: number; y: number }) => tile.y !== 1 || tile.x > 2;
    const player = { x: 0, y: 1 };

    const breakaway = findHunterBreakawayTile({ x: 1, y: 1 }, player, bounds, isBlocked);

    expect(breakaway).toEqual({ x: 2, y: 1 });
    expect(walkDistance(breakaway, player, bounds, isBlocked)).toBe(2);
  });

  it('never falls back onto the player', () => {
    const bounds = { width: 3, height: 1 };
    const player = { x: 1, y: 0 };

    expect(findHunterBreakawayTile({ x: 0, y: 0 }, player, bounds, open)).not.toEqual(player);
  });

  it('holds pursuit until the search window is spent, then resumes it', () => {
    const spawned = { ...createHunterState(), spawned: true, position: { x: 10, y: 9 } };

    const disengaged = beginHunterDisengage(spawned);
    expect(isHunterSearching(disengaged)).toBe(true);
    expect(disengaged.pendingBreakaway).toBe(true);

    const halfway = tickHunterSearch(disengaged, HUNTER_SEARCH_MS - 1);
    expect(isHunterSearching(halfway)).toBe(true);

    const resumed = tickHunterSearch(halfway, 1);
    expect(isHunterSearching(resumed)).toBe(false);
    // The threat must come back: an escape buys time, it does not end the hunt.
    expect(resumed.defeated).toBe(false);
    expect(resumed.spawned).toBe(true);
  });

  it('clears the pending marker once the world has placed the hunter', () => {
    const disengaged = beginHunterDisengage({
      ...createHunterState(),
      spawned: true,
      position: { x: 10, y: 9 },
    });

    const placed = applyHunterBreakaway(disengaged, { x: 10, y: 4 });

    expect(placed.position).toEqual({ x: 10, y: 4 });
    expect(placed.pendingBreakaway).toBe(false);
    expect(placed.searchRemainingMs).toBe(HUNTER_SEARCH_MS);
  });

  it('leaves the player far enough out that a step does not walk back into contact', () => {
    // The bug this exists to kill: fleeing used to return the player adjacent, so the
    // next step handed the same battle straight back.
    const bounds = { width: 20, height: 20 };
    const player = { x: 10, y: 10 };
    const breakaway = findHunterBreakawayTile({ x: 10, y: 9 }, player, bounds, open);

    expect(isHunterContactingPlayer(breakaway, player)).toBe(false);
    // Even a hunter taking two steps per player step needs several before contact.
    const path = findHunterPursuitPath(breakaway, player, bounds, open);
    expect(path.length).toBeGreaterThanOrEqual(HUNTER_BREAKAWAY_DISTANCE - 1);
  });

  it('measures the escape on a real map, not an empty grid', () => {
    const { bounds, isBlocked } = mapBlocker('floodplain-relay');
    const player = { x: 15, y: 20 };
    const hunter = chooseHunterPursuitStep({ x: 15, y: 25 }, player, bounds, isBlocked)!;

    const breakaway = findHunterBreakawayTile(hunter, player, bounds, isBlocked);

    expect(walkDistance(breakaway, player, bounds, isBlocked)).toBe(HUNTER_BREAKAWAY_DISTANCE);
    expect(isHunterContactingPlayer(breakaway, player)).toBe(false);
  });
});

/**
 * One overworld step, in the exact order WorldScene.advanceStep runs it: contact check,
 * pursuit, contact check. A step is STEP_DURATION_MS, so the search window is spent
 * at the rate a walking player actually spends it.
 */
const WORLD_STEP_MS = STEP_DURATION_MS;

const simulateWorldSteps = (
  initialState: ReturnType<typeof createHunterState>,
  start: { x: number; y: number },
  moves: readonly { x: number; y: number }[],
  bounds: { width: number; height: number },
  isBlocked: (tile: { x: number; y: number }) => boolean,
  stepsPerPlayerStep = 1,
) => {
  let state = initialState;
  let player = start;
  for (const [index, move] of moves.entries()) {
    player = { x: player.x + move.x, y: player.y + move.y };
    state = tickHunterSearch(state, WORLD_STEP_MS);
    const engages = () =>
      !isHunterSearching(state) && isHunterContactingPlayer(state.position!, player);
    if (engages()) {
      return { engagedAtStep: index, state, player };
    }
    if (!isHunterSearching(state)) {
      const path = findHunterPursuitPath(state.position!, player, bounds, isBlocked);
      let position = state.position!;
      for (let step = 0; step < stepsPerPlayerStep && step < path.length; step += 1) {
        position = path[step];
        if (isHunterContactingPlayer(position, player)) {
          break;
        }
      }
      state = { ...state, position };
    }
    if (engages()) {
      return { engagedAtStep: index, state, player };
    }
  }
  return { engagedAtStep: null, state, player };
};

describe('the tiles a figure may not simply stop on', () => {
  /** `#` is a wall, a space is ground, and the player stands on `P`. */
  const sketch = (rows: readonly string[]) => {
    const bounds = { width: rows[0].length, height: rows.length };
    const isBlocked = (tile: { x: number; y: number }) => (rows[tile.y]?.[tile.x] ?? '#') === '#';
    const player = rows.flatMap((row, y) =>
      [...row].flatMap((cell, x) => (cell === 'P' ? [{ x, y }] : [])),
    )[0];
    const { doors } = doorsFrom(player, bounds, isBlocked);
    return (x: number, y: number) => doors.has(doorIndex({ x, y }, bounds));
  };

  it('names the neck between two rooms and nothing inside either of them', () => {
    const isDoor = sketch([
      '##########',
      '#P #     #',
      '#  #     #',
      '#        #',
      '##########',
    ]);

    // The neck the player's room empties through, and the corner leading into it.
    expect(isDoor(3, 3)).toBe(true);
    expect(isDoor(2, 3)).toBe(true);
    // Inside either room the ground is walked round, so none of it is a door.
    expect(isDoor(1, 2)).toBe(false);
    expect(isDoor(5, 2)).toBe(false);
    expect(isDoor(6, 3)).toBe(false);
  });

  it('names every tile of a one-tile lane, because each of them is the only way through', () => {
    const isDoor = sketch([
      '#######',
      '#P#   #',
      '# #   #',
      '#     #',
      '#######',
    ]);

    expect(isDoor(1, 2)).toBe(true);
    expect(isDoor(1, 3)).toBe(true);
    expect(isDoor(2, 3)).toBe(true);
    // The far end of a lane is a place to stand, not a door: nothing is behind it.
    expect(isDoor(5, 1)).toBe(false);
  });

  it('names nothing on a ring, which is what drawing one is for', () => {
    const isDoor = sketch([
      '#######',
      '#P    #',
      '# ### #',
      '#     #',
      '#######',
    ]);

    for (const [x, y] of [[2, 1], [5, 1], [5, 2], [3, 3], [1, 2]] as const) {
      expect(`${x},${y} is a door: ${isDoor(x, y)}`).toBe(`${x},${y} is a door: false`);
    }
  });

  it('never names the tile the player is standing on', () => {
    const isDoor = sketch([
      '#####',
      '# P #',
      '#####',
    ]);

    expect(isDoor(2, 1)).toBe(false);
  });
});

describe('a flee that would seal the player in', () => {
  const corridor = (width: number) => ({
    bounds: { width, height: 3 },
    isBlocked: (tile: { x: number; y: number }) =>
      tile.y !== 1 || tile.x < 1 || tile.x > width - 2,
  });

  /**
   * The fault the captain played into on 2026-09-19: he fled, and the hunter
   * settled across the way he had come. It is a preference and not a promise,
   * because a lane one tile wide has no tile in it that is not the lid on the
   * jar - so the escape still buys its full separation here, and being caught by
   * walking into the hunter is what makes that survivable.
   */
  it('keeps its separation where a one-tile lane leaves it no choice', () => {
    const { bounds, isBlocked } = corridor(15);
    const player = { x: 1, y: 1 };
    const exit = { x: 13, y: 1 };

    const breakaway = findHunterBreakawayTile(
      { x: 2, y: 1 },
      player,
      bounds,
      isBlocked,
      HUNTER_BREAKAWAY_DISTANCE,
      null,
      [exit],
    );

    expect(walkDistance(breakaway, player, bounds, isBlocked)).toBe(HUNTER_BREAKAWAY_DISTANCE);
  });

  it('backs off the other way when that way is the only one to a way out', () => {
    // A corridor with the raid's exit at its western end. Six steps back either
    // way is the same escape; one of them is also a door shut on the exit.
    const { bounds, isBlocked } = corridor(20);
    const player = { x: 9, y: 1 };
    const hunter = { x: 8, y: 1 };
    const exit = { x: 1, y: 1 };
    const flee = (mustReach: { x: number; y: number }[]) =>
      findHunterBreakawayTile(
        hunter,
        player,
        bounds,
        isBlocked,
        HUNTER_BREAKAWAY_DISTANCE,
        null,
        mustReach,
      );

    // Told nothing about the exit it falls back the way it came, which is the
    // side the exit is on, and the player is shut in with no way to end the raid.
    expect(flee([])).toEqual({ x: 3, y: 1 });
    // Told about it, it takes the identical gap on the side that shuts nothing.
    const breakaway = flee([exit]);
    expect(breakaway).toEqual({ x: 15, y: 1 });
    expect(walkDistance(breakaway, player, bounds, isBlocked)).toBe(HUNTER_BREAKAWAY_DISTANCE);
  });

  it('names the last way out itself as a seal, however it is shut', () => {
    const { bounds, isBlocked } = corridor(20);
    const player = { x: 9, y: 1 };
    const { doors, sealsIn } = doorsFrom(player, bounds, isBlocked, [{ x: 1, y: 1 }]);
    const at = (x: number) => doorIndex({ x, y: 1 }, bounds);

    // Standing on the exit shuts it as surely as standing in front of it does.
    expect(sealsIn.has(at(1))).toBe(true);
    expect(sealsIn.has(at(5))).toBe(true);
    expect(sealsIn.has(at(15))).toBe(false);
    // Every tile of a lane is a door; only the ends of it are not.
    expect(doors.has(at(5))).toBe(true);
    expect(doors.has(at(18))).toBe(false);
  });
});

describe('a raid where the player flees and then walks', () => {
  const bounds = { width: 200, height: 20 };
  const open = () => false;
  const west = { x: -1, y: 0 };
  const still = { x: 0, y: 0 };
  const player = { x: 150, y: 10 };

  const fledState = () => {
    const contacting = {
      ...createHunterState(),
      spawned: true,
      mapId: 'route-1' as const,
      position: { x: 150, y: 9 },
    };
    const disengaged = beginHunterDisengage(contacting);
    return applyHunterBreakaway(
      disengaged,
      findHunterBreakawayTile(disengaged.position!, player, bounds, open),
    );
  };

  it('is not dragged straight back into the same battle', () => {
    const walk = simulateWorldSteps(fledState(), player, [west, west, west], bounds, open);

    expect(walk.engagedAtStep).toBeNull();
  });

  it('buys the whole search window of walking, whatever direction the player takes', () => {
    const windowSteps = Math.floor(HUNTER_SEARCH_MS / WORLD_STEP_MS);
    // Standing still is the worst case: the hunter would close on a stationary player
    // at one tile per step, so nothing but the search window is protecting them.
    const held = simulateWorldSteps(
      fledState(),
      player,
      Array.from({ length: windowSteps }, () => still),
      bounds,
      open,
    );

    // 20s at the 0.15s a walked tile really costs. It read 100 while the window
    // was fifteen seconds, and fifteen was what the 64x64 maps needed; the
    // Floodplain at 128 has a tile 82 steps from its nearest way out, and the
    // window is sized to that walk (see `HUNTER_SEARCH_MS`).
    expect(windowSteps).toBe(133);
    expect(held.engagedAtStep).toBeNull();
  });

  it('turns a spent search window into real ground when the player runs with it', () => {
    const windowSteps = Math.floor(HUNTER_SEARCH_MS / WORLD_STEP_MS);
    const run = simulateWorldSteps(
      fledState(),
      player,
      Array.from({ length: windowSteps }, () => west),
      bounds,
      open,
      2,
    );

    // The window is worth what the player does with it: 76 steps of walking puts the
    // map between them, which even a two-steps-per-step enraged hunter has to walk back.
    expect(run.engagedAtStep).toBeNull();
    expect(walkDistance(run.state.position!, run.player, bounds, open)).toBeGreaterThan(70);
  });

  it('gives an enraged hunter that regains the trail only the breakaway gap', () => {
    const windowSteps = Math.floor(HUNTER_SEARCH_MS / WORLD_STEP_MS);
    // The worst case for the player: they spent the whole window standing still, so all
    // that is left of the escape is the ground the breakaway bought them.
    const chase = simulateWorldSteps(
      fledState(),
      player,
      Array.from({ length: windowSteps + 40 }, () => still),
      bounds,
      open,
      2,
    );

    // The step the window runs out on, and one more to cross the breakaway gap.
    expect(chase.engagedAtStep).toBe(Math.ceil(HUNTER_SEARCH_MS / WORLD_STEP_MS) + 1);
  });

  it('does not make the hunter permanently harmless', () => {
    const windowSteps = Math.floor(HUNTER_SEARCH_MS / WORLD_STEP_MS);
    const stopped = simulateWorldSteps(
      fledState(),
      player,
      Array.from({ length: windowSteps + 40 }, () => still),
      bounds,
      open,
    );

    expect(stopped.engagedAtStep).not.toBeNull();
    expect(stopped.engagedAtStep!).toBeGreaterThanOrEqual(windowSteps);
  });
});

/**
 * The distance from an origin of every tile `within` so many steps of it. A
 * tile further than that has none, which the tests below take for a fault: they
 * run it from every tile of every map, about a spawn that is never more than
 * `HUNTER_SPAWN_DISTANCE` away, and walked to the far side of Greystone Vale
 * each time it was a minute and a half of the suite.
 */
const walkDistancesFrom = (
  origin: { x: number; y: number },
  bounds: { width: number; height: number },
  isBlocked: (tile: { x: number; y: number }) => boolean,
  within: number,
): ((tile: { x: number; y: number }) => number | undefined) => {
  const { width, height } = bounds;
  const distances = new Map([[origin.y * width + origin.x, 0]]);
  // A map is read in the order it is written, and goes on into what is added on the way.
  for (const [here, steps] of distances) {
    if (steps >= within) {
      break;
    }
    const x = here % width;
    const y = Math.floor(here / width);
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]] as [number, number][]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) {
        continue;
      }
      const next = ny * width + nx;
      if (!distances.has(next) && !isBlocked({ x: nx, y: ny })) {
        distances.set(next, steps + 1);
      }
    }
  }
  return (tile) => distances.get(tile.y * width + tile.x);
};

/**
 * Every tile the spawn search would consider, not just the one it happened to pick.
 * A spawn this rare proves nothing from a single lucky roll, so the tests check the
 * whole candidate set from every tile of every map.
 */
const spawnCandidates = (
  player: { x: number; y: number },
  bounds: { width: number; height: number },
  isBlocked: (tile: { x: number; y: number }) => boolean,
): { x: number; y: number }[] => {
  const offered: { x: number; y: number }[] = [];
  const chosen = findHunterSpawnTile(player, bounds, isBlocked, (candidates) => {
    offered.push(...candidates);
    return candidates[0];
  });
  // A tile returned without going through the pick is a spawn no candidate list vouched
  // for - exactly the shape the old fallback had - so it counts as an offer here.
  if (chosen && !offered.some((tile) => tile.x === chosen.x && tile.y === chosen.y)) {
    offered.push(chosen);
  }
  return offered;
};

describe('findHunterSpawnTile', () => {
  const mapIds = Object.keys(WORLD_MAPS) as WorldMapId[];

  it.each(mapIds)('never offers a tile on or beside the player anywhere on %s', (mapId) => {
    const { bounds, isBlocked, walkableTiles } = mapBlocker(mapId);
    const tooClose: string[] = [];

    for (const player of walkableTiles) {
      const distances = walkDistancesFrom(player, bounds, isBlocked, HUNTER_SPAWN_DISTANCE);
      for (const candidate of spawnCandidates(player, bounds, isBlocked)) {
        const distance = distances(candidate);
        if (distance === undefined || distance < HUNTER_MINIMUM_SPAWN_DISTANCE) {
          tooClose.push(`${player.x},${player.y} -> ${candidate.x},${candidate.y}`);
        }
      }
    }

    expect(tooClose).toEqual([]);
  });

  it.each(mapIds)('offers the authored spawn distance from every tile of %s', (mapId) => {
    const { bounds, isBlocked, walkableTiles } = mapBlocker(mapId);
    const short: string[] = [];

    for (const player of walkableTiles) {
      const distances = walkDistancesFrom(player, bounds, isBlocked, HUNTER_SPAWN_DISTANCE);
      const candidates = spawnCandidates(player, bounds, isBlocked);
      // Every authored map is open enough to hold the full lead time from every tile,
      // so the short-area path below is dead code in shipped content, not a fallback
      // the player meets. Walled-in candidates used to send the search to the player's
      // own tile instead.
      if (
        candidates.length === 0 ||
        candidates.some(
          (tile) => distances(tile) !== HUNTER_SPAWN_DISTANCE,
        )
      ) {
        short.push(`${player.x},${player.y}`);
      }
    }

    expect(short).toEqual([]);
  });

  it('offers a real spawn where the four straight lines are all walled off', () => {
    // On maps built out of lanes this is the common case, not the corner case:
    // the Market Isle drop-in - a place raids start - has nothing walkable five
    // tiles due north, south, east or west of it. Read from the data, because
    // the last time this was a typed coordinate the map moved out from under it.
    const { bounds, isBlocked } = mapBlocker('floodplain-relay');
    const player = RUN_INSERTIONS['floodplain-market-isle'].position;
    const straightLines = [
      { x: player.x - 5, y: player.y },
      { x: player.x + 5, y: player.y },
      { x: player.x, y: player.y - 5 },
      { x: player.x, y: player.y + 5 },
    ].filter(
      (tile) =>
        tile.x >= 0 && tile.y >= 0 && tile.x < bounds.width && tile.y < bounds.height &&
        !isBlocked(tile),
    );
    expect(straightLines).toEqual([]);

    const spawn = findHunterSpawnTile(player, bounds, isBlocked);
    expect(spawn).not.toBeNull();
    expect(walkDistance(spawn!, player, bounds, isBlocked)).toBe(HUNTER_SPAWN_DISTANCE);
  });

  it('lets the run seed choose between the tiles the map offers', () => {
    const bounds = { width: 12, height: 12 };
    const open = () => false;
    const candidates = spawnCandidates({ x: 6, y: 6 }, bounds, open);

    expect(candidates.length).toBeGreaterThan(4);
    expect(findHunterSpawnTile({ x: 6, y: 6 }, bounds, open, (tiles) => tiles[3])).toEqual(
      candidates[3],
    );
  });

  it('settles for the best an enclosed area can offer', () => {
    // A five-tile corridor: the far end is four steps away, all this room allows.
    const bounds = { width: 5, height: 1 };
    const spawn = findHunterSpawnTile({ x: 0, y: 0 }, bounds, () => false);

    expect(spawn).toEqual({ x: 4, y: 0 });
  });

  it('never arrives in the one lane between the player and every exit when it need not', () => {
    // Playtest 33 B2: the ring was picked from uniformly, so on the Floodplain one
    // arrival in twenty-five stood in the only neck to every way out of the raid
    // and the warning became a wall. A player in a room whose only way out is a
    // lane: the lane tile five steps away is in the ring, and so is the far wall.
    //   . . . . . . . . . E
    //   . . . . . . . . # #    the room is columns 0-7, the lane is row 0 past it
    //   . . . . . P . . # #
    const bounds = { width: 10, height: 3 };
    const isBlocked = ({ x, y }: { x: number; y: number }) => x >= 8 && y >= 1;
    const player = { x: 5, y: 2 };
    const exit = { x: 9, y: 0 };
    const lane = { x: 8, y: 0 };
    const offerFrom = (mustReach: { x: number; y: number }[]) => {
      const offered: { x: number; y: number }[] = [];
      findHunterSpawnTile(
        player,
        bounds,
        isBlocked,
        (tiles) => {
          offered.push(...tiles);
          return tiles[0];
        },
        HUNTER_SPAWN_DISTANCE,
        mustReach,
      );
      return offered;
    };
    // The lane is in the ring, and a hunter standing on it shuts the exit away.
    expect(offerFrom([])).toContainEqual(lane);
    expect(
      tilesConnectedTo(player, bounds, (tile) => isBlocked(tile) || (tile.x === 8 && tile.y === 0)),
    ).not.toContain('9,0');

    const offered = offerFrom([exit]);
    expect(offered.length).toBeGreaterThan(0);
    expect(offered).not.toContainEqual(lane);
  });

  it('keeps every Pallet Town arrival off the way out wherever another tile is offered', () => {
    const { bounds, isBlocked, walkableTiles } = mapBlocker('pallet-town');
    const exits = extractionPointsOn('pallet-town').map((point) => point.position);
    const sealed: string[] = [];
    let guarded = 0;
    for (const player of walkableTiles) {
      const ring = spawnCandidates(player, bounds, isBlocked);
      const { sealsIn } = doorsFrom(player, bounds, isBlocked, exits);
      const seals = (tile: { x: number; y: number }) => sealsIn.has(doorIndex(tile, bounds));
      if (!ring.some(seals) || ring.every(seals)) {
        continue;
      }
      guarded += 1;
      findHunterSpawnTile(
        player,
        bounds,
        isBlocked,
        (tiles) => {
          for (const tile of tiles.filter(seals)) {
            sealed.push(`${player.x},${player.y} -> ${tile.x},${tile.y}`);
          }
          return tiles[0];
        },
        HUNTER_SPAWN_DISTANCE,
        exits,
      );
    }
    // The sweep has to have met the fault for its silence to mean anything.
    expect(guarded).toBeGreaterThan(50);
    expect(sealed).toEqual([]);
  });

  it('refuses to spawn rather than appear on top of the player', () => {
    // Three walkable tiles is not enough room for a hunter the player can see coming,
    // so it waits for them to move instead. WorldScene retries on the next tick.
    expect(findHunterSpawnTile({ x: 0, y: 0 }, { width: 3, height: 1 }, () => false)).toBeNull();
    expect(findHunterSpawnTile({ x: 9, y: 9 }, { width: 3, height: 3 }, () => false)).toBeNull();
  });
});

/**
 * The half of the hunter an interior changes (`world/interiors.ts`).
 *
 * It is deliberately small: a roof decides *what the hunter is walking
 * towards* and nothing else. It is never blinded, never frozen and never
 * slowed, because a figure that cannot be walked into and will not move is a
 * wall - which is the trap this game is built not to allow.
 */
describe('a hunter that cannot see the player', () => {
  const state = createHunterState();

  it('walks to the player and remembers where they were, out in the open', () => {
    const seen = hunterQuarry(state, { x: 4, y: 7 }, false);

    expect(seen.target).toEqual({ x: 4, y: 7 });
    expect(seen.state.lastSeen).toEqual({ x: 4, y: 7 });
  });

  it('keeps walking to the last tile it knew once they are under a roof', () => {
    const outside = hunterQuarry(state, { x: 4, y: 7 }, false).state;
    const hidden = hunterQuarry(outside, { x: 9, y: 9 }, true);

    // The ground outside the mouth they went in by - which is also exactly
    // where a player who doubles back walks into it.
    expect(hidden.target).toEqual({ x: 4, y: 7 });
    expect(hidden.state.lastSeen).toEqual({ x: 4, y: 7 });
  });

  it('has nowhere else to go when it never saw them at all', () => {
    // A hunter that arrives while the player is already inside has no sighting
    // to hunt, so it hunts them. A roof is a trail broken, not a cloak.
    expect(hunterQuarry(state, { x: 9, y: 9 }, true).target).toEqual({ x: 9, y: 9 });
  });

  it('says it is off the scent only while the sighting is stale', () => {
    const outside = hunterQuarry(state, { x: 4, y: 7 }, false).state;

    expect(isHunterOffTheScent(outside, { x: 4, y: 7 })).toBe(false);
    expect(isHunterOffTheScent(outside, { x: 9, y: 9 })).toBe(true);
    expect(isHunterOffTheScent(state, { x: 9, y: 9 })).toBe(false);
  });

  it('is not the escape window, and does not touch it', () => {
    // The two are different mechanics: an escape buys a hunter that holds
    // position and cannot engage, a roof buys one that is still hunting.
    const hidden = hunterQuarry(state, { x: 9, y: 9 }, true).state;

    expect(isHunterSearching(hidden)).toBe(false);
    expect(hidden.pendingBreakaway).toBeUndefined();
  });
});

/**
 * The structure and flee sweeps ask these two from every tile of every map, so
 * both are written to walk no more ground than the answer needs. Held here to
 * what they stand in for, asked the long way.
 */
describe('the escape, asked the long way', () => {
  const MAPS = (Object.keys(WORLD_MAPS) as WorldMapId[]).flatMap((mapId) =>
    gateStatesToVerify(gatesForMap(mapId)).map((keys) => [`${mapId} [${keys.join(', ')}]`, mapId, keys] as const),
  );
  /** A few dozen tiles from all over a map, whatever its size. */
  const fromAllOver = <T>(tiles: readonly T[]): T[] =>
    tiles.filter((_, index) => index % Math.max(1, Math.floor(tiles.length / 40)) === 0);

  it.each(MAPS)('%s: one walk from the ways out names what shuts in everybody', (_name, mapId, keys) => {
    const map = getWorldMap(mapId, keys);
    const bounds = { width: map.width, height: map.height, ...(map.links ? { links: map.links } : {}) };
    const isBlocked = collisionBlocker(map.collision);
    const exits = extractionPointsOn(mapId).map((point) => point.position);
    // Every way out, and only the first: with one there is far more to be shut in by.
    for (const goals of [exits, exits.slice(0, 1)]) {
      const sealsInFrom = sealsInFromAnywhere(bounds, isBlocked, goals);
      for (const from of fromAllOver(walkableTiles(map.collision))) {
        const own = doorIndex(from, bounds);
        const asked = [...doorsFrom(from, bounds, isBlocked, goals).sealsIn].filter((door) => door !== own);
        expect({ from, seals: [...sealsInFrom(from)].sort((a, b) => a - b) }).toEqual({
          from,
          seals: asked.sort((a, b) => a - b),
        });
      }
    }
  });

  it.each(Object.keys(WORLD_MAPS) as WorldMapId[])('%s: the hunter falls back where weighing all the ground sends it', (mapId) => {
    const { bounds, isBlocked, walkableTiles: tiles } = mapBlocker(mapId);
    const exits = extractionPointsOn(mapId).map((point) => point.position);
    const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
    for (const player of fromAllOver(tiles)) {
      const hunter = Object.values(step)
        .map(([x, y]) => ({ x: player.x + x, y: player.y + y }))
        .find((tile) => !isBlocked(tile));
      if (!hunter) {
        continue;
      }
      const toPlayer = walkDistancesFrom(player, bounds, isBlocked, Infinity);
      const toHunter = walkDistancesFrom(hunter, bounds, isBlocked, Infinity);
      const ground = tiles.filter((tile) => toHunter(tile) !== undefined);
      for (const goals of [[], exits, exits.slice(0, 1)]) {
        const { sealsIn } = doorsFrom(player, bounds, isBlocked, goals);
        const plan = planHunterBreakaway(hunter, player, bounds, isBlocked, HUNTER_BREAKAWAY_DISTANCE, goals);
        for (const heading of ['up', 'down', 'left', 'right'] as const) {
          /** Smaller is better, the first number that differs deciding: `planHunterBreakaway` says why. */
          const weigh = (tile: { x: number; y: number }): number[] => [
            -Math.min(toPlayer(tile)!, HUNTER_BREAKAWAY_DISTANCE),
            sealsIn.has(doorIndex(tile, bounds)) ? 1 : 0,
            toPlayer(tile)!,
            toHunter(tile)! > 1 + HUNTER_BREAKAWAY_DISTANCE + 1 ? 1 : 0,
            (tile.x - player.x) * step[heading][0] + (tile.y - player.y) * step[heading][1],
            toHunter(tile)!,
          ];
          const better = (a: number[], b: number[]): number => a.map((n, i) => n - b[i]).find((n) => n !== 0) ?? 0;
          const best = ground.map(weigh).reduce((a, b) => (better(b, a) < 0 ? b : a));
          expect({ player, heading, weighed: weigh(plan(heading)) }).toEqual({ player, heading, weighed: best });
        }
      }
    }
  });
});
