import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { Bag } from '../items';
import { getContract } from '../objectives/contracts';
import { Pokemon, BULBASAUR } from '../pokemon';
import { RunManager } from '../run';
import { generateRunPlan } from '../run/runGeneration';
import { getWorldMap } from '../worldMap';
import { WorldScene } from './WorldScene';

/** What the objective chip reads, asked of the real scene. */
interface Driven {
  bag: Bag;
  contractTarget(contractSteps: readonly string[]): { readonly cue: string } | undefined;
  nearestExitCue(): { readonly label: string; readonly heading: string } | undefined;
}

const LEDGER = getContract('cordon-ledger')!;

/** The player in Pallet's Allotments with the cordon ledger just picked up. */
function ledgerInHand(activated: readonly string[] = []): Driven {
  const manager = new RunManager();
  manager.startRun(
    { party: [new Pokemon(BULBASAUR, 5)], items: [] },
    { mapId: 'pallet-town', durationMs: 60_000 },
  );
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: getWorldMap('pallet-town'),
    currentTile: LEDGER.markers[0].position,
    activatedPoiIds: new Set(activated),
    runSession: { manager, plan: generateRunPlan(42, undefined, 'town-square', LEDGER) },
  });
  return scene as unknown as Driven;
}

describe('the objective chip on a contract only one exit banks', () => {
  it('points at the landmark that still seals the exit, then names the exit', () => {
    // It read "BANK VIA WEST CULVERT" with no way to it, while the culvert
    // was shut and the wheel that opens it was across the south bank.
    expect(ledgerInHand().contractTarget([LEDGER.markers[0].id])?.cue).toBe(
      'SLUICE WHEEL: SOUTH-EAST, THEN WEST CULVERT',
    );
  });

  it('says which way the exit is once nothing seals it', () => {
    expect(ledgerInHand(['pallet-sluice-wheel']).contractTarget([LEDGER.markers[0].id])?.cue).toBe(
      'BANK VIA WEST CULVERT: SOUTH-WEST',
    );
  });
});

describe('the objective chip once the job is done', () => {
  /** A Floodplain raid with no contract, the player standing where `at` says. */
  function standingAt(at: { readonly x: number; readonly y: number }): Driven {
    const manager = new RunManager();
    manager.startRun(
      { party: [new Pokemon(BULBASAUR, 5)], items: [] },
      { mapId: 'floodplain-relay', durationMs: 300_000 },
    );
    const map = getWorldMap('floodplain-relay');
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      currentMap: map,
      currentTile: at,
      collisionData: map.collision,
      activatedPoiIds: new Set<string>(),
      exitCueKey: '',
      runSession: { manager, exitsOpened: [], plan: generateRunPlan(42, undefined, 'floodplain-relay', undefined) },
    });
    return scene as unknown as Driven;
  }

  it('names the nearest open exit and which way it is (playtest 47)', () => {
    // After the kit the chip read EXTRACT WITH YOUR HAUL with no direction in
    // it, where a moment before it had said LOST KIT: S.
    const plan = generateRunPlan(42, undefined, 'floodplain-relay', undefined);
    const landing = plan.insertion.position;
    const cue = standingAt(landing).nearestExitCue();

    expect(cue).toBeDefined();
    expect(plan.extractionPoints.map((point) => point.label)).toContain(cue!.label);
    expect(cue!.heading).toMatch(/^(NORTH|NORTH-EAST|EAST|SOUTH-EAST|SOUTH|SOUTH-WEST|WEST|NORTH-WEST)$/);
  });

  it('names the way out once every stop of a contract is made, pack empty or not', () => {
    // Route 1's braid survey is three stakes and no thing to carry, so with
    // the third one read the chip fell through to FIND LOOT, THEN EXTRACT -
    // sending a player with the job done off looking, when walking out is
    // the one thing left that banks it.
    const survey = getContract('survey-the-braid')!;
    const manager = new RunManager();
    manager.startRun(
      { party: [new Pokemon(BULBASAUR, 5)], items: [] },
      { mapId: 'route-1', durationMs: 300_000 },
    );
    const map = getWorldMap('route-1');
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      currentMap: map,
      currentTile: survey.markers[survey.markers.length - 1].position,
      collisionData: map.collision,
      activatedPoiIds: new Set<string>(),
      exitCueKey: '',
      runSession: { manager, exitsOpened: [], plan: generateRunPlan(42, undefined, 'route-1', survey) },
    });
    const driven = scene as unknown as Driven;
    const exit = driven.nearestExitCue();

    expect(exit).toBeDefined();
    expect(driven.contractTarget(survey.markers.map((marker) => marker.id))?.cue).toBe(
      `BANK VIA ${exit!.label.toUpperCase()}: ${exit!.heading}`,
    );
  });
});

describe('the compass on a delivery the pack cannot fill', () => {
  // With no Poké Balls on a POKé BALL RUN the compass pointed at OAK'S BOX from
  // the landing, and once there said HERE for the rest of the raid while the
  // box refused (the new-player hunt, 6 Dec 2026).
  const RESUPPLY = getContract('wardens-resupply')!;
  const [asked] = RESUPPLY.markers.flatMap((marker) => marker.carriedIn ?? []);

  function carrying(count: number): Driven {
    const manager = new RunManager();
    manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: RESUPPLY.mapId, durationMs: 300_000 });
    const map = getWorldMap(RESUPPLY.mapId);
    const plan = generateRunPlan(42, undefined, 'viridian-forest', RESUPPLY);
    const bag = new Bag(count > 0 ? { [asked.itemId]: count } : {});
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    Object.assign(scene as object, {
      currentMap: map,
      currentTile: plan.insertion.position,
      collisionData: map.collision,
      activatedPoiIds: new Set<string>(),
      exitCueKey: '',
      bag,
      runSession: { manager, exitsOpened: [], plan },
    });
    return scene as unknown as Driven;
  }

  it('passes the box by while the pack is short, and turns to it once it is not', () => {
    expect(asked).toBeDefined();
    expect(carrying(0).contractTarget([])).toBeUndefined();
    expect(carrying(asked.quantity - 1).contractTarget([])).toBeUndefined();
    expect(carrying(asked.quantity).contractTarget([])?.cue).toMatch(/^CACHE DROP: /);
  });
});
