import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { KeyPresses } from '../input/KeyPresses';
import { Bag } from '../items';
import { hunterTeamLeft, type HunterTeams } from '../run/hunterTeams';
import { RunPhase } from '../run/RunManager';
import { getWorldMap } from '../worldMap';
import { DEFAULT_HUNTER_TUNING, HUNTER_SEARCH_MS, beginHunterDisengage, type HunterState } from '../world/hunter';
import { liftChaseOf } from '../world/liftChase';
import { HUNTER_ALERT_MS, HUNTER_COME_FOR_MS, HUNTER_IN_SIGHT_SET_OFF_MS, HunterPack, createHunterPack, isTouching, type PackHunter } from '../world/hunterPack';
import { FIRST_RAID_CHASE_MS, LIFT_CHASE_HEAD_START_MS, LIFT_CHASE_STEPS, LIFT_CHASE_WAITS_MS } from '../world/firstCatch';
import { hunterRival } from '../world/hunters';
import type { GridPosition } from '../movement/gridMovement';
import { Pokemon, PokemonParty } from '../pokemon';
import { CHARMANDER } from '../pokemon/species';
import { WorldScene } from './WorldScene';

function stub() {
  const self: Record<string, unknown> = {};
  for (const method of ['clear', 'fillStyle', 'fillRect', 'setDepth', 'setVisible', 'setPosition', 'setFrame', 'destroy']) {
    self[method] = vi.fn(() => self);
  }
  return self;
}

/**
 * The real scene's catch and fight settlement with a pack on the run session,
 * on the real Floodplain: a hunter of the pack standing beside the player in
 * open ground.
 */
function packBeside(mode: PackHunter['mode'], rival: Parameters<typeof createHunterPack>[1][number] = 'lorelei') {
  const map = getWorldMap('floodplain-relay');
  const walkable = (tile: GridPosition): boolean => map.collision[tile.y]?.[tile.x] === false;
  const open = (tile: GridPosition): boolean =>
    [-1, 0, 1].every((dy) => [-1, 0, 1, 2].every((dx) => walkable({ x: tile.x + dx, y: tile.y + dy })));
  const player = map.collision.flatMap((row, y) => row.map((_b, x) => ({ x, y }))).find(open)!;
  const beside = { x: player.x + 1, y: player.y };
  const ground = {
    id: 'outdoors',
    name: 'THE OUTDOORS',
    rects: [{ x: 0, y: 0, width: map.width, height: map.height }],
    post: beside,
    route: [beside],
  };
  const hunters = createHunterPack([ground], [rival]);
  Object.assign(hunters[0], { mode, position: beside, lastSeen: player, facing: 'left' });
  const pack = new HunterPack(hunters);
  const dialogBox = { visible: false, showMessages: vi.fn(), showMessage: vi.fn(), setY: vi.fn() };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    keyPresses: new KeyPresses(() => 0),
    currentMap: map,
    collisionData: map.collision,
    bounds: { width: map.width, height: map.height, links: map.links },
    currentTile: player,
    targetTile: null,
    facing: 'right',
    player: { stop: vi.fn(), setFrame: vi.fn(), setPosition: vi.fn(), setDepth: vi.fn() },
    hunterState: { spawned: false, defeated: false },
    npcSprites: new Map([[hunters[0].id, stub()]]),
    npcAppearances: new Map(),
    idleFigures: [],
    caughtLegends: [],
    mapObjects: [],
    trainerEncounters: [],
    defeatedTrainerIds: new Set<string>(),
    activatedPoiIds: new Set<string>(),
    completedContracts: [],
    packMarks: new Map(),
    packSearchMarks: new Map(),
    packLost: null,
    packShouter: null,
    hunterArrived: null,
    time: { now: 10_000 },
    bag: new Bag(),
    dialogBox,
    dialogRaised: false,
    scale: { width: 320, height: 240 },
    cameras: { main: { worldView: { left: 0, top: 0 }, fadeIn: vi.fn(), fadeOut: vi.fn() } },
    add: { graphics: vi.fn(() => stub()) },
    party: new PokemonParty([new Pokemon(CHARMANDER, 5)]),
    runSession: {
      manager: { phase: RunPhase.InRun, isEnraged: false, snapshot: () => ({ elapsedMs: 60_000 }) },
      plan: undefined,
      hunterPacks: new Map([[map.id, pack]]),
    },
  });
  return {
    scene: scene as unknown as {
      isBlocked(tile: GridPosition): boolean;
      tryStartHunterBattle(): boolean;
      tryWalkIntoHunter(facing: string): boolean;
      tryPushThrough(facing: string): boolean;
      settlePackAfterFight(fromBattle: boolean): void;
      onPackEvent(event: { kind: string; hunter: PackHunter }): void;
      sendHunterForPlayer(): boolean;
      liftIsHeard(itemId: string): void;
      advanceHunterPack(clockMs: number, elapsedMs: number): void;
      packShouter: PackHunter | null;
      currentTile: GridPosition;
      runSession: { manager: { isEnraged: boolean }; plan: unknown; stagedChaseCome?: boolean; stepsTaken?: number; liftHeard?: boolean; liftChaseCome?: boolean; missionRideCalled?: boolean; firstCatch?: unknown };
      party: PokemonParty;
      callTheMissionRide(found: boolean): string | null;
      huntersOnTheMap(): GridPosition[];
      hunterRival(): { name: string };
      time: { now: number };
      hunterState: HunterState;
      cutscene: unknown;
      pendingTrainerBattle: { trainer: { name: string; party: readonly Pokemon[] }; isHunter: boolean; introLines: readonly string[] } | undefined;
      rivalAceShown: boolean;
    },
    pack,
    hunter: hunters[0],
    player,
  };
}

describe('a hunter coming for the player', () => {
  /** The Floodplain's front door, with ground all round to come from. */
  const THE_LANDING = { x: 13, y: 9 };

  it('brings the keeper from out of sight and says who, with nobody else to wait for', () => {
    const { scene, pack, hunter } = packBeside('waiting');
    const player = THE_LANDING;
    scene.currentTile = player;
    expect(scene.sendHunterForPlayer()).toBe(true);
    expect(pack.cameOut).toBe(true);
    expect(hunter.mode).toBe('alerted');
    expect(Math.hypot(hunter.position.x - player.x, hunter.position.y - player.y)).toBeGreaterThanOrEqual(12);
    expect(scene.packShouter).toBe(hunter);
  });

  it('stages the first chase at its time, once, and not before the player has set off', () => {
    const { scene, hunter } = packBeside('waiting');
    scene.currentTile = THE_LANDING;
    scene.runSession.plan = { stagedChase: true, hunter: { spawnDelayMs: 40_000 }, insertion: { mapId: 'floodplain-relay', position: { x: 1, y: 1 } } };
    scene.advanceHunterPack(0, 39_999);
    expect(hunter.mode).toBe('waiting');
    scene.runSession.stepsTaken = 0;
    scene.advanceHunterPack(0, 40_000);
    expect(hunter.mode).toBe('waiting');
    scene.runSession.stepsTaken = 20;
    scene.advanceHunterPack(0, 40_000);
    expect(hunter.mode).toBe('alerted');
    expect(scene.runSession.stagedChaseCome).toBe(true);
    Object.assign(hunter, { mode: 'patrol' });
    scene.advanceHunterPack(0, 41_000);
    expect(hunter.mode).toBe('patrol');
  });
});

/**
 * Lifting a guided mission's thing is heard (first-session critic, round 1,
 * 7 Dec 2026): the ride is called and a hunter comes, once the lines about
 * the find are read. A new save's first raid has nobody on the map before it.
 */
describe('a mission\'s thing lifted', () => {
  const THE_LANDING = { x: 13, y: 9 };
  const outFor = (stagedChase: boolean) => ({
    stagedChase,
    hunter: { spawnDelayMs: 40_000 },
    insertion: { mapId: 'floodplain-relay', position: { x: 1, y: 1 } },
    loot: {},
    guidedMission: { errandId: 'medicine-bag', itemId: 'medicine-bag', held: true },
  });
  const ready = (stagedChase: boolean) => {
    const raid = packBeside('waiting');
    raid.scene.currentTile = THE_LANDING;
    raid.scene.runSession.plan = outFor(stagedChase);
    raid.scene.runSession.stepsTaken = 40;
    Object.assign(raid.scene as object, {
      activatedPoiIds: new Set<string>(),
      exitsOpened: [],
      refreshExtractionMarkers: vi.fn(),
      nearestExitCue: () => ({ label: 'Westward Road', heading: 'WEST', position: { x: 2, y: 9 } }),
      // A screen fifteen tiles by ten round the landing, as 1280x720 shows the raid.
      cameras: { main: { worldView: SCREEN, fadeIn: vi.fn(), fadeOut: vi.fn() } },
    });
    return raid;
  };
  const SCREEN = { left: 6 * 16, top: 4 * 16, right: 21 * 16, bottom: 14 * 16 };
  /** A frame with nothing left to read, and then their first steps with the thing in hand. */
  const setsOff = (scene: ReturnType<typeof ready>['scene'], elapsedMs: number): void => {
    scene.advanceHunterPack(0, elapsedMs);
    scene.runSession.stepsTaken = (scene.runSession.stepsTaken ?? 0) + LIFT_CHASE_STEPS;
    scene.advanceHunterPack(0, elapsedMs);
  };

  it('keeps a new save\'s first raid empty of hunters while the player gets on with it', () => {
    const { scene, hunter, pack } = ready(true);
    scene.advanceHunterPack(0, FIRST_RAID_CHASE_MS - 1);
    expect(hunter.mode).toBe('waiting');
    // The Pidgey's fight over at 30 seconds: forty more from there.
    scene.runSession.firstCatch = { tried: [], caughtBefore: 0, answered: true, caught: true, caughtAtStep: 30, settledAtMs: 30_000 };
    scene.advanceHunterPack(0, 69_000);
    expect(hunter.mode).toBe('waiting');
    expect(pack.cameOut).toBe(false);
  });

  it('chases a player who never gets to the lift anyway, set off or not, and once (the distracted player, 10 Dec 2026)', () => {
    const { scene, hunter, pack } = ready(true);
    scene.runSession.stepsTaken = 0;
    const dialogBox = (scene as unknown as { dialogBox: { visible: boolean } }).dialogBox;
    dialogBox.visible = true;
    scene.advanceHunterPack(0, FIRST_RAID_CHASE_MS);
    expect(hunter.mode).toBe('waiting');
    dialogBox.visible = false;
    scene.advanceHunterPack(0, FIRST_RAID_CHASE_MS + 100);
    expect(pack.cameOut).toBe(true);
    expect(hunter.mode).toBe('alerted');
    expect(scene.runSession.stagedChaseCome).toBe(true);
  });

  it('sends a hunter for the player a few steps after the find and the ride\'s call are read, and counts it the first raid\'s one chase', () => {
    const { scene, hunter, pack } = ready(true);
    const dialogBox = (scene as unknown as { dialogBox: { visible: boolean } }).dialogBox;
    expect(scene.callTheMissionRide(true)).toMatch(/WESTWARD ROAD/);
    expect(scene.runSession.liftHeard).toBe(true);
    dialogBox.visible = true;
    scene.advanceHunterPack(0, 90_000);
    expect(hunter.mode).not.toBe('alerted');
    dialogBox.visible = false;
    scene.advanceHunterPack(0, 90_100);
    expect(hunter.mode).not.toBe('alerted');
    setsOff(scene, 90_200);
    expect(hunter.mode).toBe('alerted');
    // On the screen, a tile in from its edges and below the clock's row (round 4
    // of the first-session critic; which side of the player is `comeFor`'s own test).
    expect(hunter.position.x).toBeGreaterThan(SCREEN.left / 16);
    expect(hunter.position.x).toBeLessThan(SCREEN.right / 16 - 1);
    expect(hunter.position.y).toBeGreaterThan(SCREEN.top / 16 + 1);
    expect(hunter.position.y).toBeLessThan(SCREEN.bottom / 16 - 1);
    // Its "!" is held till the player's first step, the head start at most, so going straight for the ride gets away.
    expect(hunter.holdsTillYouMove).toBe(true);
    expect(hunter.timerMs).toBe(HUNTER_ALERT_MS + LIFT_CHASE_HEAD_START_MS);
    // The head start is stood, not taken off how long it knows where they are.
    expect(hunter.comingUntilMs! - (pack as unknown as { clockMs: number }).clockMs).toBe(LIFT_CHASE_HEAD_START_MS + HUNTER_COME_FOR_MS);
    expect(scene.runSession.liftChaseCome).toBe(true);
    expect(scene.runSession.stagedChaseCome).toBe(true);
  });

  it('holds the lift\'s hunter where it came on to the screen until the player sets off', () => {
    const { scene, hunter } = ready(false);
    scene.callTheMissionRide(true);
    setsOff(scene, 20_000);
    const cameTo = { ...hunter.position };
    scene.advanceHunterPack(2_000, 22_000);
    expect(hunter.mode).toBe('alerted');
    expect(hunter.position).toEqual(cameTo);
    Object.assign(scene as object, { targetTile: { x: THE_LANDING.x - 1, y: THE_LANDING.y } });
    scene.advanceHunterPack(16, 22_016);
    // They see it start: a moment on its "!" after their first step, then the run.
    expect(hunter.holdsTillYouMove).toBe(false);
    expect(hunter.mode).toBe('alerted');
    expect(hunter.position).toEqual(cameTo);
    scene.advanceHunterPack(HUNTER_IN_SIGHT_SET_OFF_MS, 22_016 + HUNTER_IN_SIGHT_SET_OFF_MS);
    expect(hunter.mode).toBe('chase');
  });

  it('waits while the search the thing was taken from is still open', () => {
    const { scene, hunter } = ready(false);
    scene.callTheMissionRide(true);
    Object.assign(scene as object, { search: { kind: 'cache' } });
    scene.advanceHunterPack(0, 20_000);
    expect(hunter.mode).toBe('waiting');
    Object.assign(scene as object, { search: null });
    setsOff(scene, 20_100);
    expect(hunter.mode).toBe('alerted');
  });

  // The first-session critic, round 3, 9 Dec 2026: MEOWTH'S HOARD shut for
  // the key's box and Oak's, and opened again on its furniture once they were
  // read. LORELEI was sent in the frame between, stood her "!" and head start
  // out while a cushion was chosen, and was a tile off as the hoard shut.
  it('waits while the search the thing came out of is about to open again on what is left, and goes as it is shut', () => {
    const { scene, hunter } = ready(false);
    const hoard = { id: 'greystone-vale/hoard', position: { ...THE_LANDING } };
    Object.assign(scene as object, {
      search: null,
      searchShutAt: null,
      isLootAvailable: () => true,
      pileHere: () => [],
      poisHere: () => [hoard],
      activatedPoiIds: new Set([hoard.id]),
      piecesLeftIn: () => 2,
    });
    scene.callTheMissionRide(true);
    scene.advanceHunterPack(0, 20_000);
    expect(hunter.mode).toBe('waiting');
    // Shut by a step away, or by taking the last of it, and the hunter is sent.
    (scene as unknown as { searchShutAt: GridPosition }).searchShutAt = { ...THE_LANDING };
    setsOff(scene, 20_100);
    expect(hunter.mode).toBe('alerted');
  });

  it('goes once the search under the player has nothing left to open on', () => {
    const { scene, hunter } = ready(false);
    const hoard = { id: 'greystone-vale/hoard', position: { ...THE_LANDING } };
    Object.assign(scene as object, {
      search: null,
      searchShutAt: null,
      isLootAvailable: () => true,
      pileHere: () => [],
      poisHere: () => [hoard],
      activatedPoiIds: new Set([hoard.id]),
      piecesLeftIn: () => 0,
      lostPokemonWaitBy: () => false,
    });
    scene.callTheMissionRide(true);
    setsOff(scene, 20_000);
    expect(hunter.mode).toBe('alerted');
  });

  it('is heard on the second mission too, which has no staged chase', () => {
    const { scene, hunter } = ready(false);
    scene.callTheMissionRide(true);
    setsOff(scene, 20_000);
    expect(hunter.mode).toBe('alerted');
    expect(scene.runSession.liftChaseCome).toBe(true);
  });

  // Missions 3 on had no ride waiting, so nobody was ever told: one hunter's
  // fight in 310 raids that followed the compass (985 raids, 22 Dec 2026).
  it('is heard on a mission with no ride waiting for it, and is that mission\'s own chase', () => {
    const { scene, hunter } = ready(false);
    Object.assign(scene.runSession, { plan: { ...(scene.runSession.plan as object), guidedMission: { errandId: 'tackle-box', itemId: 'tackle-box' } } });
    scene.liftIsHeard('good-rod');
    expect(scene.runSession.liftHeard).toBeFalsy();
    scene.liftIsHeard('tackle-box');
    expect(scene.runSession.liftHeard).toBe(true);
    setsOff(scene, 20_000);
    expect(hunter.mode).toBe('alerted');
    expect(hunter.setsOffMs).toBe(liftChaseOf('tackle-box').setsOffMs);
  });

  it('counts a player\'s steps from the door when the thing was under a roof', () => {
    const { scene, hunter } = ready(false);
    scene.callTheMissionRide(true);
    const under = { place: 'house' };
    Object.assign(scene as object, { ridePlace: () => under.place });
    setsOff(scene, 20_000);
    setsOff(scene, 21_000);
    expect(hunter.mode).toBe('waiting');
    under.place = 'outdoors';
    scene.advanceHunterPack(0, 21_100);
    expect(hunter.mode).toBe('waiting');
    setsOff(scene, 21_200);
    expect(hunter.mode).toBe('alerted');
  });

  it('comes in the end for a player who stands where they lifted it', () => {
    const { scene, hunter } = ready(false);
    scene.callTheMissionRide(true);
    scene.advanceHunterPack(0, 20_000);
    scene.advanceHunterPack(0, 20_000 + LIFT_CHASE_WAITS_MS - 1);
    expect(hunter.mode).toBe('waiting');
    scene.advanceHunterPack(0, 20_000 + LIFT_CHASE_WAITS_MS);
    expect(hunter.mode).toBe('alerted');
  });

  it('sends nobody when the ride is called in at the minute without the thing', () => {
    const { scene, hunter } = ready(false);
    scene.callTheMissionRide(false);
    expect(scene.runSession.liftHeard).toBe(false);
    setsOff(scene, 20_000);
    expect(hunter.mode).toBe('waiting');
  });
});

describe('the pack in the scene', () => {
  it('names as on the map only a hunter that has come out, never one still waiting at its post', () => {
    // Test mode's readout said a waiting hunter was on screen beside every
    // landing on the vale, where nothing is drawn (break-it test, 23 Nov 2026).
    expect(packBeside('waiting').scene.huntersOnTheMap()).toEqual([]);
    const { scene, hunter } = packBeside('patrol');
    expect(scene.huntersOnTheMap()).toEqual([hunter.position]);
  });

  it('stands solid where its hunters stand', () => {
    const { scene, hunter } = packBeside('patrol');
    expect(scene.isBlocked(hunter.position)).toBe(true);
  });

  it('catches a player at rest beside a hunter that is after them, with that hunter\'s rival and lines', () => {
    const { scene, pack, hunter } = packBeside('chase');
    expect(scene.tryStartHunterBattle()).toBe(true);
    expect(scene.pendingTrainerBattle?.trainer.name).toBe(hunterRival('lorelei').name);
    expect(scene.pendingTrainerBattle?.introLines).toEqual(hunterRival('lorelei').caught);
    expect(scene.cutscene).toBeDefined();
    expect(pack.engagedId).toBe(hunter.id);
  });

  /**
   * What BLUE says comes at 0:00 was misread by all five players of
   * the first-hour usability test (12 Dec 2026): the catch that says it puts
   * the starter's face by the clock for the rest of the raid, and no other does.
   */
  it('puts BLUE\'s starter by the clock on the catch that names it, and no other hunter\'s', () => {
    const plan = { hunter: { ...DEFAULT_HUNTER_TUNING, rivalStarter: 'charmander' }, insertion: { mapId: 'floodplain-relay', position: { x: 1, y: 1 } } };
    const blue = packBeside('chase', 'blue');
    blue.scene.runSession.plan = plan;
    expect(blue.scene.rivalAceShown).toBeFalsy();
    expect(blue.scene.tryStartHunterBattle()).toBe(true);
    expect(blue.scene.pendingTrainerBattle?.introLines[1]).toContain('CHARMANDER');
    expect(blue.scene.rivalAceShown).toBe(true);
    // And its face flies off him to the clock as his line closes (usability re-test, 15 Dec 2026).
    const beat = (scene: typeof blue.scene) =>
      (scene as unknown as { cutscene?: { player: { cutscene: { actions: readonly { kind: string }[] } } } }).cutscene?.player.cutscene.actions.map((action) => action.kind);
    expect(beat(blue.scene)?.at(-1)).toBe('fly');

    const lorelei = packBeside('chase');
    lorelei.scene.runSession.plan = plan;
    expect(lorelei.scene.tryStartHunterBattle()).toBe(true);
    expect(lorelei.scene.rivalAceShown).toBeFalsy();
    expect(beat(lorelei.scene)).not.toContain('fly');
  });

  it('brings its best team and its late lines past 0:00, but never on a new save\'s first raid (the distracted player, 10 Dec 2026)', () => {
    const late = packBeside('chase');
    late.scene.runSession.manager.isEnraged = true;
    late.scene.party = new PokemonParty([new Pokemon(CHARMANDER, 5), new Pokemon(CHARMANDER, 4)]);
    expect(late.scene.tryStartHunterBattle()).toBe(true);
    expect(late.scene.pendingTrainerBattle?.introLines).toEqual(hunterRival('lorelei').lateCaught);
    expect(late.scene.pendingTrainerBattle?.trainer.party).toHaveLength(2);

    const first = packBeside('chase');
    first.scene.runSession.manager.isEnraged = true;
    first.scene.runSession.plan = { stagedChase: true, hunter: { ...DEFAULT_HUNTER_TUNING, spawnDelayMs: 40_000 }, insertion: { mapId: 'floodplain-relay', position: { x: 1, y: 1 } } };
    first.scene.party = new PokemonParty([new Pokemon(CHARMANDER, 5), new Pokemon(CHARMANDER, 4)]);
    expect(first.scene.tryStartHunterBattle()).toBe(true);
    // Out of time is said, a best team is not.
    expect(first.scene.pendingTrainerBattle?.introLines).toEqual([hunterRival('lorelei').lateCaught[1]]);
    // One Pokemon, at the level the chase brings before 0:00, against the strongest.
    expect(first.scene.pendingTrainerBattle?.trainer.party).toHaveLength(1);
    expect(first.scene.pendingTrainerBattle?.trainer.party[0].level).toBeLessThan(late.scene.pendingTrainerBattle!.trainer.party[0].level);
  });

  /**
   * "Stay past 0:00 and meet SQUIRTLE!", its face by the clock for two minutes,
   * and at 0:00 the same EEVEE, level 2, and the same words said again though
   * it was past 0:00 (two new players, 22 Dec 2026).
   */
  it("brings the starter BLUE promised at 0:00 on a new save's first raid too, alone, on the easy rung, and does not promise it again", () => {
    const plan = { stagedChase: true, hunter: { ...DEFAULT_HUNTER_TUNING, rivalId: 'blue' as const, rivalStarter: 'squirtle', spawnDelayMs: 40_000 }, insertion: { mapId: 'floodplain-relay', position: { x: 1, y: 1 } } };
    const met = packBeside('chase', 'blue');
    met.scene.runSession.plan = plan;
    met.scene.party = new PokemonParty([new Pokemon(CHARMANDER, 5), new Pokemon(CHARMANDER, 4)]);
    expect(met.scene.tryStartHunterBattle()).toBe(true);
    expect(met.scene.pendingTrainerBattle?.introLines[1]).toContain('SQUIRTLE');
    const eevee = met.scene.pendingTrainerBattle!.trainer.party[0];
    expect(eevee.base.id).toBe('eevee');

    // Got away from, and met again once the clock has run out: not the EEVEE again.
    const late = packBeside('chase', 'blue');
    late.scene.runSession.plan = plan;
    late.scene.party = met.scene.party;
    const session = late.scene.runSession as { hunterTeams?: HunterTeams };
    session.hunterTeams = hunterTeamLeft((met.scene.runSession as { hunterTeams?: HunterTeams }).hunterTeams, [eevee]);
    late.scene.runSession.manager.isEnraged = true;
    expect(late.scene.tryStartHunterBattle()).toBe(true);
    const fight = late.scene.pendingTrainerBattle!;
    expect(fight.trainer.party.map((each) => [each.base.id, each.level])).toEqual([['squirtle', eevee.level]]);
    expect(fight.introLines).toEqual([hunterRival('blue').lateCaught[1]]);
  });

  /**
   * GIOVANNI's MEOWTH was level 13, beat their CHARMANDER, and caught them again
   * a minute later at level 6 and unhurt, with one Pokemon fewer and the same
   * two lines, because all that still stood was a level 2 PIDGEY (a veteran, 22
   * Dec 2026).
   */
  it('brings the same team back after the player got away, still hurt, with another line', () => {
    const { scene, pack, hunter } = packBeside('chase');
    const [strong, weak] = [new Pokemon(CHARMANDER, 12), new Pokemon(CHARMANDER, 2)];
    scene.party = new PokemonParty([strong, weak]);
    expect(scene.tryStartHunterBattle()).toBe(true);
    const first = scene.pendingTrainerBattle!;
    expect(first.introLines).toEqual(hunterRival('lorelei').caught);
    expect(first.trainer.party).toHaveLength(2);

    // The fight: her lead hurt, the player's beaten, and FLEE (`BattleScene.leaveTheHunterHurt`).
    first.trainer.party[0].currentHp = 5;
    strong.currentHp = 0;
    const session = scene.runSession as { hunterTeams?: HunterTeams };
    session.hunterTeams = hunterTeamLeft(session.hunterTeams, first.trainer.party);
    scene.hunterState = beginHunterDisengage(scene.hunterState);
    scene.cutscene = undefined;
    scene.settlePackAfterFight(true);

    Object.assign(hunter, { mode: 'chase', position: { x: scene.currentTile.x + 1, y: scene.currentTile.y }, timerMs: 0, next: null });
    expect(pack.engagedId).toBeNull();
    expect(scene.tryStartHunterBattle()).toBe(true);
    const second = scene.pendingTrainerBattle!;
    expect(second.trainer.party.map((pokemon) => pokemon.level)).toEqual(first.trainer.party.map((pokemon) => pokemon.level));
    expect(second.trainer.party[0].currentHp).toBe(5);
    expect(second.introLines).toEqual(hunterRival('lorelei').caughtAgain);
  });

  it('brings a new team, and says nothing of a last time, once beaten', () => {
    const { scene, hunter } = packBeside('chase', 'blue');
    expect(scene.tryStartHunterBattle()).toBe(true);
    const session = scene.runSession as { hunterTeams?: HunterTeams };
    session.hunterTeams = hunterTeamLeft(session.hunterTeams, scene.pendingTrainerBattle!.trainer.party);
    scene.hunterState = { ...scene.hunterState, defeated: true };
    scene.cutscene = undefined;
    scene.settlePackAfterFight(false);
    expect(hunter.mode).toBe('beaten');
    expect(session.hunterTeams?.blue).toBeUndefined();
  });

  it('lets a hunter that has not seen the player stand beside them, until it does', () => {
    const { scene } = packBeside('patrol');
    expect(scene.tryStartHunterBattle()).toBe(false);
  });

  it('takes whoever walks into any of its hunters, whatever it is doing', () => {
    for (const mode of ['patrol', 'return', 'stunned'] as const) {
      const { scene, pack, hunter } = packBeside(mode);
      expect(scene.tryWalkIntoHunter('right')).toBe(true);
      expect(scene.pendingTrainerBattle?.isHunter).toBe(true);
      expect(pack.engagedId).toBe(hunter.id);
    }
  });

  it('takes whoever pushes through a door into one of its hunters standing just the other side', () => {
    // A pack hunter parked on the landing outside Ember Isle's lava tube shut
    // the player in the tube: the door refused, and nothing else led out (the
    // later-missions hunt, 7 Dec 2026).
    const { scene, pack, hunter } = packBeside('patrol');
    const door = getWorldMap('floodplain-relay').warps.find((warp) => warp.activation === 'push')!;
    scene.currentTile = door.source;
    hunter.position = door.destination;
    expect(scene.tryPushThrough(door.toward!)).toBe(true);
    expect(scene.pendingTrainerBattle?.isHunter).toBe(true);
    expect(pack.engagedId).toBe(hunter.id);
  });

  it('knows which hunter lost you when one gives up, for a moment, while no other is after you', () => {
    const { scene, hunter } = packBeside('chase');
    hunter.mode = 'return';
    scene.onPackEvent({ kind: 'gave-up', hunter });
    // Oak's wireless has no shout for it (the green "?" on the map is the sign): the scene still names who.
    expect(scene.hunterRival().name).toBe(hunterRival('lorelei').name);
    scene.time.now += 5_000;
    expect(scene.hunterRival().name).not.toBe(hunterRival('lorelei').name);
  });

  it('puts a beaten hunter out of the raid', () => {
    const { scene, hunter } = packBeside('chase');
    scene.tryStartHunterBattle();
    scene.hunterState = { ...scene.hunterState, defeated: true };
    scene.settlePackAfterFight(true);
    expect(hunter.mode).toBe('beaten');
    expect(scene.isBlocked(hunter.position)).toBe(false);
    expect(scene.hunterState.spawned).toBe(false);
  });

  it('throws a fled-from hunter back, blind for the search window, off the player', () => {
    const { scene, hunter, player } = packBeside('chase');
    scene.tryStartHunterBattle();
    scene.hunterState = beginHunterDisengage(scene.hunterState);
    scene.settlePackAfterFight(true);
    expect(hunter.mode).toBe('stunned');
    expect(hunter.timerMs).toBe(HUNTER_SEARCH_MS);
    expect(isTouching(hunter.position, player)).toBe(false);
    // Blind: standing beside it again is not a catch, walking into it still is.
    expect(scene.tryStartHunterBattle()).toBe(false);
  });
});
