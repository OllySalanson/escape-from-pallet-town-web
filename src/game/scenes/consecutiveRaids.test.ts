import { createRaidInFlight } from '../run/raidInFlight';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Drives the real WorldScene object through two raids in a row.
 *
 * Phaser hands every `scene.start('world')` the same scene instance, so a second
 * raid inherits whatever the first left behind. That is exactly how the game
 * became unplayable past one raid: an extraction set `pendingHubTransition`, and
 * the next raid's `update()` returned on it before the player could take a step.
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
    public showMessage(): void {
      this.visible = true;
    }
    public showMessages(): void {
      this.visible = true;
    }
    public advance(): void {}
    public skip(): void {}
    public update(): void {}
  },
}));

import { DialogBox } from '../ui/DialogBox';
import { searchPieces } from '../world/cacheSearch';
import type { WorldPoi } from '../world/pois';
import type { WorldEntity } from '../world/npcs';
import { Bag } from '../items';
import { BULBASAUR, CHARMANDER, PIDGEY, Pokemon, PokemonParty, experienceForLevel } from '../pokemon';
import { SaveManager, type StorageLike } from '../save/SaveManager';
import { Stash } from '../stash';
import type { ExtractionReport } from '../run/extractionReport';
import { lossMoment } from '../run/lossMoment';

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
import { RunManager, RunPhase } from '../run/RunManager';
import { createActiveRunSession, type ActiveRunSession } from '../run/RunSession';
import { ENRAGE_GRACE_MS } from '../run/RunManager';
import { RAID_DURATION_MS } from '../run/raidClock';
import { LAST_STAND_AT_TIME_UP, setLastStandForTests } from '../run/lastStand';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { FIRST_CONTRACT } from '../objectives';
import { generateRunPlan, type RunInsertionId, requireInsertion } from '../run/runGeneration';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from '../display/stage';
import { RAID_CARRIAGE_KEYS, type RaidCarriage } from '../run/raidCarriage';
import { createHunterState, type HunterState } from '../world/hunter';
import { isTouching } from '../world/hunterPack';
import { stepDistances } from '../world/mapStructure';
import { isTallGrassInMap, type WorldMapDefinition } from '../worldMap';
import { BattleScene, type BattleSceneData } from './BattleScene';
import { WorldScene } from './WorldScene';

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

const attachSceneStubs = (scene: WorldScene, controls: Record<string, FakeKey>): void => {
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
    scale: {
      width: BASE_STAGE_WIDTH,
      height: BASE_STAGE_HEIGHT,
      on: vi.fn(),
      off: vi.fn(),
    },
    cameras: {
      main: {
        fadeIn: vi.fn(),
        fadeOut: vi.fn(),
        flash: vi.fn(),
        shake: vi.fn(),
        // Fades resolve immediately, so a transition that waits on one is
        // observable rather than stranded in a callback nothing ever fires.
        once: vi.fn((_event: string, callback: () => void) => callback()),
        setBackgroundColor: vi.fn(),
        setBounds: vi.fn(),
        setRoundPixels: vi.fn(),
        setZoom: vi.fn(),
        startFollow: vi.fn(),
        worldView: { left: 0, right: BASE_STAGE_WIDTH },
      },
    },
    game: { loop: { frame: 0 } },
    // Who is out there, asked as a fight begins (`moments/raidLand.ts`).
    children: { list: [] },
    input: {
      keyboard: {
        addCapture: vi.fn(),
        addKey: vi.fn((code: number) => controls[String(code)] ?? new FakeKey()),
        addKeys: vi.fn(() => ({
          W: controls.w,
          A: controls.a,
          S: controls.s,
          D: controls.d,
        })),
        createCursorKeys: vi.fn(() => ({
          up: controls.up,
          down: controls.down,
          left: controls.left,
          right: controls.right,
        })),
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
          // An interior's lid is a layer the scene hides and shows
          // (`interiors.ts`), so a stubbed layer has to answer that too.
          setAlpha: vi.fn(),
        })),
      })),
    },
    scene: {
      start: vi.fn(),
      launch: vi.fn(),
      pause: vi.fn(),
      // The real game registers both, and which one exists decides where a
      // finished raid is handed to.
      manager: { keys: { base: {}, extraction: {} } },
    },
    events: { once: vi.fn(), on: vi.fn(), off: vi.fn() },
    // Raid resolution waits a beat so the flash lands on the map; run it now.
    time: {
      now: 0,
      delayedCall: vi.fn((_delayMs: number, callback: () => void) => callback()),
    },
    // Prize gleams pulse for the life of the raid (`WorldScene.createPrizeGleam`).
    tweens: { add: vi.fn(() => chainable()), addCounter: vi.fn(() => chainable()) },
  });
};

const startRaid = (
  scene: WorldScene,
  manager: RunManager,
  insertionId: RunInsertionId,
  seed: number,
) => {
  const party = new PokemonParty([new Pokemon(BULBASAUR, 5)]);
  manager.startRun(
    { party: party.pokemon, items: [{ itemId: 'potion', quantity: 5 }] },
    { mapId: requireInsertion(insertionId).mapId, durationMs: RAID_DURATION_MS },
  );
  // A second raid never carries the first contract: it was banked on extraction.
  const plan = generateRunPlan(seed, undefined, insertionId, seed === 1 ? FIRST_CONTRACT : undefined);
  const runSession = createActiveRunSession(manager, {}, {}, [], [], [], plan);
  scene.create({ party, bag: new Bag({ potion: 5 }), runSession });
  return runSession;
};

const pressRight = (scene: WorldScene, controls: Record<string, FakeKey>): void => {
  controls.right.isDown = true;
  scene.update(0, 16);
  controls.right.isDown = false;
};

const makeControls = (): Record<string, FakeKey> => {
  const controls: Record<string, FakeKey> = {};
  for (const name of ['up', 'down', 'left', 'right', 'w', 'a', 's', 'd']) {
    controls[name] = new FakeKey();
  }
  return controls;
};

/** The last stand switched on for a block of tests, and back as it ships after (`run/lastStand.ts`). */
function withTheLastStandOn(): void {
  beforeEach(() => setLastStandForTests(true));
  afterEach(() => setLastStandForTests(LAST_STAND_AT_TIME_UP));
}

/** The fight the raid ends in at 0:15, as far as it has got (`WorldScene.makeLastStand`). */
function lastStand(scene: WorldScene): string | undefined {
  return (scene as unknown as { runSession?: { lastStand?: string } }).runSession?.lastStand;
}

/** The 0:15 fight lost, as `settlePackAfterFight` records it, and the clock asked again. */
function loseLastStand(scene: WorldScene): void {
  const internals = scene as unknown as {
    runSession?: { lastStand?: string };
    pendingTrainerBattle: unknown;
    cutscene: unknown;
    advanceRunClock(deltaMs: number): void;
  };
  if (internals.runSession?.lastStand === 'fighting') {
    internals.runSession.lastStand = 'lost';
    internals.pendingTrainerBattle = null;
    internals.cutscene = undefined;
  }
  internals.advanceRunClock(16);
}

describe('two raids in a row on one WorldScene instance', () => {
  it('leaves the second raid playable after the first is extracted from', () => {
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();

    const first = startRaid(scene, manager, 'floodplain-relay', 1);
    const internals = scene as unknown as {
      currentTile: { x: number; y: number };
      targetTile: { x: number; y: number } | null;
      pendingHubTransition: boolean;
      tryExtract(): void;
    };

    // Walk onto an exit that is open from the first second of the raid and take it.
    const exit = first.plan!.extractionPoints.find(
      (point) => point.mapId === 'floodplain-relay' && point.requirement?.kind === 'always',
    )!;
    internals.currentTile = { ...exit.position };
    internals.tryExtract();

    expect(manager.phase).toBe(RunPhase.Escaped);
    expect(internals.pendingHubTransition).toBe(true);

    // Back to the hub, then straight out again - the same scene object is reused.
    startRaid(scene, manager, 'town-square', 2);

    // The whole defect in one assertion: the second raid must answer the controls.
    const spawn = { ...internals.currentTile };
    pressRight(scene, controls);

    expect(internals.targetTile).toEqual({ x: spawn.x + 1, y: spawn.y });
  });

  it('fades a raid the clock and its grace ran out on to black, and loses it with no fight', () => {
    // The captain, 16 Dec 2026: "fade to black if you don't make it". He had
    // come back to a raid at 0:00, beaten the hunter it ended in and been told
    // YOU GOT OUT with no exit reached.
    expect(LAST_STAND_AT_TIME_UP).toBe(false);
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();
    startRaid(scene, manager, 'floodplain-relay', 1);
    const internals = scene as unknown as {
      dialogBox: { visible: boolean };
      pendingTrainerBattle: unknown;
      cutscene: unknown;
      cameras: { main: { fadeOut: ReturnType<typeof vi.fn>; flash: ReturnType<typeof vi.fn>; shake: ReturnType<typeof vi.fn> } };
      scene: { start: ReturnType<typeof vi.fn> };
      time: { delayedCall: ReturnType<typeof vi.fn> };
      advanceRunClock(deltaMs: number): void;
    };
    internals.dialogBox.visible = false;
    internals.advanceRunClock(RAID_DURATION_MS);
    // The fifteen seconds of grace are still there to get out in.
    expect(manager.phase).toBe(RunPhase.InRun);
    internals.cameras.main.fadeOut.mockClear();
    internals.advanceRunClock(ENRAGE_GRACE_MS);

    expect(manager.phase).toBe(RunPhase.Wiped);
    expect(lastStand(scene)).toBeUndefined();
    expect(internals.pendingTrainerBattle ?? null).toBeNull();
    expect(internals.cutscene).toBeUndefined();
    // To black, and nothing that reads as a hit.
    expect(internals.cameras.main.fadeOut).toHaveBeenCalledWith(expect.any(Number), 0, 0, 0);
    expect(internals.cameras.main.shake).not.toHaveBeenCalled();
    // The card comes up only once the fade is done.
    const [fadeMs] = internals.cameras.main.fadeOut.mock.calls[0] as [number];
    const resultDelay = internals.time.delayedCall.mock.calls.at(-1)?.[0] as number;
    expect(resultDelay).toBeGreaterThan(fadeMs);
    const payload = internals.scene.start.mock.calls.find(([key]) => key === 'extraction')?.[1] as { report: ExtractionReport };
    expect(payload.report.outcome).toBe('WIPED');
    expect(payload.report.cause).toBe('timer');
  });

  it('lets a door the player is half through finish before the clock fades the raid out', () => {
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();
    startRaid(scene, manager, 'floodplain-relay', 1);
    const internals = scene as unknown as {
      dialogBox: { visible: boolean };
      isWarping: boolean;
      advanceRunClock(deltaMs: number): void;
    };
    internals.dialogBox.visible = false;
    internals.advanceRunClock(RAID_DURATION_MS);
    internals.isWarping = true;
    internals.advanceRunClock(ENRAGE_GRACE_MS);
    expect(manager.phase).toBe(RunPhase.InRun);
    internals.isWarping = false;
    internals.advanceRunClock(16);
    expect(manager.phase).toBe(RunPhase.Wiped);
  });

  describe('with the last stand switched back on (run/lastStand.ts)', () => {
    withTheLastStandOn();

    it('gets a raid out by the nearest open exit when the 0:15 fight is won', () => {
      // "A fight I can win is drama" (critic's review, problem 14): won, the
      // player fights their way out rather than losing to the clock.
      const controls = makeControls();
      const scene = new WorldScene();
      attachSceneStubs(scene, controls);
      const manager = new RunManager();
      startRaid(scene, manager, 'floodplain-relay', 1);
      const internals = scene as unknown as {
        runSession?: { lastStand?: string };
        dialogBox: { visible: boolean };
        pendingTrainerBattle: unknown;
        cutscene: unknown;
        advanceRunClock(deltaMs: number): void;
      };
      internals.dialogBox.visible = false;
      internals.advanceRunClock(RAID_DURATION_MS);
      internals.advanceRunClock(ENRAGE_GRACE_MS);
      expect(lastStand(scene)).toBe('fighting');
      internals.runSession!.lastStand = 'won';
      internals.pendingTrainerBattle = null;
      internals.cutscene = undefined;
      internals.advanceRunClock(16);
      expect(manager.phase).toBe(RunPhase.Escaped);
    });

    it('holds the 0:15 fight for a line still up rather than ending the raid on the clock', () => {
      // The night raid critic (26 Nov 2026) left a box of Oak's open through
      // 0:15: nobody came, and the raid ended on the timer screen.
      const controls = makeControls();
      const scene = new WorldScene();
      attachSceneStubs(scene, controls);
      const manager = new RunManager();
      startRaid(scene, manager, 'floodplain-relay', 1);
      const internals = scene as unknown as {
        dialogBox: { visible: boolean };
        pendingTrainerBattle: unknown;
        advanceRunClock(deltaMs: number): void;
      };
      internals.dialogBox.visible = false;
      internals.advanceRunClock(RAID_DURATION_MS);
      internals.dialogBox.visible = true;
      internals.advanceRunClock(ENRAGE_GRACE_MS);
      internals.advanceRunClock(16);
      expect(manager.phase).toBe(RunPhase.InRun);
      expect(lastStand(scene)).toBeUndefined();

      internals.dialogBox.visible = false;
      internals.advanceRunClock(16);
      expect(lastStand(scene)).toBe('fighting');
      expect(internals.pendingTrainerBattle).not.toBeNull();
      loseLastStand(scene);
      expect(manager.phase).toBe(RunPhase.Wiped);
    });

    it('ends a raid the 0:15 fight was lost in to the clock, and leaves the next raid playable', () => {
      const controls = makeControls();
      const scene = new WorldScene();
      attachSceneStubs(scene, controls);
      const manager = new RunManager();
      startRaid(scene, manager, 'floodplain-relay', 1);
      const internals = scene as unknown as {
        currentTile: { x: number; y: number };
        targetTile: { x: number; y: number } | null;
        dialogBox: { visible: boolean };
        pendingTrainerBattle: unknown;
        scene: { start: ReturnType<typeof vi.fn> };
        advanceRunClock(deltaMs: number): void;
      };
      internals.dialogBox.visible = false;
      internals.advanceRunClock(RAID_DURATION_MS);
      internals.advanceRunClock(ENRAGE_GRACE_MS);
      // At 0:15 the raid ends in the enraged hunter's fight (`makeLastStand`)...
      expect(lastStand(scene)).toBe('fighting');
      expect(internals.pendingTrainerBattle).not.toBeNull();
      // ...and lost, it is lost to the clock.
      loseLastStand(scene);
      expect(manager.phase).toBe(RunPhase.Wiped);
      expect(internals.scene.start).toHaveBeenCalledWith('extraction', expect.anything());

      startRaid(scene, manager, 'town-square', 2);
      const spawn = { ...internals.currentTile };
      pressRight(scene, controls);
      expect(internals.targetTile).toEqual({ x: spawn.x + 1, y: spawn.y });
    });
  });

  /**
   * Every way a raid can end now routes through the result screen, which is a
   * new hand-off at the exact moment PR #70 found the freeze. Each ending is
   * played out and then followed by a second raid on the same scene instance.
   */
  it.each([
    ['extraction', 'extraction'],
    ['the clock expiring', 'timer'],
    ['losing the last Pokemon in a battle', 'defeat'],
  ] as const)('leaves the next raid playable after %s', (_label, ending) => {
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();
    const started = scene as unknown as { scene: { start: ReturnType<typeof vi.fn> } };

    const first = startRaid(scene, manager, 'floodplain-relay', 1);
    const internals = scene as unknown as {
      currentTile: { x: number; y: number };
      targetTile: { x: number; y: number } | null;
      isWarping: boolean;
      pendingTrainerBattle: unknown;
      tryExtract(): void;
      advanceRunClock(deltaMs: number): void;
      handleRunResolutionComplete(): void;
    };

    if (ending === 'extraction') {
      const exit = first.plan!.extractionPoints.find(
        (point) => point.mapId === 'floodplain-relay' && point.requirement?.kind === 'always',
      )!;
      internals.currentTile = { ...exit.position };
      internals.tryExtract();
      expect(manager.phase).toBe(RunPhase.Escaped);
    } else if (ending === 'timer') {
      // The deployment briefing holds the clock until it is read.
      (scene as unknown as { dialogBox: { visible: boolean } }).dialogBox.visible = false;
      internals.advanceRunClock(RAID_DURATION_MS);
      internals.advanceRunClock(ENRAGE_GRACE_MS);
      // At 0:15 the raid is lost to the clock, in the black, with no fight.
      expect(lastStand(scene)).toBeUndefined();
      expect(manager.phase).toBe(RunPhase.Wiped);
    } else {
      // A defeat resolves inside BattleScene, so the world is left exactly as it
      // was when it handed off - mid battle-transition, and never told the raid
      // ended.
      internals.isWarping = true;
      manager.resolveWipe();
      expect(manager.phase).toBe(RunPhase.Wiped);
    }

    if (ending !== 'defeat') {
      // A finished raid goes to the result screen, not straight back to the hub.
      expect(started.scene.start).toHaveBeenCalledWith('extraction', expect.anything());
    }

    startRaid(scene, manager, 'town-square', 2);
    const spawn = { ...internals.currentTile };
    pressRight(scene, controls);

    expect(internals.targetTile).toEqual({ x: spawn.x + 1, y: spawn.y });

    // And the second raid can still hand a fight to BattleScene. An inherited
    // result-screen flag makes handleRunResolutionComplete() return before that
    // branch, so a trainer walked into would simply never fight.
    started.scene.start.mockClear();
    internals.pendingTrainerBattle = { trainer: { id: 't', name: 'T', party: [] }, isHunter: false };
    internals.handleRunResolutionComplete();

    expect(started.scene.start).toHaveBeenCalledWith('battle', expect.anything());
  });

  /**
   * Playtest 32 #1 (still there in playtest 38): a Pikachu secured at the door
   * and made a Raichu with a Thunder Stone, then the clock ran out. The wipe
   * threw on every frame, the result screen never came and the save was never
   * written, so a reload handed the lost raid back. The run session is given
   * the lobby's own slot exactly as `HubScene.startRun` gives it.
   */
  it('opens the pack on B and writes down that B has been used', () => {
    // Playtest 43: a newcomer never learned B opens the pack, and lost a raid
    // with three Potions in it. The controls bar names it; the save still
    // remembers it has been pressed (`raidProgress.keysLearned`).
    const controls = makeControls();
    controls['66'] = new FakeKey();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();
    startRaid(scene, manager, 'floodplain-relay', 1);
    const internals = scene as unknown as { keysLearned: ReadonlySet<string>; dialogBox: { visible: boolean } };
    expect(internals.keysLearned.has('bag')).toBe(false);

    internals.dialogBox.visible = false;
    controls['66'].justDown = true;
    scene.update(0, 16);
    controls['66'].justDown = false;

    const launch = (scene as unknown as { scene: { launch: ReturnType<typeof vi.fn> } }).scene.launch;
    expect(launch).toHaveBeenCalledWith('bag', expect.anything());
    expect(internals.keysLearned.has('bag')).toBe(true);
    expect(internals.keysLearned.has('party')).toBe(false);
  });

  it('ends a raid lost to the clock when the Pokemon it secured has evolved', () => {
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();
    const partner = new Pokemon(BULBASAUR, 5);
    const party = new PokemonParty([partner, new Pokemon(BULBASAUR, 5)]);
    const deployedSlot = { pokemon: [partner] };
    manager.startRun(
      { party: party.pokemon, items: [{ itemId: 'potion', quantity: 5 }] },
      { mapId: requireInsertion('floodplain-relay').mapId, durationMs: RAID_DURATION_MS },
      deployedSlot,
    );
    const plan = generateRunPlan(1, undefined, 'floodplain-relay', FIRST_CONTRACT);
    const runSession = createActiveRunSession(manager, deployedSlot, {}, [], [], [], plan);
    scene.create({ party, bag: new Bag({ potion: 5 }), runSession });

    partner.gainExperience(experienceForLevel(16, partner.base.growthRate) - partner.experience);
    expect(partner.base.id).toBe('ivysaur');

    const internals = scene as unknown as {
      dialogBox: { visible: boolean };
      advanceRunClock(deltaMs: number): void;
    };
    internals.dialogBox.visible = false;
    internals.advanceRunClock(RAID_DURATION_MS);
    internals.advanceRunClock(ENRAGE_GRACE_MS);

    expect(manager.phase).toBe(RunPhase.Wiped);
    const started = (scene as unknown as { scene: { start: ReturnType<typeof vi.fn> } }).scene
      .start;
    expect(started).toHaveBeenCalledWith('extraction', expect.anything());
  });

  /**
   * The hunt of 11 Nov 2026, finding 1, through the real world and the real
   * save: the partner evolves on the way, the clock runs out, and the raid is
   * lost. The partner has a place of its own beside the container (option B),
   * so it comes home as what it became and the rest of the party does not.
   */
  it('brings the partner home from a raid lost to the clock after it evolved on the way', () => {
    const storage = new MemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    try {
      const stash = new Stash();
      stash.adoptPartner(stash.addPokemon(new Pokemon(CHARMANDER, 15), 'charmander-1'));
      stash.addPokemon(new Pokemon(PIDGEY, 5), 'pidgey-1');
      new SaveManager(storage).save({
        party: new PokemonParty([]),
        mapId: 'pallet-town',
        position: { x: 1, y: 1 },
        bag: new Bag(),
        stash,
      });
      expect(
        new SaveManager(storage).recordRaidInFlight(
          createRaidInFlight('floodplain-relay', [], [], undefined, ['charmander-1', 'pidgey-1']),
        ),
      ).toBe(true);
      const game = new SaveManager(storage).load()!;
      const partner = game.stash.partner()!.pokemon;
      const pidgey = game.stash.listPokemon().find(({ id }) => id === 'pidgey-1')!.pokemon;

      const controls = makeControls();
      const scene = new WorldScene();
      attachSceneStubs(scene, controls);
      const manager = new RunManager();
      const party = new PokemonParty([partner, pidgey]);
      // The container went out empty: only the partner's own place protects anybody.
      const slot = { partner };
      manager.startRun(
        { party: party.pokemon, items: [] },
        { mapId: requireInsertion('floodplain-relay').mapId, durationMs: RAID_DURATION_MS },
        slot,
      );
      const plan = generateRunPlan(1, undefined, 'floodplain-relay', FIRST_CONTRACT);
      const runSession = createActiveRunSession(
        manager, slot, {}, ['charmander-1', 'pidgey-1'], [], [], plan, [], undefined, partner,
      );
      scene.create({ party, bag: new Bag(), runSession });

      partner.gainExperience(experienceForLevel(16, partner.base.growthRate) - partner.experience);
      expect(partner.base.id).toBe('charmeleon');

      const internals = scene as unknown as {
        dialogBox: { visible: boolean };
        advanceRunClock(deltaMs: number): void;
      };
      internals.dialogBox.visible = false;
      internals.advanceRunClock(RAID_DURATION_MS);
      internals.advanceRunClock(ENRAGE_GRACE_MS);

      expect(manager.phase).toBe(RunPhase.Wiped);
      const after = new SaveManager(storage).load()!;
      expect(after.stash.listPokemon().map(({ id }) => id)).toEqual(['charmander-1']);
      expect(after.stash.partnerId()).toBe('charmander-1');
      expect(after.stash.partner()?.pokemon.level).toBe(16);
      const start = (scene as unknown as { scene: { start: ReturnType<typeof vi.fn> } }).scene.start;
      const payload = start.mock.calls.find(([key]) => key === 'extraction')?.[1] as { report: ExtractionReport } | undefined;
      const report = payload!.report;
      expect(report.partner?.name).toBe('Charmeleon');
      expect(report.ledger.pokemon.map(({ name }) => name)).toEqual(['Pidgey']);
      // The result's card stands the partner home and the Pidgey the clock took gone (`lossMoment.ts`).
      expect(lossMoment(report)?.team.map(({ name }) => name)).toEqual(['Charmeleon']);
      expect(lossMoment(report)?.gone?.things.map(({ kind, label }) => [kind, label])).toEqual([['pokemon', 'Pidgey']]);
      // And the save says so, for anyone who looks later (`run/raidLog.ts`).
      const logged = after.raidProgress.raidLog?.at(-1);
      expect(logged?.ending).toBe('clock');
      expect(logged?.lost.pokemon).toEqual([{ id: 'pidgey-1', species: 'pidgey', level: 5 }]);
      expect(logged?.home.pokemon).toEqual([{ id: 'charmander-1', species: 'charmeleon', level: 16 }]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  /**
   * Tilly's first PIDGEY (usability test, 15 Dec 2026; Olly's pick, 22 Dec
   * 2026): THE LOCKER had filled itself with three Potions, the raid was lost
   * after the catch, and the Potions came home. Through the real world and
   * the real save: it is the PIDGEY that does, and it stands on the card
   * beside the partner.
   */
  it('brings a Pokemon caught on the way home from a raid lost to the clock, and not the Potions', () => {
    const storage = new MemoryStorage();
    vi.stubGlobal('window', { localStorage: storage });
    try {
      const stash = new Stash();
      stash.adoptPartner(stash.addPokemon(new Pokemon(CHARMANDER, 6), 'charmander-1'));
      stash.addItem('potion', 3);
      new SaveManager(storage).save({ party: new PokemonParty([]), mapId: 'pallet-town', position: { x: 1, y: 1 }, bag: new Bag(), stash });
      const items = [{ itemId: 'potion', quantity: 3 }] as const;
      expect(new SaveManager(storage).recordRaidInFlight(createRaidInFlight('floodplain-relay', items, items, undefined, ['charmander-1']))).toBe(true);
      const partner = new SaveManager(storage).load()!.stash.partner()!.pokemon;

      const scene = new WorldScene();
      attachSceneStubs(scene, makeControls());
      const manager = new RunManager();
      const party = new PokemonParty([partner]);
      const slot = { partner, items };
      manager.startRun({ party: party.pokemon, items }, { mapId: requireInsertion('floodplain-relay').mapId, durationMs: RAID_DURATION_MS }, slot);
      const plan = generateRunPlan(1, undefined, 'floodplain-relay', FIRST_CONTRACT);
      const runSession = createActiveRunSession(manager, slot, { items }, ['charmander-1'], items, [], plan, [], undefined, partner);
      scene.create({ party, bag: new Bag({ potion: 3, money: 32 }), runSession });
      manager.registerCaughtPokemon(new Pokemon(PIDGEY, 4));

      const internals = scene as unknown as { dialogBox: { visible: boolean }; advanceRunClock(deltaMs: number): void };
      internals.dialogBox.visible = false;
      internals.advanceRunClock(RAID_DURATION_MS);
      internals.advanceRunClock(ENRAGE_GRACE_MS);

      const after = new SaveManager(storage).load()!;
      expect(after.stash.listPokemon().map(({ pokemon }) => [pokemon.base.id, pokemon.level])).toEqual([['charmander', 6], ['pidgey', 4]]);
      const start = (scene as unknown as { scene: { start: ReturnType<typeof vi.fn> } }).scene.start;
      const { report } = start.mock.calls.find(([key]) => key === 'extraction')![1] as { report: ExtractionReport };
      expect(lossMoment(report)?.team.map(({ name }) => name)).toEqual(['Charmander', 'Pidgey']);
      expect(report.secured.items).toEqual([]);
      expect(report.ledger.pokemon).toEqual([]);
      expect(report.ledger.items.map(({ itemId, quantity }) => [itemId, quantity])).toEqual([['potion', 3]]);
      // What else was found still waits where they fell, with nobody beside it now.
      expect(after.raidProgress.lostHaul).toMatchObject({ items: [{ itemId: 'money', quantity: 32 }], pokemon: [] });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  /**
   * Playtest 4, bug 2: a stranger walked to the Ferry Dock, read "OPENS IN 40s",
   * stood on it while the caption turned to EXTRACT OPEN, kept standing, and lost
   * the raid to the clock. Extraction was only asked when a step finished.
   */
  it('takes a player who is standing on an exit when it opens', () => {
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();
    const session = startRaid(scene, manager, 'floodplain-relay', 1);
    const dock = session.plan!.extractionPoints.find((point) => point.label === 'FERRY DOCK')!;
    const opensAtMs = (dock.requirement as { unlockAtMs: number }).unlockAtMs;
    const internals = scene as unknown as {
      currentTile: { x: number; y: number };
      dialogBox: { visible: boolean };
      tryExtract(): boolean;
    };

    // The briefing is read, and the step onto the dock is spent on its locked line.
    internals.dialogBox.visible = false;
    internals.currentTile = { ...dock.position };
    expect(internals.tryExtract()).toBe(true);
    expect(manager.phase).toBe(RunPhase.InRun);
    expect(internals.dialogBox.visible).toBe(true);
    internals.dialogBox.visible = false;

    // Standing still, a frame at a time, until the signal.
    for (let elapsedMs = 0; elapsedMs < opensAtMs - 1_000; elapsedMs += 100) {
      scene.update(0, 100);
    }
    expect(manager.phase).toBe(RunPhase.InRun);
    for (let frame = 0; frame < 20; frame += 1) {
      scene.update(0, 100);
    }
    expect(manager.phase).toBe(RunPhase.Escaped);
  });

  it('does not take a player off an open exit while they are still reading', () => {
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();
    const session = startRaid(scene, manager, 'floodplain-relay', 1);
    const dock = session.plan!.extractionPoints.find((point) => point.label === 'FERRY DOCK')!;
    const internals = scene as unknown as {
      currentTile: { x: number; y: number };
      dialogBox: { visible: boolean };
      advanceRunClock(deltaMs: number): void;
    };

    internals.dialogBox.visible = false;
    internals.currentTile = { ...dock.position };
    internals.advanceRunClock(60_000);
    internals.dialogBox.visible = true;
    scene.update(0, 100);
    expect(manager.phase).toBe(RunPhase.InRun);

    internals.dialogBox.visible = false;
    scene.update(0, 100);
    expect(manager.phase).toBe(RunPhase.Escaped);
  });

  /**
   * Playtest 3, D4: the raid chip already read 4:58 while the first "ARROW KEYS
   * / WASD" box was still typing. A box the raid raises on its own first frame
   * is not billed; the clock starts when the player can first act.
   */
  it('does not charge the opening briefing to the raid clock', () => {
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();
    startRaid(scene, manager, 'floodplain-relay', 1);
    const internals = scene as unknown as {
      dialogBox: { visible: boolean; showMessage(): void };
      advanceRunClock(deltaMs: number): void;
    };

    expect(internals.dialogBox.visible).toBe(true);
    internals.advanceRunClock(2_000);
    expect(manager.snapshot().elapsedMs).toBe(0);

    internals.dialogBox.visible = false;
    internals.advanceRunClock(2_000);
    expect(manager.snapshot().elapsedMs).toBe(2_000);

    // Only that box is free: dialogue the player opens afterwards is billed.
    internals.dialogBox.showMessage();
    internals.advanceRunClock(2_000);
    expect(manager.snapshot().elapsedMs).toBe(4_000);
  });

  it('starts every raid from a clean per-raid state rather than the last one', () => {
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    const manager = new RunManager();

    startRaid(scene, manager, 'floodplain-relay', 1);
    const internals = scene as unknown as {
      facing: string;
      caughtPokemonStash: Pokemon[];
      pendingHubTransition: boolean;
      pendingResultScreen: boolean;
      isWarping: boolean;
      targetTile: unknown;
      stepProgress: number;
      pendingTrainerBattle: unknown;
    };

    Object.assign(internals, {
      facing: 'left',
      caughtPokemonStash: [new Pokemon(BULBASAUR, 5)],
      pendingHubTransition: true,
      pendingResultScreen: true,
      isWarping: true,
      stepProgress: 0.5,
      pendingTrainerBattle: { trainer: {}, introLines: [], isHunter: false },
    });
    manager.resolveEscape();

    startRaid(scene, manager, 'town-square', 2);

    expect(internals.pendingHubTransition).toBe(false);
    // The result screen's own flag has the same lifetime and the same teeth:
    // handleRunResolutionComplete() returns on it, so a raid that inherited it
    // could never hand off to a battle or to the hub again.
    expect(internals.pendingResultScreen).toBe(false);
    expect(internals.isWarping).toBe(false);
    expect(internals.targetTile).toBeNull();
    expect(internals.stepProgress).toBe(0);
    expect(internals.pendingTrainerBattle).toBeUndefined();
    expect(internals.facing).toBe('down');
    expect(internals.caughtPokemonStash).toEqual([]);
  });
});

/**
 * Playtest 3, B1: "A RIVAL HUNTER is on your trail!" fired a second time after
 * one wild Bulbasaur, with the hunter eleven tiles from where it had been.
 *
 * A battle shuts the world down and the world is rebuilt from whatever the
 * battle hands back, so the raid is only as continuous as that payload. The
 * wild-encounter payload had been written out beside the trainer one and was
 * two fields short. These drive the real round trip - the real WorldScene into
 * the real BattleScene and back - for both kinds of fight, and hold the payload
 * to every key of `RaidCarriage` in both directions.
 */
describe('a raid carried through a battle and back', () => {
  interface WorldInternals {
    currentMap: WorldMapDefinition;
    collisionData: readonly (readonly boolean[])[];
    wayFields: Map<string, readonly Int32Array[]>;
    routeFields: Map<string, readonly Int32Array[]>;
    currentTile: { x: number; y: number };
    targetTile: { x: number; y: number } | null;
    stepProgress: number;
    dialogBox: { visible: boolean };
    hunterState: HunterState;
    defeatedTrainerIds: Set<string>;
    collectedLootIds: Set<string>;
    activatedPoiIds: Set<string>;
    pendingTrainerBattle: unknown;
    advanceStep(deltaMs: number): void;
    handleRunResolutionComplete(): void;
  }

  /** A walkable tile outside the tall grass, and the tall grass one step from it. */
  /**
   * A step from bare ground into tall grass with nothing else on either tile.
   *
   * The loot this raid laid is skipped deliberately: `generateLoot` re-seats
   * every piece on its own seed, so the first tall-grass tile on the map is a
   * different thing from raid to raid, and a step that lands on a Cable coil
   * picks it up instead of rolling the encounter this is about. Adding one
   * piece to a map's pool used to be enough to break this test.
   */
  const stepIntoTallGrass = (world: WorldInternals, session: ActiveRunSession) => {
    const { currentMap: map, collisionData } = world;
    const open = (x: number, y: number) => collisionData[y]?.[x] === false;
    const busy = new Set(
      (session.plan?.loot[map.id] ?? []).map(({ position }) => `${position.x},${position.y}`),
    );
    const clear = (x: number, y: number) => open(x, y) && !busy.has(`${x},${y}`);
    for (let y = 0; y < collisionData.length; y += 1) {
      for (let x = 0; x < collisionData[y].length; x += 1) {
        if (!clear(x, y) || isTallGrassInMap(map, { x, y })) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const grass = { x: x + dx, y: y + dy };
          if (clear(grass.x, grass.y) && isTallGrassInMap(map, grass)) {
            return { from: { x, y }, grass };
          }
        }
      }
    }
    throw new Error(`${map.id} has no empty tall grass to walk into`);
  };

  const startsOf = (scene: object) =>
    (scene as unknown as { scene: { start: ReturnType<typeof vi.fn> } }).scene.start;

  const lastStart = <T>(scene: object, key: string): T => {
    const call = startsOf(scene).mock.calls.filter(([started]) => started === key).at(-1);
    expect(call, `nothing started '${key}'`).toBeDefined();
    return call![1] as T;
  };

  it.each(['wild', 'trainer'] as const)(
    'brings the hunter, the beaten trainers and the ground already worked back from a %s fight',
    (kind) => {
      const controls = makeControls();
      const world = new WorldScene();
      attachSceneStubs(world, controls);
      const manager = new RunManager();
      // Seed 1 carries the first contract, whose authored teaching fight makes
      // the first step into tall grass a certain encounter rather than a roll.
      const runSession = startRaid(world, manager, 'floodplain-relay', 1);
      const internals = world as unknown as WorldInternals;
      internals.dialogBox.visible = false;

      const { from, grass } = stepIntoTallGrass(internals, runSession);
      // The hunter has arrived, been beaten, and is standing where it fell.
      const hunter: HunterState = {
        ...createHunterState(),
        spawned: true,
        defeated: true,
        mapId: internals.currentMap.id,
        position: { ...from },
      };
      internals.hunterState = hunter;
      // And one of the pack after the player, six steps off: a fight it is
      // not in lets it come on, never into touching distance.
      const pack = runSession.hunterPacks!.get(internals.currentMap.id)!;
      const chaser = pack.hunters[0];
      const walk = stepDistances(internals.currentMap.collision, grass, undefined, internals.currentMap.links);
      const sixAway = walk.flatMap((row, y) => [...row].flatMap((steps, x) => (steps === 6 ? [{ x, y }] : [])))[0];
      Object.assign(chaser, { mode: 'chase', position: sixAway, next: null, lastSeen: { ...grass } });
      internals.defeatedTrainerIds.add('raider-maya');
      internals.collectedLootIds.add('a-potion-already-taken');
      internals.activatedPoiIds.add('a-landmark-already-worked');

      if (kind === 'wild') {
        // A step into tall grass is a *roll*, not an encounter: the authored
        // teaching fight replaces the first roll that lands rather than the
        // first step taken. Walking in until one does is what a player does and
        // is the only version of this that does not depend on the seed happening
        // to fire on step one - which it stopped doing the day a map grew and
        // moved every draw after its own loot.
        for (let attempt = 0; attempt < 400; attempt += 1) {
          internals.currentTile = { ...from };
          internals.targetTile = { ...grass };
          internals.stepProgress = 0;
          internals.advanceStep(60_000);
          if (startsOf(world).mock.calls.some(([started]) => started === 'battle')) {
            break;
          }
        }
      } else {
        internals.currentTile = { ...grass };
        internals.pendingTrainerBattle = {
          trainer: { id: 'toll', name: 'TOLL', party: [new Pokemon(BULBASAUR, 3)] },
          introLines: [],
          isHunter: false,
        };
        internals.handleRunResolutionComplete();
      }

      // What the compass had searched before the fight, over the map as it was.
      const grid = internals.collisionData;
      const searched = new Map([...internals.wayFields, ...internals.routeFields]);

      // Out: the world packs the whole carriage, whatever kind of fight it is.
      const outbound = lastStart<BattleSceneData>(world, 'battle');
      expect(kind === 'wild' ? outbound.wild : outbound.trainer).toBeDefined();
      for (const key of RAID_CARRIAGE_KEYS) {
        expect(outbound, `the ${kind} payload drops ${key}`).toHaveProperty(key);
      }
      expect(outbound.hunterState).toEqual(hunter);
      expect(outbound.defeatedTrainerIds).toEqual(['raider-maya']);
      expect(outbound.runSession).toBe(runSession);

      // Through: the real battle scene takes it and hands it back.
      const battle = new BattleScene();
      attachSceneStubs(battle as unknown as WorldScene, makeControls());
      // The battle screen draws far more than the world does; none of it is
      // what is under test, so everything it draws on answers with itself.
      Object.assign(battle as object, {
        add: new Proxy({}, { get: () => () => chainable() }),
        tweens: chainable(),
        input: { keyboard: new Proxy({}, { get: () => () => chainable() }) },
        cameras: { main: chainable() },
        textures: chainable(),
      });
      battle.create(outbound);
      (battle as unknown as { completeReturnToWorld(): void }).completeReturnToWorld();
      const inbound = lastStart<RaidCarriage>(battle, 'world');
      for (const key of RAID_CARRIAGE_KEYS) {
        expect(inbound, `the battle hands back no ${key}`).toHaveProperty(key);
      }

      // Back: the same raid, not a new one with the same clock.
      startsOf(world).mockClear();
      world.create(inbound);
      // The hunters ride the run session, so it is the same pack after the fight.
      expect(runSession.hunterPacks!.get(internals.currentMap.id)).toBe(pack);
      expect(chaser.mode).toBe('chase');
      const after = stepDistances(internals.currentMap.collision, grass, undefined, internals.currentMap.links);
      expect(after[chaser.position.y][chaser.position.x]).toBeLessThan(6);
      expect(after[chaser.position.y][chaser.position.x]).toBeGreaterThanOrEqual(4);
      expect(isTouching(chaser.position, internals.currentTile)).toBe(false);
      // The one hunter's state only ever carried a fight it was in.
      expect(internals.hunterState).toEqual(createHunterState());
      expect([...internals.defeatedTrainerIds]).toEqual(['raider-maya']);
      expect([...internals.collectedLootIds]).toEqual(['a-potion-already-taken']);
      expect([...internals.activatedPoiIds]).toEqual(['a-landmark-already-worked']);
      expect(internals.currentTile).toEqual(grass);
      // The arrival is announced once per raid: nothing is said on the way back.
      expect(internals.dialogBox.visible).toBe(false);
      // And the compass is not made to search the whole map again: the world
      // rebuilt after the fight stands on the same grid, and every walk worked
      // out over it before the fight is the one it reads now.
      expect(internals.collisionData).toBe(grid);
      expect(searched.size).toBeGreaterThan(0);
      for (const [target, field] of searched) {
        expect(internals.wayFields.get(target) ?? internals.routeFields.get(target), `the walk to ${target}`).toBe(field);
      }
    },
  );
});

/**
 * Walking is the one thing the world times for itself, and it shares this file's
 * harness: every rule below is about what a frame is allowed to lose.
 */
describe('walking at any frame rate', () => {
  const enterTownSquare = (): {
    scene: WorldScene;
    controls: Record<string, FakeKey>;
    internals: { currentTile: { x: number; y: number }; targetTile: { x: number; y: number } | null };
    game: { loop: { frame: number } };
  } => {
    const controls = makeControls();
    const scene = new WorldScene();
    attachSceneStubs(scene, controls);
    startRaid(scene, new RunManager(), 'town-square', 2);
    return {
      scene,
      controls,
      internals: scene as unknown as {
        currentTile: { x: number; y: number };
        targetTile: { x: number; y: number } | null;
      },
      game: (scene as unknown as { game: { loop: { frame: number } } }).game,
    };
  };

  it('takes the step for a press that is already up again when the frame reads it', () => {
    const { scene, controls, internals } = enterTownSquare();
    const spawn = { ...internals.currentTile };

    controls.right.tap();
    expect(controls.right.isDown).toBe(false);
    scene.update(0, 100);

    expect(internals.targetTile).toEqual({ x: spawn.x + 1, y: spawn.y });
  });

  it('does not keep that press for a later frame to walk on', () => {
    const { scene, controls, internals, game } = enterTownSquare();

    controls.right.tap();
    game.loop.frame += 1;
    scene.update(0, 100);

    expect(internals.targetTile).toBeNull();
  });

  it('charges a held walk the same game time at ten frames a second as at sixty', () => {
    const gameTimeToWalk = (frameMs: number, tiles: number): number => {
      const { scene, controls, internals, game } = enterTownSquare();
      const goal = internals.currentTile.x + tiles;
      controls.right.isDown = true;
      let elapsedMs = 0;
      while (internals.currentTile.x < goal && elapsedMs < 5_000) {
        game.loop.frame += 1;
        scene.update(0, frameMs);
        elapsedMs += frameMs;
      }
      expect(internals.currentTile.x).toBe(goal);
      return elapsedMs;
    };

    // One frame to take the key, then 150ms a tile, landing on the next frame.
    // Before the overflow was carried, two tiles cost 500ms at ten frames a second.
    const atSixty = gameTimeToWalk(1000 / 60, 2);
    expect(atSixty).toBeGreaterThanOrEqual(300);
    expect(atSixty).toBeLessThanOrEqual(300 + 2 * (1000 / 60) + 0.001);
    expect(gameTimeToWalk(100, 2)).toBe(100 + 300);
  });

  /**
   * Playtest 28, F1: a held walk stood still for one frame and then moved two
   * frames' worth, once a tile, and the camera follows the player, so the whole
   * map juddered. No game time was lost, so the test above cannot see it; only
   * the distance moved on each frame shows it. `tools/playtest/walkJudder.mjs`
   * is the same probe in the real game.
   */
  it.each([1000 / 60, 1000 / 144, 1000 / 30])(
    'moves a held walk the same distance on every frame across tiles (%f ms frames)',
    (frameMs) => {
      const { scene, controls, internals, game } = enterTownSquare();
      const player = (scene as unknown as { player: { setPosition: ReturnType<typeof vi.fn> } })
        .player;
      const playerX = (): number => player.setPosition.mock.calls.at(-1)![0] as number;
      const goal = internals.currentTile.x + 3;
      controls.right.isDown = true;
      const xs: number[] = [playerX()];
      while (internals.currentTile.x < goal - 1) {
        game.loop.frame += 1;
        scene.update(0, frameMs);
        xs.push(playerX());
        expect(xs.length).toBeLessThan(1_000);
      }
      // The first frame takes the key and begins the step from rest; every frame
      // after it is walking, two tile boundaries included.
      const moves = xs.slice(2).map((x, index) => x - xs[index + 1]);
      const steady = (16 * frameMs) / STEP_DURATION_MS;
      expect(moves.length).toBeGreaterThan(STEP_DURATION_MS / frameMs);
      for (const move of moves) {
        expect(move).toBeCloseTo(steady, 6);
      }
    },
  );
});

/**
 * A guard (`world/guards.ts`) carried through the real fight and back: the step
 * beside it queues its fight before anything else on that tile, a fight run
 * from leaves it sat where it was and the next step in brings it on again with
 * only its lunge, and a fight won takes it off the map and says what it gave up.
 */
describe('a guard carried through a battle and back', () => {
  interface GuardInternals {
    currentMap: WorldMapDefinition;
    currentTile: { x: number; y: number };
    targetTile: { x: number; y: number } | null;
    stepProgress: number;
    dialogBox: { visible: boolean; showMessages(lines: readonly string[]): void };
    cutscene: { player: { cutscene: { id: string; actions: readonly { kind: string }[] } } } | undefined;
    pendingWildBattle: { speciesId: string; guard?: string } | undefined;
    advanceStep(deltaMs: number): void;
    handleRunResolutionComplete(): void;
    endCutscene(): void;
    guardsHere(): readonly { id: string }[];
  }
  const starts = (scene: object) => (scene as unknown as { scene: { start: ReturnType<typeof vi.fn> } }).scene.start;
  const lastStart = <T>(scene: object, key: string): T =>
    starts(scene).mock.calls.filter(([started]) => started === key).at(-1)![1] as T;

  it('stays when run from, comes on again with only a stamp and its lunge, and is gone once beaten', () => {
    const world = new WorldScene();
    attachSceneStubs(world, makeControls());
    // The vale has boats at its quays, which ask the texture manager for their frame.
    Object.assign(world as object, { textures: chainable() });
    const runSession = startRaid(world, new RunManager(), 'greystone-vale-stepping-stones', 3);
    const internals = world as unknown as GuardInternals;
    const gastly = internals.currentMap.entities.find((entity) => entity.guards?.name === 'Sailors’ Rest')!;
    const { x, y } = gastly.position;
    const stepInto = (from: { x: number; y: number }, to: { x: number; y: number }) => {
      internals.dialogBox.visible = false;
      internals.currentTile = { ...from };
      internals.targetTile = { ...to };
      internals.stepProgress = 0;
      internals.advanceStep(60_000);
    };
    const fight = (outcome: 'active' | 'victory') => {
      internals.endCutscene();
      internals.handleRunResolutionComplete();
      const outbound = lastStart<BattleSceneData>(world, 'battle');
      expect(outbound.wild?.guard).toBe(gastly.id);
      const battle = new BattleScene();
      attachSceneStubs(battle as unknown as WorldScene, makeControls());
      Object.assign(battle as object, {
        add: new Proxy({}, { get: () => () => chainable() }),
        tweens: chainable(),
        input: { keyboard: new Proxy({}, { get: () => () => chainable() }) },
        cameras: { main: chainable() },
        textures: chainable(),
      });
      battle.create(outbound);
      const state = (battle as unknown as { state: { outcome: string } }).state;
      (battle as unknown as { state: object }).state = { ...state, outcome };
      (battle as unknown as { completeReturnToWorld(): void }).completeReturnToWorld();
      starts(world).mockClear();
      world.create(lastStart<RaidCarriage>(battle, 'world'));
    };

    // Two tiles off, then beside it: the step in queues its fight behind the beat.
    stepInto({ x, y: y + 3 }, { x, y: y + 2 });
    expect(internals.pendingWildBattle).toBeUndefined();
    stepInto({ x, y: y + 2 }, { x, y: y + 1 });
    expect(internals.pendingWildBattle).toMatchObject({ speciesId: 'gastly', guard: gastly.id });
    expect(internals.cutscene?.player.cutscene.actions.some((action) => action.kind === 'emote')).toBe(true);

    // Run from: it is still there, and the next step within its reach is only a stamp and the lunge.
    fight('active');
    expect(internals.guardsHere().map((guard) => guard.id)).toContain(gastly.id);
    expect(runSession.pokemonMet ?? []).not.toContain(gastly.id);
    stepInto({ x, y: y + 1 }, { x: x - 1, y: y + 1 });
    expect(internals.pendingWildBattle?.guard).toBe(gastly.id);
    expect(internals.cutscene?.player.cutscene.actions.map((action) => action.kind)).toEqual(['turn', 'stamp', 'lunge']);

    // Beaten: gone for the raid, and the way back says what it gave up.
    // Hurt, with a Potion in the pack: Oak's field-heal hint is raised as the
    // world comes back, and the guard's line waits for it rather than being
    // written over by it.
    const lead = (world as unknown as { party: PokemonParty }).party.pokemon[0];
    lead.currentHp = 1;
    const said = vi.spyOn(DialogBox.prototype, 'showMessages');
    fight('victory');
    expect(runSession.pokemonMet).toContain(gastly.id);
    expect(internals.guardsHere().map((guard) => guard.id)).not.toContain(gastly.id);
    const givenUp = () => said.mock.calls.flat(2).join(' ').includes("The GASTLY's gone! The WATER STONE's right there.");
    if (internals.dialogBox.visible) {
      world.update(0, 16);
      expect(givenUp()).toBe(false);
    }
    internals.dialogBox.visible = false;
    world.update(0, 16);
    expect(givenUp()).toBe(true);

    // The grave's stone taken out of the search is what the extraction banks,
    // under the key that outlasts the map growing; and once banked, the grave
    // pays only its own and its caption names only its guard.
    const scene = world as unknown as {
      cacheReward(poi: { id: string }): readonly { itemId: string }[];
      hoardsTaken(): string[];
      unbankedHoardName(poiId: string): string | undefined;
      guardHoardsBanked: ReadonlySet<string>;
    };
    const grave = internals.currentMap.pois.find((poi) => poi.id === gastly.guards!.poiId)!;
    // Counted a unit at a time, as the search counts them (`searchPieces`).
    const pieces = searchPieces(scene.cacheReward(grave) as WorldPoi['reward']).map(({ itemId }) => itemId);
    expect(pieces).toContain('water-stone');
    expect(scene.hoardsTaken()).toEqual([]);
    runSession.cachesSearched = { [grave.id]: { searchedMs: 60_000, taken: [pieces.indexOf('water-stone')] } };
    expect(scene.hoardsTaken()).toEqual(['greystone-vale/sailors-rest']);
    expect(scene.unbankedHoardName(grave.id)).toBe('Water Stone');
    scene.guardHoardsBanked = new Set(['greystone-vale/sailors-rest']);
    expect(scene.cacheReward(grave).map(({ itemId }) => itemId)).not.toContain('water-stone');
    expect(scene.unbankedHoardName(grave.id)).toBeUndefined();
    expect(scene.hoardsTaken()).toEqual([]);
  });
});

/**
 * A standing Pokemon that fights, carried through the real fight and back (the
 * captain, 16 Dec 2026: the Sleeper, B3F's Onix, vanished when he ran from it).
 * Run from, it is still there, stood where it was fought and following the
 * player (`world/fledPursuit.ts`), and OK at it meets it again; beaten, it is
 * gone for the raid.
 */
describe('a standing Pokemon carried through a battle and back', () => {
  interface StandingInternals {
    currentMap: WorldMapDefinition;
    currentTile: { x: number; y: number };
    dialogBox: { visible: boolean };
    idleFigures: readonly { id: string; position: { x: number; y: number }; pursuit?: { phase: string } }[];
    pendingWildBattle: { speciesId: string; standing?: string } | undefined;
    meetPokemon(entity: WorldEntity, species: string, level: number): void;
    handleRunResolutionComplete(): void;
    endCutscene(): void;
    wasMet(entity: WorldEntity): boolean;
  }
  const starts = (scene: object) => (scene as unknown as { scene: { start: ReturnType<typeof vi.fn> } }).scene.start;
  const lastStart = <T>(scene: object, key: string): T =>
    starts(scene).mock.calls.filter(([started]) => started === key).at(-1)![1] as T;

  it('stays and follows when run from, fights again when met, and is gone once beaten', () => {
    const world = new WorldScene();
    attachSceneStubs(world, makeControls());
    Object.assign(world as object, { textures: chainable() });
    const runSession = startRaid(world, new RunManager(), 'greystone-vale-stepping-stones', 3);
    const internals = world as unknown as StandingInternals;
    const sleeper = internals.currentMap.entities.find(
      (entity) => entity.pokemon === 'onix' && entity.wildLevel === 12 && !entity.guards,
    )!;
    expect(sleeper).toBeDefined();
    const fight = (outcome: 'active' | 'victory') => {
      internals.currentTile = { x: sleeper.position.x - 1, y: sleeper.position.y };
      internals.meetPokemon(sleeper, 'onix', 12);
      internals.dialogBox.visible = false;
      internals.endCutscene();
      internals.handleRunResolutionComplete();
      const outbound = lastStart<BattleSceneData>(world, 'battle');
      expect(outbound.wild?.standing).toBe(sleeper.id);
      const battle = new BattleScene();
      attachSceneStubs(battle as unknown as WorldScene, makeControls());
      Object.assign(battle as object, {
        add: new Proxy({}, { get: () => () => chainable() }),
        tweens: chainable(),
        input: { keyboard: new Proxy({}, { get: () => () => chainable() }) },
        cameras: { main: chainable() },
        textures: chainable(),
      });
      battle.create(outbound);
      const state = (battle as unknown as { state: { outcome: string } }).state;
      (battle as unknown as { state: object }).state = { ...state, outcome };
      (battle as unknown as { completeReturnToWorld(): void }).completeReturnToWorld();
      starts(world).mockClear();
      world.create(lastStart<RaidCarriage>(battle, 'world'));
    };

    fight('active');
    expect(runSession.pokemonMet ?? []).not.toContain(sleeper.id);
    expect(internals.wasMet(sleeper)).toBe(false);
    expect(internals.idleFigures.find((figure) => figure.id === sleeper.id)?.pursuit?.phase).toBe('chase');

    // Run from twice is two fights; beaten, it stands nowhere.
    fight('active');
    expect(internals.idleFigures.filter((figure) => figure.id === sleeper.id)).toHaveLength(1);
    fight('victory');
    expect(runSession.pokemonMet).toContain(sleeper.id);
    expect(internals.wasMet(sleeper)).toBe(true);
    expect(internals.idleFigures.some((figure) => figure.id === sleeper.id)).toBe(false);
  });
});
