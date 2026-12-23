import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NO_AIM } from '../hub/raidAim';
import { RaidOutlook } from '../hub/raidOutlook';
import { Bag } from '../items';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { RAID_CONTRACTS } from '../objectives';
import { JOB_WALK_ALLOWANCE, jobsForMap, noJobChoice, standingJobWalk } from '../objectives/standingBoard';
import { CHARMANDER, PIDGEY, Pokemon, PokemonParty } from '../pokemon';
import { getSpeciesById } from '../pokemon/species';
import { frontDoorFor, requireInsertion } from '../run/runGeneration';
import { DEFAULT_RAID_PROGRESS, SaveManager, type RaidProgress, type RestoredGame, type StorageLike } from '../save/SaveManager';
import { createStartingStash } from '../stash';
import { RETIRED_MAPS, retireMapsForTests } from '../world/mapRoster';
import { getWorldMap } from '../worldMap';
import { flowForGame, type ArenaKit } from './arenaKit';
import { BANK_MISSIONS } from './bankMissions';
import { edgeShown, edgeWays, landingJumpedFrom, landingToOpenOn, type EdgeFloor } from './edgeShown';
import { gymOnTheGlass } from './firstGym';
import { CLOUD_BANK_COUNT } from './harbourCloud';

class MemoryStorage implements StorageLike {
  private readonly values = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
  public removeItem(key: string): void {
    this.values.delete(key);
  }
}

const NOON = new Date(2026, 11, 22, 12, 0);
const MIDNIGHT = new Date(2026, 11, 22, 23, 30);

/** A pixel a tile, a hundred in. */
const VALE: EdgeFloor = { mapId: 'greystone-vale', point: ({ x, y }) => ({ x: 100 + x, y: 100 + y }) };

/** Out this many times, with JOY's bag long since home: MISSION 1 and the mission after it are done with. */
const raided = (deployed: number): Partial<RaidProgress> => ({ raidRecord: { 'greystone-vale': { deployed, extracted: deployed, wiped: 0 } }, cloudEarned: 1, cloudLifted: 1 });
/** Out once and home without a PIDGEY, which is still all anybody wants. */
const stillNoPidgey: Partial<RaidProgress> = { raidRecord: { 'greystone-vale': { deployed: 1, extracted: 1, wiped: 0 } } };

type Kit = Pick<ArenaKit, 'game' | 'flow' | 'picks'>;

/** A kit as the hall opens it, on a save whose partner is a Charmander, with these others at base. */
function kitOn(progress: Partial<RaidProgress>, others: readonly (readonly [string, Pokemon])[] = []): Kit {
  const stash = createStartingStash(CHARMANDER);
  for (const [id, pokemon] of others) {
    stash.addPokemon(pokemon, id);
  }
  const saves = new SaveManager(new MemoryStorage());
  saves.save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash,
    starterSpeciesId: 'charmander',
    raidProgress: { ...DEFAULT_RAID_PROGRESS, ...progress },
  });
  const game: RestoredGame = saves.load()!;
  const flow = flowForGame(game);
  flow.packSomebodyIfBenchEmpty();
  flow.chooseInsertion(frontDoorFor('greystone-vale')!.id);
  return { game, flow, picks: {} };
}

const species = (id: string) => getSpeciesById(id)!;

describe('what is seen over the player\'s shoulder', () => {
  beforeEach(() => retireMapsForTests(RETIRED_MAPS));
  afterEach(() => retireMapsForTests([]));

  it('is only who is going and where, on a first jump', () => {
    const shown = edgeShown(kitOn({}), VALE, NOON);
    expect(shown.members).toEqual([{ species: 'charmander', shiny: expect.any(Boolean) as boolean, rides: false, safe: true }]);
    expect(shown.places).toHaveLength(1);
    expect(shown.places[0].name).toBe(shown.places[0].name.toUpperCase());
    expect(shown.goal).toEqual({ kind: 'none', name: '', at: null });
    expect([shown.goals, shown.skies]).toEqual([1, 1]);
    expect([shown.clock, shown.warning, shown.room, shown.lostAt]).toEqual([null, null, null, null]);
    // Nothing to go back for: Oak has walked them here to jump.
    expect(shown.canGoBack).toBe(false);
    // TEAM PLANET's ship is out there to go after, until somebody first has.
    expect(shown.ship).toBe(true);
    expect(edgeShown(kitOn(raided(1)), VALE, NOON).ship).toBe(false);
  });

  it('is the PIDGEY and the way to it alone, however many goes at it that takes', () => {
    const shown = edgeShown(kitOn(stillNoPidgey), VALE, NOON);
    expect(shown.places).toHaveLength(1);
    expect(shown.goal).toEqual({ kind: 'mission', name: 'A PIDGEY', at: null });
    expect([shown.goals, shown.skies, shown.warning]).toEqual([1, 1, null]);
  });

  it('puts the light of every way in on the pit where it is on the map', () => {
    const kit = kitOn(raided(4));
    const shown = edgeShown(kit, VALE, NOON);
    expect(shown.places.map(({ id }) => id)).toEqual(edgeWays(kit).map(({ id }) => id));
    const landings = shown.places.map(({ id, at }) => ({ at, ...requireInsertion(id as Parameters<typeof requireInsertion>[0]) }));
    expect(landings.some(({ mapId }) => mapId === VALE.mapId)).toBe(true);
    for (const { at, mapId, position } of landings) {
      expect(at).toEqual(mapId === VALE.mapId ? { x: 100 + position.x, y: 100 + position.y } : null);
    }
    // Another map's floor has none of them on it.
    expect(edgeShown(kit, { ...VALE, mapId: 'route-1' }, NOON).places.every(({ at }) => at === null)).toBe(true);
  });

  it('stands the partner first, the one in the safe place on the cap, and then the rest as they were picked', () => {
    const kit = kitOn(raided(4), [
      ['pidgey-1', new Pokemon(PIDGEY, 9)],
      ['pidgeotto-1', new Pokemon(species('pidgeotto'), 20)],
    ]);
    for (const id of ['pidgeotto-1', 'pidgey-1']) {
      if (!kit.flow.party.some((one) => one.id === id)) {
        kit.flow.togglePokemon(id);
      }
    }
    for (const stored of kit.flow.securedPokemon) {
      kit.flow.toggleSecurePokemon(stored.id);
    }
    expect(edgeShown(kit, VALE, NOON).members.map((one) => [one.species, one.rides, one.safe])).toEqual([
      ['charmander', false, true],
      ['pidgeotto', false, false],
      ['pidgey', false, false],
    ]);

    expect(kit.flow.toggleSecurePokemon('pidgey-1')).toBeFalsy();
    expect(edgeShown(kit, VALE, NOON).members.map((one) => [one.species, one.rides, one.safe])).toEqual([
      ['charmander', false, true],
      ['pidgey', true, true],
      ['pidgeotto', false, false],
    ]);
  });

  it('shows how hurt somebody is, and only somebody who is', () => {
    const hurt = new Pokemon(PIDGEY, 9);
    hurt.currentHp = 1;
    const kit = kitOn(raided(4), [['pidgey-1', hurt]]);
    if (!kit.flow.party.some((one) => one.id === 'pidgey-1')) {
      kit.flow.togglePokemon('pidgey-1');
    }
    const [partner, pidgey] = edgeShown(kit, VALE, NOON).members;
    expect(partner.hurt).toBeUndefined();
    expect(pidgey.hurt).toBeCloseTo(1 / hurt.maxHp);
  });

  it('offers the sky from the fourth raid, while a darker one is still to come, with the clock it costs', () => {
    expect(edgeShown(kitOn(raided(1)), VALE, NOON).skies).toBe(1);
    expect(edgeShown(kitOn(raided(2)), VALE, NOON).skies).toBe(1);
    const day = edgeShown(kitOn(raided(3)), VALE, NOON);
    expect([day.sky, day.skies]).toEqual(['day', 3]);
    expect(day.clock?.short).toBe(false);
    expect(edgeShown(kitOn(raided(3)), VALE, MIDNIGHT)).toMatchObject({ sky: 'night', skies: 1, clock: null });

    const waiting = { ...kitOn(raided(3)), picks: { sky: 'night' } as const };
    const dark = edgeShown(waiting, VALE, NOON);
    expect(dark.sky).toBe('night');
    expect(dark.clock?.words).not.toBe(day.clock?.words);
  });

  it('says what a raid is out for once there has been one, and goes through what else it could be', () => {
    const kit = kitOn(raided(4));
    const shown = edgeShown(kit, VALE, NOON);
    const outlook = new RaidOutlook(kit.game, kit.picks, () => NOON);
    expect(shown.goals).toBe(outlook.aimsAt(kit.flow.insertionId).length);
    expect(shown.goals).toBeGreaterThan(1);

    // All the way round is back to where it began, and nothing at all is one of them.
    const seen: string[] = [];
    for (let step = 0; step < shown.goals; step += 1) {
      seen.push(edgeShown(kit, VALE, NOON).goal.kind);
      kit.picks = new RaidOutlook(kit.game, kit.picks, () => NOON).aimStepped(kit.flow.insertionId, 1);
    }
    expect(seen).toContain('none');
    expect(edgeShown(kit, VALE, NOON).goal).toEqual(shown.goal);
  });

  it('marks where the last raid fell, while its things wait there', () => {
    const lostHaul = { mapId: 'greystone-vale', position: { x: 40, y: 50 }, items: [{ itemId: 'potion', quantity: 1 }], pokemon: [] } as unknown as RaidProgress['lostHaul'];
    const kit = kitOn(raided(4));
    const game = { ...kit.game, raidProgress: { ...kit.game.raidProgress, lostHaul } };
    expect(edgeShown({ ...kit, game }, VALE, NOON).lostAt).toEqual({ x: 140, y: 150 });
  });

  it('warns of a job longer than the raid', () => {
    const kit = kitOn({
      ...raided(20),
      firstContractExtracted: true,
      completedContracts: RAID_CONTRACTS.map(({ id }) => id),
      standingContractsBanked: 2,
      cloudEarned: CLOUD_BANK_COUNT,
      cloudLifted: CLOUD_BANK_COUNT,
    });
    const way = frontDoorFor('greystone-vale')!;
    const [job] = new RaidOutlook(kit.game, {}, () => NOON).jobsAt(way.id);
    const allowMs = standingJobWalk(job, way.position, kit.game.raidProgress)! * STEP_DURATION_MS * JOB_WALK_ALLOWANCE;
    const clock = vi.spyOn(RaidOutlook.prototype, 'clockMs', 'get');
    try {
      const warned = (clockMs: number, aim: string): string | null => {
        clock.mockReturnValue(clockMs);
        return edgeShown({ ...kit, picks: { aim } }, VALE, NOON).warning;
      };
      expect(warned(allowMs, job.id)).toBeNull();
      expect(warned(allowMs - 1_000, job.id)).toBe('LONGER THAN THE RAID');
      // And nothing of it while the raid is out for something else.
      expect(warned(allowMs - 1_000, noJobChoice(jobsForMap('greystone-vale', kit.game.raidProgress))!)).toBeNull();
    } finally {
      clock.mockRestore();
    }
  });

  // MISTY picked at the telescope, and the pit still said THREE POSTS (playtest, 22 Dec 2026).
  it("shows the gym OAK has just shown them, by its own name and on its own door, and the job once that is picked", () => {
    const kit = kitOn({
      ...raided(20),
      cloudEarned: CLOUD_BANK_COUNT,
      cloudLifted: CLOUD_BANK_COUNT,
      firstWordsHeard: ['harbourAwake', 'firstGym'],
      errands: BANK_MISSIONS.map(({ errand }) => ({ id: errand.id, status: 'completed', found: 1, lossesHeard: 0 })),
    });
    const { door } = gymOnTheGlass(kit.game.raidProgress, getWorldMap('greystone-vale'))!;
    expect(edgeShown(kit, VALE, NOON).goal).toEqual({ kind: 'gym', name: 'CERULEAN GYM', at: { x: 100 + door.x, y: 100 + door.y } });
    const [job] = new RaidOutlook(kit.game, {}, () => NOON).jobsAt(frontDoorFor('greystone-vale')!.id);
    const chosen = { ...kit, picks: { aim: job.id } };
    expect(edgeShown(chosen, VALE, NOON).goal).toMatchObject({ kind: 'job', name: job.name.toUpperCase() });
    // Picked again, as the telescope picks it.
    expect(edgeShown({ ...kit, picks: { aim: NO_AIM } }, VALE, NOON).goal.kind).toBe('gym');
  });

  it('warns of a pack with no ball in it, and never on a first raid', () => {
    const kit = kitOn(raided(4));
    for (let guard = 0; guard < 40 && kit.flow.packsABall; guard += 1) {
      kit.flow.adjustItem('poke-ball', -1);
    }
    expect(kit.flow.packsABall).toBe(false);
    expect(edgeShown(kit, VALE, NOON).warning).toBe('NO POKé BALLS');
  });

  it("warns of a pack with no room for a catch, but not a save still owed its first, which always fits", () => {
    const packedFull = (kit: Kit): Kit => {
      kit.game.stash.addItem('poke-ball', 40);
      kit.flow.setItemQuantity('poke-ball', kit.flow.packLimit('poke-ball'));
      expect(kit.flow.packHasRoomForACatch).toBe(false);
      return kit;
    };
    expect(edgeShown(packedFull(kitOn(raided(4), [['a-pidgey', new Pokemon(species('pidgey'), 4)]])), VALE, NOON).warning).toBe('NO ROOM FOR A CATCH');
    expect(edgeShown(packedFull(kitOn(raided(4))), VALE, NOON).warning).toBeNull();
  });

  describe('the way in it opens on', () => {
    const home = (...ids: readonly string[]) => ids.map((id) => ({ id, status: 'completed' as const, found: 1, lossesHeard: 0 }));
    const out = (id: string) => ({ id, status: 'started' as const, found: 0, lossesHeard: 0, told: true as const });
    /** A save with OAK'S PARCEL in hand, home from the two missions before it: MILL SQUARE, and THE CROSSING it walked through on the second. */
    const parcel = (): Kit =>
      kitOn({ ...raided(3), cloudEarned: 2, cloudLifted: 2, firstContractExtracted: true, reachedInsertions: ['greystone-vale-stepping-stones'], errands: [...home('medicine-bag', 'bolthole-key'), out('oaks-parcel')] });
    /** How far the view draws each of the vale's ways in from the ribbon: one onto another map is not on this floor. */
    const fromTheRibbon = (kit: Kit) => {
      const { places, goal } = edgeShown(kit, VALE, NOON);
      return places
        .flatMap(({ id, at }) => (at ? [{ id, away: Math.hypot(at.x - goal.at!.x, at.y - goal.at!.y) }] : []))
        .sort((a, b) => a.away - b.away);
    };

    // A newcomer's third raid opened on the far one of two, twice (22 Dec 2026, finding 14).
    it('is the one beside the ribbon for a mission not yet gone out for, whichever way they went by last', () => {
      const kit = parcel();
      const [near, far] = fromTheRibbon(kit);
      expect(fromTheRibbon(kit).length).toBeGreaterThan(1);
      expect(near.away).toBeLessThan(far.away);
      expect(landingToOpenOn(kit, null)).toBe(near.id);
      for (const { id } of edgeWays(kit)) {
        expect(landingToOpenOn(kit, { id, errandId: 'bolthole-key' })).toBe(near.id);
      }
    });

    it('is the mission’s own, one they have never stood on, ahead of a nearer one they have', () => {
      const kit = kitOn({
        ...raided(5),
        cloudEarned: 7,
        cloudLifted: 7,
        firstContractExtracted: true,
        reachedInsertions: ['greystone-vale-stepping-stones'],
        errands: [...home('medicine-bag', 'bolthole-key', 'oaks-parcel', 'brocks-crate', 'tackle-box', 'old-amber', 'pattern-book'), out('watering-can')],
      });
      expect(landingToOpenOn(kit, { id: 'greystone-vale-stepping-stones', errandId: 'pattern-book' })).toBe('greystone-vale-the-strand');
      expect(landingToOpenOn(kit, { id: 'greystone-vale-stepping-stones', errandId: 'watering-can' })).toBe('greystone-vale-stepping-stones');
    });

    it('is the one they chose last time, out for the same thing again', () => {
      const kit = parcel();
      const far = edgeWays(kit).find(({ id }) => id === fromTheRibbon(kit).at(-1)!.id)!.id;
      kit.flow.chooseInsertion(far);
      const last = landingJumpedFrom(kit);
      expect(last).toEqual({ id: far, errandId: 'oaks-parcel' });
      expect(landingToOpenOn(parcel(), last)).toBe(far);
    });

    it('is the one they went by last with no mission out, and never one no longer offered', () => {
      const kit = kitOn({ ...raided(30), cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT, firstContractExtracted: true, reachedInsertions: ['greystone-vale-stepping-stones'] });
      expect(new RaidOutlook(kit.game, {}).missionAt(kit.flow.insertionId)).toBeUndefined();
      const last = requireInsertion('greystone-vale-stepping-stones').id;
      expect(edgeWays(kit).map(({ id }) => id)).toContain(last);
      expect(last).not.toBe(kit.flow.insertionId);
      expect(landingToOpenOn(kit, { id: last, errandId: undefined })).toBe(last);
      expect(landingToOpenOn(kit, { id: 'viridian-forest', errandId: undefined })).toBe(kit.flow.insertionId);
      expect(landingToOpenOn(kit, null)).toBe(kit.flow.insertionId);
    });
  });
});
