import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy({}, { get: () => vi.fn() }),
}));

import { Bag } from '../items/Bag';
import type { ItemId } from '../items/items';
import type { GridPosition } from '../movement/gridMovement';
import { BULBASAUR, PIDGEY, Pokemon } from '../pokemon';
import { RunManager } from '../run';
import { LOST_HAUL_BAG_ID } from '../run/lostHaul';
import { FIRST_CATCH_LANDING_LINES, FIRST_CATCH_SPECIES, FIRST_CATCH_STILL_OWED_LINE } from '../world/firstCatch';
import { WorldScene } from './WorldScene';

/** One row of open ground: the way out at its west end, the PIDGEY east of the player, and what the raid is out for past it. */
const EXIT: GridPosition = { x: 0, y: 0 };
const HERE: GridPosition = { x: 10, y: 0 };
const PIDGEY_AT: GridPosition = { x: 13, y: 0 };
const THING: GridPosition = { x: 18, y: 0 };

interface Driven {
  raidWay(): { readonly cue?: string; readonly mark: { readonly tile: GridPosition; readonly out: boolean } | null };
  landingBriefing(): readonly string[] | null;
  sayFirstCatchOutcome(): boolean;
}

/**
 * The real scene of a save that never made its first catch, out for a mission:
 * its thing on the ground or in YOUR THINGS where the player fell, the ride
 * home held for it (missions 1 and 2) or standing there all along.
 */
function outOwingTheCatch({ held = true, inYourThings = false, itemId = 'medicine-bag' }: { held?: boolean; inYourThings?: boolean; itemId?: ItemId } = {}) {
  const manager = new RunManager();
  manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: 300_000 });
  const bag = new Bag();
  bag.add('poke-ball', 3);
  const said: unknown[][] = [];
  const pidgey = (id: string, position: GridPosition) => ({ id, kind: 'pokemon', pokemon: FIRST_CATCH_SPECIES, position, dialogLines: [] });
  const session: Record<string, unknown> = {
    manager,
    stepsTaken: 4,
    plan: {
      catchLesson: true,
      insertion: { mapId: 'greystone-vale', position: HERE },
      guidedMission: { errandId: itemId, itemId, ...(held ? { held: true } : {}), ...(inYourThings ? { cache: LOST_HAUL_BAG_ID } : {}) },
    },
  };
  let got = false;
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale', entities: [pidgey('pidgey-near', PIDGEY_AT), pidgey('pidgey-far', { x: 15, y: 0 })] },
    collisionData: [Array.from({ length: 21 }, () => false)],
    currentTile: HERE,
    facing: 'right',
    wayFields: new Map(),
    routeFields: new Map(),
    collectedLootIds: new Set(),
    activatedPoiIds: new Set(),
    bag,
    runSession: session,
    hunterPackHere: () => undefined,
    entityHeldTiles: (entity: { position: GridPosition }) => [entity.position],
    nearestExitCue: () => ({ label: 'Westward Road', heading: 'WEST', position: EXIT }),
    guidedMissionThing: () => (got || (held && session.missionRideCalled) ? undefined : { itemId, position: THING }),
    contractTarget: () => undefined,
    gymDoorNear: () => undefined,
    leaderHere: () => undefined,
    lootForCurrentMap: () => [],
    stakeAhead: () => undefined,
    headingTo: (tile: GridPosition) => (tile.x < HERE.x ? 'WEST' : 'EAST'),
    wayField: (to: GridPosition) => [Array.from({ length: 21 }, (_unused, x) => Math.abs(x - to.x))],
    wayMarkTo: (tile: GridPosition, out: boolean) => ({ tile, out }),
    interrupt: (lines: unknown[]) => said.push(lines),
  });
  /** The thing goes into the pack, and Oak calls the ride that waited for it. */
  const pickUp = (): void => {
    got = true;
    bag.add(itemId, 1);
    if (held) {
      session.missionRideCalled = true;
    }
  };
  return { scene: scene as unknown as Driven, session, said, pickUp, manager };
}

/** The Pidgey fought: caught, or knocked out. */
function fought({ session, manager }: ReturnType<typeof outOwingTheCatch>, caught: boolean): void {
  session.firstCatch = { tried: ['pidgey-near'], caughtBefore: 0, answered: false, caught: false, knockedOut: false };
  if (caught) {
    manager.registerCaughtPokemon(new Pokemon(PIDGEY, 2));
  }
}

// A new player of twelve, 22 Dec 2026: past the PIDGEY to JOY's bag, and OAK
// said "The bike's coming to WESTWARD ROAD!" with the compass on the PIDGEY,
// the other way, until a minute was left.
describe('the compass once OAK has called the ride', () => {
  it('is on the PIDGEY while the catch is what OAK has asked for', () => {
    const raid = outOwingTheCatch();
    expect(raid.scene.landingBriefing()).toEqual(FIRST_CATCH_LANDING_LINES);
    expect(raid.scene.raidWay().mark).toEqual({ tile: PIDGEY_AT, out: false });
  });

  it('goes to the ride the moment it is called, however much of the clock is left', () => {
    const raid = outOwingTheCatch();
    raid.scene.raidWay();
    raid.pickUp();
    expect(raid.manager.remainingMs()).toBeGreaterThan(200_000);
    expect(raid.scene.raidWay().mark).toEqual({ tile: EXIT, out: true });
  });

  it('goes home with a later mission’s thing too, whose ride was there all along', () => {
    const raid = outOwingTheCatch({ held: false, itemId: 'library-book' });
    expect(raid.scene.raidWay().mark?.tile).toEqual(PIDGEY_AT);
    raid.pickUp();
    expect(raid.scene.raidWay().mark).toEqual({ tile: EXIT, out: true });
  });

  it('is not talked back to the other PIDGEY by a fight on the way home', () => {
    const raid = outOwingTheCatch();
    raid.pickUp();
    fought(raid, false);
    expect(raid.scene.sayFirstCatchOutcome()).toBe(false);
    expect(raid.said).toEqual([]);
    expect(raid.scene.raidWay().mark).toEqual({ tile: EXIT, out: true });
    // Before the ride is called, it is: the catch is still the next thing.
    const sooner = outOwingTheCatch();
    fought(sooner, false);
    expect(sooner.scene.sayFirstCatchOutcome()).toBe(true);
    expect(sooner.said).toEqual([[FIRST_CATCH_STILL_OWED_LINE]]);
    expect(sooner.scene.raidWay().mark?.tile).toEqual({ x: 15, y: 0 });
  });
});

// The same player went down with the bag, and the next raid sent them past it to the PIDGEY.
describe('the raid after one lost with the mission’s thing', () => {
  it('opens on YOUR THINGS, with the compass on them', () => {
    const raid = outOwingTheCatch({ inYourThings: true });
    expect(raid.scene.landingBriefing()).toEqual(["OAK: YOUR THINGS are where you fell, JOY's MEDICINE BAG and all. Follow the compass!"]);
    expect(raid.scene.raidWay().mark).toEqual({ tile: THING, out: false });
  });

  it('goes home from them, never back to the PIDGEY', () => {
    const raid = outOwingTheCatch({ inYourThings: true });
    raid.pickUp();
    expect(raid.scene.raidWay().mark).toEqual({ tile: EXIT, out: true });
  });

  it('has OAK send a catch made on the way on to them: TEAM PLANET no longer have the bag, so JOY does not say so', () => {
    const raid = outOwingTheCatch({ inYourThings: true });
    fought(raid, true);
    expect(raid.scene.sayFirstCatchOutcome()).toBe(true);
    expect(raid.said).toEqual([["OAK: Caught it! Now find JOY's MEDICINE BAG!"]]);
  });
});
