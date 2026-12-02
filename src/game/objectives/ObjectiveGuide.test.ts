import { describe, expect, it } from 'vitest';
import { fileMap } from '../world/playerMaps';
import { Pokemon, BULBASAUR } from '../pokemon';
import { RunManager } from '../run';
import { createActiveRunSession } from '../run/RunSession';
import { generateRunPlan, RUN_INSERTIONS, type RunInsertionId, requireInsertion } from '../run/runGeneration';
import { FIRST_CONTRACT, getContract } from './contracts';
import { objectivesForContract } from './RunObjectives';
import { buildObjectiveGuide, NO_MAST_LINE } from './ObjectiveGuide';
import { compassPoint } from '../world/raidCompass';
import { ERRANDS, errandLoot } from '../hub/errands';
import { EXTRACTION_POINTS } from '../world/extractionPoints';
import { WORLD_POIS, poisForMap } from '../world/pois';
import { WORKED_LANDMARKS } from '../world/workedLandmarks';
import { getWorldMap, type WorldMapId } from '../worldMap';
import { walkingStepsFrom } from '../world/nearestExit';
import { raidConditions, type RaidConditions } from '../world/secrets';
import { MISTY_BOSS_ID, valeGyms } from '../world/valeQuarters';
import { CHEST_ITEM_ID, COAST_SHUT_LINE, TREASURE_GOAL, TREASURE_PLACE } from '../treasure/treasureMap';

function createFirstContractSession() {
  const manager = new RunManager();
  manager.startRun(
    { party: [new Pokemon(BULBASAUR, 5)], items: [] },
    { mapId: 'floodplain-relay', durationMs: 60_000 },
  );
  return createActiveRunSession(
    manager,
    {},
    {},
    [],
    [],
    objectivesForContract(FIRST_CONTRACT),
    generateRunPlan(42, undefined, 'floodplain-relay', FIRST_CONTRACT),
  );
}

/** A raid with no contract left to run, which is when the guide falls back to the map's own landmarks. */
function createUncontractedSession(insertionId: RunInsertionId) {
  const manager = new RunManager();
  manager.startRun(
    { party: [new Pokemon(BULBASAUR, 5)], items: [] },
    { mapId: requireInsertion(insertionId).mapId, durationMs: 60_000 },
  );
  return createActiveRunSession(
    manager,
    {},
    {},
    [],
    [],
    [],
    generateRunPlan(42, undefined, insertionId, undefined),
  );
}

describe('objective field guide', () => {
  it('binds objective completion and rewards to the live run snapshot', () => {
    const session = createFirstContractSession();

    expect(buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: { x: 15, y: 3 },
      activatedPoiIds: new Set(),
    }).objectives).toEqual([
      expect.objectContaining({
        description: 'Recover the lost field kit at the Floodplain Relay',
        progress: '0/1',
        complete: false,
        reward: FIRST_CONTRACT.reward.summary,
      }),
    ]);

    session.manager.recoverFieldKit();
    expect(buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: { x: 11, y: 23 },
      activatedPoiIds: new Set(),
    }).objectives[0]).toMatchObject({
      progress: '1/1',
      complete: true,
    });
  });

  it('gives the first contract a sequenced briefing, then shortens later runs', () => {
    const firstSession = createFirstContractSession();
    const firstGuide = buildObjectiveGuide(firstSession, {
      currentMapId: 'floodplain-relay',
      currentPosition: { x: 15, y: 3 },
      activatedPoiIds: new Set(),
    });
    const laterSession = createActiveRunSession(
      firstSession.manager,
      {},
      {},
      [],
      [],
      [],
      generateRunPlan(42, undefined, 'town-square', undefined),
    );
    const laterGuide = buildObjectiveGuide(laterSession, {
      currentMapId: 'pallet-town',
      currentPosition: { x: 6, y: 8 },
      activatedPoiIds: new Set(),
    });

    expect(firstGuide.hints.join(' ')).toContain('Floodplain Relay');
    expect(firstGuide.hints.join(' ')).toContain('reeds');
    expect(firstGuide.hints.join(' ')).toContain('lost field kit');
    expect(firstGuide.hints.join(' ')).toMatch(/get out/i);
    expect(firstGuide.hints).toHaveLength(4);
    expect(laterGuide.isFirstContract).toBe(false);
    expect(laterGuide.hints).toHaveLength(2);
  });

  it('names the stop the compass is after, not the first in the job\'s list', () => {
    const base = createFirstContractSession();
    const map = getWorldMap('floodplain-relay', []);
    const [first] = base.plan!.contract!.markers;
    const door = RUN_INSERTIONS['floodplain-relay'].position;
    const second = { ...first, id: `${first.id}-second`, position: door };
    const contract = { ...base.plan!.contract!, markers: [first, second] };
    const session = { ...base, plan: { ...base.plan!, contract } };
    const stepsTo = walkingStepsFrom(door, map.collision, map.links);
    const hint = (nextStop?: (stops: readonly { readonly position: { x: number; y: number } }[]) => unknown) =>
      buildObjectiveGuide(session, {
        currentMapId: 'floodplain-relay',
        currentPosition: door,
        activatedPoiIds: new Set(),
        stepsTo,
        ...(nextStop ? { nextStop: nextStop as never } : {}),
      }).hints[0];
    // Without a chooser it is the job's own order; with one, the stop it chooses.
    expect(hint()).toContain(`${stepsTo(first.position)} steps away`);
    expect(hint((stops) => stops[1])).toMatch(/The next stop is right here\.$/);
  });

  it('says how far the next stop is by the walk from where the player stands, not from the front door', () => {
    const session = createFirstContractSession();
    const map = getWorldMap('floodplain-relay', []);
    const stop = session.plan!.contract!.markers[0].position;
    const hintFrom = (position: { x: number; y: number }) =>
      buildObjectiveGuide(session, {
        currentMapId: 'floodplain-relay',
        currentPosition: position,
        activatedPoiIds: new Set(),
        stepsTo: walkingStepsFrom(position, map.collision, map.links),
      }).hints[0];

    const door = RUN_INSERTIONS['floodplain-relay'].position;
    const fromDoor = walkingStepsFrom(door, map.collision, map.links)(stop)!;
    expect(hintFrom(door)).toMatch(new RegExp(`The next stop is to the \\w+, ${fromDoor} steps away\\.$`));
    // A tile further along the walk is that much nearer, and says so.
    const nearer = { x: stop.x, y: stop.y + 1 };
    const fromNearer = walkingStepsFrom(nearer, map.collision, map.links)(stop);
    if (fromNearer !== undefined && fromNearer > 0) {
      expect(hintFrom(nearer)).toContain(`${fromNearer} ${fromNearer === 1 ? 'step' : 'steps'} away`);
    }
    // Unmeasured, it says only the heading, as it always has.
    expect(
      buildObjectiveGuide(session, { currentMapId: 'floodplain-relay', currentPosition: door, activatedPoiIds: new Set() }).hints[0],
    ).not.toContain('away');
  });

  it('offers both routes to the field kit before it is recovered, then only the extraction', () => {
    const session = createFirstContractSession();
    // Asked at the front door, and then standing on the kit - both read from the
    // data, because the map has been redrawn once under typed coordinates.
    const before = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: RUN_INSERTIONS['floodplain-relay'].position,
      activatedPoiIds: new Set(),
    });

    // The priced road and the way round it, in the words the map's own sign uses.
    expect(before.hints.join(' ')).toContain('shore road');
    expect(before.hints.join(' ')).toContain('the reeds go round her');

    session.manager.recoverFieldKit();
    const after = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: FIRST_CONTRACT.markers[0].position,
      activatedPoiIds: new Set(),
    });

    expect(after.hints).toHaveLength(2);
    // Never 'secured': that is the secure container's word, and a hint that
    // called the kit secured and then said it only banks on the way out
    // contradicted itself (playtest 43).
    expect(after.hints[0]).toBe('Lost field kit is ready. It only banks when you extract.');
    expect(after.hints.join(' ')).not.toMatch(/secured/i);
    expect(FIRST_CONTRACT.markers[0].collectedMessage).not.toMatch(/secure/i);
    expect(after.hints.join(' ')).toContain('SOUTH GATE');
  });

  it('names the current area and keeps the first-contract direction live', () => {
    const session = createFirstContractSession();

    // Two places a first raid really stands, read from the data: the front door,
    // with the kit down in the reeds to the south-west of it, and the Radio Exit
    // out at the head of the flooded cut, with the kit back to the north-east.
    const frontDoor = RUN_INSERTIONS['floodplain-relay'].position;
    const radioExit = EXTRACTION_POINTS.find(
      (point) => point.mapId === 'floodplain-relay' && point.label === 'RADIO EXIT',
    )!.position;
    const insertionGuide = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: frontDoor,
      activatedPoiIds: new Set(),
    });
    const reedGuide = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: radioExit,
      activatedPoiIds: new Set(),
    });

    expect(insertionGuide.hints[0]).toContain('Floodplain Relay');
    // Two tiles west and eleven south is south, which is what the briefing calls it.
    expect(insertionGuide.hints[0]).toContain('to the south.');
    expect(reedGuide.hints[0]).toContain('north-east');
    expect(insertionGuide.hints.join(' ')).not.toContain('Viridian');
  });

  it("names Maya's shore road only where the player can walk to her", () => {
    const session = createActiveRunSession(
      createFirstContractSession().manager,
      {},
      {},
      [],
      [],
      [],
      generateRunPlan(42, undefined, 'floodplain-relay', undefined),
    );
    const map = getWorldMap('floodplain-relay', []);
    const hintsFrom = (position: { x: number; y: number }) =>
      buildObjectiveGuide(session, {
        currentMapId: 'floodplain-relay',
        currentPosition: position,
        activatedPoiIds: new Set(),
        stepsTo: walkingStepsFrom(position, map.collision, map.links),
      }).hints.join(' ');

    // The front door's road runs past her.
    expect(hintsFrom(requireInsertion('floodplain-relay').position)).toContain('walking that means fighting her');
    // Dropped at the Quarry or the Light, every door between is shut: she is
    // not on any road this raid can take, so the guide does not send it to her.
    for (const id of ['floodplain-quarry', 'floodplain-light'] as const) {
      const hints = hintsFrom(requireInsertion(id).position);
      expect(hints).not.toContain('Maya');
      expect(hints).toContain('The nearest landmark still to work is');
    }
  });

  it('explains Floodplain route and Radio Exit trade-offs before and after Ranger activation', () => {
    const firstSession = createFirstContractSession();
    const session = createActiveRunSession(
      firstSession.manager,
      {},
      {},
      [],
      [],
      [],
      generateRunPlan(42, undefined, 'floodplain-relay', undefined),
    );
    const before = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: { x: 15, y: 3 },
      activatedPoiIds: new Set(),
    });
    const after = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: { x: 18, y: 8 },
      activatedPoiIds: new Set(['floodplain-ranger-radio']),
    });

    expect(before.hints.join(' ')).toContain('Maya');
    expect(before.hints.join(' ')).toContain('activates the RADIO EXIT');
    expect(after.hints.join(' ')).toContain('The RADIO EXIT is active at the RANGER STATION.');

    // Once the first contract is banked the station is worked for good: it
    // cannot be switched on again (nothing to switch) and the Radio Exit is open
    // from the first second, so the line that sends a player to activate it
    // was sending them to a landmark that refuses them.
    const banked = buildObjectiveGuide(
      { ...session, plan: { ...session.plan!, completedContracts: ['recover-lost-field-kit'] } },
      {
        currentMapId: 'floodplain-relay',
        currentPosition: { x: 15, y: 3 },
        activatedPoiIds: new Set(),
      },
    ).hints.join(' ');
    expect(banked).not.toContain('activates the RADIO EXIT');
    expect(banked).not.toMatch(/the ranger is back/i);
    expect(banked).toContain(
      'The RANGER STATION stays switched on: the RADIO EXIT is open from the first second of every raid.',
    );

    // Maya stands up again every raid, but beaten in this one she is not on the
    // road any more: a line saying walking it means fighting her is a warning
    // about a fight that cannot happen, and steers the player into the reeds.
    const mayaBeaten = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: { x: 15, y: 3 },
      activatedPoiIds: new Set(),
      defeatedTrainerIds: new Set(['floodplain-checkpoint-maya']),
    }).hints.join(' ');
    expect(mayaBeaten).not.toContain('walking that means fighting her');
    expect(mayaBeaten).toContain(
      'You beat Maya this raid: the shore road is clear past her checkpoint. She will be back on it next raid.',
    );

    // The cache it points at is read from the map's own landmarks: the nearest
    // still to work, and the next nearest once that is worked. It used to be a
    // sentence about the supply vault typed out by hand, which went on sending a
    // fresh save to a cache that is now behind two bosses.
    const caches = poisForMap('floodplain-relay').filter((poi) => poi.effect === undefined);
    expect(caches.map((poi) => poi.label)).toEqual([
      'DROWNED CHAPEL',
      'FLOODED SUPPLY VAULT',
      'STRANDED LIGHTER',
      // And one for every place the map grew into, so a raid dropped at any of
      // its ten landings has something to detour for without crossing it.
      'POWDER HOUSE',
      'THE PRESS HOUSE',
      "SHEPHERD'S HUT",
      "OSIER CUTTER'S STORE",
      'PUMPING ENGINE',
      'STRANDED BARGE',
      'CHURCH FARM',
      'THE DECOY',
      'THE WRECK',
      // And the locked crate, which a Lockpick opens.
      'BECK STRONGBOX',
    ]);
    expect(before.hints.join(' ')).toContain(caches[0].label);
    expect(before.hints.join(' ')).not.toContain(caches[1].label);
    const chapelWorked = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: caches[0].position,
      activatedPoiIds: new Set([caches[0].id]),
    });
    // From the chapel the lighter on the bar is nearer than the vault.
    expect(chapelWorked.hints.join(' ')).toContain('The nearest landmark still to work is STRANDED LIGHTER');
  });

  it('names the landmark the map actually has, on every map', () => {
    const insertions: readonly { readonly id: RunInsertionId; readonly mapId: WorldMapId }[] = [
      { id: 'floodplain-relay', mapId: 'floodplain-relay' },
      { id: 'town-square', mapId: 'pallet-town' },
      { id: 'route-1', mapId: 'route-1' },
      { id: 'viridian-forest', mapId: 'viridian-forest' },
    ];

    for (const { id, mapId } of insertions) {
      const guide = buildObjectiveGuide(createUncontractedSession(id), {
        currentMapId: mapId,
        currentPosition: requireInsertion(id).position,
        activatedPoiIds: new Set(),
      });
      const text = guide.hints.join(' ').toUpperCase();

      expect(poisForMap(mapId).some((poi) => text.includes(poi.label.toUpperCase()))).toBe(true);
      for (const elsewhere of WORLD_POIS.filter((poi) => poi.mapId !== mapId)) {
        expect(text).not.toContain(elsewhere.label.toUpperCase());
      }
    }
  });

  it('moves on to the next landmark once one is worked', () => {
    const guide = buildObjectiveGuide(createUncontractedSession('town-square'), {
      currentMapId: 'pallet-town',
      currentPosition: { x: 3, y: 17 },
      activatedPoiIds: new Set(['pallet-town-pump']),
    });

    expect(guide.hints[0]).not.toContain('TOWN PUMP');
    expect(guide.hints[0]).toContain('THE SCARE POST');
  });

  it('names the landmark nearest the player and which way it is, not the first on the map', () => {
    // Standing in THE QUARRY, the far east of the valley: the Green's pump is
    // fifty tiles west and the adit is two tiles away.
    const guide = buildObjectiveGuide(createUncontractedSession('town-square'), {
      currentMapId: 'pallet-town',
      currentPosition: { x: 53, y: 19 },
      activatedPoiIds: new Set(),
    });

    expect(guide.hints[0]).not.toContain('TOWN PUMP');
    expect(guide.hints[0]).toContain('The nearest landmark still to work is THE ADIT, to the north.');
  });

  it('passes over a landmark a banked contract finished for good', () => {
    const session = createUncontractedSession('town-square');
    const worked = WORLD_POIS.find((poi) => poi.id === 'pallet-sluice-wheel')!;
    const contractId = WORKED_LANDMARKS.find((work) => work.poiId === worked.id)!.contractId;
    const plan = { ...session.plan!, completedContracts: [contractId] };
    const guide = buildObjectiveGuide({ ...session, plan }, {
      currentMapId: 'pallet-town',
      currentPosition: worked.position,
      activatedPoiIds: new Set(),
    });

    expect(guide.hints[0]).not.toContain(worked.label);
    const unbanked = buildObjectiveGuide(session, {
      currentMapId: 'pallet-town',
      currentPosition: worked.position,
      activatedPoiIds: new Set(),
    });
    expect(unbanked.hints[0]).toContain(`${worked.label}, right here.`);
  });
});

describe('the Floodplain field notes, from a far landing', () => {
  // THE LIGHT, the map's south-east corner: the Drowned Chapel, first in the
  // map's list, is a hundred tiles west, and so is the South Gate.
  const light = requireInsertion('floodplain-light').position;
  const map = getWorldMap('floodplain-relay');
  const stepsTo = walkingStepsFrom(light, map.collision, map.links);
  const guide = (nearestOpenExit?: { readonly label: string; readonly position: { x: number; y: number } }) =>
    buildObjectiveGuide(createUncontractedSession('floodplain-light'), {
      currentMapId: 'floodplain-relay',
      currentPosition: light,
      activatedPoiIds: new Set(),
      stepsTo,
      ...(nearestOpenExit ? { nearestOpenExit } : {}),
    }).hints;

  it('names the landmark nearest on foot, not the first in the map list', () => {
    const caches = poisForMap('floodplain-relay').filter(
      (poi) => poi.effect === undefined && stepsTo(poi.position) !== undefined,
    );
    const nearest = caches.reduce((best, poi) => (stepsTo(poi.position)! < stepsTo(best.position)! ? poi : best));
    const text = guide().join(' ');

    expect(nearest.label).not.toBe('DROWNED CHAPEL');
    expect(text).not.toContain('DROWNED CHAPEL');
    expect(text).toContain(`The nearest landmark still to work is ${nearest.label}, `);
  });

  /**
   * Played: the field guide said "Ranger Station stays switched on: the Radio
   * Exit is open..." straight above "The nearest open exit is RADIO EXIT", one
   * exit spelled two ways in one list. Every other line names a place by its
   * label, in capitals.
   */
  it('names the ranger station and its exit as the map labels them, in every state', () => {
    const station = poisForMap('floodplain-relay').find((poi) => poi.id === 'floodplain-ranger-radio')!;
    const banked = createUncontractedSession('floodplain-light');
    const lines = [
      guide(),
      buildObjectiveGuide(banked, {
        currentMapId: 'floodplain-relay',
        currentPosition: light,
        activatedPoiIds: new Set(['floodplain-ranger-radio']),
        stepsTo,
      }).hints,
      buildObjectiveGuide(
        { ...banked, plan: { ...banked.plan!, completedContracts: ['recover-lost-field-kit'] } },
        { currentMapId: 'floodplain-relay', currentPosition: light, activatedPoiIds: new Set(), stepsTo },
      ).hints,
    ].map((hints) => hints.join(' '));

    for (const text of lines) {
      expect(text).toContain(station.label);
      expect(text).toContain(station.unlockedExtractionLabel!);
      expect(text).not.toMatch(/Ranger Station|Radio Exit|South Gate|Ferry Dock/);
    }
  });

  it('names the nearest open exit rather than gates across the map', () => {
    const exit = EXTRACTION_POINTS.find((point) => point.mapId === 'floodplain-relay' && point.label === 'CUTTER\'S GATE')!;
    const text = guide({ label: exit.label, position: exit.position }).join(' ');

    expect(text).toContain("The nearest open exit is CUTTER'S GATE, ");
    expect(text).not.toContain('SOUTH GATE is always open');
    expect(text).toContain('The RANGER STATION gives a hunter forecast and activates the RADIO EXIT.');
  });

  it('never names a landmark it cannot walk to', () => {
    const text = buildObjectiveGuide(createUncontractedSession('floodplain-light'), {
      currentMapId: 'floodplain-relay',
      currentPosition: light,
      activatedPoiIds: new Set(),
      stepsTo: () => undefined,
    }).hints.join(' ');

    expect(text).toContain('No marked cache in reach is left to work this raid.');
  });
});

describe('the exit the field guide names', () => {
  // Standing on the quarry's landing, nine steps from the QUARRY TRACK; the
  // SOUTH GATE, first in Pallet's list, is the far side of the valley.
  const quarryTrack = EXTRACTION_POINTS.find((point) => point.label === 'QUARRY TRACK')!;
  const here = requireInsertion('pallet-quarry').position;

  it('names the nearest open exit and which way it is, not the first in the map list', () => {
    const guide = buildObjectiveGuide(createUncontractedSession('pallet-quarry'), {
      currentMapId: 'pallet-town',
      currentPosition: here,
      activatedPoiIds: new Set(),
      nearestOpenExit: { label: quarryTrack.label, position: quarryTrack.position },
    });

    expect(guide.hints.join(' ')).not.toContain('SOUTH GATE');
    expect(guide.hints).toContain('The nearest open exit is QUARRY TRACK, to the north-east. Use it to bank your haul.');
  });

  it('banks a contract at the nearest open exit too, unless the contract names its own', () => {
    const contracted = createActiveRunSession(
      new RunManager(),
      {},
      {},
      [],
      [],
      objectivesForContract(FIRST_CONTRACT),
      generateRunPlan(42, undefined, 'floodplain-relay', FIRST_CONTRACT),
    );
    const southGate = EXTRACTION_POINTS.find((point) => point.mapId === 'floodplain-relay' && point.label === 'SOUTH GATE')!;
    const guide = buildObjectiveGuide(contracted, {
      currentMapId: 'floodplain-relay',
      currentPosition: southGate.position,
      activatedPoiIds: new Set(),
      nearestOpenExit: { label: southGate.label, position: southGate.position },
    });

    // Not yet, though: the kit is still out there. "Extract there to bank the
    // contract" with no stop made told a player the job was done (veteran
    // playtest, 20 Nov 2026), and Oak's radio reads this line out.
    expect(guide.hints).toContain(
      'Once every stop is made, get out to bank the job: the nearest open exit is SOUTH GATE, right here.',
    );
    expect(guide.radio.join(' ')).not.toContain('Get out there to bank the job');
  });

  it('falls back to the map list when no open exit was measured', () => {
    const guide = buildObjectiveGuide(createUncontractedSession('pallet-quarry'), {
      currentMapId: 'pallet-town',
      currentPosition: here,
      activatedPoiIds: new Set(),
    });

    expect(guide.hints).toContain('Use SOUTH GATE on this map to bank your haul.');
  });
});

describe('a contract only one exit banks', () => {
  // The cordon ledger, picked up in the Allotments: only the WEST CULVERT, far
  // to the south-west, banks it, and the SLUICE WHEEL at the east end of the
  // south bank has to be wound first. The guide named the culvert and nothing
  // else - not which way it was, nor that it was still shut.
  const ledger = getContract('cordon-ledger')!;
  const inHand = () => {
    const manager = new RunManager();
    manager.startRun(
      { party: [new Pokemon(BULBASAUR, 5)], items: [] },
      { mapId: 'pallet-town', durationMs: 60_000 },
    );
    manager.registerContractStep(ledger.markers[0].id);
    return createActiveRunSession(
      manager,
      {},
      {},
      [],
      [],
      objectivesForContract(ledger),
      generateRunPlan(42, undefined, 'town-square', ledger),
    );
  };
  const here = ledger.markers[0].position;

  it('says which way the exit is and which landmark still seals it', () => {
    const guide = buildObjectiveGuide(inHand(), {
      currentMapId: 'pallet-town',
      currentPosition: here,
      activatedPoiIds: new Set(),
    });

    expect(guide.hints).toContain(
      'Only WEST CULVERT, to the south-west, banks this job. It stays sealed until SLUICE WHEEL is worked, to the south-east. Any other gate ends the raid and leaves it unpaid.',
    );
  });

  it('drops the seal once the landmark is worked', () => {
    const guide = buildObjectiveGuide(inHand(), {
      currentMapId: 'pallet-town',
      currentPosition: here,
      activatedPoiIds: new Set(['pallet-sluice-wheel']),
    });

    expect(guide.hints).toContain(
      'Only WEST CULVERT, to the south-west, banks this job. Any other gate ends the raid and leaves it unpaid.',
    );
  });
});

describe('a shiny in the field guide', () => {
  it('names a shiny caught this raid in the field notes, and an ordinary catch not at all', () => {
    const session = createFirstContractSession();
    const shiny = new Pokemon(BULBASAUR, 4);
    shiny.shiny = true;
    session.manager.registerCaughtPokemon(new Pokemon(BULBASAUR, 3));
    session.manager.registerCaughtPokemon(shiny);

    const hints = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: { x: 15, y: 3 },
      activatedPoiIds: new Set(),
    }).hints;

    expect(hints.filter((hint) => hint.includes('shiny'))).toEqual([
      'You are carrying a shiny Bulbasaur. It is only yours once you extract.',
    ]);
  });
});

describe('the shimmering grass in the field guide', () => {
  it('says where it glitters and which way, never what is in it, and nothing once something has been through it', () => {
    const session = createUncontractedSession('greystone-vale');
    const shimmer = session.plan!.shimmer!;
    expect(shimmer).toBeDefined();
    const hints = () =>
      buildObjectiveGuide(session, {
        currentMapId: 'greystone-vale',
        currentPosition: { x: 94, y: 160 },
        activatedPoiIds: new Set(),
      }).hints.filter((hint) => hint.includes('tall grass'));

    expect(hints()).toEqual([expect.stringMatching(/^Something rare is moving in the tall grass in [A-Z’' ]+, to the [a-z-]+\. Look for the glitter\.$/)]);
    expect(hints()[0].toLowerCase()).not.toContain(shimmer.speciesId);

    session.shimmerMet = true;
    expect(hints()).toEqual([]);
  });

  it('says nothing on a raid with no patch', () => {
    const session = createUncontractedSession('floodplain-relay');
    expect(session.plan!.shimmer).toBeUndefined();
    const hints = buildObjectiveGuide(session, {
      currentMapId: 'floodplain-relay',
      currentPosition: { x: 15, y: 3 },
      activatedPoiIds: new Set(),
    }).hints;
    expect(hints.some((hint) => hint.includes('glitter'))).toBe(false);
  });
});

describe('an errand in the field guide', () => {
  /** A Greystone Vale raid with Brock's crate laid in GREYSTONE PEAKS. */
  function createErrandSession() {
    const manager = new RunManager();
    manager.startRun(
      { party: [new Pokemon(BULBASAUR, 5)], items: [] },
      { mapId: 'greystone-vale', durationMs: 60_000 },
    );
    const brock = ERRANDS.find((errand) => errand.id === 'brocks-crate')!;
    return createActiveRunSession(
      manager,
      {},
      {},
      [],
      [],
      [],
      generateRunPlan(7, undefined, 'greystone-vale', undefined, undefined, [], {}, [], [], false, [], [errandLoot(brock)]),
    );
  }

  const errandHints = (session: ReturnType<typeof createErrandSession>, carried: number) =>
    buildObjectiveGuide(session, {
      currentMapId: 'greystone-vale',
      currentPosition: { x: 94, y: 160 },
      activatedPoiIds: new Set(),
      carried: (itemId) => (itemId === 'brocks-crate' ? carried : 0),
    }).hints.filter((hint) => hint.includes('CRATE'));

  it('says where the thing lies, then that it is being carried', () => {
    const session = createErrandSession();
    // Whose and where, as Oak says it at home, and which way; never how big.
    expect(errandHints(session, 0)).toEqual([expect.stringMatching(/^BROCK'S CRATE is in GREYSTONE PEAKS, [^.]*\.$/)]);

    session.manager.registerFoundItem('brocks-crate', 1);
    expect(errandHints(session, 1)).toEqual(["You've got BROCK'S CRATE! Get it home."]);
  });

  it('is said on the radio while it still lies out here, and not once it is found', () => {
    // 'Somewhere in MILLBROOK', an arrow that follows only the job and a radio
    // that never named the favour: nineteen findings in the 22 Nov AI playtest.
    const session = createErrandSession();
    const radio = (carried: number) =>
      buildObjectiveGuide(session, {
        currentMapId: 'greystone-vale',
        currentPosition: { x: 94, y: 160 },
        activatedPoiIds: new Set(),
        carried: (itemId) => (itemId === 'brocks-crate' ? carried : 0),
      }).radio;

    expect(radio(0)).toContainEqual(expect.stringMatching(/^BROCK'S CRATE is in GREYSTONE PEAKS, to the /));
    session.manager.registerFoundItem('brocks-crate', 1);
    expect(radio(1).join(' ')).not.toContain("BROCK'S CRATE");
  });

  it('never says it is being carried once it has been dropped out of the pack', () => {
    const session = createErrandSession();
    session.manager.registerFoundItem('brocks-crate', 1);

    // Picked up, then put down for good to make room: the pack no longer holds it.
    expect(errandHints(session, 0)).toEqual(["You put BROCK'S CRATE down. It'll be back here next raid."]);
  });
});

describe('a favour already done, laid again for what it is', () => {
  /**
   * AI playtest of 22 Nov 2026: after Bill had his Old Amber, the radio still
   * said 'Bill's errand: Old Amber lies in PINE HOLLOW'. The amber is laid
   * again for Oak's machine (`afterwards`); it is nobody's errand any more.
   */
  it('names the thing and where it lies, never the errand', () => {
    const manager = new RunManager();
    manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: 60_000 });
    const amber = ERRANDS.find((errand) => errand.id === 'old-amber')!;
    const session = createActiveRunSession(
      manager,
      {},
      {},
      [],
      [],
      [],
      generateRunPlan(7, undefined, 'greystone-vale', undefined, undefined, [], {}, [], [], false, [], [errandLoot(amber)]),
    );
    const hints = (favoursInHand?: readonly string[]) =>
      buildObjectiveGuide(session, {
        currentMapId: 'greystone-vale',
        currentPosition: { x: 94, y: 160 },
        activatedPoiIds: new Set(),
        ...(favoursInHand ? { favoursInHand } : {}),
      }).hints.filter((hint) => hint.includes('AMBER'));

    expect(hints(['old-amber']).join(' ')).toContain("Bill's OLD AMBER");
    const done = hints([]);
    expect(done.join(' ')).not.toContain('Bill');
    expect(done.join(' ')).toMatch(/The OLD AMBER is in PINE HOLLOW/);
  });
});

describe('a barred exit the pack can open', () => {
  const barredHints = (
    session: ReturnType<typeof createUncontractedSession>,
    carried: readonly string[],
  ) =>
    buildObjectiveGuide(session, {
      currentMapId: 'route-1',
      currentPosition: { x: 50, y: 24 },
      activatedPoiIds: new Set(),
      carried: (itemId) => (carried.includes(itemId) ? 1 : 0),
    }).hints.filter((hint) => hint.includes('PADDOCK GATE') || hint.includes('FALLEN CUT'));

  it('names the gate a carried key opens, and which way it is', () => {
    expect(barredHints(createUncontractedSession('route-1'), ['paddock-key'])).toEqual([
      'You carry the Paddock Key: it opens PADDOCK GATE, to the east, as a way out for this raid.',
    ]);
  });

  it('names the rubble a carried Pickaxe digs out', () => {
    expect(barredHints(createUncontractedSession('route-1'), ['pickaxe'])).toEqual([
      'Your Pickaxe can dig out FALLEN CUT, to the south, as a way out for this raid.',
    ]);
  });

  it('says nothing of a barred exit with nothing in the pack to open it, or once it is open', () => {
    expect(barredHints(createUncontractedSession('route-1'), [])).toEqual([]);

    const opened = createUncontractedSession('route-1');
    opened.exitsOpened = ['PADDOCK GATE', 'FALLEN CUT'];
    expect(barredHints(opened, ['paddock-key', 'pickaxe'])).toEqual([]);
  });
});

describe('a locked cache', () => {
  const guideBeside = (carried: readonly string[]) =>
    buildObjectiveGuide(createUncontractedSession('route-1'), {
      currentMapId: 'route-1',
      currentPosition: { x: 45, y: 24 },
      activatedPoiIds: new Set(),
      carried: (itemId) => (carried.includes(itemId) ? 1 : 0),
    }).hints;

  it('is never the landmark to work for a pack with no Lockpick, even one step away', () => {
    const hints = guideBeside([]);
    expect(hints.some((hint) => hint.includes("PACKER'S CHEST"))).toBe(false);
    expect(hints.some((hint) => hint.startsWith('The nearest landmark still to work is '))).toBe(true);
  });

  it('is named, with its heading, once the pack holds a Lockpick', () => {
    expect(guideBeside(['lockpick']).filter((hint) => hint.includes("PACKER'S CHEST"))).toEqual([
      "You carry a Lockpick: PACKER'S CHEST, to the west, is locked and pays more than the open caches round it.",
    ]);
  });

  it('is forgotten once it has been opened this raid', () => {
    const hints = buildObjectiveGuide(createUncontractedSession('route-1'), {
      currentMapId: 'route-1',
      currentPosition: { x: 45, y: 24 },
      activatedPoiIds: new Set(['route-1-packers-chest']),
      carried: (itemId) => (itemId === 'lockpick' ? 1 : 0),
    }).hints;
    expect(hints.some((hint) => hint.includes("PACKER'S CHEST"))).toBe(false);
  });
});

describe('Professor Oak on the radio', () => {
  const here = { currentMapId: 'floodplain-relay' as WorldMapId, currentPosition: { x: 10, y: 10 }, activatedPoiIds: new Set<string>() };

  it('says what to do next and how to bank it, in two lines, and leaves the rest to the full list', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), here);

    expect(guide.radio).toHaveLength(2);
    expect(guide.radio[0].startsWith('Oak here! You are in')).toBe(true);
    expect(guide.radio[0]).toContain('next stop');
    expect(guide.radio[1]).toBe(guide.hints.find((hint) => hint === guide.radio[1]));
    expect(guide.hints.length).toBeGreaterThan(guide.radio.length);
  });

  it('names the nearest landmark on a raid with no contract, without the sentence about what it is', () => {
    const guide = buildObjectiveGuide(createUncontractedSession('town-square'), {
      ...here,
      currentMapId: 'pallet-town',
    });
    expect(guide.radio[0]).toMatch(/^Oak here! The nearest landmark still to work is [^.]+\.$/);
    expect(guide.radio[1]).toMatch(/exit|gate/i);
  });

  it('names the stake the compass is after on a raid with no job, ahead of the nearest landmark', () => {
    // A newcomer's first raid: the arrow pointed east at ₽75 and Oak sent them
    // west to the village pump (persona playtest, 23 Nov 2026).
    const guide = buildObjectiveGuide(createUncontractedSession('town-square'), {
      ...here,
      currentMapId: 'pallet-town',
      stake: { words: '₽75', position: { x: 40, y: 10 } },
      stepsTo: () => 30,
    });
    const line = "This raid's prize is ₽75, to the east, 30 steps away: the compass points to it. Taking it brings a hunter, so grab it and head for a way out.";
    expect(guide.radio[0]).toBe(`Oak here! ${line}`);
    expect(guide.radio[1]).toMatch(/exit|gate/i);
    expect(guide.hints[0]).toBe(line);
    expect(guide.hints.some((hint) => hint.startsWith('The nearest landmark still to work is'))).toBe(true);
  });

  it('leaves the stake to the compass on a raid that carries a job', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), {
      ...here,
      stake: { words: '₽75', position: { x: 40, y: 10 } },
    });
    expect([...guide.radio, ...guide.hints].join(' ')).not.toContain("This raid's prize");
  });
});

describe('the hunter, on the radio', () => {
  const here = { currentMapId: 'floodplain-relay' as WorldMapId, currentPosition: { x: 10, y: 10 }, activatedPoiIds: new Set<string>() };

  it('says the hunter straight after where to go and the way out', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), { ...here, hunter: ['BLUE is closing in, to the north, 4 steps away!'], mast: true });
    expect(guide.radio[0]).toMatch(/^Oak here! /);
    expect(guide.radio[1]).toMatch(/exit|gate/i);
    expect(guide.radio[2]).toBe('BLUE is closing in, to the north, 4 steps away!');
    expect(guide.hints).toContain('BLUE is closing in, to the north, 4 steps away!');
    expect(guide.hints).not.toContain(NO_MAST_LINE);
  });

  it('tells a base without the radio mast, in the full list, what the mast would hear', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), { ...here, hunter: ['No hunter is on your trail.'], mast: false });
    expect(guide.hints).toContain(NO_MAST_LINE);
    expect(guide.radio).not.toContain(NO_MAST_LINE);
  });

  it('says nothing of a hunter there is not', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), { ...here, hunter: [], mast: false });
    expect(guide.radio).toHaveLength(buildObjectiveGuide(createFirstContractSession(), here).radio.length);
    expect(guide.hints).not.toContain(NO_MAST_LINE);
  });
});

describe('the way to the next gym', () => {
  const here = { currentMapId: 'floodplain-relay' as WorldMapId, currentPosition: { x: 10, y: 10 }, activatedPoiIds: new Set<string>() };
  const cerulean = { building: 'Cerulean Gym', standsIn: 'GULL STRAND', leader: 'Misty', inside: { x: 10, y: 60 } };

  it('is the radio\'s last line, and in the full list, while there is a gym to beat', () => {
    // The 22 Nov AI playtest: the wall map named the gym, and nothing in the
    // raid said which way it was. Seven newcomers quit looking for it.
    const guide = buildObjectiveGuide(createFirstContractSession(), { ...here, nextGym: cerulean });

    expect(guide.radio).toHaveLength(3);
    expect(guide.radio[2]).toBe(
      'The next gym is CERULEAN GYM, to the south, on GULL STRAND: the big building with GYM on its front. MISTY is inside.',
    );
    expect(guide.hints).toContain(guide.radio[2]);
  });

  it('says what the leader leads at, and the best of yours, as the challenge box does', () => {
    // A Lv 6 newcomer was sent at MISTY on a first raid with nothing said of
    // her Lv 12 until the CHALLENGE (persona playtest, 23 Nov 2026).
    const guide = buildObjectiveGuide(createFirstContractSession(), {
      ...here,
      nextGym: { ...cerulean, levels: { leads: 12, yours: 6 } },
    });
    expect(guide.radio[2]).toBe(
      'The next gym is CERULEAN GYM, to the south, on GULL STRAND: the big building with GYM on its front. MISTY is inside, leading at Lv 12 to your Lv 6.',
    );
    const alone = buildObjectiveGuide(createFirstContractSession(), { ...here, nextGym: { ...cerulean, levels: { leads: 12 } } });
    expect(alone.radio[2]).toMatch(/MISTY is inside, leading at Lv 12\.$/);
  });

  it('is not said once every gym is beaten', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), here);

    expect(guide.radio.join(' ')).not.toContain('next gym');
    expect(guide.hints.join(' ')).not.toContain('next gym');
  });

  it('leads the radio, once, on a raid with no job whose compass is after it', () => {
    // NO JOB on the rim: the arrow pointed at MISTY and Oak opened on the
    // village pump the other way (persona playtest, 23 Nov 2026).
    const guide = buildObjectiveGuide(createUncontractedSession('town-square'), {
      ...here,
      currentMapId: 'pallet-town',
      nextGym: cerulean,
      gymLeads: true,
    });
    expect(guide.radio).toHaveLength(2);
    expect(guide.radio[0]).toBe(
      'Oak here! The next gym is CERULEAN GYM, to the south, on GULL STRAND: the big building with GYM on its front. MISTY is inside.',
    );
    expect(guide.radio[1]).toMatch(/exit|gate/i);
    expect(guide.hints[0]).toBe(guide.radio[0].replace('Oak here! ', ''));
    expect(guide.hints.filter((hint) => hint.includes('next gym'))).toHaveLength(1);
  });

  it('stays last on a raid with a job, wherever the arrow is', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), { ...here, nextGym: cerulean, gymLeads: true });
    expect(guide.radio[0].startsWith('Oak here! You are in')).toBe(true);
    expect(guide.radio[2]).toContain('The next gym is CERULEAN GYM');
  });

  it('has a room on the vale to point at for every gym the wall map can name', () => {
    const vale = getWorldMap('greystone-vale');
    for (const gym of valeGyms()) {
      expect(vale.areas?.map((area) => area.name)).toContain(gym.building);
    }
  });
});

describe('the treasure map in the field guide', () => {
  const VALE = 'greystone-vale';
  const whole: RaidConditions = raidConditions(new Date(2026, 10, 7, 12), [], [], true, []);

  /** A raid on the vale from the Moor Top, with the chart whole or not and MISTY beaten or not. */
  function valeSession(chartWhole: boolean, beaten: readonly string[], secretsFound: readonly string[] = []) {
    const manager = new RunManager();
    manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: VALE, durationMs: 60_000 });
    const plan = generateRunPlan(7, undefined, 'greystone-vale-moor-top', undefined, undefined, beaten, undefined, undefined, undefined, undefined, undefined, undefined, {
      conditions: { ...whole, chartWhole },
      known: { secretsFound, giftsReceived: [] },
    });
    return createActiveRunSession(manager, {}, {}, [], [], [], plan);
  }

  const guideFor = (session: ReturnType<typeof valeSession>, opened: readonly string[]) => {
    const map = getWorldMap(VALE, opened);
    const from = session.plan!.insertion.position;
    return buildObjectiveGuide(session, {
      currentMapId: VALE,
      currentPosition: from,
      activatedPoiIds: new Set(),
      stepsTo: walkingStepsFrom(from, map.collision, map.links),
    });
  };

  it('says nothing of it on a raid that set out without the whole chart', () => {
    const guide = guideFor(valeSession(false, [MISTY_BOSS_ID]), [MISTY_BOSS_ID]);
    expect(guide.hints.join(' ')).not.toContain(TREASURE_GOAL.title);
    expect(guide.radio.join(' ')).not.toContain(TREASURE_GOAL.title);
  });

  it('puts the X first, with where, which way and how far, and Oak says it on the radio', () => {
    const guide = guideFor(valeSession(true, [MISTY_BOSS_ID]), [MISTY_BOSS_ID]);
    expect(guide.hints[0]).toContain(TREASURE_GOAL.title);
    expect(guide.hints[0]).toContain(TREASURE_PLACE);
    expect(guide.hints[0]).toContain(TREASURE_GOAL.prize);
    expect(guide.hints[0]).toMatch(/to the south(-(east|west))?, \d+ steps away/);
    expect(guide.hints[0]).not.toContain('MISTY');
    expect(guide.radio[0]).toMatch(new RegExp(`^Oak here! ${TREASURE_GOAL.title}: ${TREASURE_PLACE}, to the south`));
  });

  it('says MISTY is in the way while the cove cannot be walked to', () => {
    const guide = guideFor(valeSession(true, []), []);
    expect(guide.hints[0]).toContain(TREASURE_GOAL.title);
    expect(guide.hints[0]).toContain(COAST_SHUT_LINE);
    expect(guide.radio[0]).toContain(COAST_SHUT_LINE);
  });

  it('turns to carrying it home once the chest is dug up, and is silent once it has been home', () => {
    const session = valeSession(true, [MISTY_BOSS_ID]);
    session.manager.registerFoundItem(CHEST_ITEM_ID);
    const carrying = guideFor(session, [MISTY_BOSS_ID]);
    expect(carrying.hints[0]).toContain(`carrying the ${TREASURE_GOAL.prize}`);
    expect(carrying.hints[0]).toContain('MARLOW');
    expect(carrying.radio[0]).not.toContain(TREASURE_GOAL.title);
    const after = guideFor(valeSession(true, [MISTY_BOSS_ID], [CHEST_ITEM_ID]), [MISTY_BOSS_ID]);
    expect(after.hints.join(' ')).not.toContain(TREASURE_GOAL.title);
  });
});

describe('a guarded landmark in the field guide (world/guards.ts)', () => {
  it('is never the next place to go while its guard stands, and is once it is beaten', () => {
    const session = createUncontractedSession('greystone-vale');
    // Two steps out from the Gastly that sits on the Sailors' Rest, just short of
    // its square, where the grave is the nearest thing to work.
    const gastly = fileMap('greystone-vale')!.entities.find((entity) => entity.guards?.name === 'Sailors’ Rest')!;
    const map = getWorldMap('greystone-vale');
    const open = (x: number, y: number) => map.collision[y]?.[x] === false;
    const currentPosition = [
      { x: gastly.position.x, y: gastly.position.y + 2 },
      { x: gastly.position.x, y: gastly.position.y - 2 },
      { x: gastly.position.x + 2, y: gastly.position.y },
      { x: gastly.position.x - 2, y: gastly.position.y },
    ].find(({ x, y }) => open(x, y))!;
    const context = { currentMapId: 'greystone-vale' as const, currentPosition, activatedPoiIds: new Set<string>() };
    const named = () => buildObjectiveGuide(session, context).hints.some((hint) => hint.includes('SAILORS’ REST'));
    expect(named()).toBe(false);
    session.pokemonMet = [gastly.id];
    expect(named()).toBe(true);
  });
});

/**
 * GIOVANNI, the one hard hunter (`world/hunters.ts`), is warned of on Oak's
 * radio by name and bearing while he is out on the map: the world says it,
 * never the hunter chip (firstmate, 28 Nov 2026).
 */
describe("Oak's warning of GIOVANNI", () => {
  it('names him, which way and how far, straight after the way, while he is out here', () => {
    const session = createFirstContractSession();
    const context = {
      currentMapId: 'floodplain-relay' as const,
      currentPosition: { x: 10, y: 10 },
      activatedPoiIds: new Set<string>(),
      stepsTo: () => 30,
    };
    const warned = buildObjectiveGuide(session, { ...context, hardHunter: { name: 'GIOVANNI', position: { x: 40, y: 10 } } });
    const line = 'Careful: GIOVANNI of TEAM ROCKET is out, to the east, 30 steps away. His POKéMON stand above yours. Go round him, and run if he catches you.';
    expect(warned.radio[2]).toBe(line);
    expect(warned.hints).toContain(line);
    expect(buildObjectiveGuide(session, context).radio.join(' ')).not.toContain('GIOVANNI');
  });
});

/**
 * The field notes as cards: ten numbered sentences was a wall a new player read
 * past (fresh-player playtest, 2 Dec 2026). One card a thing, with a picture,
 * its name, the compass's point towards it and the steps; Oak's words under it.
 */
describe('the field notes, as cards', () => {
  const here = { currentMapId: 'floodplain-relay' as WorldMapId, currentPosition: { x: 10, y: 10 }, activatedPoiIds: new Set<string>() };
  const southGate = EXTRACTION_POINTS.find((point) => point.mapId === 'floodplain-relay' && point.label === 'SOUTH GATE')!;

  it('leads with the job and then the way out, gold to the one and green to the other, saying between them all the list says', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), {
      ...here,
      nearestOpenExit: { label: southGate.label, position: southGate.position },
      stepsTo: () => 40,
    });
    const [job, exit] = guide.notes;
    expect(job).toMatchObject({ icon: 'field-kit', name: FIRST_CONTRACT.name.toUpperCase(), way: { steps: 40 } });
    expect(job.out).toBeUndefined();
    expect(exit).toMatchObject({ icon: 'extraction-open', name: 'SOUTH GATE', out: true, way: { steps: 40 } });
    expect(typeof exit.way?.point).toBe('number');
    // Nothing is lost: every sentence of the list is under one card or another.
    expect(guide.notes.flatMap((note) => note.says).sort()).toEqual([...guide.hints].sort());
  });

  it('draws the hunter as who they are, pointing at them only once they are anywhere near', () => {
    const far = buildObjectiveGuide(createFirstContractSession(), {
      ...here,
      hunter: ['No hunter is on your trail.'],
      hunterWho: { name: 'BLUE', design: 'blue' },
      mast: false,
    });
    const blue = far.notes.find((note) => note.name === 'BLUE')!;
    expect(blue).toMatchObject({ figure: 'blue', says: ['No hunter is on your trail.', NO_MAST_LINE] });
    expect(blue.way).toBeUndefined();

    const near = buildObjectiveGuide(createFirstContractSession(), {
      ...here,
      hunter: ['BLUE is closing in, to the north, 4 steps away!'],
      hunterWho: { name: 'BLUE', design: 'blue', position: { x: 10, y: 6 } },
      mast: true,
    });
    expect(near.notes.find((note) => note.name === 'BLUE')?.way?.point).toBe(compassPoint({ x: 10, y: 10 }, { x: 10, y: 6 }));
  });

  it('has no card for a hunter there is not', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), { ...here, hunter: [], hunterWho: { name: 'BLUE', design: 'blue' } });
    expect(guide.notes.some((note) => note.name === 'BLUE')).toBe(false);
  });

  it('draws the next gym as its leader, by its building', () => {
    const guide = buildObjectiveGuide(createFirstContractSession(), {
      ...here,
      nextGym: { building: 'Cerulean Gym', standsIn: 'GULL STRAND', leader: 'Misty', design: 'misty', inside: { x: 10, y: 60 } },
    });
    expect(guide.notes.at(-1)).toMatchObject({ figure: 'misty', name: 'CERULEAN GYM', way: { point: compassPoint({ x: 10, y: 10 }, { x: 10, y: 60 }) } });
  });
});
