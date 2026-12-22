import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
  },
}));

import { Bag } from '../items';
import {
  BULBASAUR,
  CHARMANDER,
  PIDGEY,
  Pokemon,
  PokemonParty,
  SQUIRTLE,
} from '../pokemon';
import { FIRST_CONTRACT_ID, RAID_CONTRACTS, standingBoard, type RaidContract } from '../objectives';
import { activeRunManager, RunPhase } from '../run';
import { LOST_HAUL_BAG_ID } from '../run/lostHaul';
import { RAID_DURATION_MS } from '../run/raidClock';
import { flowForGame, offeredInsertions, type ArenaKit } from '../base/arenaKit';
import type { RestoredGame } from '../save/SaveManager';
import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { frontDoorFor } from '../run/runGeneration';
import { jobsForMap, noJobChoice } from '../objectives/standingBoard';
import { healDayOf } from '../hub/recovery';
import type { ActiveRunSession } from '../run/RunSession';
import type { RaidOutlook, RaidPicks } from '../hub/raidOutlook';
import { createStartingStash, Stash, type StashedPokemon } from '../stash';
import { isStake } from '../world/loot';
import { retireMapsForTests, RETIRED_MAPS } from '../world/mapRoster';
import {
  MAX_PENDING_RECOVERY_MS,
  raidClockAfterRecovery,
  type DeploymentFlow,
} from '../hub';
import {
  DEFAULT_RAID_PROGRESS,
  SaveManager,
  type RaidProgress,
  type StorageLike,
} from '../save/SaveManager';
import { PIXEL_STATUS_SELECTOR } from '../ui/pixelUi';
import { planOwnFrame } from '../ui/mapPicture';
import { BASE_STAGE_HEIGHT, BASE_STAGE_WIDTH } from '../display/stage';
import { SCROLL_ROWS } from '../ui/MenuOverlay';
import { extractionPointsOn } from '../world/extractionPoints';
import { gatesForMap } from '../world/gates';
import { encodeSurvey } from '../world/survey';
import { getWorldMap, type WorldMapId } from '../worldMap';
import { PUBLISHED_FIXTURE_MAP_ID } from '../world/publishedMapFixture.testkit';
import { HubScene, RELEASE_ARMING_MS, STALE_SAVE_REFUSAL, type HubSceneData, wildlifeKinds } from './HubScene';

describe('the lobby as a screen of the game', () => {
  function markupOf(hub: HubInternals): string {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  }

  /** Every keeper's screen the hub draws, on a save with somebody hurt in it. */
  function everyScreen(): readonly string[] {
    const { hub } = createWornHub();
    const screens: string[] = [];
    for (const view of ['reselect', 'daycare', 'trades'] as const) {
      hub.setView(view);
      screens.push(markupOf(hub));
    }
    // The wall map in Oak's Lab, at a glance and close up.
    hub.setView('wallmap');
    screens.push(markupOf(hub));
    hub.wallMapInspect = 'route-1';
    screens.push(markupOf(hub));
    return screens;
  }

  it('types nothing the typeface cannot draw', () => {
    // Orange Kid has no arrows and no tick. A glyph it lacks is drawn in the
    // browser's fallback face, which is a second typeface in one picture - so
    // the cursor and the tick are drawn, and no screen may type one.
    for (const screen of everyScreen()) {
      expect(screen).not.toMatch(/[\u2190-\u21ff\u2713\u2714\u25b6\u25c0\u25b8\u25c2]/u);
    }
  });

  it('builds every screen from the shared frame: title bar, body, help bar', () => {
    for (const screen of everyScreen()) {
      expect(screen).toContain('class="px-screen"');
      expect(screen).toContain('class="px-title"');
      expect(screen).toMatch(/class="px-help[ "]/);
      // And every one names its keys on the line that never goes (the navigation audit).
      expect(screen).toMatch(/<span class="px-keys" data-keys="[^"]+"><span class="px-keycap">/);
      // The modern-web vocabulary it replaced, which the raid's own screens still use.
      expect(screen).not.toMatch(/class="[^"]*(?<![\w-])(panel|entity-row|button|menu-shell)(?![\w-])/);
    }
  });

  it('leaves the lab no screen: the board is looked at in the room, and preparation packs nobody', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      firstContractExtracted: true,
      unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
      completedContracts: [FIRST_CONTRACT_ID],
    });
    intoTheArena(hub);

    // The hall's marshal opens the loadout, with nobody packed for you.
    expect(hub.flow.step).toBe('loadout');
    expect(hub.flow.party).toEqual([]);
  });

});

interface WorldSceneData {
  readonly party: PokemonParty;
  readonly bag: Bag;
  readonly runSession: ActiveRunSession;
}

interface HubInternals {
  init(data?: HubSceneData): void;
  setView(view: 'rim' | 'reselect' | 'wallmap' | 'daycare' | 'trades'): void;
  goBack(): void;
  wallMapInspect: string | undefined;
  startRun(): void;
  render(): void;
  treat(pokemonId: string, itemId: string): void;
  stepBox(direction: number): void;
  readonly flow: DeploymentFlow;
  readonly stash: Stash;
  readonly raidClockMs: number;
  readonly pendingRecoveryMs: number;
}

/** Preparation as the Raid Arena's door opens it: a fresh loadout. */
function intoTheArena(hub: HubInternals): void {
  hub.flow.restart();
}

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

/**
 * A survey of one map that has walked onto the named ways out and doors and
 * nowhere else, which is what the drop-in screen and the wall map name them by.
 */
function walkedOnto(mapId: WorldMapId, labels: readonly string[]): RaidProgress['surveyed'] {
  const map = getWorldMap(mapId);
  const tiles = [
    ...extractionPointsOn(mapId).filter((point) => labels.includes(point.label)).map((point) => point.position),
    ...gatesForMap(mapId).filter((gate) => labels.includes(gate.label)).flatMap((gate) => gate.tiles),
  ];
  return { [mapId]: encodeSurvey(map.width, new Set(tiles.map((tile) => tile.y * map.width + tile.x))) };
}

/** Past the first two raids, which run on the short clock (`hub/firstRaid.ts` `raidClockFor`). */
const ON_THE_FULL_CLOCK: RaidProgress = { ...DEFAULT_RAID_PROGRESS, cloudEarned: 2, raidRecord: { 'greystone-vale': { deployed: 3, extracted: 3, wiped: 0 } } };

function createHub(
  raidProgress: RaidProgress = DEFAULT_RAID_PROGRESS,
  storage: StorageLike | null = null,
): { hub: HubInternals; start: ReturnType<typeof vi.fn> } {
  const stash = createStartingStash();
  stash.addPokemon(new Pokemon(CHARMANDER, 7), 'charmander-1');
  const start = vi.fn<(scene: string, data: WorldSceneData) => void>();
  const fadeCallbacks: (() => void)[] = [];
  const hub = Object.create(HubScene.prototype) as HubInternals;

  Object.assign(hub as unknown as Record<string, unknown>, {
    cameras: {
      main: {
        fadeIn: vi.fn(),
        fadeOut: vi.fn(),
        once: (_event: string, callback: () => void) => fadeCallbacks.push(callback),
      },
    },
    scene: { start },
    saveManager: new SaveManager(storage),
    time: { delayedCall: vi.fn() },
    overlay: {
      root: {
        innerHTML: '',
        querySelector: () => null,
        querySelectorAll: () => [],
        // Which floor the screen stands on is a class on its root (`WOOD_FLOOR_VIEWS`).
        classList: { toggle: vi.fn() },
      },
      focus: vi.fn(),
      refocus: vi.fn(),
      redraw(markup: string) {
        this.root.innerHTML = markup;
      },
    },
  });
  hub.init({
    savedGame: {
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      items: [],
      bag: new Bag(),
      stash,
      raidProgress,
      starterSpeciesId: 'bulbasaur',
      pendingRecoveryMs: 0,
      wardTreatmentsUsed: 0,
      // Today's free heal already taken, so a heal is charged as every other is.
      freeHealDay: healDayOf(new Date()),
      traderRationUsed: 0,
      traderBerthPaid: false,
    },
  });
  return {
    hub,
    start: Object.assign(start, {
      flushFade: () => fadeCallbacks.splice(0).forEach((callback) => callback()),
    }),
  };
}

function statusOf(hub: HubInternals): string {
  return (hub as unknown as { status: string }).status;
}

/** Looks the plan over from the rim, which is the only place a raid can start from. */
function readyToDeploy(hub: HubInternals): void {
  hub.flow.advance();
}

function deploy(hub: HubInternals, start: ReturnType<typeof vi.fn>): void {
  hub.startRun();
  (start as unknown as { flushFade(): void }).flushFade();
}

/** A hub whose stored save holds one worn-down Pokemon, as a raid leaves it. */
function createWornHub(damage = (maxHp: number) => maxHp - 3, freeHealTaken = true): {
  hub: HubInternals;
  start: ReturnType<typeof vi.fn>;
  storage: MemoryStorage;
  worn: StashedPokemon;
} {
  const storage = new MemoryStorage();
  const stash = createStartingStash();
  const charmander = new Pokemon(CHARMANDER, 7);
  charmander.takeDamage(damage(charmander.maxHp));
  stash.addPokemon(charmander, 'charmander-1');
  new SaveManager(storage).save({
    party: new PokemonParty(),
    mapId: 'pallet-town',
    position: { x: 6, y: 8 },
    bag: new Bag(),
    stash,
    ...(freeHealTaken ? { freeHealDay: healDayOf(new Date()) } : {}),
  });
  const { hub, start } = createHub(DEFAULT_RAID_PROGRESS, storage);
  const worn = hub.stash.listPokemon().find((stored) => stored.id === 'charmander-1')!;
  return { hub, start, storage, worn };
}

describe('a panel over the hall', () => {
  /** The hall as a panel knows it: what it was handed, and what it asked for. */
  function hallKit(game: RestoredGame) {
    const calls: string[] = [];
    let world: WorldSceneData | undefined;
    const kit: ArenaKit = {
      game,
      flow: flowForGame(game),
      picks: {},
      refused: (line) => calls.push(`refused:${line}`),
      close: () => calls.push('close'),
      dress: () => calls.push('dress'),
      jump: (data) => {
        world = data as WorldSceneData;
        calls.push('jump');
      },
    };
    return { kit, calls, world: () => world };
  }

  function overTheRim() {
    const { hub, start } = createHub();
    const game = (hub as unknown as { savedGame: RestoredGame }).savedGame;
    const held = hallKit(game);
    hub.init({ view: 'rim', kit: held.kit });
    return { hub, start, ...held };
  }

  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  it('carries on with what the hall is holding, and leaves back into the hall', () => {
    const { hub, kit, calls, start } = overTheRim();
    expect(hub.flow).toBe(kit.flow);
    hub.flow.togglePokemon('charmander-1');
    hub.goBack();
    expect(calls).toEqual(['close']);
    expect(start).not.toHaveBeenCalled();
    // What was chosen on one panel is still chosen on the next.
    expect(kit.flow.includesPokemon('charmander-1')).toBe(true);
  });

  it('looks the plan over from the rim, and hands the raid to the hall to jump into', () => {
    const { hub, kit, calls, world, start } = overTheRim();
    kit.flow.togglePokemon('charmander-1');
    hub.init({ view: 'rim', kit });
    expect(hub.flow.step).toBe('confirm');
    hub.startRun();
    expect(calls).toEqual(['jump']);
    expect(start).not.toHaveBeenCalled();
    expect(world()?.party.pokemon.map((pokemon) => pokemon.base.id)).toEqual(['charmander']);
  });

  it('comes home to the same bench: home, SPACE and ENTER are all going again asks', () => {
    const { hub, kit } = overTheRim();
    kit.flow.togglePokemon('charmander-1');
    hub.init({ view: 'rim', kit });
    const remembered = vi.spyOn(SaveManager.prototype, 'recordBench');
    hub.startRun();
    expect(remembered).toHaveBeenCalledWith(['charmander-1']);
    remembered.mockRestore();
    const home = { ...kit.game, raidProgress: { ...kit.game.raidProgress, lastBench: ['charmander-1'] } };
    expect(flowForGame(home).party.map(({ id }) => id)).toEqual(['charmander-1']);
  });

  it('sends a save’s opening raids out for a Potion, and rolls the prize from the fourth', () => {
    const vale = frontDoorFor('greystone-vale')!;
    const prizes = (deployed: number): Set<string> => {
      const found = new Set<string>();
      for (let raid = 0; raid < 8; raid += 1) {
        const { hub, start } = createHub({
          ...DEFAULT_RAID_PROGRESS,
          // No cloud over the vale, so every raid of the four has ground for a prize.
          cloudEarned: CLOUD_BANK_COUNT,
          unlockedInsertions: [vale.id],
          raidRecord: deployed === 0 ? {} : { 'greystone-vale': { deployed, extracted: deployed, wiped: 0 } },
        });
        hub.flow.togglePokemon('charmander-1');
        hub.flow.chooseInsertion(vale.id);
        readyToDeploy(hub);
        deploy(hub, start);
        const { runSession } = start.mock.calls[0][1] as WorldSceneData;
        const stake = runSession.plan!.loot['greystone-vale'].find((piece) => isStake(piece))!;
        found.add(`${stake.quantity} ${stake.itemId}`);
        activeRunManager.resolveEscape();
      }
      return found;
    };
    expect(prizes(0)).toEqual(new Set(['1 potion']));
    expect(prizes(1)).toEqual(new Set(['1 potion']));
    expect(prizes(2)).toEqual(new Set(['1 potion']));
    expect(prizes(3)).not.toEqual(new Set(['1 potion']));
  });
});

/** Every way in this save is offered at the pit's edge. */
const offeredIds = (hub: HubInternals): readonly string[] =>
  offeredInsertions((hub as unknown as { savedGame: RestoredGame }).savedGame.raidProgress).map(({ id }) => id);

/** What is on the screen now, drawn fresh. */
const wallMapMarkup = (hub: HubInternals): string => {
  hub.render();
  return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
};

describe('hub deployment route', () => {
  // The hub shares one process-wide run manager, so a started raid has to be
  // resolved before the next test can deploy again.
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  it('never books recovery it cannot fit inside half a raid clock', () => {
    // Recovering a whole worn-out party has to stay affordable, or the player
    // goes back to hoarding a heal they never dare spend.
    expect(MAX_PENDING_RECOVERY_MS * 2).toBeLessThanOrEqual(RAID_DURATION_MS);
    // And the raid a fully-indebted player deploys into is still a raid.
    expect(raidClockAfterRecovery(RAID_DURATION_MS, MAX_PENDING_RECOVERY_MS)).toBeGreaterThan(0);
  });

  it('opens the base screen with an empty loadout instead of a partner the player never picked', () => {
    const { hub } = createHub();

    expect(hub.flow.step).toBe('loadout');
    expect(hub.flow.party).toEqual([]);
    expect(hub.flow.isDeployable).toBe(false);
  });

  it('never deploys a Pokemon a wipe in another tab has already taken', () => {
    // Two tabs on one save: this one built a loadout around the Charmander and
    // was left on the final check, and the other lost a raid it was on.
    const storage = new MemoryStorage();
    const stash = createStartingStash();
    stash.addPokemon(new Pokemon(CHARMANDER, 7), 'charmander-1');
    stash.addItem('leftovers', 1);
    stash.giveHeldItem('charmander-1', 'leftovers');
    new SaveManager(storage).save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
    });
    const { hub: stale, start: staleStart } = createHub(DEFAULT_RAID_PROGRESS, storage);
    stale.flow.togglePokemon('charmander-1');
    readyToDeploy(stale);
    expect(stale.flow.step).toBe('confirm');
    expect(new SaveManager(storage).applyWipeLoss(['charmander-1'], [])).toBe(true);

    deploy(stale, staleStart);

    expect(staleStart).not.toHaveBeenCalled();
    expect(activeRunManager.phase).not.toBe(RunPhase.InRun);
    expect(statusOf(stale)).toBe(STALE_SAVE_REFUSAL);
    // It caught up: the wiped Pokemon and its gear are gone from this tab too,
    // and the loadout is rebuilt against the vault as it stands.
    expect(stale.stash.listPokemon().some((stored) => stored.id === 'charmander-1')).toBe(false);
    expect(stale.stash.itemCount('leftovers')).toBe(0);
    // Bulbasaur is the vault's only Pokemon now, so it is packed by default.
    expect(stale.flow.party.map(({ id }) => id)).toEqual(['bulbasaur-1']);

    // The next deploy is made against the game as it now stands, and goes.
    readyToDeploy(stale);
    deploy(stale, staleStart);
    expect(staleStart).toHaveBeenCalledTimes(1);
  });

  it('will not enter a raid until the player confirms the plan', () => {
    const { hub, start } = createHub();

    deploy(hub, start);
    expect(start).not.toHaveBeenCalled();
    expect(statusOf(hub)).toBe("You haven't picked a team. Pick who comes at THE BENCH.");

    hub.flow.togglePokemon('charmander-1');
    deploy(hub, start);
    expect(start).not.toHaveBeenCalled();
    expect(statusOf(hub)).toBe('Look down from the rim before you jump.');

    readyToDeploy(hub);
    deploy(hub, start);
    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0][0]).toBe('world');
  });

  it('sends a brand new save into Floodplain Relay carrying no contract: the first raid is for finding out what a raid is', () => {
    const { hub, start } = createHub();

    hub.flow.togglePokemon('charmander-1');
    readyToDeploy(hub);
    deploy(hub, start);

    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.insertion.id).toBe('floodplain-relay');
    expect(runSession.plan?.contract).toBeUndefined();
    expect(runSession.objectives).toEqual([]);
    expect(activeRunManager.snapshot().mapId).toBe('floodplain-relay');
  });

  describe('over the edge from the view over their shoulder', () => {
    /** The screen as the hall opens it for a jump already decided: a kit, and nothing of its own drawn. */
    const overTheShoulder = () => {
      const made = createHub();
      const jump = vi.fn();
      const refused = vi.fn();
      const render = vi.spyOn(made.hub as unknown as { render: () => void }, 'render');
      Object.assign(made.hub, { kit: { jump, refused, picks: {}, flow: made.hub.flow }, straightOver: true });
      return { ...made, jump, refused, render };
    };

    it('goes with what was chosen there, and draws no card', () => {
      const { hub, start, jump, refused, render } = overTheShoulder();
      hub.flow.togglePokemon('charmander-1');
      readyToDeploy(hub);
      hub.startRun();
      expect(jump).toHaveBeenCalledOnce();
      expect(refused).not.toHaveBeenCalled();
      expect(render).not.toHaveBeenCalled();
      expect(start).not.toHaveBeenCalled();
    });

    it('has the hall say why when nobody can, as this screen is not one that can be seen', () => {
      const { hub, jump, refused, render } = overTheShoulder();
      hub.startRun();
      expect(jump).not.toHaveBeenCalled();
      expect(refused).toHaveBeenCalledExactlyOnceWith("You haven't picked a team. Pick who comes at THE BENCH.");
      expect(render).not.toHaveBeenCalled();
    });
  });

  it('sends a save past JOY’s bag into Floodplain Relay carrying a contract that lives there', () => {
    const { hub, start } = createHub({ ...DEFAULT_RAID_PROGRESS, cloudEarned: 1, raidRecord: { 'floodplain-relay': { deployed: 1, extracted: 0, wiped: 1 } } });

    hub.flow.togglePokemon('charmander-1');
    readyToDeploy(hub);
    deploy(hub, start);

    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.insertion.id).toBe('floodplain-relay');
    expect(runSession.plan?.contract?.mapId).toBe('floodplain-relay');
    expect(runSession.objectives.map((objective) => objective.id)).toEqual([
      'recover-lost-field-kit',
    ]);
    expect(activeRunManager.snapshot().mapId).toBe('floodplain-relay');
    // The container was never opened, so the raid knows the autofill filled
    // it, and a lost raid will not call its contents the player's call.
    expect(activeRunManager.snapshot().secureFilledForYou).toBe(true);
  });

  /**
   * Night is read off the player's own clock as the raid leaves
   * (`world/nightRaids.ts`), the same reading the drop-in screen's wildlife was
   * shown in, so what the screen named is what the raid meets.
   */

  it.each([
    { hour: 23, night: true, heading: 'Wildlife by night' },
    { hour: 12, night: false, heading: 'Wildlife<' },
  ])('sends a raid out at $hour:00 as a night raid: $night', ({ hour, night, heading }) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 12, hour, 0));
    try {
      const { hub, start } = createHub(ON_THE_FULL_CLOCK);
      hub.flow.togglePokemon('charmander-1');
      // Oak's wall says what is out at that hour.
      hub.setView('wallmap');
      hub.wallMapInspect = 'floodplain-relay';
      expect(wallMapMarkup(hub)).toContain(heading);
      readyToDeploy(hub);
      deploy(hub, start);
      const { runSession } = start.mock.calls[0][1] as WorldSceneData;
      expect(runSession.plan?.night).toBe(night);
    } finally {
      vi.useRealTimers();
    }
  });

  /**
   * A raid can wait on the rim for a darker sky (`base/raidSky.ts`): THE LONG
   * SHADOW's dusk and THE LOST FOLD's night are two pieces of the treasure map,
   * and a player whose own clock never gets there could never have them (the
   * 20 Nov AI playtest, #39, #63, #95). The wait is a minute of the raid clock.
   */
  describe('waiting on the rim for a darker sky', () => {
    const rimAt = (hour: number) => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 9, 12, hour, 0));
      const made = createHub(ON_THE_FULL_CLOCK);
      made.hub.flow.togglePokemon('charmander-1');
      readyToDeploy(made.hub);
      return { ...made, wait: (sky: string | undefined) => ((made.hub as unknown as { ownPicks: RaidPicks }).ownPicks = { sky } as RaidPicks) };
    };

    it('sends the raid out under the sky waited for, a minute short', () => {
      try {
        const { hub, start, wait } = rimAt(12);
        wait('night');
        deploy(hub, start);
        const { runSession } = start.mock.calls[0][1] as WorldSceneData;
        expect(runSession.plan?.night).toBe(true);
        expect(runSession.plan?.conditions?.hour).toBe('night');
        expect(runSession.manager.snapshot().durationMs).toBe(4 * 60_000);
      } finally {
        vi.useRealTimers();
      }
    });

    it('waits for dusk as the moor wants it, which is no night', () => {
      try {
        const { hub, start, wait } = rimAt(12);
        wait('dusk');
        deploy(hub, start);
        const { runSession } = start.mock.calls[0][1] as WorldSceneData;
        expect(runSession.plan?.night).toBe(false);
        expect(runSession.plan?.conditions?.hour).toBe('dusk');
      } finally {
        vi.useRealTimers();
      }
    });
  });

  it('reopens the legacy insertions only once the first contract has been banked', () => {
    const { hub, start } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      firstContractExtracted: true,
      completedContracts: [FIRST_CONTRACT_ID],
      workshopUpgrades: [],
      unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
    });

    hub.flow.togglePokemon('charmander-1');
    hub.flow.chooseInsertion('town-square');
    readyToDeploy(hub);
    deploy(hub, start);

    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.insertion.id).toBe('town-square');
    // The banked contract is not re-issued, so its reward cannot be farmed.
    expect(runSession.plan?.contract).toBeUndefined();
    expect(runSession.objectives).toEqual([]);
  });

  /**
   * A drop-in point is unlocked by standing on it, not by a contract, so it has
   * to arrive in the lobby by the same list the contract insertions do - and a
   * raid that starts from one has to be built for the doors already open, or it
   * drops the player behind a gate with the boss back on the far side of it.
   */
  it('offers a reached drop-in point and deploys it into the map as the player left it', () => {
    const { hub, start } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      firstContractExtracted: true,
      completedContracts: [FIRST_CONTRACT_ID],
      unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
      defeatedBosses: ['overlook-warden'],
      reachedInsertions: ['route-1-overlook'],
    });

    hub.flow.togglePokemon('charmander-1');
    expect(offeredIds(hub)).toContain('route-1-overlook');

    hub.flow.chooseInsertion('route-1-overlook');
    readyToDeploy(hub);
    deploy(hub, start);

    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.insertion.id).toBe('route-1-overlook');
    expect(runSession.plan?.defeatedBosses).toEqual(['overlook-warden']);
    expect(runSession.plan?.trainers.some((trainer) => trainer.bossId === 'overlook-warden'))
      .toBe(false);
  });

  /**
   * Where to drop in is its own step. The loadout is unchanged apart from
   * losing that pane, and the raid still cannot start before the confirmation -
   * `deploymentFlow.test.ts` holds the route itself; these are what the screen
   * has to get right.
   */
  const markupOf = (hub: HubInternals): string => {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  };

  /** One map from Oak's wall, close up: where everything known of it is read. */
  const onTheWall = (hub: HubInternals, mapId: WorldMapId = 'floodplain-relay'): string => {
    hub.setView('wallmap');
    hub.wallMapInspect = mapId;
    return markupOf(hub);
  };

  it('says on Oak\'s wall what is known of a place, and counts what is not', () => {
    const { hub } = createHub();
    const markup = onTheWall(hub);
    // A map nobody has walked names none of its ways out, doors or wildlife:
    // it counts them (playtest 6, D2).
    expect(markup).not.toContain('TOLL BRIDGE');
    expect(markup).not.toContain('SOUTH GATE');
    expect(markup).toMatch(/\d+ ways out to find\./);
    expect(markup).toMatch(/\d+ doors to find\./);
    expect(markup).toContain("You haven't walked any of this map");
  });

  it("measures the place's facts as lines, so the fold never cuts one through", () => {
    const { hub } = createHub();

    // Each fact is a `dt` and a `dd` in a `div`, with nothing else in it for the
    // fold to find, so at 640x480 the pane's MORE strip came to rest across the
    // middle of `Doors 5 held`.
    expect(onTheWall(hub)).toMatch(/<dl class="dropin-facts"><div><dt>Wild<\/dt><dd>[^<]+<\/dd><\/div>/);
    expect(SCROLL_ROWS.split(', ')).toContain('.dropin-facts > div');
  });

  it('names the ways out and doors you have walked to, and counts the rest', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      surveyed: walkedOnto('floodplain-relay', ['TOLL BRIDGE', 'SOUTH GATE']),
    });
    const markup = onTheWall(hub);
    expect(markup).toContain('TOLL BRIDGE');
    expect(markup).toContain('held by TOLLMAN BRIGGS');
    expect(markup).toContain('SOUTH GATE');
    const exits = extractionPointsOn('floodplain-relay').length;
    const doors = gatesForMap('floodplain-relay').length;
    expect(markup).toContain(`And ${exits - 1} more to find.`);
    expect(markup).toContain(`And ${doors - 1} more to find.`);
  });

  it('says one share known, in the heading and in the facts alike', () => {
    // AI playtest of 22 Nov 2026: '9% KNOWN' over 'Known 22/204 · 6%' on one
    // screen - the facts counted walked tiles, the picture walked and lit ones.
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      surveyed: walkedOnto('floodplain-relay', ['TOLL BRIDGE', 'SOUTH GATE']),
      defeatedBosses: ['floodplain-toll-keeper'],
    });
    const markup = onTheWall(hub);
    const heading = /(\d+)% known/.exec(markup)?.[1];
    const facts = /<dt>Known<\/dt><dd>[^<]*?(\d+)%<\/dd>/.exec(markup)?.[1];
    expect(heading).toBeDefined();
    expect(facts).toBe(heading);
  });

  it('shows a door as yours once its keeper is beaten', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      defeatedBosses: ['floodplain-toll-keeper'],
    });
    const markup = onTheWall(hub);
    expect(markup).toContain('TOLL BRIDGE');
    expect(markup).not.toContain('held by TOLLMAN BRIGGS');
  });

  it('does not offer a drop-in point nobody has walked to', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      firstContractExtracted: true,
      completedContracts: [FIRST_CONTRACT_ID],
      unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
    });

    expect(offeredIds(hub)).toContain('route-1');
    expect(offeredIds(hub)).not.toContain('route-1-overlook');
  });

  it('re-reads the stored save, so a banked contract is not hidden by a stale start payload', () => {
    // Phaser hands a restarted scene its previous start payload, so returning
    // from a raid without one used to re-render the pre-raid snapshot.
    const storage = new MemoryStorage();
    const stored = new SaveManager(storage);
    stored.save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash: createStartingStash(),
      raidProgress: {
        ...DEFAULT_RAID_PROGRESS,
        firstContractExtracted: true,
        completedContracts: [FIRST_CONTRACT_ID],
        unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
        workshopUpgrades: [],
        defeatedBosses: [],
        reachedInsertions: [],
        standingContractsBanked: 0,
      },
    });
    const { hub } = createHub(DEFAULT_RAID_PROGRESS, storage);

    // The save was written before Viridian City existed, and banked the first
    // contract that now unlocks it too: the loader hands it over rather than
    // leaving an old player a map short (`CONTRACT_REWARD_INSERTIONS`).
    expect((hub as unknown as { savedGame: { raidProgress: RaidProgress } }).savedGame.raidProgress)
      .toEqual({
        ...DEFAULT_RAID_PROGRESS,
        firstContractExtracted: true,
        completedContracts: [FIRST_CONTRACT_ID],
        unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest', 'viridian-city'],
        workshopUpgrades: [],
        // Writing the save registered the starter in the vault (`hub/pokedex.ts`).
        pokedexOwned: [1],
      });
  });

  it('starts one raid however many times the key that started it is pressed', () => {
    const { hub, start } = createHub();
    hub.flow.togglePokemon('charmander-1');
    readyToDeploy(hub);

    // The screen keeps its cursor on `Enter the raid` for the length of the
    // fade, and the second press used to throw out of a raid already running.
    hub.startRun();
    expect(() => hub.startRun()).not.toThrow();
    (start as unknown as { flushFade(): void }).flushFade();

    expect(start).toHaveBeenCalledTimes(1);
  });

  // A raid the manager refuses to start - one left running by a maker's try
  // was how - used to be written as under way first, so the jump hung over
  // the pit and the reload settled it as abandoned and took the pack (raids
  // bug hunt, fault 1). It must write nothing, and leave the jump to be tried.
  it('writes nothing about a raid the manager refuses to start', () => {
    const { hub, start, storage } = createWornHub(() => 0);
    hub.flow.togglePokemon('charmander-1');
    readyToDeploy(hub);
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
    activeRunManager.startRun({ party: [], items: [] }, { mapId: 'greystone-vale', durationMs: 1 });
    const before = new SaveManager(storage).load();
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    deploy(hub, start);

    error.mockRestore();
    expect(start).not.toHaveBeenCalled();
    expect(statusOf(hub)).toBe('That raid could not be started. Nothing was taken - try the jump again.');
    const after = new SaveManager(storage).load();
    expect(after?.raidInFlight).toBeNull();
    expect(before).not.toBeNull();
    expect(after?.raidProgress.raidRecord).toEqual(before?.raidProgress.raidRecord);
    expect((hub as unknown as { deploying: boolean }).deploying).toBe(false);

    activeRunManager.abandonRun();
    deploy(hub, start);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('enters the raid with exactly the party, supplies and secure slot that were confirmed', () => {
    const { hub, start } = createHub();

    hub.flow.togglePokemon('charmander-1');
    hub.flow.setItemQuantity('potion', 2);
    readyToDeploy(hub);
    deploy(hub, start);

    const data = start.mock.calls[0][1] as WorldSceneData;
    expect(data.party.pokemon.map((pokemon) => pokemon.base.id)).toEqual(['charmander']);
    expect(data.bag.toJSON()).toEqual({ potion: 2, 'poke-ball': 3 });
    expect(data.runSession.broughtPokemonIds).toEqual(['charmander-1']);
    expect(data.runSession.broughtItems).toEqual(expect.arrayContaining([{ itemId: 'potion', quantity: 2 }]));
    expect(data.runSession.stashSecureSlot).toEqual({ pokemonIds: ['charmander-1'], items: [] });
    expect(activeRunManager.snapshot().loadout?.party.map((pokemon) => pokemon.base.id)).toEqual([
      'charmander',
    ]);
  });
});

describe('the hunter a loadout draws', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  /**
   * The hunter mirrors the party (`world/hunter.ts`): one Pokemon for each of
   * yours, each a rung below the one it answers. So a veteran is priced in the
   * level of the one Pokemon it meets, never in a bigger team or an earlier
   * arrival.
   */
  it('matches a veteran with one Pokemon below it', () => {
    const { hub, start } = createHub();
    hub.stash.addPokemon(new Pokemon(CHARMANDER, 16), 'veteran-1');
    hub.flow.togglePokemon('veteran-1');

    readyToDeploy(hub);
    deploy(hub, start);
    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.hunter.teamTierOffset).toBe(0);
    expect(runSession.plan?.hunter.rivalId).toBe('blue');
  });

  it('meets a lone Lv 5 starter with one Pokemon at the floor', () => {
    const { hub, start } = createHub();
    hub.stash.addPokemon(new Pokemon(CHARMANDER, 16), 'veteran-1');
    hub.flow.togglePokemon('bulbasaur-1');
    expect(hub.flow.party.map((stored) => stored.pokemon.level)).toEqual([5]);

    readyToDeploy(hub);
    deploy(hub, start);
    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.hunter.teamTierOffset).toBe(0);
  });

  it('sends the next hunter on the next raid', () => {
    const { hub, start } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      cloudEarned: 1,
      raidRecord: { 'floodplain-relay': { deployed: 2, extracted: 2, wiped: 0 } },
    });
    hub.flow.togglePokemon('bulbasaur-1');
    readyToDeploy(hub);
    deploy(hub, start);
    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.hunter.rivalId).toBe('lorelei');
  });
});

describe('the standing board in the lobby', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  const chainBanked = (standingContractsBanked: number): RaidProgress => ({
    ...DEFAULT_RAID_PROGRESS,
    firstContractExtracted: true,
    cloudEarned: 1,
    completedContracts: RAID_CONTRACTS.map((contract) => contract.id),
    unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
    standingContractsBanked,
  });
  /** What the raid is out for, as the view over the player's shoulder reads it and picks it. */
  const picksOf = (hub: HubInternals) => hub as unknown as { readonly outlook: RaidOutlook; ownPicks: RaidPicks };

  it.each([
    ['a raised contract', (contract: RaidContract) => contract.hunterPressure === 1],
    ['a contract with no pressure on it', (contract: RaidContract) => contract.hunterPressure === undefined],
    ['a contract on a map a player made', (contract: RaidContract) => contract.mapId === PUBLISHED_FIXTURE_MAP_ID],
  ] as const)(
    'sends the hunter %s asks for into the raid',
    (_name, isTheOne) => {
      const progress = chainBanked(2);
      const contract = standingBoard(progress).find(isTheOne)!;
      const pressure = contract.hunterPressure;
      const tier = (pressure ?? 0) + 1;
      const insertion = frontDoorFor(contract.mapId)!;
      const { hub, start } = createHub(progress);
      hub.flow.togglePokemon('bulbasaur-1');
      hub.flow.chooseInsertion(insertion.id);
      readyToDeploy(hub);
      deploy(hub, start);
      const { runSession } = start.mock.calls[0][1] as WorldSceneData;
      expect(runSession.plan?.contract?.id).toBe(contract.id);
      expect(runSession.plan?.hunter.teamTierOffset).toBe(tier - 1);
    },
  );

  /**
   * The raid's job is chosen at the rim, out of the board's and a second of
   * another kind, or turned down: LINE SURVEY was every raid's job until it
   * was banked, with no way out (AI playtest 4, 22 Nov 2026). The second is
   * pinned on Oak's cork board, so it is offered once his lab is out of the
   * harbour's cloud - here, a save with the whole harbour awake.
   */
  it.each([
    ['the second job', 1],
    ['no job', 'none'],
  ] as const)('takes %s instead, and the raid carries what was chosen', (_name, pick) => {
    const progress = { ...chainBanked(2), cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT };
    const jobs = jobsForMap('greystone-vale', progress);
    expect(jobs).toHaveLength(2);
    const insertion = frontDoorFor('greystone-vale')!;
    const { hub, start } = createHub(progress);
    hub.flow.togglePokemon('bulbasaur-1');
    hub.flow.chooseInsertion(insertion.id);
    readyToDeploy(hub);

    // The board's job, the second, and none, in that order.
    const picks = picksOf(hub);
    expect(picks.outlook.aimsAt(insertion.id)).toEqual([jobs[0].id, jobs[1].id, noJobChoice(jobs)]);
    picks.ownPicks = { aim: pick === 'none' ? noJobChoice(jobs) : jobs[1].id };

    deploy(hub, start);
    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.contract?.id).toBe(pick === 'none' ? undefined : jobs[1].id);
  });

  /**
   * A tester walked straight past the PIDGEY to JOY's bag and was home with it in
   * 31 seconds, MISSION 1 HOME, with no PIDGEY and JOY never met (22 Dec 2026).
   */
  describe('on the raid out for a PIDGEY', () => {
    const wanted = { id: 'medicine-bag', status: 'started', found: 0, lossesHeard: 0 } as const;
    const once = { raidRecord: { 'greystone-vale': { deployed: 1, extracted: 0, wiped: 1 } } };
    it.each([
      ['a new game', {}],
      ['one begun when the bag came first, and never jumped', { errands: [wanted] }],
      ['one that came home without a PIDGEY', once],
    ] as readonly (readonly [string, Partial<RaidProgress>])[])('%s: there is no MEDICINE BAG in the valley, nor anything else anybody wants', (_when, progress) => {
      const { hub, start } = createHub({ ...DEFAULT_RAID_PROGRESS, ...progress });
      hub.flow.togglePokemon('bulbasaur-1');
      hub.flow.chooseInsertion(frontDoorFor('greystone-vale')!.id);
      readyToDeploy(hub);
      deploy(hub, start);
      const { plan } = (start.mock.calls[0][1] as WorldSceneData).runSession;
      expect(plan?.pidgeyMission).toBe(true);
      expect(plan?.guidedMission).toBeUndefined();
      const lying = Object.values(plan?.loot ?? {}).flat();
      expect(lying.filter(({ id, itemId }) => id.startsWith('errand-') || itemId === 'medicine-bag')).toEqual([]);
    });
  });

  /**
   * The mission in hand comes first, on Oak's red ribbon. Until free roam it is
   * the only thing there is to go for (`base/firstChapter.ts`; Olly, 22 Dec 2026:
   * "it should be quite strict until you're at the free roam stage"); from then on
   * it is followed unless a job or nothing is chosen.
   */
  describe('with a mission in hand', () => {
    const inHand = (errandId: string, home: readonly string[]): RaidProgress => ({
      ...chainBanked(2),
      cloudEarned: home.length,
      cloudLifted: home.length,
      errands: [
        ...home.map((id) => ({ id, status: 'completed' as const, found: 1, lossesHeard: 1 })),
        { id: errandId, status: 'started', found: 0, lossesHeard: 0, told: true },
      ],
    });
    const beforeFreeRoam = (): RaidProgress => inHand('oaks-parcel', ['medicine-bag', 'bolthole-key']);
    const inFreeRoam = (): RaidProgress => inHand('brocks-crate', ['medicine-bag', 'bolthole-key', 'oaks-parcel']);
    const atTheRim = (progress: RaidProgress) => {
      const { hub, start } = createHub(progress);
      const insertion = frontDoorFor('greystone-vale')!;
      hub.flow.togglePokemon('bulbasaur-1');
      hub.flow.chooseInsertion(insertion.id);
      readyToDeploy(hub);
      const picks = picksOf(hub);
      const step = (by: -1 | 1): void => {
        picks.ownPicks = picks.outlook.aimStepped(insertion.id, by);
      };
      return { hub, start, insertion, picks, step };
    };

    it('has nothing beside OAK’S PARCEL, whichever way it is stepped: the last thing before free roam', () => {
      const { insertion, picks, step } = atTheRim(beforeFreeRoam());
      expect(jobsForMap('greystone-vale', beforeFreeRoam())).toHaveLength(2);
      expect(picks.outlook.aimsAt(insertion.id)).toEqual(['mission']);
      for (const by of [1, -1, -1] as const) {
        step(by);
        expect(picks.outlook.aimAt(insertion.id)).toMatchObject({ kind: 'mission', mission: { errandId: 'oaks-parcel', held: false } });
      }
    });

    it('sends the raid out for the parcel with no job, its ride not held', () => {
      const { hub, start } = atTheRim(beforeFreeRoam());
      deploy(hub, start);
      const { runSession } = start.mock.calls[0][1] as WorldSceneData;
      expect(runSession.plan?.contract).toBeUndefined();
      expect(runSession.plan?.guidedMission?.errandId).toBe('oaks-parcel');
      expect(runSession.plan?.guidedMission?.held).toBeUndefined();
    });

    it('rides the mission first in free roam, then each job, then nothing', () => {
      const { insertion, picks } = atTheRim(inFreeRoam());
      const choices = picks.outlook.aimsAt(insertion.id);
      expect(choices).toHaveLength(jobsForMap('greystone-vale', inFreeRoam()).length + 2);
      expect(choices[0]).toBe('mission');
      expect(picks.outlook.aimAt(insertion.id)).toMatchObject({ kind: 'mission', mission: { errandId: 'brocks-crate', held: false } });
    });

    it('carries the job instead once it is chosen', () => {
      const chosen = atTheRim(inFreeRoam());
      chosen.step(1);
      deploy(chosen.hub, chosen.start);
      const job = (chosen.start.mock.calls[0][1] as WorldSceneData).runSession.plan;
      expect(job?.contract).toBeDefined();
      expect(job?.guidedMission).toBeUndefined();
    });

    it('follows nothing once nothing is chosen', () => {
      const none = atTheRim(inFreeRoam());
      none.step(-1);
      expect(none.picks.outlook.aimAt(none.insertion.id)).toEqual({ kind: 'none' });
      deploy(none.hub, none.start);
      const nothing = (none.start.mock.calls[0][1] as WorldSceneData).runSession.plan;
      expect(nothing?.contract).toBeUndefined();
      expect(nothing?.guidedMission).toBeUndefined();
    });
  });

  it('offers only the held mission on the ladder’s second raid, which carries no job', () => {
    const progress: RaidProgress = {
      ...chainBanked(2),
      cloudEarned: 1,
      cloudLifted: 1,
      errands: [
        { id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 1 },
        { id: 'bolthole-key', status: 'started', found: 0, lossesHeard: 0, told: true },
      ],
    };
    const { hub, start } = createHub(progress);
    const insertion = frontDoorFor('greystone-vale')!;
    hub.flow.togglePokemon('bulbasaur-1');
    hub.flow.chooseInsertion(insertion.id);
    readyToDeploy(hub);
    expect(picksOf(hub).outlook.aimsAt(insertion.id)).toEqual(['mission']);
    deploy(hub, start);
    const { plan } = (start.mock.calls[0][1] as WorldSceneData).runSession;
    expect(plan?.contract).toBeUndefined();
    expect(plan?.guidedMission).toMatchObject({ errandId: 'bolthole-key', held: true });
  });

  // Lost with the last raid, the key waits in its bag where the player fell,
  // and THE CASE was offered in the mission's place (missions first-hour
  // playtest, 6 Dec 2026). The mission goes on, out for that bag.
  it('still offers the held mission when its thing waits in the lost haul, out for the bag', () => {
    const progress: RaidProgress = {
      ...chainBanked(2),
      cloudEarned: 1,
      cloudLifted: 1,
      errands: [
        { id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 1 },
        { id: 'bolthole-key', status: 'started', found: 1, lossesHeard: 0 },
      ],
      lostHaul: { mapId: 'greystone-vale', position: { x: 138, y: 170 }, items: [{ itemId: 'bolthole-key', quantity: 1 }], pokemon: [] },
    };
    const { hub, start } = createHub(progress);
    const insertion = frontDoorFor('greystone-vale')!;
    hub.flow.togglePokemon('bulbasaur-1');
    hub.flow.chooseInsertion(insertion.id);
    readyToDeploy(hub);
    expect(picksOf(hub).outlook.aimsAt(insertion.id)).toEqual(['mission']);
    deploy(hub, start);
    const { plan } = (start.mock.calls[0][1] as WorldSceneData).runSession;
    expect(plan?.contract).toBeUndefined();
    expect(plan?.guidedMission).toMatchObject({ errandId: 'bolthole-key', itemId: 'bolthole-key', cache: LOST_HAUL_BAG_ID, held: true });
  });
});

describe('what the base screen leads with', () => {
  /** The markup the lobby actually renders, for the view it is currently on. */
  function markupOf(hub: HubInternals): string {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  }

  /**
   * Oak's Lab is a room, not a lobby. The stash, the Outfitter and the
   * Ferryman are three other buildings in the yard outside
   * (`base/doors.ts`), so nothing here may navigate to one - what each of them
   * holds is said on its own door (`base/doorStatus.ts`), and the swap offer
   * with it.
   */
  /** Playtest 3, D1: home from an extraction at 1 HP with no Potions and four Poke Balls. */
  function createSpentHub(): { hub: HubInternals; storage: MemoryStorage } {
    const storage = new MemoryStorage();
    const stash = new Stash({ items: { 'poke-ball': 4 } });
    const squirtle = new Pokemon(SQUIRTLE, 5);
    squirtle.takeDamage(squirtle.maxHp - 1);
    stash.addPokemon(squirtle, 'squirtle-1');
    new SaveManager(storage).save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'squirtle',
    });
    return { hub: createHub(DEFAULT_RAID_PROGRESS, storage).hub, storage };
  }

  function swapTo(hub: HubInternals, starterId: string): void {
    const swapping = hub as unknown as { reselectStarterId: string; confirmSwap(): void };
    hub.setView('reselect');
    swapping.reselectStarterId = starterId;
    swapping.confirmSwap();
  }

  it('does not let the swap stand in for the Pokemon Center or the restock', () => {
    const { hub, storage } = createSpentHub();

    swapTo(hub, 'charmander');

    const saved = new SaveManager(storage).load()!;
    expect(saved.stash.listPokemon()).toMatchObject([
      { id: 'charmander-1', pokemon: { base: { id: 'charmander' }, level: 5, currentHp: 1 } },
    ]);
    expect(saved.stash.listItems()).toEqual({ 'poke-ball': 4, 'raid-pack': 1 });
    expect(saved.pendingRecoveryMs).toBe(0);
    expect(hub.stash.listPokemon()[0].pokemon.currentHp).toBe(1);
    // The swap screen stays up, now holding the new partner, and says so.
    expect((hub as unknown as { view: string }).view).toBe('reselect');

    // Swapping back for the species you had is no way round it either.
    swapTo(hub, 'squirtle');
    expect(hub.stash.listPokemon()[0].pokemon.currentHp).toBe(1);
    expect(hub.stash.listItems()).toEqual({ 'poke-ball': 4, 'raid-pack': 1 });
  });

  it('states the condition the new partner arrives in before the swap is confirmed', () => {
    const { hub } = createSpentHub();
    const swapping = hub as unknown as { reselectStarterId: string; swapArmed: boolean };

    hub.setView('reselect');
    swapping.reselectStarterId = 'charmander';
    expect(markupOf(hub)).toContain('Lv 5 · 1/18\u00a0HP');

    swapping.swapArmed = true;
    const armed = markupOf(hub);
    expect(armed).toContain('data-swap-confirm');
    expect(armed).toContain('Lv 5 · 1/18\u00a0HP');
  });

  it('says what goes once, in the question the swap asks', () => {
    // The first-missions hunt (9 Dec 2026): the brief asked "just as hurt?"
    // over a partner at full HP, SWAP's help said "You will be asked once more
    // before anything is released.", and the question said "This cannot be
    // undone. It is gone for good." under a brief that had said "goes for good".
    const { hub } = createSpentHub();
    const swapping = hub as unknown as { reselectStarterId: string; swapArmed: boolean };
    hub.setView('reselect');
    swapping.reselectStarterId = 'charmander';

    const choosing = markupOf(hub);
    expect(choosing).toContain('<p class="starter-brief">Swap Squirtle (Lv 5) for another starter?</p>');
    expect(choosing).toContain('data-swap-arm data-help="Swap Squirtle for Charmander. Nothing changes until you say yes."');
    expect(choosing).not.toMatch(/just as hurt|asked once more|for good/);

    swapping.swapArmed = true;
    const armed = markupOf(hub);
    expect(armed).toContain('Squirtle won\'t come back. Charmander arrives as Lv 5 · 1/18\u00a0HP.');
    expect(armed).not.toMatch(/cannot be undone|gone for good|goes for good/);
  });

  it('cannot be released by double-clicking SWAP FOR X', () => {
    // Playtest 30 4.7: the second click of a double-click landed on the armed
    // question's RELEASE button, drawn where SWAP had been.
    const { hub } = createSpentHub();
    const buttons = new Map<string, { onclick?: (event: { detail: number }) => void }>();
    const internals = hub as unknown as {
      reselectStarterId: string;
      overlay: { root: { querySelectorAll(selector: string): unknown[] }; focus: ReturnType<typeof vi.fn> };
    };
    internals.overlay.root.querySelectorAll = (selector: string) => {
      if (!selector.startsWith('[data-swap-')) return [];
      const button = buttons.get(selector) ?? {};
      buttons.set(selector, button);
      return [button];
    };
    const click = (selector: string, detail: number): void => buttons.get(selector)!.onclick!({ detail });
    let now = 1_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);

    hub.setView('reselect');
    internals.reselectStarterId = 'charmander';
    hub.render();
    click('[data-swap-arm]', 1);
    // Keep stands in the seat the swap button had: last in the bar.
    expect(markupOf(hub)).toMatch(/data-swap-confirm[\s\S]*data-swap-cancel/);

    now += 120;
    click('[data-swap-confirm]', 2);
    expect(hub.stash.listPokemon()[0].pokemon.base.id).toBe('squirtle');
    expect(internals.overlay.focus).toHaveBeenLastCalledWith('[data-swap-cancel]');

    // A deliberate click, once the double-click is over, still swaps.
    now += RELEASE_ARMING_MS;
    click('[data-swap-confirm]', 1);
    expect(hub.stash.listPokemon()[0].pokemon.base.id).toBe('charmander');
    vi.restoreAllMocks();
  });

  it('lets the keyboard confirm a swap straight away', () => {
    const { hub } = createSpentHub();
    const buttons = new Map<string, { onclick?: (event: { detail: number }) => void }>();
    const internals = hub as unknown as {
      reselectStarterId: string;
      overlay: { root: { querySelectorAll(selector: string): unknown[] } };
    };
    internals.overlay.root.querySelectorAll = (selector: string) => {
      if (!selector.startsWith('[data-swap-')) return [];
      const button = buttons.get(selector) ?? {};
      buttons.set(selector, button);
      return [button];
    };
    hub.setView('reselect');
    internals.reselectStarterId = 'charmander';
    hub.render();
    buttons.get('[data-swap-arm]')!.onclick!({ detail: 0 });
    // A key's click carries no detail: reaching RELEASE from KEEP is already deliberate.
    buttons.get('[data-swap-confirm]')!.onclick!({ detail: 0 });
    expect(hub.stash.listPokemon()[0].pokemon.base.id).toBe('charmander');
  });
});

describe('Brock', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  function markupOf(hub: HubInternals): string {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  }

  /** A stored mid-game save: a partner, three catches, spare kit and materials, these upgrades. */
  function createWorkshopHub(workshopUpgrades: readonly string[] = []): {
    hub: HubInternals;
    start: ReturnType<typeof vi.fn>;
    storage: MemoryStorage;
  } {
    const storage = new MemoryStorage();
    const stash = createStartingStash(CHARMANDER);
    stash.addPokemon(new Pokemon(PIDGEY, 4), 'pidgey-1');
    stash.addPokemon(new Pokemon(PIDGEY, 5), 'pidgey-2');
    stash.addPokemon(new Pokemon(BULBASAUR, 6), 'bulbasaur-9');
    stash.addItem('poke-ball', 4);
    stash.addItem('potion', 4);
    stash.addItem('great-ball', 3);
    stash.addItem('antidote', 3);
    stash.addItem('parts-crate', 5);
    stash.addItem('mooring-rope', 1);
    stash.addItem('radio-valve', 3);
    new SaveManager(storage).save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
      raidProgress: {
        firstContractExtracted: true,
        completedContracts: [FIRST_CONTRACT_ID],
        unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
        workshopUpgrades: [...workshopUpgrades],
        defeatedBosses: [],
        reachedInsertions: [],
        standingContractsBanked: 0,
        giftsReceived: [],
      },
      freeHealDay: healDayOf(new Date()),
    });
    const { hub, start } = createHub(DEFAULT_RAID_PROGRESS, storage);
    return { hub, start, storage };
  }

  it("stands the Day-Care and the Trader on the wood floor, and not Oak's own screens", () => {
    const { hub } = createWorkshopHub();
    const floor = (hub as unknown as { overlay: { root: { classList: { toggle: ReturnType<typeof vi.fn> } } } }).overlay.root.classList.toggle;
    hub.init({ view: 'trades' });
    for (const view of ['daycare', 'trades'] as const) {
      hub.setView(view);
      markupOf(hub);
      expect(floor).toHaveBeenLastCalledWith('wood-floor', true);
    }
    hub.setView('wallmap');
    markupOf(hub);
    expect(floor).toHaveBeenLastCalledWith('wood-floor', false);
  });

  it('deploys with a second protected Pokémon, the beacon and the mast once they are built', () => {
    const { hub, start } = createWorkshopHub([
      'secure-locker-1',
      'secure-locker-2',
      'beacon',
      'radio-mast',
    ]);
    hub.flow.togglePokemon('charmander-1');
    hub.flow.togglePokemon('pidgey-1');
    hub.flow.togglePokemon('pidgey-2');
    // Both lockers together are a 4x2 container, which is exactly two
    // first-stage Pokemon at four squares each - the second slot and the room
    // for it arrive on the same rung, or the slot would be unusable.
    for (const stored of [...hub.flow.securedPokemon]) {
      hub.flow.toggleSecurePokemon(stored.id);
    }
    // The Charmander is the partner, in its own place, so both slots go to
    // the Pidgey and the partner takes none of the eight squares.
    hub.flow.toggleSecurePokemon('pidgey-1');
    hub.flow.toggleSecurePokemon('pidgey-2');
    expect(hub.flow.secureCells).toEqual({ used: 8, total: 8 });
    expect(hub.flow.partnerOnRaid?.pokemon.base.id).toBe('charmander');
    readyToDeploy(hub);

    deploy(hub, start);

    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.stashSecureSlot.pokemonIds).toEqual(['pidgey-1', 'pidgey-2']);
    expect(runSession.secureSlot.pokemon).toHaveLength(2);
    expect(runSession.secureSlot.partner?.base.id).toBe('charmander');
    expect(runSession.workshopUpgrades).toContain('radio-mast');
    expect(runSession.plan?.extractionPoints.filter((point) => point.label === 'BEACON')).toMatchObject([
      { mapId: 'floodplain-relay', unlockAtMs: RAID_DURATION_MS / 2 },
    ]);
  });

  it('deploys from a base with nothing built exactly as before', () => {
    const { hub, start } = createWorkshopHub();
    hub.flow.togglePokemon('charmander-1');
    readyToDeploy(hub);

    deploy(hub, start);

    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.workshopUpgrades).toEqual([]);
    expect(runSession.plan?.extractionPoints.some((point) => point.label === 'BEACON')).toBe(false);
  });

});

/**
 * Playtest 3, B6d: clicking "Enter the raid" shortly after arriving on the final
 * check did nothing, and a second click worked. Reproduced in a browser: a
 * status line raised on an earlier step re-rendered the whole screen 2.2s
 * later, and a render between mousedown and mouseup replaces the button the
 * press began on, so no click is ever dispatched.
 */
describe('taking a status line down', () => {
  function hubWithRenderCount() {
    const { hub } = createHub();
    let renders = 0;
    let html = '';
    const removed = vi.fn();
    const root = {
      get innerHTML() { return html; },
      set innerHTML(value: string) { html = value; renders += 1; },
      querySelector: (selector: string) => (selector === PIXEL_STATUS_SELECTOR ? { remove: removed } : null),
      querySelectorAll: () => [],
      classList: { toggle: () => false },
    };
    const timers: { callback: () => void; remove: ReturnType<typeof vi.fn> }[] = [];
    Object.assign(hub as unknown as Record<string, unknown>, {
      overlay: { root, focus: vi.fn(), refocus: vi.fn(), redraw: (markup: string) => { root.innerHTML = markup; } },
      time: {
        delayedCall: (_ms: number, callback: () => void) => {
          const timer = { callback, remove: vi.fn() };
          timers.push(timer);
          return timer;
        },
      },
    });
    const internals = hub as unknown as { setStatus(message: string | undefined): void };
    return { hub, internals, timers, removed, renders: () => renders };
  }

  it('removes the line without rebuilding the buttons under the pointer', () => {
    const { hub, internals, timers, removed, renders } = hubWithRenderCount();
    internals.setStatus('The secure slot protects 1 item stacks.');
    const rendersWhileShown = renders();

    timers[0].callback();

    expect(renders()).toBe(rendersWhileShown);
    expect(removed).toHaveBeenCalledOnce();
    expect(statusOf(hub)).toBe('');
  });

  it('leaves a status line on the screen that raised it', () => {
    const { hub, internals, timers } = hubWithRenderCount();
    const views = hub as unknown as { setView(view: string): void };
    views.setView('trades');
    internals.setStatus('He is not looking for that one.');

    views.setView('daycare');

    expect(statusOf(hub)).toBe('');
    expect(timers[0].remove).toHaveBeenCalledOnce();
  });

  it('keeps one timer, so an old message cannot cut a new one short', () => {
    const { internals, timers } = hubWithRenderCount();
    internals.setStatus('first');
    internals.setStatus('second');

    expect(timers).toHaveLength(2);
    expect(timers[0].remove).toHaveBeenCalledOnce();
    expect(timers[1].remove).not.toHaveBeenCalled();
  });
});

describe('the wall map in Oak’s Lab', () => {
  /** What `BaseScene.openWallMap` hands over: the view, the room, and where the player stood. */
  function walkUpToTheWall(hub: HubInternals): void {
    Object.assign(hub as unknown as Record<string, unknown>, {
      enteredFrom: 'oaks-lab',
      enteredAt: { x: 6, y: 2 },
    });
    hub.setView('wallmap');
  }

  function markupOf(hub: HubInternals): string {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  }

  it('hangs every map at one scale, with a sign for every keeper beaten', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      defeatedBosses: ['floodplain-toll-keeper', 'overlook-warden'],
    });
    walkUpToTheWall(hub);
    const markup = markupOf(hub);

    for (const mapId of ['floodplain-relay', 'pallet-town', 'route-1', 'viridian-forest', 'viridian-city']) {
      expect(markup).toContain(`data-wall-map="${mapId}"`);
      expect(markup).toContain(`data-picture="wall:${mapId}"`);
    }
    // One scale for all five, and each card as wide as its map.
    expect(markup.match(/data-fit="shared"/g)).toHaveLength(5);
    expect(markup).toContain('data-picture-row="128,64,64,64,72"');
    expect(markup).toContain('TOLLMAN BRIGGS');
    expect(markup).toContain('WARDEN WREN');
    expect(markup).not.toContain('MILLER VANCE');
    expect(markup).toContain('2 of 11 bosses beaten');
  });

  it('reads one map close up, and backs out to all of them before leaving the lab', () => {
    const { hub, start } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      surveyed: walkedOnto('route-1', ['OVERLOOK GATE', 'THORN GATE']),
    });
    walkUpToTheWall(hub);
    hub.wallMapInspect = 'route-1';
    const close = markupOf(hub);
    expect(close).toContain('data-picture="wall:route-1"');
    expect(close).toContain('data-fit="own"');
    // What is on it, each with the ink the picture draws it in.
    expect(close).toContain('OVERLOOK GATE');
    expect(close).toContain('held by WARDEN WREN');
    // A Cut door has no keeper: it wants a move.
    expect(close).toContain('needs CUT');
    expect(close).not.toContain('held by CUT');
    expect(close).toContain('No boss beaten here yet');
    // Only what has been walked to is named; the rest is counted.
    expect(close).toContain(`And ${gatesForMap('route-1').length - 2} more to find.`);
    expect(close).toMatch(/\d+ ways out to find\./);

    hub.goBack();
    expect(hub.wallMapInspect).toBeUndefined();
    expect(markupOf(hub)).toContain('data-fit="shared"');

    // And out of the screen, back to the tile it was read from.
    hub.goBack();
    expect(start).toHaveBeenCalledWith('base', expect.objectContaining({ room: 'oaks-lab', at: { x: 6, y: 2 } }));
  });

  it('draws every map close up at one tile a pixel in the smallest window, whatever its name holds the column open to', () => {
    // At 640x480 the body is the smallest stage across. The picture's room is
    // what the body leaves it, or what the place's heading holds its column
    // open to - so with the room left too narrow for the biggest map, a map
    // with a short name (PALLET TOWN) was drawn at half the scale of one with
    // a long one (FLOODPLAIN RELAY), a postage stamp in an empty pane.
    const { hub } = createHub({ ...DEFAULT_RAID_PROGRESS });
    walkUpToTheWall(hub);
    for (const mapId of ['floodplain-relay', 'pallet-town', 'route-1', 'viridian-forest', 'viridian-city']) {
      hub.wallMapInspect = mapId;
      const markup = markupOf(hub);
      const read = (name: string): number => Number(new RegExp(`data-${name}="(\\d+)"`).exec(markup)?.[1]);
      expect(markup).toContain('data-fit="own"');
      const plan = planOwnFrame(
        { width: read('picture-width'), height: read('picture-height') },
        { width: read('fit-width'), height: read('fit-height') },
        { width: BASE_STAGE_WIDTH - read('fit-leave'), height: BASE_STAGE_HEIGHT },
      );
      expect({ mapId, step: plan.fit.step }).toEqual({ mapId, step: 1 });
    }
  });
});

/**
 * The shipped roster (`world/mapRoster.ts`): every map but Greystone Vale is
 * retired, so the lab sends every save there - a new one and one whose every
 * landing was on a map put away.
 */
describe('the lab with only Greystone Vale in play', () => {
  beforeEach(() => retireMapsForTests(RETIRED_MAPS));
  // The hub shares one process-wide run manager: a raid an earlier test
  // started is resolved, so this one can deploy whatever ran before it.
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });
  afterEach(() => retireMapsForTests([]));

  it('sends a save past JOY’s bag into Greystone Vale on a contract that lives there', () => {
    const { hub, start } = createHub({ ...DEFAULT_RAID_PROGRESS, cloudEarned: 1, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 0, wiped: 1 } } });

    expect(hub.flow.insertionId).toBe('greystone-vale');
    hub.flow.togglePokemon('charmander-1');
    readyToDeploy(hub);
    deploy(hub, start);

    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.insertion.id).toBe('greystone-vale');
    expect(runSession.plan?.contract?.mapId).toBe('greystone-vale');
  });

  it('turns a save whose landings are all on retired maps towards the vale, and refuses the old ones', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      firstContractExtracted: true,
      completedContracts: [FIRST_CONTRACT_ID],
      unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
    });

    expect(hub.flow.insertionId).toBe('greystone-vale');
    intoTheArena(hub);
    expect(hub.flow.insertionId).toBe('greystone-vale');
    const offered = (hub as unknown as { unlockedInsertions: readonly (readonly [string, unknown])[] }).unlockedInsertions;
    expect(offered.map(([id]) => id)).not.toContain('route-1');
  });
});

describe("Oak's wall's wildlife line", () => {
  it('keeps each kind and its level range together, and breaks only between kinds', () => {
    expect(wildlifeKinds([{ name: 'Pidgey', min: 3, max: 4 }, { name: 'Charmander', min: 4, max: 6 }])).toBe(
      '<span class="wildlife-kind">Pidgey 3-4</span> · <span class="wildlife-kind">Charmander 4-6</span>',
    );
  });
});
