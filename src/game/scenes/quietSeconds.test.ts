import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { CALL_EVERY_MS, NO_CALL, type CallState } from '../world/villageCalls';
import { getWorldMap } from '../worldMap';
import { WorldScene } from './WorldScene';

/**
 * After something big, the player is left alone for a moment (the first ten
 * minutes watched as one film, 22 Dec 2026): their feet touch the ground and
 * nobody speaks, they have the thing and nothing is said about the ride, and a
 * hunter has seen them and the whole street goes quiet.
 */

const sceneWith = (fields: object): WorldScene => Object.assign(Object.create(WorldScene.prototype) as object, fields) as WorldScene;

describe('a first landing', () => {
  function landed(stepsTaken = 0) {
    const spoke = vi.fn();
    const scene = sceneWith({
      landingBreathMs: 1_500,
      dialogBox: { visible: false },
      runSession: { stepsTaken },
      showFirstDeploymentBriefing: spoke,
    }) as unknown as { breatheOnLanding(deltaMs: number): void; landingBreathMs?: number; targetTile?: object; runSession: { stepsTaken: number }; dialogBox: { visible: boolean } };
    return { scene, spoke };
  }

  it('is left a second and a half before Oak speaks, and he speaks once', () => {
    const { scene, spoke } = landed();
    for (let ms = 0; ms < 1_400; ms += 100) scene.breatheOnLanding(100);
    expect(spoke).not.toHaveBeenCalled();
    scene.breatheOnLanding(100);
    scene.breatheOnLanding(100);
    expect(spoke).toHaveBeenCalledTimes(1);
  });

  it('has him speak as their first step lands, and never half way through it', () => {
    const { scene, spoke } = landed();
    scene.breatheOnLanding(100);
    scene.targetTile = { x: 1, y: 0 };
    for (let ms = 0; ms < 3_000; ms += 100) scene.breatheOnLanding(100);
    expect(spoke).not.toHaveBeenCalled();
    scene.targetTile = undefined;
    scene.runSession.stepsTaken = 1;
    scene.breatheOnLanding(16);
    expect(spoke).toHaveBeenCalledTimes(1);
  });

  it('never talks over a box already up', () => {
    const { scene, spoke } = landed(1);
    scene.dialogBox.visible = true;
    scene.breatheOnLanding(5_000);
    expect(spoke).not.toHaveBeenCalled();
    scene.dialogBox.visible = false;
    scene.breatheOnLanding(16);
    expect(spoke).toHaveBeenCalledTimes(1);
  });
});

describe('a mission\'s thing in hand', () => {
  const OAKS = "OAK: The bike's coming to WESTWARD ROAD!";

  function lifted(boxText: string) {
    const dialogBox = { visible: true, unseen: false, boxText, comeInAfter: vi.fn() };
    dialogBox.comeInAfter.mockImplementation(() => {
      dialogBox.unseen = true;
    });
    const scene = sceneWith({ rideToBeSaid: { line: OAKS, waited: false }, dialogBox, search: null }) as unknown as {
      letThemHoldIt(): void;
      rideToBeSaid?: { waited: boolean };
      search: object | null;
    };
    return { scene, dialogBox };
  }

  it('is held a moment once its box is read, and then Oak calls the ride', () => {
    const { scene, dialogBox } = lifted('You found the MEDICINE BAG!');
    scene.letThemHoldIt();
    expect(dialogBox.comeInAfter).not.toHaveBeenCalled();
    // The box is drawn over two rows, and is his line all the same.
    dialogBox.boxText = "OAK: The bike's coming to\nWESTWARD ROAD!";
    scene.letThemHoldIt();
    scene.letThemHoldIt();
    expect(dialogBox.comeInAfter).toHaveBeenCalledTimes(1);
    // The compass waits for him (`raidWay`), and turns as he is seen to speak.
    expect(scene.rideToBeSaid).toBeDefined();
    dialogBox.unseen = false;
    scene.letThemHoldIt();
    expect(scene.rideToBeSaid).toBeUndefined();
    expect(dialogBox.comeInAfter).toHaveBeenCalledTimes(1);
  });

  it('waits for the search it came out of to shut, and for nothing that is never said', () => {
    const { scene, dialogBox } = lifted('');
    dialogBox.visible = false;
    scene.search = {};
    scene.letThemHoldIt();
    expect(scene.rideToBeSaid).toBeDefined();
    scene.search = null;
    scene.letThemHoldIt();
    expect(scene.rideToBeSaid).toBeUndefined();
  });
});

describe('the street', () => {
  const map = getWorldMap('greystone-vale');
  const seller = map.entities.find((entity) => entity.calls && entity.calls.length > 0)!;

  function heard(fields: object, saying: CallState = NO_CALL): string | null {
    const scene = sceneWith({
      currentMap: { ...map, entities: [seller] },
      currentTile: seller.position,
      npcSprites: new Map([[seller.id, { x: seller.position.x * 16, y: seller.position.y * 16 }]]),
      judgeTiming: () => false,
      racerCalls: () => undefined,
      raidWay: () => ({ mark: null }),
      villageCall: saying,
      dialogBox: { visible: false },
      seatVillageBubble: () => undefined,
      isHunted: () => false,
      ...fields,
    }) as unknown as { advanceVillageCalls(deltaMs: number): void; villageCall: CallState };
    scene.advanceVillageCalls(CALL_EVERY_MS);
    return scene.villageCall.saying?.words ?? null;
  }

  it('goes quiet when a hunter has seen the player, half way through a call or not', () => {
    const calling: CallState = { saying: { id: seller.id, words: seller.calls![0], leftMs: 60_000 }, untilNextMs: 0, lastId: seller.id };
    expect(heard({})).not.toBeNull();
    expect(heard({}, calling)).toBe(seller.calls![0]);
    expect(heard({ isHunted: () => true })).toBeNull();
    expect(heard({ isHunted: () => true }, calling)).toBeNull();
  });

  it('has nothing to say past 0:00, nor over the first look at the town', () => {
    const past = { manager: { isEnraged: true, snapshot: () => ({ elapsedMs: 300_000 }) } };
    expect(heard({ runSession: past })).toBeNull();
    expect(heard({ landingBreathMs: 900 })).toBeNull();
  });
});

describe('the bird that goes over a raid now and then', () => {
  const HERE = { x: 100, y: 100 };

  function keepsOff({ thing, session = {}, remainingMs = 150_000, ...fields }: { thing?: { x: number; y: number }; session?: object; remainingMs?: number } & Record<string, unknown> = {}): boolean {
    const scene = sceneWith({
      currentTile: HERE,
      dialogBox: { visible: false },
      isHunted: () => false,
      guidedMissionThing: () => thing && { itemId: 'medicine-bag', position: thing },
      runSession: { manager: { isEnraged: false, remainingMs: () => remainingMs }, ...session },
      ...fields,
    }) as unknown as { birdKeepsOff(): boolean };
    return scene.birdKeepsOff();
  }

  it('goes over on the way there, but never so late that it is still in the air as the thing is lifted', () => {
    expect(keepsOff()).toBe(false);
    expect(keepsOff({ thing: { x: 141, y: 100 } })).toBe(false);
    expect(keepsOff({ thing: { x: 120, y: 120 } })).toBe(true);
  });

  it('is not in the few steps before the hunter who heard it lifted, nor while they are after you', () => {
    expect(keepsOff({ session: { liftHeard: true } })).toBe(true);
    expect(keepsOff({ session: { liftHeard: true, liftChaseCome: true } })).toBe(false);
    expect(keepsOff({ isHunted: () => true })).toBe(true);
  });

  it('is not over a box, nor in the last minute, when the sky is for 0:00', () => {
    expect(keepsOff({ dialogBox: { visible: true } })).toBe(true);
    expect(keepsOff({ remainingMs: 30_000 })).toBe(true);
  });
});
