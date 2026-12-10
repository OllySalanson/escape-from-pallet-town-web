import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Drives the real WorldScene through both ways a door opens.
 *
 * A gate is only worth anything if the door opens in the raid that opened it and
 * stays open for the next one, and neither of those is visible to the unit tests
 * around `gates.ts`. A boss's gate opens in the hand-off between two scenes - a
 * trainer fight returns by restarting WorldScene with the beaten trainer's id in
 * its payload, so that payload is what those tests send - and a field-move gate
 * opens on a keypress in the middle of a raid, with the map rebuilt under a
 * player who has not moved.
 */

class FakeKey {
  public isDown = false;
  public justDown = false;
  private readonly listeners: Array<() => void> = [];
  public on(_event: string, listener: () => void): this {
    this.listeners.push(listener);
    return this;
  }
  /** A press that is down and up again before any frame reads the key. */
  public tap(): void {
    this.listeners.forEach((listener) => listener());
  }
}

vi.mock('phaser', () => ({
  default: {
    Scene: class {
      public constructor(key?: string) {
        this.key = key;
      }
      public key?: string;
    },
    Math: {
      Vector2: class {
        public x = 0;
        public y = 0;
        public set(x: number, y: number): this {
          this.x = x;
          this.y = y;
          return this;
        }
      },
      Linear: (from: number, to: number, t: number) => from + (to - from) * t,
    },
    Input: {
      Keyboard: {
        JustDown: (key: FakeKey | undefined) => Boolean(key?.justDown),
        KeyCodes: { SPACE: 32, ENTER: 13, P: 80, B: 66, K: 75, O: 79 },
      },
    },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Scale: { Events: { RESIZE: 'resize' } },
    Cameras: {
      Scene2D: {
        Events: {
          FADE_OUT_COMPLETE: 'camerafadeoutcomplete',
          FADE_IN_COMPLETE: 'camerafadeincomplete',
        },
      },
    },
    GameObjects: { Container: class {}, Sprite: class {}, Rectangle: class {}, Text: class {} },
  },
}));

const spoken: string[][] = [];
/** Every line put up, as `onLineShown` is told of it, and the holds a line asked for. */
const shownLines: string[] = [];
const holds: { line: string; ms: number }[] = [];
/** Every sound effect played, in order, with the line up at the time. */
const played: { name: string; line: string | undefined }[] = [];

// The marks a raid paints on the ground are pictures painted once (`world/groundMarks.ts`), and a stand-in scene has no textures to keep them in.
vi.mock('../ui/paintedTexture', () => ({ ensureTexture: vi.fn() }));

vi.mock('../ui/DialogBox', () => ({
  DialogBox: class {
    public visible = false;
    public isCurrentMessageComplete = true;
    public setScrollFactor(): this {
      return this;
    }
    public setY(): this {
      return this;
    }
    public setVisible(value: boolean): this {
      this.visible = value;
      return this;
    }
    public showMessage(message: string): void {
      this.visible = true;
      spoken.push([message]);
    }
    public showMessages(messages: string[], onLineShown?: (index: number) => void): void {
      this.visible = true;
      spoken.push([...messages]);
      // Every line is read in turn, as a player pressing through them would.
      messages.forEach((message, index) => {
        shownLines.push(message);
        onLineShown?.(index);
      });
    }
    public hold(ms: number): void {
      holds.push({ line: shownLines.at(-1)!, ms });
    }
    public advance(): void {}
    public skip(): void {}
    public update(): void {}
  },
}));

// The save is reached through `window.localStorage`, and a `window` that exists
// would otherwise have the audio manager reach for a real AudioContext.
vi.mock('../audio/AudioManager', () => ({
  audioManager: new Proxy(
    {},
    {
      get: (_target, method) =>
        method === 'play'
          ? (name: string) => played.push({ name, line: shownLines.at(-1) })
          : () => undefined,
    },
  ),
}));

import { Bag } from '../items';
import { BULBASAUR, Pokemon, PokemonParty, SQUIRTLE } from '../pokemon';
import { CUT } from '../pokemon/moves';
import { RunManager } from '../run/RunManager';
import { RAID_DURATION_MS } from '../run/raidClock';
import { createActiveRunSession, type ActiveRunSession } from '../run/RunSession';
import { generateRunPlan, RUN_INSERTIONS, type RunInsertionId, requireInsertion } from '../run/runGeneration';
import { DEFAULT_RAID_PROGRESS, SaveManager, type StorageLike } from '../save/SaveManager';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from '../display/stage';
import { WORLD_GATES, type BossGate } from '../world/gates';
import { stepDistances } from '../world/mapStructure';
import { bossEncounters, createRunTrainerEncounters } from '../world/trainers';
import { WorldScene, type WorldSceneData } from './WorldScene';

/** A display object that answers every chainable setter with itself. */
const chainable = (): never => {
  const members: Record<string, unknown> = {};
  const proxy: unknown = new Proxy(members, {
    get: (target, property) => {
      if (property === 'height' || property === 'width') return 10;
      if (property === 'text') return '';
      if (property === 'frame') return { name: 0 };
      if (!(property in target)) {
        target[property as string] = vi.fn(() => proxy);
      }
      return target[property as string];
    },
  });
  return proxy as never;
};

const attachSceneStubs = (scene: WorldScene): void => {
  const key = (): FakeKey => new FakeKey();
  Object.assign(scene as unknown as Record<string, unknown>, {
    // A Pokemon standing in the world - a legend (`world/legends.ts`) - bobs on
    // an animation of its own.
    anims: { exists: vi.fn(() => true), create: vi.fn() },
    add: {
      sprite: vi.fn(() => chainable()),
      rectangle: vi.fn(() => chainable()),
      image: vi.fn(() => chainable()),
      text: vi.fn(() => chainable()),
      container: vi.fn(() => chainable()),
      graphics: vi.fn(() => chainable()),
      zone: vi.fn(() => chainable()),
    },
    scale: { width: BASE_STAGE_WIDTH, height: BASE_STAGE_HEIGHT, on: vi.fn(), off: vi.fn() },
    cameras: {
      main: {
        fadeIn: vi.fn(),
        fadeOut: vi.fn(),
        flash: vi.fn(),
        shake: vi.fn(),
        once: vi.fn((_event: string, callback: () => void) => callback()),
        setBounds: vi.fn(),
        setRoundPixels: vi.fn(),
        setZoom: vi.fn(),
        startFollow: vi.fn(),
        worldView: { left: 0, right: BASE_STAGE_WIDTH, top: 0, bottom: BASE_STAGE_HEIGHT },
      },
    },
    game: { loop: { frame: 0 } },
    input: {
      keyboard: {
        addCapture: vi.fn(),
        addKey: vi.fn(key),
        addKeys: vi.fn(() => ({ W: key(), A: key(), S: key(), D: key() })),
        createCursorKeys: vi.fn(() => ({ up: key(), down: key(), left: key(), right: key() })),
        on: vi.fn(),
      },
    },
    make: {
      tilemap: vi.fn(() => ({
        addTilesetImage: vi.fn(() => ({})),
        createBlankLayer: vi.fn(() => ({
          putTilesAt: vi.fn(),
          setDepth: vi.fn(),
          forEachTile: vi.fn(),
          // An interior's lid is a layer the scene hides and shows.
          setAlpha: vi.fn(),
          // A layer is torn down with the rest of the map when a field move
          // rebuilds it under the player, which is the one thing that clears
          // the map without a warp or a battle between.
          destroy: vi.fn(),
        })),
      })),
    },
    scene: {
      start: vi.fn(),
      launch: vi.fn(),
      pause: vi.fn(),
      manager: { keys: { base: {}, extraction: {} } },
    },
    events: { once: vi.fn(), on: vi.fn(), off: vi.fn() },
    // A rare find pulses, so a map with one on it asks for a tween.
    tweens: { add: vi.fn(() => chainable()), addCounter: vi.fn(() => chainable()) },
    time: { now: 0, delayedCall: vi.fn() },
  });
};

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

const GATE = WORLD_GATES.find((gate) => gate.mapId === 'route-1')! as BossGate;
const GATE_TILE = GATE.tiles[0];
/**
 * Every door the same boss holds. The Overlook's warden has two - the gate off
 * the east road, and the steps down the bank into the station yard - and one
 * won fight opens both.
 */
const BOSS_GATES = WORLD_GATES.filter((gate) => gate.bossId === GATE.bossId);
const BOSS_GATE_TILES = BOSS_GATES.flatMap((gate) => gate.tiles);
const BOSS = bossEncounters(createRunTrainerEncounters()).find(
  (boss) => boss.bossId === GATE.bossId,
)!;
const ORDINARY_TRAINER = createRunTrainerEncounters().find(
  (trainer) => trainer.mapId === 'route-1' && trainer.bossId === undefined,
)!;

interface Internals {
  bag: Bag;
  unclaimedBossGear: readonly { readonly itemId: string; readonly name: string }[];
  tryClaimWaitingBossGear(): boolean;
  raidCarriage(): { unclaimedBossGear: readonly { readonly itemId: string }[] };
  currentTile: { x: number; y: number };
  defeatedBosses: readonly string[];
  openedGates: readonly string[];
  isBlocked(tile: { x: number; y: number }): boolean;
  hunterBlocker(): (tile: { x: number; y: number }) => boolean;
  tryReachDropInAt(tile: { x: number; y: number }): string | null;
  tryFieldMoveAt(tile: { x: number; y: number }): readonly string[] | null;
  collisionData: readonly boolean[][];
}

const internalsOf = (scene: WorldScene): Internals => scene as unknown as Internals;

const deploy = (
  insertionId: RunInsertionId,
  defeatedBosses: readonly string[] = [],
  options: { readonly party?: PokemonParty; readonly openedGates?: readonly string[] } = {},
): { session: ActiveRunSession; data: WorldSceneData } => {
  const party = options.party ?? new PokemonParty([new Pokemon(BULBASAUR, 5)]);
  const manager = new RunManager();
  manager.startRun(
    { party: party.pokemon, items: [] },
    { mapId: requireInsertion(insertionId).mapId, durationMs: RAID_DURATION_MS },
  );
  const plan = generateRunPlan(
    11,
    undefined,
    insertionId,
    undefined,
    undefined,
    defeatedBosses,
    {},
    [],
    options.openedGates ?? [],
  );
  const session = createActiveRunSession(manager, {}, {}, [], [], [], plan);
  return { session, data: { party, bag: new Bag(), runSession: session } };
};

/** The payload BattleScene restarts the world with after a won trainer fight. */
const returnFromWinning = (
  data: WorldSceneData,
  trainerId: string,
  at: { x: number; y: number },
): WorldSceneData => ({
  ...data,
  defeatedTrainerIds: [trainerId],
  returnLocation: { mapId: 'route-1', position: at, facing: 'right' },
});

describe('a boss-held gate in a live raid', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    spoken.length = 0;
    shownLines.length = 0;
    holds.length = 0;
    played.length = 0;
    storage = new MemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    new SaveManager(storage).save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 7, y: 9 },
      raidProgress: { ...DEFAULT_RAID_PROGRESS, unlockedInsertions: ['floodplain-relay', 'route-1'] },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is a wall to the player and to the hunter until its boss is beaten', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    scene.create(deploy('route-1').data);

    expect(BOSS_GATE_TILES).toContainEqual(GATE_TILE);
    for (const tile of BOSS_GATE_TILES) {
      expect(internalsOf(scene).isBlocked(tile)).toBe(true);
      expect(internalsOf(scene).hunterBlocker()(tile)).toBe(true);
    }
    // The boss is a body in the lane as well, like any trainer.
    expect(internalsOf(scene).isBlocked(BOSS.position)).toBe(true);
    expect(internalsOf(scene).hunterBlocker()(BOSS.position)).toBe(true);
    expect(spoken).toEqual([]);
  });

  it('opens in the raid that won the fight, says so once, and writes it to the save', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    const { data } = deploy('route-1');
    scene.create(data);

    const beside = { x: BOSS.position.x - 1, y: BOSS.position.y };
    scene.create(returnFromWinning(data, BOSS.trainer.id, beside));

    for (const tile of BOSS_GATE_TILES) {
      expect(internalsOf(scene).isBlocked(tile)).toBe(false);
      expect(internalsOf(scene).hunterBlocker()(tile)).toBe(false);
    }
    // The boss has gone: the tile they held is lane again.
    expect(internalsOf(scene).isBlocked(BOSS.position)).toBe(false);
    // Both doors, named in one line and said once - not a line per door - and
    // then what the boss was carrying, in the same breath.
    expect(BOSS_GATES.map((gate) => gate.label)).toEqual(['OVERLOOK GATE', 'OVERLOOK STEPS']);
    expect(spoken).toEqual([
      [
        'OVERLOOK GATE and OVERLOOK STEPS are open - and stay open on every raid from now on.',
        'WARDEN WREN was carrying a LIFE ORB. You take it.',
        "The holder's hits land a third harder and cost it a tenth of its own HP. Give it to a POKéMON from the party screen - and get it home.",
      ],
    ]);
    // The gear is in the raid's own pack: it has to be carried out from here.
    expect(internalsOf(scene).bag.count('life-orb')).toBe(1);
    expect(new SaveManager(storage).load()!.raidProgress.defeatedBosses).toEqual([GATE.bossId]);

    // Every later battle return carries the same beaten id. The door is already
    // open and already recorded, so nothing is said or written again - and the
    // gear is handed over once, not once per return.
    scene.create(returnFromWinning(data, BOSS.trainer.id, beside));
    expect(spoken).toHaveLength(1);
    expect(internalsOf(scene).bag.count('life-orb')).toBe(1);
    expect(new SaveManager(storage).load()!.raidProgress.defeatedBosses).toEqual([GATE.bossId]);
  });

  /**
   * Gear is the rarest thing a raid hands over, and it went by as one more line
   * pressed through after the fight: playtest 42 lost a Life Orb it never knew
   * it had. It is FireRed's obtained-an-item beat now - the jingle as the line
   * is put up, and the line held until it has played.
   */
  it("hands a boss's gear over to its own jingle, with the line held until it has played", () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    const { data } = deploy('route-1');
    scene.create(data);
    played.length = 0;

    const beside = { x: BOSS.position.x - 1, y: BOSS.position.y };
    scene.create(returnFromWinning(data, BOSS.trainer.id, beside));

    const gearLine = 'WARDEN WREN was carrying a LIFE ORB. You take it.';
    expect(played.filter(({ name }) => name === 'itemObtained')).toEqual([
      { name: 'itemObtained', line: gearLine },
    ]);
    expect(holds).toHaveLength(1);
    expect(holds[0].line).toBe(gearLine);
    expect(holds[0].ms).toBeGreaterThanOrEqual(1000);
  });

  it('gives gear handed over once there is room the same beat, and only the line that hands it over', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    const { data } = deploy('route-1');
    const bag = new Bag({ potion: 18 });
    scene.create({ ...data, bag });
    const beside = { x: BOSS.position.x - 1, y: BOSS.position.y };
    scene.create(returnFromWinning({ ...data, bag }, BOSS.trainer.id, beside));
    // No room: nothing is handed over, so nothing sounds as though it was.
    expect(played.filter(({ name }) => name === 'itemObtained')).toEqual([]);
    expect(holds).toEqual([]);

    bag.remove('potion', 1);
    expect(internalsOf(scene).tryClaimWaitingBossGear()).toBe(true);
    expect(played.filter(({ name }) => name === 'itemObtained')).toEqual([
      { name: 'itemObtained', line: 'WARDEN WREN was carrying a LIFE ORB. You take it.' },
    ]);
    expect(holds.map(({ line }) => line)).toEqual(['WARDEN WREN was carrying a LIFE ORB. You take it.']);
  });

  /**
   * Gear comes off a boss once per save, at the moment the win is written, so a
   * pack with no room for it used to destroy it: the player was told after the
   * fact, with nothing they could have done from where they stood. It waits
   * instead, and the raid hands it over the moment there is room.
   */
  it('holds a boss\'s gear over a full pack rather than destroying it', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    const { data } = deploy('route-1');
    // Eighteen squares, eighteen Potions: the Life Orb has nowhere to stand.
    const bag = new Bag({ potion: 18 });
    scene.create({ ...data, bag });

    const beside = { x: BOSS.position.x - 1, y: BOSS.position.y };
    scene.create(returnFromWinning({ ...data, bag }, BOSS.trainer.id, beside));

    expect(bag.count('life-orb')).toBe(0);
    expect(spoken[0]).toContain(
      'It is yours the moment you make room: drop something from the PACK.',
    );
    expect(internalsOf(scene).unclaimedBossGear.map(({ itemId }) => itemId)).toEqual(['life-orb']);
    // It rides through the next fight, or the raid would forget it.
    expect(internalsOf(scene).raidCarriage().unclaimedBossGear.map(({ itemId }) => itemId)).toEqual(
      ['life-orb'],
    );
    // Nothing is handed over until the room is there, and it is not claimed twice.
    expect(internalsOf(scene).tryClaimWaitingBossGear()).toBe(false);

    bag.remove('potion', 1);

    expect(internalsOf(scene).tryClaimWaitingBossGear()).toBe(true);
    expect(bag.count('life-orb')).toBe(1);
    expect(internalsOf(scene).unclaimedBossGear).toEqual([]);
    expect(internalsOf(scene).tryClaimWaitingBossGear()).toBe(false);
    expect(bag.count('life-orb')).toBe(1);
  });

  it('stays shut when the fight that was won was not the boss', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    const { data } = deploy('route-1');
    scene.create(returnFromWinning(data, ORDINARY_TRAINER.trainer.id, { x: 16, y: 3 }));

    expect(internalsOf(scene).isBlocked(GATE_TILE)).toBe(true);
    expect(spoken).toEqual([]);
    expect(new SaveManager(storage).load()!.raidProgress.defeatedBosses).toEqual([]);
  });

  it('is open from the first step of every later raid, with the boss gone', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    scene.create(deploy('route-1-overlook', [GATE.bossId]).data);

    expect(internalsOf(scene).currentTile).toEqual(RUN_INSERTIONS['route-1-overlook'].position);
    expect(internalsOf(scene).isBlocked(GATE_TILE)).toBe(false);
    expect(internalsOf(scene).isBlocked(BOSS.position)).toBe(false);
    // Nothing was won this raid, so nothing is announced.
    expect(spoken).toEqual([]);
  });

  it('does not carry an opened gate into a raid whose save never beat the boss', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    const first = deploy('route-1');
    scene.create(first.data);
    scene.create(
      returnFromWinning(first.data, BOSS.trainer.id, { x: BOSS.position.x - 1, y: BOSS.position.y }),
    );
    expect(internalsOf(scene).isBlocked(GATE_TILE)).toBe(false);

    // Phaser reuses this one scene object. A raid deployed from a save with no
    // boss beaten must not inherit the last raid's open door.
    scene.create(deploy('route-1', []).data);
    expect(internalsOf(scene).defeatedBosses).toEqual([]);
    expect(internalsOf(scene).isBlocked(GATE_TILE)).toBe(true);
  });

  it('still opens the door in a browser that cannot save', () => {
    vi.stubGlobal('window', {
      get localStorage(): never {
        throw new Error('storage is blocked');
      },
    });
    const scene = new WorldScene();
    attachSceneStubs(scene);
    const { data } = deploy('route-1');
    scene.create(
      returnFromWinning(data, BOSS.trainer.id, { x: BOSS.position.x - 1, y: BOSS.position.y }),
    );

    expect(internalsOf(scene).isBlocked(GATE_TILE)).toBe(false);
  });
});

describe('a drop-in point in a live raid', () => {
  let storage: MemoryStorage;
  const overlook = RUN_INSERTIONS['route-1-overlook'];

  beforeEach(() => {
    spoken.length = 0;
    storage = new MemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    new SaveManager(storage).save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 7, y: 9 },
      raidProgress: { ...DEFAULT_RAID_PROGRESS, unlockedInsertions: ['floodplain-relay', 'route-1'] },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is unlocked for good by standing on it, and only says so the first time', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    scene.create(deploy('route-1', [GATE.bossId]).data);

    const line = internalsOf(scene).tryReachDropInAt(overlook.position);
    expect(line).toContain('OVERLOOK LANDING');
    expect(new SaveManager(storage).load()!.raidProgress.reachedInsertions).toEqual([overlook.id]);

    expect(internalsOf(scene).tryReachDropInAt(overlook.position)).toBeNull();
    // And a raid on a later day, from a save that already has it, stays quiet.
    scene.create(deploy('route-1', [GATE.bossId]).data);
    expect(internalsOf(scene).tryReachDropInAt(overlook.position)).toBeNull();
  });

  it('says nothing about the insertion the raid started on, or about ordinary ground, and keeps the one it landed by', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    scene.create(deploy('route-1-overlook', [GATE.bossId]).data);

    expect(internalsOf(scene).tryReachDropInAt(overlook.position)).toBeNull();
    expect(internalsOf(scene).tryReachDropInAt({ x: overlook.position.x, y: overlook.position.y - 1 }))
      .toBeNull();
    // The front door was already offered by the lobby, so walking over it is not news.
    expect(internalsOf(scene).tryReachDropInAt(RUN_INSERTIONS['route-1'].position)).toBeNull();
    // Landed by, it is the player's from then on, as one walked to is: mission 2's
    // STEPPING STONES were offered for its raid alone and gone from the pit after.
    expect(new SaveManager(storage).load()!.raidProgress.reachedInsertions).toEqual([overlook.id]);
  });

  it('keeps nothing for a raid landed by its front door, which the pit already offers', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    scene.create(deploy('route-1', [GATE.bossId]).data);

    expect(new SaveManager(storage).load()!.raidProgress.reachedInsertions).toEqual([]);
  });
});

/**
 * The other key. A field-move gate is the same door with the same promise - it
 * opens for good and changes the map you come back to - and the only difference
 * is that it is turned by what a Pokemon knows rather than by a fight.
 *
 * Viridian Forest's COPPICE RIDE is the one under test because it is the plainer
 * of the two: one tile of growth off the trail below Deep Stand, with the
 * coppice and its cache behind it.
 */
describe('a field-move gate in a live raid', () => {
  let storage: MemoryStorage;

  const RIDE = WORLD_GATES.find((gate) => gate.id === 'forest-coppice-ride')!;
  const RIDE_TILE = RIDE.tiles[0];
  /**
   * A tile of the coppice. It is ground in both states - only the ride's own
   * tile changes - so what the door decides is whether it can be *walked to*,
   * which is what the scene is asked here.
   */
  const BEHIND = { x: RIDE_TILE.x, y: RIDE_TILE.y + 1 };
  const reachesCoppice = (scene: WorldScene): boolean => {
    const internals = internalsOf(scene);
    const steps = stepDistances(internals.collisionData, internals.currentTile);
    return (steps[BEHIND.y]?.[BEHIND.x] ?? -1) >= 0;
  };

  const withoutCut = (): PokemonParty => new PokemonParty([new Pokemon(SQUIRTLE, 8)]);
  const withCut = (): PokemonParty => {
    // Level 4, because a Bulbasaur at 8 already knows four moves and a disc
    // that finds no free slot asks a question this test is not about.
    const cutter = new Pokemon(BULBASAUR, 4);
    cutter.learnMove(CUT);
    expect(cutter.moves.map((move) => move.base)).toContain(CUT);
    return new PokemonParty([cutter]);
  };

  beforeEach(() => {
    spoken.length = 0;
    storage = new MemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    new SaveManager(storage).save({
      party: new PokemonParty([]),
      mapId: 'pallet-town',
      position: { x: 7, y: 9 },
      raidProgress: {
        ...DEFAULT_RAID_PROGRESS,
        unlockedInsertions: ['floodplain-relay', 'viridian-forest'],
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('refuses a party with nothing that can do it, and spends nothing', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    scene.create(deploy('viridian-forest', [], { party: withoutCut() }).data);

    expect(internalsOf(scene).isBlocked(RIDE_TILE)).toBe(true);
    expect(reachesCoppice(scene)).toBe(false);
    expect(internalsOf(scene).tryFieldMoveAt(RIDE_TILE)).toEqual([
      'Growth has closed the ride. Thick, old and shoulder high.',
      'Nothing in the party can cut it. A Pokémon that knows CUT could - HM01 teaches it.',
    ]);
    // Refused and still shut, and nothing written: a door the player could not
    // open is not a door they have opened.
    expect(internalsOf(scene).isBlocked(RIDE_TILE)).toBe(true);
    expect(internalsOf(scene).openedGates).toEqual([]);
    expect(new SaveManager(storage).load()!.raidProgress.openedGates).toEqual([]);
  });

  it('opens on the press, under a player who has not moved, and writes it to the save', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    const stood = { ...internalsOf(scene).currentTile };
    scene.create(deploy('viridian-forest', [], { party: withCut() }).data);
    const before = { ...internalsOf(scene).currentTile };
    expect(before).not.toEqual(stood);
    expect(reachesCoppice(scene)).toBe(false);

    expect(internalsOf(scene).tryFieldMoveAt(RIDE_TILE)).toEqual([
      'Growth has closed the ride. Thick, old and shoulder high.',
      'BULBASAUR cut the growth away.',
      'COPPICE RIDE is open - and stays open on every raid from now on.',
    ]);

    // The map is a different map, rebuilt where the player was standing.
    expect(internalsOf(scene).currentTile).toEqual(before);
    expect(internalsOf(scene).isBlocked(RIDE_TILE)).toBe(false);
    expect(reachesCoppice(scene)).toBe(true);
    expect(new SaveManager(storage).load()!.raidProgress.openedGates).toEqual([RIDE.id]);

    // A second press finds an open door and nothing to say about it.
    expect(internalsOf(scene).tryFieldMoveAt(RIDE_TILE)).toBeNull();
  });

  it("says FireRed's own line at a small tree, and the ride's only at a ride", () => {
    const tree = WORLD_GATES.find((gate) => gate.id === 'viridian-trade-tree')!;
    const scene = new WorldScene();
    attachSceneStubs(scene);
    scene.create(deploy('viridian-city', [], { party: withoutCut() }).data);

    expect(internalsOf(scene).isBlocked(tree.tiles[0])).toBe(true);
    expect(internalsOf(scene).tryFieldMoveAt(tree.tiles[0])).toEqual([
      'This tree looks like it can be CUT down!',
      'Nothing in the party can cut it. A Pokémon that knows CUT could - HM01 teaches it.',
    ]);
  });

  it('is open from the first step of every later raid, whoever is deployed', () => {
    const scene = new WorldScene();
    attachSceneStubs(scene);
    // The next raid, from a save that has it - and with a party that could not
    // have opened it. The key was spent on the lock; the door is the map now.
    scene.create(
      deploy('viridian-forest', [], { party: withoutCut(), openedGates: [RIDE.id] }).data,
    );

    expect(internalsOf(scene).isBlocked(RIDE_TILE)).toBe(false);
    expect(reachesCoppice(scene)).toBe(true);
    expect(internalsOf(scene).hunterBlocker()(RIDE_TILE)).toBe(false);
    expect(internalsOf(scene).tryFieldMoveAt(RIDE_TILE)).toBeNull();
  });
});
