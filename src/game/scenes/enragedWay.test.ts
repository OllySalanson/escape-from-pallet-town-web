import { describe, expect, it, vi } from 'vitest';
import { RunManager } from '../run';
import { Pokemon, BULBASAUR } from '../pokemon';
import { WorldScene } from './WorldScene';
import type * as OakWirelessModule from '../objectives/oakWireless';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

// The set itself is not under test here: a stand-in that opens on the key it is told to.
vi.mock('../ui/OakWireless', () => ({
  OakWireless: class {
    private readonly options: { readonly things: readonly { readonly id: string }[]; readonly opensOn: string };
    constructor(_scene: unknown, options: { readonly things: readonly { readonly id: string }[]; readonly opensOn: string }) {
      this.options = options;
    }
    current(): { readonly id: string } | undefined {
      return this.options.things.find((thing) => thing.id === this.options.opensOn);
    }
    destroy(): void {}
  },
}));
vi.mock('../objectives/oakWireless', async (original) => ({
  ...(await original<typeof OakWirelessModule>()),
  buildWireless: () => ON_THE_SET,
}));

interface Driven {
  raidWay(): {
    readonly cue?: string;
    readonly errand?: string;
    readonly asked?: { readonly id: string };
    readonly mark: { readonly tile: { x: number; y: number }; readonly out: boolean } | null;
  };
  putWirelessAway(): void;
  callOak(): void;
  runSession: { oak?: { calls: number; asked?: string; follows?: string } };
  wireless: unknown;
  wirelessTuned: boolean;
}

/** WESTWARD ROAD, one step west of where the player stands. */
const EXIT = { label: 'Westward Road', heading: 'WEST', position: { x: 64, y: 158 } };
/** The job's next stop, the other way. */
const STAKE = { cue: 'POST 1: E (3 LEFT)', tile: { x: 150, y: 153 }, out: false };

/**
 * The real scene's `raidWay`, standing beside an exit with a job still to do,
 * the clock at `elapsedMs` of a two-minute raid: a later raid's, or a new save's first.
 */
function holdingAJob(elapsedMs: number, firstRaid = false): Driven {
  const manager = new RunManager();
  manager.startRun({ party: [new Pokemon(BULBASAUR, 5)], items: [] }, { mapId: 'greystone-vale', durationMs: 120_000 });
  manager.tick(elapsedMs);
  const grid = [[true]];
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: { id: 'greystone-vale' },
    collisionData: grid,
    currentTile: { x: 65, y: 158 },
    wayFields: new Map(),
    routeFields: new Map(),
    collectedLootIds: new Set(),
    activatedPoiIds: new Set(),
    bag: { revision: 0 },
    runSession: { manager, plan: firstRaid ? { stagedChase: true } : {} },
    hunterPackHere: () => undefined,
    nearestExitCue: () => EXIT,
    contractTarget: () => STAKE,
    gymDoorNear: () => undefined,
    leaderHere: () => undefined,
    lootForCurrentMap: () => [],
    wayMarkTo: (tile: { x: number; y: number }, out: boolean) => ({ tile, out }),
    // Oak's wireless as it stands: the job, the way home, a favour, and YOU, who has no place.
    wirelessThings: () => ON_THE_SET,
    headingTo: () => 'NORTH',
  });
  return scene as unknown as Driven;
}

const PARCEL = { id: 'favour:oaks-parcel', name: "OAK'S PARCEL", tone: 'blue', at: { x: 70, y: 120 } };
const ON_THE_SET = [
  { id: 'job', name: 'THREE POSTS', tone: 'gold', at: STAKE.tile },
  { id: 'home', name: 'WAY HOME', tone: 'green', at: EXIT.position },
  PARCEL,
  { id: 'you', name: 'YOU', tone: 'plain' },
];

/** The same raid with Oak's wireless left on `follows` an earlier call. */
function following(follows: string, elapsedMs = 0): Driven {
  const scene = holdingAJob(elapsedMs);
  scene.runSession.oak = { calls: 1, asked: follows, follows };
  return scene;
}

describe("the compass after what Oak's wireless was left on (objectives/oakWireless.ts compassThing)", () => {
  it("is the raid's own errand, by the key it has on the set, until something is asked for", () => {
    const way = holdingAJob(0).raidWay();
    expect(way.errand).toBe('job');
    expect(way.asked).toBeUndefined();
    expect(way.mark).toEqual({ tile: STAKE.tile, out: false });
  });

  it('turns to the thing asked for, and is the green of a way out when that is what was asked for', () => {
    const favour = following(PARCEL.id).raidWay();
    expect(favour.asked).toBe(PARCEL);
    expect(favour.cue).toBe("OAK'S PARCEL: NORTH");
    expect(favour.mark).toEqual({ tile: PARCEL.at, out: false });

    const home = following('home').raidWay();
    expect(home.asked?.id).toBe('home');
    expect(home.mark).toEqual({ tile: EXIT.position, out: true });
  });

  it('follows what is asked for after the minute has struck, until the clock turns red', () => {
    expect(following(PARCEL.id, 80_000).raidWay().asked).toBe(PARCEL);
  });

  it('leaves what was asked for at thirty seconds, for the nearest way out', () => {
    const scene = following(PARCEL.id, 91_000);
    const way = scene.raidWay();
    expect(way.asked).toBeUndefined();
    expect(way.mark).toEqual({ tile: EXIT.position, out: true });
    // Held, not forgotten: it was the clock that took the compass.
    expect(scene.runSession.oak?.follows).toBe(PARCEL.id);
  });

  it("forgets a thing that is got or gone, and is the raid's own again", () => {
    const scene = following('favour:brocks-crate');
    const way = scene.raidWay();
    expect(way.asked).toBeUndefined();
    expect(way.mark).toEqual({ tile: STAKE.tile, out: false });
    expect(scene.runSession.oak).toEqual({ calls: 1, asked: 'favour:brocks-crate' });
  });
});

describe("putting Oak's wireless away", () => {
  const leftOn = (thing: object, tuned: boolean, before?: string): Driven => {
    const scene = holdingAJob(0);
    scene.runSession.oak = { calls: 1, asked: 'job', ...(before === undefined ? {} : { follows: before }) };
    scene.wireless = { current: () => thing, destroy: vi.fn() };
    scene.wirelessTuned = tuned;
    scene.putWirelessAway();
    return scene;
  };

  it('sends the compass after the thing the set was tuned to', () => {
    const scene = leftOn(PARCEL, true);
    expect(scene.runSession.oak?.follows).toBe(PARCEL.id);
    expect(scene.wireless).toBeUndefined();
    expect(scene.raidWay().asked).toBe(PARCEL);
  });

  it('changes nothing when the set was only looked at', () => {
    expect(leftOn(PARCEL, false).runSession.oak?.follows).toBeUndefined();
    expect(leftOn(PARCEL, false, 'home').runSession.oak?.follows).toBe('home');
  });

  it('keeps what the compass was sent after when Oak is called again and nothing is tuned', () => {
    // Calling him wrote the raid's record afresh and dropped it: a second look gave the compass back to the job.
    const scene = following(PARCEL.id);
    Object.assign(scene as object, {
      dialogBox: { visible: false },
      wirelessContext: () => ({ compassOut: false, mast: false }),
      // Stood on open ground: nothing in front to be asked about.
      facedForOak: () => undefined,
      showIdlePose: () => undefined,
      walkingTexture: () => 'player',
    });
    scene.callOak();
    expect(scene.runSession.oak).toEqual({ calls: 2, asked: PARCEL.id, follows: PARCEL.id });
    scene.putWirelessAway();
    expect(scene.raidWay().asked).toBe(PARCEL);
  });

  it("gives the compass back to the raid's own errand when it is left on YOU, who is nowhere to point at", () => {
    const scene = leftOn(ON_THE_SET[3], true, 'home');
    expect(scene.runSession.oak).toEqual({ calls: 1, asked: 'job' });
    expect(scene.raidWay().asked).toBeUndefined();
  });
});

describe('the compass once the hunters are ENRAGED', () => {
  it('leaves the job for the nearest way out, on a first raid as on any other', () => {
    // One step beside WESTWARD ROAD at 0:00, the arrow still said STAKE 1: E,
    // away from the exit, with 15 seconds left (scenario loop, 23 Nov 2026).
    for (const firstRaid of [true, false]) {
      const way = holdingAJob(120_000, firstRaid).raidWay();
      expect(way.cue).toBe('OUT NOW VIA WESTWARD ROAD: WEST');
      expect(way.mark).toEqual({ tile: EXIT.position, out: true });
    }
  });
});

describe('the compass in the last minute (world/raidCompass.ts)', () => {
  it('points at the job while there is more than a minute on the clock', () => {
    for (const firstRaid of [true, false]) {
      const way = holdingAJob(59_000, firstRaid).raidWay();
      expect(way.cue).toBe(STAKE.cue);
      expect(way.mark).toEqual({ tile: STAKE.tile, out: false });
    }
  });

  it('turns to the nearest way out at a minute, on every raid', () => {
    for (const firstRaid of [true, false]) {
      const way = holdingAJob(60_000, firstRaid).raidWay();
      expect(way.cue).toBe('OUT NOW VIA WESTWARD ROAD: WEST');
      expect(way.mark).toEqual({ tile: EXIT.position, out: true });
    }
  });
});
