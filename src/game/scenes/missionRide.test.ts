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

import type { GridPosition } from '../movement/gridMovement';
import { RunPhase } from '../run/RunManager';
import type { ExtractionPoint } from '../world/extractionPoints';
import { getWorldMap } from '../worldMap';
import { WorldScene } from './WorldScene';

/** The parts of the scene these tests drive, which are private to it. */
interface Driven {
  isExtractionOpen(point: ExtractionPoint): boolean;
  callTheMissionRide(found: boolean): string | null;
  callTheMissionRideAtTheMinute(remainingMs: number): void;
  strikeTheMinute(remainingMs: number): void;
  minuteStruck: { readonly atMs: number; wordsFromMs: number | null } | null;
  missionRideHeld(): string | undefined;
}

const WESTWARD: ExtractionPoint = { mapId: 'greystone-vale', position: { x: 10, y: 10 }, label: 'WESTWARD ROAD', unlockAtMs: 0, requirement: { kind: 'always' } };

/** The world scene in a raid out for Joy's bag (`RunPlan.guidedMission`), or one that is not. */
function inARaid(guided: boolean | 'followed' = true, durationMs = 300_000) {
  const said: string[][] = [];
  const runSession = {
    exitsOpened: [] as string[],
    enrageWarned: false,
    missionRideCalled: undefined as boolean | undefined,
    plan:
      guided === 'followed'
        ? { guidedMission: { errandId: 'oaks-parcel', itemId: 'oaks-parcel' } }
        : guided
          ? { guidedMission: { errandId: 'medicine-bag', itemId: 'medicine-bag', held: true } }
          : {},
    manager: { phase: RunPhase.InRun, snapshot: () => ({ elapsedMs: 30_000, durationMs }) },
  };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    runSession,
    activatedPoiIds: new Set<string>(),
    currentMap: getWorldMap('greystone-vale'),
    // Nothing in the pack that anybody sent them for.
    bag: { count: () => 0 },
    // Off the way out, unless a test stands the player on it.
    currentTile: { x: 0, y: 0 },
    refreshExtractionMarkers: vi.fn(),
    nearestExitCue: (): { label: string; heading: string; position: GridPosition } => ({ label: 'Westward Road', heading: 'WEST', position: WESTWARD.position }),
    interrupt: (lines: readonly string[]) => said.push([...lines]),
    minuteStruck: null,
    time: { now: 0, delayedCall: vi.fn() },
  });
  const driven = scene as unknown as Driven;
  /** The raid clock down to so much left: the ride is called in and the minute strikes, in the order a frame asks them. */
  const clockAt = (remainingMs: number): void => {
    driven.callTheMissionRideAtTheMinute(remainingMs);
    driven.strikeTheMinute(remainingMs);
  };
  return { scene: driven, runSession, said, clockAt };
}

// The captain, 22 Dec 2026: the thing answers, in place of a box over it. It
// was "OAK: No ride without JOY's MEDICINE BAG!", over the ride.
describe('a ride walked onto before it will go', () => {
  /** On its tile in a raid out for Joy's bag, the PIDGEY caught or not: what the ride, the corner and the box do. */
  function onto(caught: boolean) {
    const raid = inARaid();
    const shaken = { x: 0, y: 0 };
    const pulledUp: unknown[][] = [];
    const refused: unknown[][] = [];
    const corner: string[][] = [];
    const boxes: string[] = [];
    Object.assign(raid.scene as object, {
      currentTile: { ...WESTWARD.position },
      player: { y: 160 },
      exitUnderPlayer: () => WESTWARD,
      extractionMarkers: [{ point: WESTWARD, ride: { shaken, refuse: (...args: unknown[]) => pulledUp.push(args) } }],
      firstCatchFigure: () => (caught ? undefined : { id: 'pidgey-a' }),
      reactions: { refuse: (...args: unknown[]) => refused.push(args) },
      sayInTheCorner: (...args: string[]) => corner.push(args),
      dialogBox: { showMessage: (line: string) => boxes.push(line) },
    });
    const spent = (raid.scene as unknown as { tryExtract(): boolean }).tryExtract();
    return { spent, shaken, pulledUp, refused, corner, boxes, raid };
  }

  it('shakes, with the bag shaking no over it and its name in the corner, and no box', () => {
    const { spent, shaken, pulledUp, refused, corner, boxes } = onto(true);
    expect(spent).toBe(true);
    expect(pulledUp).toHaveLength(1);
    expect(refused).toHaveLength(1);
    const [key, things, wanted] = refused[0];
    expect(key).toBe('exit:WESTWARD ROAD');
    expect((things as unknown[])[0]).toBe(shaken);
    expect(wanted).toBe('medicine-bag');
    expect(corner).toEqual([["JOY'S MEDICINE BAG FIRST", 'medicine-bag']]);
    expect(boxes).toEqual([]);
  });

  it('shows the PIDGEY while the catch is still the next thing', () => {
    const { refused, corner } = onto(false);
    expect(refused[0][2]).toMatchObject({ texture: 'partner-pidgey' });
    expect(corner).toEqual([['THE PIDGEY FIRST', 'poke-ball']]);
  });

  it('leaves the ride waiting, to be walked onto again', () => {
    const { raid } = onto(true);
    expect(raid.scene.missionRideHeld()).toBe('medicine-bag');
    expect(raid.runSession.missionRideCalled).toBeUndefined();
  });
});

describe('the ride home from MISSION 1 (`hub/pidgeyMission.ts`)', () => {
  const outForOne = (caught: readonly string[]) => {
    const raid = inARaid(false);
    Object.assign(raid.runSession, {
      plan: { pidgeyMission: true },
      manager: { phase: RunPhase.InRun, snapshot: () => ({ elapsedMs: 30_000, durationMs: 300_000, caughtPokemon: caught.map((id) => ({ name: id.toUpperCase(), base: { id } })) }) },
    });
    return { ...raid, calls: () => (raid.scene as unknown as { aPidgeyCallsTheRide(): string | null }).aPidgeyCallsTheRide() };
  };

  it('never comes without a PIDGEY aboard, whatever else is', () => {
    for (const caught of [[], ['rattata']]) {
      const raid = outForOne(caught);
      expect(raid.calls()).toBeNull();
      expect(raid.scene.isExtractionOpen(WESTWARD)).toBe(false);
    }
  });

  it('comes the moment there is one', () => {
    const raid = outForOne(['pidgey']);
    expect(raid.calls()).toMatch(/^OAK: Got PIDGEY! .*'s coming to WESTWARD ROAD!$/);
    expect(raid.scene.isExtractionOpen(WESTWARD)).toBe(true);
    // Once: the bike is sent for one time.
    expect(raid.calls()).toBeNull();
  });
});

describe('the ride home on a guided mission (the guided-missions plan, mission 1)', () => {
  it('waits at anchor while the bag is out there, and comes when it is picked up', () => {
    const raid = inARaid();
    expect(raid.scene.isExtractionOpen(WESTWARD)).toBe(false);
    expect(raid.scene.missionRideHeld()).toBe('medicine-bag');
    expect(raid.scene.callTheMissionRide(true)).toMatch(/^OAK: .*'s coming to WESTWARD ROAD!$/);
    expect(raid.runSession.missionRideCalled).toBe(true);
    expect(raid.scene.isExtractionOpen(WESTWARD)).toBe(true);
    // Called once: nothing more is said for it.
    expect(raid.scene.callTheMissionRide(true)).toBeNull();
  });

  // The missions first-hour playtest, 6 Dec 2026: the key forgotten in the
  // hoard, the player waited on WESTWARD ROAD for the minute and was told
  // "The bike's on its way to WESTWARD ROAD. Head here!"
  it('says the ride is here, not which way to head, to a player already standing where it comes', () => {
    const raid = inARaid();
    Object.assign(raid.scene as object, { currentTile: { ...WESTWARD.position } });
    expect(raid.scene.callTheMissionRide(false)).toMatch(/^OAK: Leave it - get home safe! .*'s here at WESTWARD ROAD!$/);
  });

  // The captain, 8 Dec 2026: if the mission is not done by the minute, the
  // message "telling you where to get out should also remind you to follow the compass".
  it('says where the ride is coming and to follow the compass, at a minute left without the thing', () => {
    const raid = inARaid();
    expect(raid.scene.callTheMissionRide(false)).toMatch(/^OAK: Leave it - get home safe! .*'s coming to WESTWARD ROAD! Follow the compass!$/);
  });

  it('says only where the ride is coming once the thing is found: the compass turning is no news there', () => {
    const raid = inARaid();
    expect(raid.scene.callTheMissionRide(true)).not.toMatch(/compass/);
  });

  it('comes anyway at a minute left, as the clock strikes, and its line is the only box', () => {
    const raid = inARaid();
    raid.clockAt(61_000);
    expect(raid.scene.isExtractionOpen(WESTWARD)).toBe(false);
    expect(raid.runSession.enrageWarned).toBe(false);
    raid.clockAt(60_000);
    expect(raid.scene.isExtractionOpen(WESTWARD)).toBe(true);
    expect(raid.said).toHaveLength(1);
    expect(raid.said[0]).toHaveLength(1);
    expect(raid.said[0][0]).toMatch(/^OAK: Leave it - get home safe!/);
    // What 0:00 does stands by the clock, once his line is read (`minuteWords`).
    expect(raid.runSession.enrageWarned).toBe(true);
    expect(raid.scene.minuteStruck?.wordsFromMs).not.toBeNull();
    raid.clockAt(50_000);
    expect(raid.said).toHaveLength(1);
  });

  // A minute of a first raid's 2:30 is a minute and a half in, as five new
  // players were just reaching the thing (usability test, 15 Dec 2026).
  it('waits until half a minute on the short clock of a first raid', () => {
    const raid = inARaid(true, 150_000);
    raid.scene.callTheMissionRideAtTheMinute(60_000);
    raid.scene.callTheMissionRideAtTheMinute(31_000);
    expect(raid.said).toEqual([]);
    raid.scene.callTheMissionRideAtTheMinute(30_000);
    expect(raid.said[0][0]).toMatch(/^OAK: Leave it - get home safe!/);
    expect(raid.scene.isExtractionOpen(WESTWARD)).toBe(true);
  });

  // Struck at the minute, the needle had no way out to go to, and a newcomer
  // was told to be out of a raid with every ride still at anchor.
  it('strikes the short clock as the ride comes in, not at a minute with it still at anchor', () => {
    const raid = inARaid(true, 150_000);
    raid.clockAt(60_000);
    raid.clockAt(31_000);
    expect(raid.scene.minuteStruck).toBeNull();
    expect(raid.runSession.enrageWarned).toBe(false);
    raid.clockAt(30_000);
    expect(raid.scene.minuteStruck?.wordsFromMs).not.toBeNull();
    expect(raid.said).toHaveLength(1);
  });

  it('strikes the short clock at once when the thing is found inside its last minute', () => {
    const raid = inARaid(true, 150_000);
    raid.clockAt(52_000);
    expect(raid.scene.minuteStruck).toBeNull();
    raid.scene.callTheMissionRide(true);
    raid.clockAt(51_000);
    expect(raid.scene.minuteStruck).not.toBeNull();
    expect(raid.said).toEqual([]);
  });

  // The missions first-hour playtest, 6 Dec 2026: waiting on WESTWARD ROAD
  // for the minute, a newcomer was told "Head for an exit!" from on the bike.
  it('keeps the rule of 0:00 for another raid when the ride is called in under the player', () => {
    const raid = inARaid();
    Object.assign(raid.scene as object, { currentTile: { ...WESTWARD.position }, extractionPointsForCurrentMap: () => [WESTWARD] });
    raid.clockAt(60_000);
    expect(raid.said).toEqual([["OAK: Leave it - get home safe! The bike's here at WESTWARD ROAD!"]]);
    expect(raid.runSession.enrageWarned).toBe(true);
    // It strikes, and says nothing beside the clock.
    expect(raid.scene.minuteStruck).toMatchObject({ wordsFromMs: null });
  });

  it('holds nothing on a raid out for a mission in free play: the compass follows it and the way home is open', () => {
    const raid = inARaid('followed');
    expect(raid.scene.missionRideHeld()).toBeUndefined();
    expect(raid.scene.isExtractionOpen(WESTWARD)).toBe(true);
    raid.scene.callTheMissionRideAtTheMinute(30_000);
    expect(raid.said).toEqual([]);
  });

  it('holds nothing on a raid not out for one', () => {
    const raid = inARaid(false);
    expect(raid.scene.isExtractionOpen(WESTWARD)).toBe(true);
    raid.scene.callTheMissionRideAtTheMinute(30_000);
    expect(raid.said).toEqual([]);
  });
});
