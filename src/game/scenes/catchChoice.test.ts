import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { Bag } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import { BULBASAUR, Pokemon } from '../pokemon';
import { PIDGEY } from '../pokemon/species';
import { RunManager } from '../run';
import { FIRST_CATCH_AGAIN_LINE, FIRST_CATCH_NO_BALL_LINE, FIRST_CATCH_STILL_OWED_LINE } from '../world/firstCatch';
import { WorldScene } from './WorldScene';

interface Choosing {
  currentTile: GridPosition;
  choosingAfterTheCatch(exit: GridPosition, stake: GridPosition): boolean;
}

const EXIT = { x: 0, y: 0 };
const STAKE = { x: 20, y: 0 };

/** One open row of ground, the exit at one end and the stake at the other, with the catch made at `caughtAt`. */
function afterTheCatch(caughtAt: GridPosition | undefined, caught = true): Choosing {
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentTile: caughtAt ?? { x: 12, y: 0 },
    runSession: { firstCatch: { tried: [], caughtBefore: 0, answered: true, caught, caughtAt } },
    wayField: (to: GridPosition) => [Array.from({ length: 21 }, (_unused, x) => Math.abs(x - to.x))],
  });
  return scene as unknown as Choosing;
}

describe("the first raid's choice after the catch", () => {
  it('offers both ways where the catch was made, even nearer the money than the way out', () => {
    expect(afterTheCatch({ x: 12, y: 0 }).choosingAfterTheCatch(EXIT, STAKE)).toBe(true);
  });

  it('is made once the player walks towards the money and away from the way out', () => {
    const scene = afterTheCatch({ x: 12, y: 0 });
    scene.currentTile = { x: 14, y: 0 };
    expect(scene.choosingAfterTheCatch(EXIT, STAKE)).toBe(false);
  });

  it('still offers both while the player heads for the way out', () => {
    const scene = afterTheCatch({ x: 12, y: 0 });
    scene.currentTile = { x: 8, y: 0 };
    expect(scene.choosingAfterTheCatch(EXIT, STAKE)).toBe(true);
  });

  it('is no question before the catch', () => {
    expect(afterTheCatch({ x: 12, y: 0 }, false).choosingAfterTheCatch(EXIT, STAKE)).toBe(false);
  });
});

interface Compass {
  raidWay(): { readonly cue?: string; readonly mark: { readonly tile: GridPosition; readonly out: boolean } | null };
}

/**
 * The real scene's `raidWay` on that row, the catch not yet said: both of the
 * square's Pidgey tried, as on a retry, so no figure is left for the compass.
 */
function retryCaughtOnTheSquare() {
  const manager = new RunManager();
  manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: 300_000 });
  const firstCatch: { tried: string[]; caughtBefore: number; answered: boolean; caught: boolean; caughtAt?: GridPosition } = {
    tried: ['pidgey-1', 'pidgey-2'],
    caughtBefore: 0,
    answered: true,
    caught: false,
  };
  const stake = { id: 'stake', itemId: 'money', quantity: 75, position: STAKE };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale' },
    collisionData: [[true]],
    currentTile: { x: 12, y: 0 },
    facing: 'right',
    wayFields: new Map(),
    routeFields: new Map(),
    collectedLootIds: new Set(),
    activatedPoiIds: new Set(),
    bag: { revision: 0 },
    runSession: { manager, plan: { stagedChase: true }, firstCatch },
    hunterPackHere: () => undefined,
    nearestExitCue: () => ({ label: 'Westward Road', heading: 'WEST', position: EXIT }),
    contractTarget: () => undefined,
    gymDoorNear: () => undefined,
    leaderHere: () => undefined,
    firstCatchFigure: () => undefined,
    lootForCurrentMap: () => [],
    stakeAhead: () => ({ stake }),
    headingTo: (tile: GridPosition) => (tile.x < 12 ? 'WEST' : 'EAST'),
    wayField: (to: GridPosition) => [Array.from({ length: 21 }, (_unused, x) => Math.abs(x - to.x))],
    wayMarkTo: (tile: GridPosition, out: boolean) => ({ tile, out }),
  });
  return { compass: scene as unknown as Compass, firstCatch };
}

describe('the compass when the catch is made', () => {
  it('turns to the choice the moment a retry catch is made, standing where it was before', () => {
    // Caught on the retry, the compass kept TAKE ₽10 ON THE WAY TO ₽75, east,
    // while Oak said WESTWARD ROAD, and the hunter came (first-hour playtest,
    // 2 Dec 2026): nothing it was worked out from had changed.
    const { compass, firstCatch } = retryCaughtOnTheSquare();
    expect(compass.raidWay().cue).toBe('TAKE ₽75: EAST');
    firstCatch.caught = true;
    firstCatch.caughtAt = { x: 12, y: 0 };
    const way = compass.raidWay();
    expect(way.cue).toBe('OUT: WEST · OR ₽75: EAST');
    expect(way.mark).toEqual({ tile: EXIT, out: true });
  });
});

/**
 * The real scene's `raidWay` on that row, out for a mission followed in free
 * play, its thing at `carried` in the pack or not.
 */
function outForAMission(held = false, gymNear = false) {
  const manager = new RunManager();
  manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: 300_000 });
  const pack = { revision: 0, books: 0, count: (itemId: string) => (itemId === 'library-book' ? pack.books : 0) };
  const stake = { id: 'stake', itemId: 'money', quantity: 75, position: STAKE };
  const session: Record<string, unknown> = {
    manager,
    plan: { guidedMission: { errandId: 'library-book', itemId: 'library-book', ...(held ? { held: true } : {}) } },
  };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale' },
    collisionData: [[true]],
    currentTile: { x: 12, y: 0 },
    facing: 'right',
    wayFields: new Map(),
    routeFields: new Map(),
    collectedLootIds: new Set(),
    activatedPoiIds: new Set(),
    bag: pack,
    runSession: session,
    hunterPackHere: () => undefined,
    missionRideHeld: () => undefined,
    nearestExitCue: () => ({ label: 'Westward Road', heading: 'WEST', position: EXIT }),
    contractTarget: () => undefined,
    gymDoorNear: () => (gymNear ? { cue: 'CERULEAN GYM: NORTH', tile: { x: 12, y: 0 } } : undefined),
    leaderHere: () => undefined,
    firstCatchFigure: () => undefined,
    lootForCurrentMap: () => [],
    stakeAhead: () => ({ stake }),
    headingTo: (tile: GridPosition) => (tile.x < 12 ? 'WEST' : 'EAST'),
    wayField: (to: GridPosition) => [Array.from({ length: 21 }, (_unused, x) => Math.abs(x - to.x))],
    wayMarkTo: (tile: GridPosition, out: boolean) => ({ tile, out }),
  });
  const carry = (): void => {
    pack.books = 1;
    pack.revision += 1;
  };
  return { compass: scene as unknown as Compass & { currentTile: GridPosition }, carry, session };
}

describe('the compass with a mission got', () => {
  it('offers the way out first, with the stake beside it, the moment the thing is in the pack', () => {
    const { compass, carry, session } = outForAMission();
    carry();
    const way = compass.raidWay();
    expect(way.cue).toBe('OUT: WEST · OR ₽75: EAST');
    expect(way.mark).toEqual({ tile: EXIT, out: true });
    expect(session.missionThingTakenAt).toEqual({ x: 12, y: 0 });
  });

  it('goes to the money once the player walks towards it, and stays on the way out while they head home', () => {
    const { compass, carry } = outForAMission();
    carry();
    compass.raidWay();
    compass.currentTile = { x: 8, y: 0 };
    expect(compass.raidWay().cue).toBe('OUT: WEST · OR ₽75: EAST');
    compass.currentTile = { x: 14, y: 0 };
    expect(compass.raidWay().cue).toBe('TAKE ₽75: EAST');
  });
});

describe("a gym's door, with a mission's thing in the pack", () => {
  it('draws the compass before the thing is got, as it always has', () => {
    const { compass } = outForAMission(false, true);
    expect(compass.raidWay().cue).toBe('CERULEAN GYM: NORTH');
  });

  it('is passed by once the thing is in the pack: the way out first, with the stake beside it', () => {
    // The newcomer bug hunt of 5 Dec 2026: the Ship's Bell in the pack, the
    // compass led into CERULEAN GYM to MISTY.
    const { compass, carry } = outForAMission(false, true);
    carry();
    const way = compass.raidWay();
    expect(way.cue).toBe('OUT: WEST · OR ₽75: EAST');
    expect(way.mark).toEqual({ tile: EXIT, out: true });
  });

  it('is passed by on a held mission too, whose thing goes straight home', () => {
    const { compass, carry } = outForAMission(true, true);
    carry();
    expect(compass.raidWay().cue).not.toBe('CERULEAN GYM: NORTH');
  });
});

interface BackFromTheFight {
  sayFirstCatchOutcome(): boolean;
}

/** Back in the square from the first PIDGEY's fight with nothing caught, the other one still standing and a ball to throw. */
function backWithNoCatch(knockedOut: boolean | undefined): { readonly scene: BackFromTheFight; readonly said: string[][] } {
  const said: string[][] = [];
  const bag = new Bag();
  bag.add('poke-ball', 3);
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentTile: { x: 12, y: 0 },
    bag,
    runSession: {
      manager: { snapshot: () => ({ elapsedMs: 4000, caughtPokemon: [] }) },
      firstCatch: { tried: ['pidgey-a'], caughtBefore: 0, answered: false, caught: false, ...(knockedOut === undefined ? {} : { knockedOut }) },
    },
    firstCatchFigure: () => ({ id: 'pidgey-b' }),
    interrupt: (lines: string[]) => said.push(lines),
  });
  return { scene: scene as unknown as BackFromTheFight, said };
}

describe('Oak, after a first fight that caught nothing', () => {
  it('says the PIDGEY fainted when it was knocked out', () => {
    const { scene, said } = backWithNoCatch(true);
    expect(scene.sayFirstCatchOutcome()).toBe(true);
    expect(said).toEqual([[FIRST_CATCH_AGAIN_LINE]]);
  });

  it('never says it fainted of one the player ran from', () => {
    // The launch rounds, 11 Dec 2026: RUN, "Got away safely!", and then "It fainted!".
    const { scene, said } = backWithNoCatch(false);
    expect(scene.sayFirstCatchOutcome()).toBe(true);
    expect(said).toEqual([[FIRST_CATCH_STILL_OWED_LINE]]);
  });

  it('says what it always did on a raid written down before the ending was kept', () => {
    const { scene, said } = backWithNoCatch(undefined);
    expect(scene.sayFirstCatchOutcome()).toBe(true);
    expect(said).toEqual([[FIRST_CATCH_AGAIN_LINE]]);
  });
});

/**
 * Back in the square from a first PIDGEY's fight that caught nothing, on a raid
 * out for `itemId`'s mission: `balls` left in the pack, and the other PIDGEY
 * standing or not.
 */
function backEmptyHanded(itemId: 'medicine-bag' | 'bolthole-key' | undefined, balls: number, anotherStands: boolean, heal: string | null = null) {
  const said: unknown[][] = [];
  const bag = new Bag();
  if (balls > 0) {
    bag.add('poke-ball', balls);
  }
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentTile: { x: 12, y: 0 },
    bag,
    runSession: {
      manager: { snapshot: () => ({ elapsedMs: 4000, caughtPokemon: [] }) },
      firstCatch: { tried: ['pidgey-a'], caughtBefore: 0, answered: false, caught: false, knockedOut: false },
    },
    firstCatchFigure: () => (anotherStands ? { id: 'pidgey-b' } : undefined),
    guidedMissionThing: () => (itemId ? { itemId, position: { x: 30, y: 4 } } : undefined),
    fieldHealLine: () => heal,
    interrupt: (lines: unknown[]) => said.push(lines),
  });
  return { scene: scene as unknown as BackFromTheFight, said };
}

const JOY_GIVES = {
  text: "JOY: TEAM PLANET took it! They're in MILLBROOK!",
  caller: 'nurse-joy',
  gives: { number: 1, title: "JOY'S MEDICINE BAG", icon: 'medicine-bag' },
};

// The whole-jobs bug hunt, 12 Dec 2026 (F2): all three balls missed at full
// HP, then RUN, and Oak said only "Out of BALLS! Just follow the compass." - the
// compass turned to a MEDICINE BAG nobody had asked for, JOY never rang in,
// and the win card named a mission for a nurse the player had never met.
describe('JOY, after a first fight on a raid out for her bag that caught nothing', () => {
  it('rings in and gives her bag, with her reason, when every ball is thrown and missed', () => {
    const { scene, said } = backEmptyHanded('medicine-bag', 0, true);
    expect(scene.sayFirstCatchOutcome()).toBe(true);
    expect(said).toEqual([
      [
        { text: 'OAK: Out of BALLS - but JOY needs help!', caller: 'prof-oak' },
        { text: "JOY: I can't heal without my MEDICINE BAG!", caller: 'nurse-joy' },
        JOY_GIVES,
      ],
    ]);
  });

  it('rings in when no other PIDGEY is left to try, and keeps the Potion line after her', () => {
    const { scene, said } = backEmptyHanded('medicine-bag', 2, false, 'OAK: Hurt? A POTION from your PACK!');
    expect(scene.sayFirstCatchOutcome()).toBe(true);
    expect(said).toEqual([
      [
        { text: 'OAK: No catch - but JOY needs help!', caller: 'prof-oak' },
        { text: "JOY: I can't heal without my MEDICINE BAG!", caller: 'nurse-joy' },
        JOY_GIVES,
        { text: 'OAK: Hurt? A POTION from your PACK!', caller: 'prof-oak' },
      ],
    ]);
  });

  it('waits while there is another PIDGEY and a ball to throw at it: the catch is still the next thing', () => {
    const { scene, said } = backEmptyHanded('medicine-bag', 2, true);
    expect(scene.sayFirstCatchOutcome()).toBe(true);
    expect(said).toEqual([[FIRST_CATCH_STILL_OWED_LINE]]);
  });

  it('leaves any other raid as it was: Oak alone says there is no ball left, and nothing is said with no PIDGEY left', () => {
    const outOfBalls = backEmptyHanded('bolthole-key', 0, true);
    expect(outOfBalls.scene.sayFirstCatchOutcome()).toBe(true);
    expect(outOfBalls.said).toEqual([[FIRST_CATCH_NO_BALL_LINE]]);
    const noneLeft = backEmptyHanded(undefined, 2, false);
    expect(noneLeft.scene.sayFirstCatchOutcome()).toBe(false);
    expect(noneLeft.said).toEqual([]);
  });
});

/** Back in the square from the first PIDGEY's fight with it caught, on a raid out for `itemId`'s mission. */
function backWithTheCatch(itemId: 'medicine-bag' | 'bolthole-key', heal: string | null = null) {
  const said: unknown[][] = [];
  const pidgey = new Pokemon(PIDGEY, 2);
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentTile: { x: 12, y: 0 },
    runSession: {
      stepsTaken: 9,
      manager: { snapshot: () => ({ elapsedMs: 4000, caughtPokemon: [pidgey] }) },
      firstCatch: { tried: [], caughtBefore: 0, answered: false, caught: false },
    },
    guidedMissionThing: () => ({ itemId, position: { x: 30, y: 4 } }),
    fieldHealLine: () => heal,
    interrupt: (lines: unknown[]) => said.push(lines),
  });
  return { scene: scene as unknown as BackFromTheFight, said };
}

// The captain, 8 Dec 2026: "After the first catch, the guide pops up
// congratulating you and takes you to the healer to get it healed. The healer
// says she needs her medicine bag and sets that mission."
describe('Oak, after the first catch on a raid out for JOY’s bag', () => {
  it('takes the catch to JOY, and she rings in, says why she wants her bag and gives it as MISSION 1', () => {
    const { scene, said } = backWithTheCatch('medicine-bag');
    expect(scene.sayFirstCatchOutcome()).toBe(true);
    expect(said).toEqual([
      [
        { text: "OAK: Caught it! Let's get PIDGEY to JOY!", caller: 'prof-oak' },
        { text: "JOY: I can't heal without my MEDICINE BAG!", caller: 'nurse-joy' },
        {
          text: "JOY: TEAM PLANET took it! They're in MILLBROOK!",
          caller: 'nurse-joy',
          gives: { number: 1, title: "JOY'S MEDICINE BAG", icon: 'medicine-bag' },
        },
      ],
    ]);
  });

  it("keeps Oak's word about the Potion, in his voice, after hers", () => {
    const { scene, said } = backWithTheCatch('medicine-bag', 'OAK: Hurt? A POTION from your PACK!');
    scene.sayFirstCatchOutcome();
    expect(said[0].at(-1)).toEqual({ text: 'OAK: Hurt? A POTION from your PACK!', caller: 'prof-oak' });
  });

  it('leaves any other mission to Oak, as it always was: the BOLTHOLE KEY is the POLICEMAN’s, given at home', () => {
    const { scene, said } = backWithTheCatch('bolthole-key');
    expect(scene.sayFirstCatchOutcome()).toBe(true);
    expect(said).toEqual([['OAK: Caught it! Now find the BOLTHOLE KEY!']]);
  });
});
