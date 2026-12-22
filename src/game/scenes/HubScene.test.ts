import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
    Cameras: { Scene2D: { Events: { FADE_OUT_COMPLETE: 'camerafadeoutcomplete' } } },
  },
}));

import { Bag, MATERIAL_IDS } from '../items';
import { itemIconName } from '../ui/icons';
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
import { flowForGame, type ArenaKit } from '../base/arenaKit';
import type { RestoredGame } from '../save/SaveManager';
import { CLOUD_BANK_COUNT } from '../base/harbourCloud';
import { raidHeartbeat } from '../run/raidInFlight';
import { availableInsertionIds, frontDoorFor, requireInsertion, RUN_INSERTIONS } from '../run/runGeneration';
import { jobsForMap, noJobChoice, QUICKER_LANDING_MS, standingJobWalk } from '../objectives/standingBoard';
import { formatRecoveryClock, healDayOf } from '../hub/recovery';
import { STEP_DURATION_MS } from '../movement/stepClock';
import type { ActiveRunSession } from '../run/RunSession';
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
  SAVE_KEY,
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
import { setActiveSaveSlot } from '../dev/playtestMode';
import { RIM_MASH_MS } from '../hub/rimCard';
import { HubScene, RELEASE_ARMING_MS, RIM_REFUSED_TITLE, roomKeptFor, STALE_SAVE_REFUSAL, type HubSceneData, wildlifeKinds } from './HubScene';

describe('the lobby as a screen of the game', () => {
  function markupOf(hub: HubInternals): string {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  }

  /** Every lobby screen, on a save worn enough to show its treatment surfaces. */
  function everyScreen(): readonly string[] {
    const { hub } = createWornHub();
    const screens = [markupOf(hub)];
    hub.setView('reselect');
    screens.push(markupOf(hub));
    intoTheArena(hub);
    hub.flow.togglePokemon('charmander-1');
    hub.flow.adjustItem('potion', 1);
    screens.push(markupOf(hub));
    hub.setView('rack');
    screens.push(markupOf(hub));
    hub.setView('locker');
    screens.push(markupOf(hub));
    hub.setView('rim');
    readyToDeploy(hub);
    screens.push(markupOf(hub));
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
  setView(view: 'summary' | 'bench' | 'rack' | 'locker' | 'rim' | 'reselect' | 'workshop' | 'trader' | 'wallmap' | 'daycare' | 'trades'): void;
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
  hub.setView('bench');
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
const ON_THE_FULL_CLOCK: RaidProgress = { ...DEFAULT_RAID_PROGRESS, raidRecord: { 'greystone-vale': { deployed: 2, extracted: 2, wiped: 0 } } };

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
    counterCounts: new Map<string, number>(),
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
      close: () => calls.push('close'),
      dress: () => calls.push('dress'),
      jump: (data) => {
        world = data as WorldSceneData;
        calls.push('jump');
      },
      aim: (id) => calls.push(`aim:${id}`),
      team: () => calls.push('team'),
    };
    return { kit, calls, world: () => world };
  }

  function panelOn(view: 'rim') {
    const { hub, start } = createHub();
    const game = (hub as unknown as { savedGame: RestoredGame }).savedGame;
    const held = hallKit(game);
    hub.init({ view, kit: held.kit });
    return { hub, start, ...held };
  }

  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  it('carries on with what the hall is holding, and leaves back into the hall', () => {
    const { hub, kit, calls, start } = panelOn('rim');
    expect(hub.flow).toBe(kit.flow);
    hub.flow.togglePokemon('charmander-1');
    hub.goBack();
    expect(calls).toEqual(['close']);
    expect(start).not.toHaveBeenCalled();
    // What was chosen on one panel is still chosen on the next.
    expect(kit.flow.includesPokemon('charmander-1')).toBe(true);
  });

  // A fresh phone player, 12 Dec 2026: "+1 AT BASE" on the TEAM tile did
  // nothing when tapped, and YOUR TEAM was only found on the pad's TEAM.
  it('opens YOUR TEAM from the TEAM tile\'s +N AT BASE, for the hall to bring the card back after', () => {
    const { hub, calls } = panelOn('rim');
    const buttons = new Map<string, { onclick?: (event: { detail: number }) => void }>();
    const internals = hub as unknown as { overlay: { root: { querySelectorAll(selector: string): unknown[] } } };
    internals.overlay.root.querySelectorAll = (selector: string) => {
      if (selector !== '[data-rim-team]') return [];
      const button = buttons.get(selector) ?? {};
      buttons.set(selector, button);
      return [button];
    };
    hub.render();
    const markup = (hub as unknown as { content(): string }).content();
    expect(markup).toMatch(/<button[^>]*data-rim-team[^>]*>\+\d+ AT BASE<\/button>/);
    buttons.get('[data-rim-team]')!.onclick!({ detail: 1 });
    expect(calls).toEqual(['team']);
  });

  it('looks the plan over from the rim, and hands the raid to the hall to jump into', () => {
    const { hub, kit, calls, world, start } = panelOn('rim');
    kit.flow.togglePokemon('charmander-1');
    hub.init({ view: 'rim', kit });
    expect(hub.flow.step).toBe('confirm');
    hub.startRun();
    expect(calls).toEqual(['jump']);
    expect(start).not.toHaveBeenCalled();
    expect(world()?.party.pokemon.map((pokemon) => pokemon.base.id)).toEqual(['charmander']);
  });

  it('comes home to the same bench: home, SPACE and ENTER are all going again asks', () => {
    const { hub, kit } = panelOn('rim');
    kit.flow.togglePokemon('charmander-1');
    hub.init({ view: 'rim', kit });
    const remembered = vi.spyOn(SaveManager.prototype, 'recordBench');
    hub.startRun();
    expect(remembered).toHaveBeenCalledWith(['charmander-1']);
    remembered.mockRestore();
    const home = { ...kit.game, raidProgress: { ...kit.game.raidProgress, lastBench: ['charmander-1'] } };
    expect(flowForGame(home).party.map(({ id }) => id)).toEqual(['charmander-1']);
  });

  it('will not jump with nobody on the bench, and says so', () => {
    const { hub, kit, calls } = panelOn('rim');
    expect(hub.flow.step).toBe('loadout');
    const markup = (hub as unknown as { content(): string }).content();
    expect(markup).toContain("You haven't picked a team");
    hub.startRun();
    expect(calls).toEqual([]);
    expect(statusOf(hub)).toBe("You haven't picked a team. Pick who comes at THE BENCH.");
    expect(kit.flow.party).toEqual([]);
  });

  // Break-it test, 23 Nov 2026: a second tab's card offered JUMP IN as usual
  // while the first tab's raid went on, and said why not only on the press.
  it('heads the card with a raid another window is playing, and leaves JUMP IN to ask the browser', () => {
    const { hub, kit } = panelOn('rim');
    kit.flow.togglePokemon('charmander-1');
    hub.init({ view: 'rim', kit });
    const internals = hub as unknown as { saveManager: SaveManager; content(): string };
    const stored = internals.saveManager.load.bind(internals.saveManager);
    const load = vi
      .spyOn(internals.saveManager, 'load')
      .mockImplementation(() => ({ ...stored(), raidInFlight: { id: 'raid-elsewhere' } }) as unknown as RestoredGame);
    const live = vi.spyOn(raidHeartbeat, 'liveElsewhere').mockReturnValue(true);
    try {
      const markup = internals.content();
      const head = markup.slice(0, markup.indexOf('data-rim-about'));
      expect(head).toContain('A raid is already under way in another window. Finish it there first.');
      expect(markup).not.toMatch(/data-start[^>]*aria-disabled/);
      live.mockReturnValue(false);
      expect(internals.content()).not.toContain('another window');
    } finally {
      live.mockRestore();
      load.mockRestore();
    }
  });

  // The captain, 22 Nov 2026: home from a first raid lost in seconds, JUMP IN
  // was greyed out and the reason was small print at the card's foot.
  it('heads the card with why nobody can go when the whole team has fainted', () => {
    const { hub, kit, calls } = panelOn('rim');
    kit.flow.togglePokemon('charmander-1');
    for (const { pokemon } of kit.flow.party) {
      pokemon.currentHp = 0;
    }
    hub.init({ view: 'rim', kit });
    const markup = (hub as unknown as { content(): string }).content();
    const refusal = kit.flow.notReady ?? '';
    expect(refusal).toContain('Joy');
    const head = markup.slice(0, markup.indexOf('data-rim-about'));
    expect(head).toContain(RIM_REFUSED_TITLE);
    expect(head).toContain(refusal);
    // Said once, at the top, not again in the small print.
    expect(markup).not.toContain(`<small class="px-wrap px-warning">${refusal}`);
    hub.startRun();
    expect(calls).toEqual([]);
  });

  // Missions first-hour playtest, 6 Dec 2026: a new save's second jump
  // opened on the whole planner - the sky, the clock, the hunters, what a
  // wipe takes and what it pays - where its first had one button.
  it('sends a save’s first two raids out for a Potion, and rolls the prize from the third', () => {
    const vale = frontDoorFor('greystone-vale')!;
    const prizes = (deployed: number): Set<string> => {
      const found = new Set<string>();
      for (let raid = 0; raid < 8; raid += 1) {
        const { hub, start } = createHub({
          ...DEFAULT_RAID_PROGRESS,
          // No cloud over the vale, so every raid of the three has ground for a prize.
          cloudEarned: CLOUD_BANK_COUNT,
          unlockedInsertions: [vale.id],
          raidRecord: deployed === 0 ? {} : { 'greystone-vale': { deployed, extracted: deployed, wiped: 0 } },
        });
        hub.flow.togglePokemon('charmander-1');
        hub.flow.chooseInsertion(vale.id);
        hub.setView('rim');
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
    expect(prizes(2)).not.toEqual(new Set(['1 potion']));
  });

  it("is short on a new save's second raid - LAND, FOR or JOB, TEAM and JUMP IN - with MORE for the rest, and whole from the third", () => {
    const tiles = (markup: string): string[] => [...markup.matchAll(/data-rim-tile="([a-z]+)"/g)].map((match) => match[1]);
    const rows = (markup: string): string[] => [...markup.matchAll(/data-rim-row="([a-z]+)"/g)].map((match) => match[1]);
    const onRaid = (deployed: number) => {
      const { hub } = createHub({ ...DEFAULT_RAID_PROGRESS, raidRecord: { 'greystone-vale': { deployed, extracted: deployed, wiped: 0 } } });
      const game = (hub as unknown as { savedGame: RestoredGame }).savedGame;
      const kit: ArenaKit = { game, flow: flowForGame(game), close: () => undefined, dress: () => undefined, jump: () => undefined, aim: () => undefined, team: () => undefined };
      kit.flow.togglePokemon('charmander-1');
      hub.init({ view: 'rim', kit });
      return hub as unknown as { content(): string; rimDetails: boolean };
    };

    const second = onRaid(1);
    const short = second.content();
    expect(tiles(short)).toEqual(['team']);
    expect(rows(short)).not.toContain('sky');
    expect(short).toContain('is-short');
    expect(short).toMatch(/data-rim-more[^>]*>More</);
    expect(short).toContain('data-start');

    second.rimDetails = true;
    const opened = second.content();
    expect(tiles(opened)).toEqual(expect.arrayContaining(['team', 'clock', 'hunters', 'risk', 'job']));
    expect(rows(opened)).toContain('sky');
    expect(opened).toMatch(/data-rim-more[^>]*>Less</);

    const third = onRaid(2).content();
    expect(third).not.toContain('is-shortened');
    expect(tiles(third)).toEqual(expect.arrayContaining(['team', 'clock', 'hunters', 'risk', 'job']));
    expect(rows(third)).toContain('sky');
  });

  // Newcomer bug hunt, 6 Dec 2026: an explorer run's card has no SKY row, and
  // its keys line still said TAB JOB, SKY.
  it('names on TAB only the rows the card draws', () => {
    const tabLine = (markup: string): string => markup.slice(markup.indexOf('rim-keys'), markup.indexOf('rim-help'));
    const rowLabels = (markup: string): string[] =>
      [...markup.matchAll(/data-rim-row="([a-z]+)"/g)].map((match) => match[1]).filter((id) => id !== 'landing');
    const open = () => {
      const { hub, kit } = panelOn('rim');
      kit.flow.togglePokemon('charmander-1');
      hub.init({ view: 'rim', kit });
      return (hub as unknown as { content(): string }).content();
    };

    const whole = open();
    expect(rowLabels(whole)).toContain('sky');
    expect(tabLine(whole)).toContain('SKY');

    setActiveSaveSlot('playtest');
    try {
      const explorer = open();
      expect(rowLabels(explorer)).not.toContain('sky');
      expect(tabLine(explorer)).not.toContain('SKY');
      // TAB is named only if there is a row below LAND to go to.
      expect(tabLine(explorer).includes('>TAB<')).toBe(rowLabels(explorer).length > 0);
    } finally {
      setActiveSaveSlot('normal');
    }
  });

  it('is one small card: no list, nothing to scroll, no hidden count', () => {
    const { hub, kit } = panelOn('rim');
    kit.flow.togglePokemon('charmander-1');
    hub.init({ view: 'rim', kit });
    const markup = (hub as unknown as { content(): string }).content();
    expect(markup).not.toContain('px-scroll');
    expect(markup).not.toContain('px-list');
    expect(markup).not.toContain('px-row');
    expect(markup).not.toContain('px-subheading');
    expect(markup).toContain('data-start');
    expect(markup).toContain('data-cursor-start');
  });

  it('points at another way in from the LAND row: the pit swings round and nothing is committed', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      firstContractExtracted: true,
      completedContracts: [FIRST_CONTRACT_ID],
      unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
      defeatedBosses: ['overlook-warden'],
      reachedInsertions: ['route-1-overlook'],
    });
    const aimed: string[] = [];
    (hub as unknown as { kit: Partial<ArenaKit> }).kit = { aim: (id) => aimed.push(id) };
    hub.setView('rim');
    hub.flow.togglePokemon('charmander-1');
    hub.flow.chooseInsertion('route-1');
    const step = (by: -1 | 1): void => (hub as unknown as { stepRimRow(row: string, by: -1 | 1): void }).stepRimRow('landing', by);
    // The LAND row goes west to east, as the pit's lights lie, so the
    // overlook is one step the way it lies from the door.
    const overlook = RUN_INSERTIONS['route-1-overlook'].position;
    const door = RUN_INSERTIONS['route-1'].position;
    step(overlook.x > door.x ? 1 : -1);
    expect(hub.flow.insertionId).toBe('route-1-overlook');
    expect(aimed).toEqual(['route-1-overlook']);
    // And back again the other way.
    step(overlook.x > door.x ? -1 : 1);
    expect(hub.flow.insertionId).toBe('route-1');
    expect(() => hub.flow.deploy()).toThrow(/confirmed loadout/);
  });
});

/** The ways in the rim will point at, in the order they are offered. */
const offeredIds = (hub: HubInternals): readonly string[] =>
  (hub as unknown as { offeredWays: readonly (readonly [string, unknown])[] }).offeredWays.map(([id]) => id);

/** What is on the screen now, drawn fresh. */
const wallMapMarkup = (hub: HubInternals): string => {
  hub.render();
  return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
};

/**
 * The whole sentence a tile or row of the rim's card stands for, as its help
 * line reads it (`hub/rimCard.ts`): the `team`, `risk`, `hunters`, `job` and
 * `clock` tiles, and the `landing`, `job` and `sky` rows.
 */
function rimSays(markup: string, part: string, kind: 'tile' | 'row' = 'tile'): string {
  const match = new RegExp(`data-rim-${kind}="${part}"[^>]*?data-help="([^"]*)"`).exec(markup);
  return (match?.[1] ?? '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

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

  it('says on the loadout when no Poké Ball is packed, once the default has been taken out', () => {
    const { hub } = createHub();
    const loadout = () => {
      hub.setView('rack');
      hub.render();
      return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
    };
    expect(hub.stash.itemCount('poke-ball')).toBeGreaterThan(0);
    hub.flow.togglePokemon('charmander-1');

    // A fresh save's default packs its Potions and a few balls, so a first raid can catch something.
    expect(hub.flow.itemQuantity('poke-ball')).toBeGreaterThan(0);
    expect(loadout()).not.toContain('you can only catch with a ball you find');
    hub.flow.setItemQuantity('poke-ball', 0);
    expect(loadout()).toContain('No Poké Balls packed, so you can only catch with a ball you find out there.');

    // Packing one is the answer, and the warning goes.
    hub.flow.adjustItem('poke-ball', 1);
    expect(loadout()).not.toContain('you can only catch with a ball you find');

    // With none at base the line says that instead, since there is nothing to add.
    hub.flow.adjustItem('poke-ball', -1);
    hub.stash.removeItem('poke-ball', hub.stash.itemCount('poke-ball'));
    expect(loadout()).toContain('No Poké Balls at base, so you can only catch with a ball you find out there.');

    // A pack too full for a catch says what is short, not that it is full: it said
    // "Your pack is full" over 16 squares of 18 (the first-missions hunt, 6 Dec 2026).
    hub.stash.addItem('poke-ball', 40);
    expect(hub.flow.setItemQuantity('poke-ball', hub.flow.packLimit('poke-ball'))).toBeUndefined();
    expect(hub.flow.packHasRoomForACatch).toBe(false);
    expect(loadout()).toContain('No room in your pack for a catch: a Pokémon takes 4 squares.');
    expect(loadout()).not.toContain('pack is full');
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

  it('goes over the fence as soon as it opens when there is nothing on the card to decide, and draws no card', () => {
    const jump = vi.fn();
    const { hub, start } = createHub();
    hub.flow.togglePokemon('charmander-1');
    readyToDeploy(hub);
    const render = vi.spyOn(hub as unknown as { render: () => void }, 'render');
    const scene = hub as unknown as { kit: unknown; straightOver: boolean; startRun: () => void; deploying: boolean };
    scene.kit = { jump, flow: hub.flow };
    scene.straightOver = true;
    // What `create` does with it, past the overlay a test has no page for.
    (HubScene.prototype as unknown as { goOverIfThereIsNothingToRead: () => boolean }).goOverIfThereIsNothingToRead.call(hub);
    expect(jump).toHaveBeenCalledOnce();
    expect(render).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  });

  it('sends a save with a raid behind it into Floodplain Relay carrying a contract that lives there', () => {
    const { hub, start } = createHub({ ...DEFAULT_RAID_PROGRESS, raidRecord: { 'floodplain-relay': { deployed: 1, extracted: 0, wiped: 1 } } });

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
  /**
   * A delivery is decided at base or not at all: the drop refuses a player who
   * arrives short, and the raid is spent by then. The drop-in pane said so and
   * the final check - the last screen before the raid - did not (playtest 47).
   */
  it('names who comes on the raid on the jump screen', () => {
    // Tester 3's release blocker 3 (22 Nov 2026): '1 Pokémon to your 1' and nothing else.
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    hub.render();
    const check = (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
    expect(rimSays(check, 'team')).toMatch(/^Charmander Lv \d+[^.]* comes\./);
  });

  it('says on the final check what a delivery contract is still short of', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      firstContractExtracted: true,
      completedContracts: [FIRST_CONTRACT_ID, 'survey-the-braid'],
      unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
    });
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    hub.flow.chooseInsertion('viridian-forest');
    hub.flow.setItemQuantity('potion', 1);
    readyToDeploy(hub);
    expect(hub.flow.step).toBe('confirm');
    hub.render();
    const check = (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
    expect(check).toContain('Still short: 1 Potion');

    hub.flow.setItemQuantity('potion', 2);
    hub.render();
    expect((hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML).not.toContain(
      'Still short',
    );
  });

  it.each([
    { hour: 23, night: true, heading: 'Wildlife by night' },
    { hour: 12, night: false, heading: 'Wildlife<' },
  ])('sends a raid out at $hour:00 as a night raid: $night', ({ hour, night, heading }) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 12, hour, 0));
    try {
      const { hub, start } = createHub(ON_THE_FULL_CLOCK);
      hub.flow.togglePokemon('charmander-1');
      hub.setView('rim');
      readyToDeploy(hub);
      hub.render();
      const rim = (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
      // The rim names it, as the raid's clock chip will.
      expect(rim.includes('You have 5:00 for this night raid.')).toBe(night);
      // And Oak's wall says what is out at that hour.
      hub.setView('wallmap');
      hub.wallMapInspect = 'floodplain-relay';
      expect(wallMapMarkup(hub)).toContain(heading);
      hub.setView('rim');
      readyToDeploy(hub);
      deploy(hub, start);
      const { runSession } = start.mock.calls[0][1] as WorldSceneData;
      expect(runSession.plan?.night).toBe(night);
    } finally {
      vi.useRealTimers();
    }
  });

  it("says what Joy's healing takes off the clock as a sentence, never a sum (the first-missions hunt, 6 Dec 2026)", () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 12, 12, 0));
    try {
      const { hub } = createHub(ON_THE_FULL_CLOCK);
      const internals = hub as unknown as { savedGame: { pendingRecoveryMs: number; recoveryCarried?: boolean } };
      internals.savedGame = { ...internals.savedGame, pendingRecoveryMs: 45_000 };
      hub.flow.togglePokemon('charmander-1');
      hub.setView('rim');
      readyToDeploy(hub);
      expect(rimSays(markupOf(hub), 'clock')).toMatch(/^You have \d:\d\d for this raid: 5:00, less 0:45 for Joy's healing\.$/);
      // Healing a raid was too short to pay is still owed, and said so rather than charged again.
      internals.savedGame = { ...internals.savedGame, recoveryCarried: true };
      expect(rimSays(markupOf(hub), 'clock')).toMatch(/^You have \d:\d\d for this raid\. Joy's healing is still owed: your last raid was under \d:\d\d, too short to pay it\.$/);
      expect(markupOf(hub)).not.toMatch(/ base − |raid clock \d/);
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
    const rimAt = (hour: number, progress = ON_THE_FULL_CLOCK) => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(2026, 9, 12, hour, 0));
      const made = createHub(progress);
      made.hub.flow.togglePokemon('charmander-1');
      made.hub.setView('rim');
      readyToDeploy(made.hub);
      const rim = () => {
        made.hub.render();
        return (made.hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
      };
      return { ...made, rim, wait: (sky: string | undefined) => ((made.hub as unknown as { waitedSky: string | undefined }).waitedSky = sky) };
    };

    it.each([
      { hour: 12, offered: ['dusk', 'night'] },
      { hour: 19, offered: ['night'] },
      { hour: 23, offered: [] },
    ])('offers at $hour:00 only the skies still to come: $offered', ({ hour, offered }) => {
      try {
        const { hub, rim } = rimAt(hour);
        // The SKY row's values: now, then each sky still to come.
        expect((hub as unknown as { rimSkyChoices(): readonly (string | undefined)[] }).rimSkyChoices()).toEqual([undefined, ...offered]);
        // With nothing to wait for, its arrows are not drawn.
        expect(/class="rim-choice is-fixed" data-rim-row="sky"/.test(rim())).toBe(offered.length === 0);
      } finally {
        vi.useRealTimers();
      }
    });

    it('offers no wait before the first two raids, and gives them the short clock whole', () => {
      const deployed = (count: number): RaidProgress => ({ ...DEFAULT_RAID_PROGRESS, raidRecord: count === 0 ? {} : { 'greystone-vale': { deployed: count, extracted: count, wiped: 0 } } });
      for (const [count, clock] of [[0, 150_000], [1, 150_000], [2, 240_000]] as const) {
        try {
          const { hub, wait } = rimAt(12, deployed(count));
          wait('night');
          expect((hub as unknown as { raidClockMs: number }).raidClockMs, `after ${count} raids`).toBe(clock);
          expect((hub as unknown as { rimSkyChoices(): readonly unknown[] }).rimSkyChoices()).toHaveLength(count === 2 ? 3 : 1);
        } finally {
          vi.useRealTimers();
        }
      }
    });

    it('sends the raid out under the sky waited for, a minute short, and says both on the rim', () => {
      try {
        const { hub, start, rim, wait } = rimAt(12);
        wait('night');
        const html = rim();
        expect(html).toContain("You'll wait on the rim for full dark, which costs 1:00 of the raid clock.");
        expect(html).toContain('You have 4:00 for this night raid: 5:00, less 1:00 waiting on the rim.');
        // The SKY row says the wait, and the clock under it what it cost.
        expect(rimSays(html, 'sky', 'row')).toContain('SPACE to go now instead.');
        expect(html).toMatch(/<strong>Dark<\/strong><small class="rim-note rim-wide">WAIT 1:00/);
        expect(html).toContain('−1:00 WAIT');

        deploy(hub, start);
        const { runSession } = start.mock.calls[0][1] as WorldSceneData;
        expect(runSession.plan?.night).toBe(true);
        expect(runSession.plan?.conditions?.hour).toBe('night');
        expect(runSession.manager.snapshot().durationMs).toBe(4 * 60_000);
      } finally {
        vi.useRealTimers();
      }
    });

    it('waits for dusk as the moor wants it, and goes now again for nothing', () => {
      try {
        const { hub, start, rim, wait } = rimAt(12);
        wait('dusk');
        expect(rim()).toContain('wait on the rim for dusk, which costs');
        wait(undefined);
        expect(rim()).not.toContain("You'll wait on the rim");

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

  /**
   * An explorer run's clock is eight hours and its chip says PLAYTEST rather
   * than count them, so the final check says what that means: it printed
   * `night raid clock 480:00` (the owner's playtest, 2026-10-13).
   */
  it.each([
    { hour: 23, line: 'A night raid with no clock to beat: an explorer run lasts 8 hours.' },
    { hour: 12, line: 'A raid with no clock to beat: an explorer run lasts 8 hours.' },
  ])('says an explorer run at $hour:00 has no clock to beat rather than counting eight hours', ({ hour, line }) => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 13, hour, 0));
    setActiveSaveSlot('playtest');
    try {
      const { hub } = createHub();
      hub.flow.togglePokemon('charmander-1');
      hub.setView('rim');
      readyToDeploy(hub);
      expect(hub.flow.step).toBe('confirm');
      hub.render();
      const html = (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
      expect(html).toContain(line);
      expect(html).not.toContain('480:00');
    } finally {
      setActiveSaveSlot('normal');
      vi.useRealTimers();
    }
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

  function finalCheckOf(hub: HubInternals): string {
    hub.setView('rim');
    readyToDeploy(hub);
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  }

  /**
   * The hunter mirrors the party (`world/hunter.ts`): one Pokemon for each of
   * yours, each a rung below the one it answers. So a veteran is priced in the
   * level of the one Pokemon it meets, never in a bigger team or an earlier
   * arrival, and the final check says who is coming and with what.
   */
  it('names the hunter on the final check, and matches a veteran with one Pokemon below it', () => {
    const { hub, start } = createHub();
    hub.stash.addPokemon(new Pokemon(CHARMANDER, 16), 'veteran-1');
    hub.flow.togglePokemon('veteran-1');

    const finalCheck = finalCheckOf(hub);
    expect(finalCheck).toContain('data-hunter-tier="1"');
    expect(finalCheck).toContain('BLUE the one where you land.');
    expect(finalCheck).toContain('They bring 1 Pokémon to your 1, led by a Lv\u00a012 to your Lv\u00a016 Charmander.');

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

    const finalCheck = finalCheckOf(hub);
    expect(finalCheck).toContain('They bring 1 Pokémon to your 1, led by a Lv\u00a02 to your Lv\u00a05 Bulbasaur.');

    deploy(hub, start);
    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.hunter.teamTierOffset).toBe(0);
  });

  it('sends the next hunter on the next raid, and names them before it starts', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      raidRecord: { 'floodplain-relay': { deployed: 1, extracted: 1, wiped: 0 } },
    });
    hub.flow.togglePokemon('bulbasaur-1');
    finalCheckOf(hub);
    // The second raid's card is short, and who hunts is behind its MORE.
    (hub as unknown as { rimDetails: boolean }).rimDetails = true;
    hub.render();

    expect((hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML).toContain('LORELEI the one where you land.');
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
    completedContracts: RAID_CONTRACTS.map((contract) => contract.id),
    unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
    standingContractsBanked,
  });
  const markupOf = (hub: HubInternals): string => {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  };

  it.each([
    ['a raised contract', (contract: RaidContract) => contract.hunterPressure === 1],
    ['a contract with no pressure on it', (contract: RaidContract) => contract.hunterPressure === undefined],
    ['a contract on a map a player made', (contract: RaidContract) => contract.mapId === PUBLISHED_FIXTURE_MAP_ID],
  ] as const)(
    'prices %s on the final check and sends that same hunter into the raid',
    (_name, isTheOne) => {
      const progress = chainBanked(2);
      const contract = standingBoard(progress).find(isTheOne)!;
      const pressure = contract.hunterPressure;
      const tier = (pressure ?? 0) + 1;
      const insertion = frontDoorFor(contract.mapId)!;
      const { hub, start } = createHub(progress);
      hub.flow.togglePokemon('bulbasaur-1');
      hub.flow.chooseInsertion(insertion.id);
      hub.setView('rim');
      readyToDeploy(hub);

      const finalCheck = markupOf(hub);
      expect(finalCheck).toContain(`data-hunter-tier="${tier}"`);
      expect(finalCheck.includes('This job brings them ')).toBe(pressure !== undefined);

      deploy(hub, start);
      const { runSession } = start.mock.calls[0][1] as WorldSceneData;
      expect(runSession.plan?.contract?.id).toBe(contract.id);
      expect(runSession.plan?.hunter.teamTierOffset).toBe(tier - 1);
    },
  );

  it('says how much of the clock the job on the board is just walking (characters bug hunt, 11 Nov 2026)', () => {
    // A dispatch 900 steps long is 2:15 of a 5:00 raid, and a player used to
    // find that out only by running out of clock.
    const progress = chainBanked(2);
    const contract = standingBoard(progress)[0];
    const insertion = frontDoorFor(contract.mapId)!;
    const walk = standingJobWalk(contract, insertion.position, progress)!;
    expect(walk).toBeGreaterThan(0);
    const { hub } = createHub(progress);
    hub.flow.togglePokemon('bulbasaur-1');
    hub.flow.chooseInsertion(insertion.id);
    hub.setView('rim');

    // And what to allow: the straight walk alone is a floor, and players who
    // trusted it took two to three times as long (tester 4, 22 Nov 2026).
    expect(markupOf(hub)).toContain(
      `Walked straight with no stops, it takes ${formatRecoveryClock(walk * STEP_DURATION_MS)} of your 5:00; allow ${formatRecoveryClock(walk * STEP_DURATION_MS * 2.5)}.`,
    );
  });

  it('says in red when what to allow for the job is longer than the raid (AI playtest, 23 Nov 2026)', () => {
    // "2:45 of your 4:00; allow 6:52" was offered first and taken by a friend
    // who had not done the sum.
    const progress = chainBanked(2);
    const contract = standingBoard(progress)[0];
    const insertion = frontDoorFor(contract.mapId)!;
    // Under every job's allowance: a job that fits would be offered first.
    const allowMs = Math.min(
      ...jobsForMap(contract.mapId, progress).map((job) => standingJobWalk(job, insertion.position, progress)! * STEP_DURATION_MS * 2.5),
    );
    const { hub } = createHub(progress);
    hub.flow.togglePokemon('bulbasaur-1');
    hub.flow.chooseInsertion(insertion.id);
    hub.setView('rim');
    expect(markupOf(hub)).not.toContain('That is longer than this raid.');

    Object.defineProperty(hub, 'raidClockMs', { get: () => allowMs - 1_000 });
    hub.setView('rim');
    const markup = markupOf(hub);
    expect(markup).toContain('That is longer than this raid.');
    // The JOB row's value, and the PAYS tile, in red.
    expect(markup).toContain('class="rim-choice is-warn" data-rim-row="job"');
    expect(markup).toContain('LONGER THAN THE RAID');
  });

  it('offers a job that fits the raid first, ahead of a longer one the board deals (the veteran hunt, 2 Dec 2026)', () => {
    const progress = chainBanked(2);
    const insertion = frontDoorFor('greystone-vale')!;
    const jobs = jobsForMap('greystone-vale', progress);
    expect(jobs).toHaveLength(2);
    const allow = jobs.map((job) => standingJobWalk(job, insertion.position, progress)! * STEP_DURATION_MS * 2.5);
    expect(allow[0]).not.toBe(allow[1]);
    const shorter = allow[0] < allow[1] ? jobs[0] : jobs[1];
    const { hub } = createHub(progress);
    hub.flow.togglePokemon('bulbasaur-1');
    hub.flow.chooseInsertion(insertion.id);
    // A clock that fits the shorter job and not the longer.
    Object.defineProperty(hub, 'raidClockMs', { get: () => (allow[0] + allow[1]) / 2 });
    hub.setView('rim');
    const markup = markupOf(hub);
    expect(markup).toMatch(new RegExp(`data-rim-row="job"[^>]*>.*?<span class="rim-choice-value">${shorter.name}</span>`));
    expect(markup).not.toContain('LONGER THAN THE RAID');
  });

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
  ] as const)('lets the rim take %s instead, and the raid carries what was chosen', (_name, pick) => {
    const progress = { ...chainBanked(2), cloudEarned: CLOUD_BANK_COUNT, cloudLifted: CLOUD_BANK_COUNT };
    const jobs = jobsForMap('greystone-vale', progress);
    expect(jobs).toHaveLength(2);
    const insertion = frontDoorFor('greystone-vale')!;
    const { hub, start } = createHub(progress);
    hub.flow.togglePokemon('bulbasaur-1');
    hub.flow.chooseInsertion(insertion.id);
    hub.setView('rim');
    readyToDeploy(hub);

    // The JOB row holds the board's job, the second, and none, in that order.
    const internals = hub as unknown as { rimJobChoices(id: string): readonly string[]; stepRimRow(row: string, by: -1 | 1): void };
    expect(internals.rimJobChoices(insertion.id)).toEqual([jobs[0].id, jobs[1].id, noJobChoice(jobs)]);
    expect(rimSays(markupOf(hub), 'job', 'row')).toContain(`${jobs[0].name}: `);

    // Right once is the second job, twice is none.
    internals.stepRimRow('job', 1);
    if (pick === 'none') {
      internals.stepRimRow('job', 1);
    }
    const chosen = markupOf(hub);
    if (pick === 'none') {
      expect(rimSays(chosen, 'job', 'row')).toContain('None this raid: nothing to fetch.');
      expect(chosen).toMatch(/data-rim-row="job".*?No job/);
    } else {
      expect(rimSays(chosen, 'job', 'row')).toContain(`${jobs[1].name}: `);
    }

    deploy(hub, start);
    const { runSession } = start.mock.calls[0][1] as WorldSceneData;
    expect(runSession.plan?.contract?.id).toBe(pick === 'none' ? undefined : jobs[1].id);
  });

  /**
   * Free play after the ladder's first two missions (the guided-missions
   * plan): the mission in hand rides first on the rim's row, on Oak's red
   * ribbon, and is followed unless a job or nothing is chosen; until Oak's Lab
   * wakes, Oak reads one job at the rail and his cork board offers no second.
   */
  describe('with OAK’S PARCEL in hand and the lab still under cloud', () => {
    const progress = (): RaidProgress => ({
      ...chainBanked(2),
      cloudEarned: 2,
      cloudLifted: 2,
      errands: [
        { id: 'medicine-bag', status: 'completed', found: 1, lossesHeard: 1 },
        { id: 'bolthole-key', status: 'completed', found: 1, lossesHeard: 1 },
        { id: 'oaks-parcel', status: 'started', found: 0, lossesHeard: 0 },
      ],
    });
    const atTheRim = () => {
      const { hub, start } = createHub(progress());
      const insertion = frontDoorFor('greystone-vale')!;
      hub.flow.togglePokemon('bulbasaur-1');
      hub.flow.chooseInsertion(insertion.id);
      hub.setView('rim');
      readyToDeploy(hub);
      const internals = hub as unknown as { rimJobChoices(id: string): readonly string[]; stepRimRow(row: string, by: -1 | 1): void };
      return { hub, start, insertion, internals };
    };

    it('rides the mission first, then the one job Oak reads, then nothing', () => {
      const { hub, insertion, internals } = atTheRim();
      const jobs = jobsForMap('greystone-vale', progress());
      expect(jobs).toHaveLength(2);
      const choices = internals.rimJobChoices(insertion.id);
      expect(choices).toHaveLength(3);
      expect(choices[0]).toBe('mission');
      const markup = markupOf(hub);
      expect(markup).toMatch(/data-rim-row="job"[^]*?rim-choice-label">For<[^]*?class="mission-ribbon[^]*?OAK.{1,6}S PARCEL/);
      expect(rimSays(markup, 'job', 'row')).toContain('The compass will lead you to it.');
    });

    it('sends the raid out for the parcel with no job, its ride not held', () => {
      const { hub, start } = atTheRim();
      deploy(hub, start);
      const { runSession } = start.mock.calls[0][1] as WorldSceneData;
      expect(runSession.plan?.contract).toBeUndefined();
      expect(runSession.plan?.guidedMission?.errandId).toBe('oaks-parcel');
      expect(runSession.plan?.guidedMission?.held).toBeUndefined();
    });

    it('carries the job instead once it is chosen', () => {
      const chosen = atTheRim();
      chosen.internals.stepRimRow('job', 1);
      deploy(chosen.hub, chosen.start);
      const job = (chosen.start.mock.calls[0][1] as WorldSceneData).runSession.plan;
      expect(job?.contract).toBeDefined();
      expect(job?.guidedMission).toBeUndefined();
    });

    it('follows nothing once nothing is chosen', () => {
      const none = atTheRim();
      none.internals.stepRimRow('job', -1);
      expect(rimSays(markupOf(none.hub), 'job', 'row')).toContain('None this raid');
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
        { id: 'bolthole-key', status: 'started', found: 0, lossesHeard: 0 },
      ],
    };
    const { hub, start } = createHub(progress);
    const insertion = frontDoorFor('greystone-vale')!;
    hub.flow.togglePokemon('bulbasaur-1');
    hub.flow.chooseInsertion(insertion.id);
    hub.setView('rim');
    readyToDeploy(hub);
    expect((hub as unknown as { rimJobChoices(id: string): readonly string[] }).rimJobChoices(insertion.id)).toEqual(['mission']);
    expect(rimSays(markupOf(hub), 'job', 'row')).toContain("Every ride home waits until it's in your pack.");
    deploy(hub, start);
    const { plan } = (start.mock.calls[0][1] as WorldSceneData).runSession;
    expect(plan?.contract).toBeUndefined();
    expect(plan?.guidedMission).toMatchObject({ errandId: 'bolthole-key', held: true });
  });

  // Lost with the last raid, the key waits in its bag where the player fell,
  // and the rim offered THE CASE in the mission's place (missions first-hour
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
    hub.setView('rim');
    readyToDeploy(hub);
    expect((hub as unknown as { rimJobChoices(id: string): readonly string[] }).rimJobChoices(insertion.id)).toEqual(['mission']);
    deploy(hub, start);
    const { plan } = (start.mock.calls[0][1] as WorldSceneData).runSession;
    expect(plan?.contract).toBeUndefined();
    expect(plan?.guidedMission).toMatchObject({ errandId: 'bolthole-key', itemId: 'bolthole-key', cache: LOST_HAUL_BAG_ID, held: true });
  });

  /**
   * A job's stops are placed off the front door, so from a landing across the
   * map it can be most of the raid: the north bug hunt (11 Nov 2026) took a
   * survey in the west and centre of the vale from the Rest House, at its far
   * east, with nothing on the rim but the walk. Now it names the way in that
   * walks it quickest, when one on offer saves half a minute or more.
   */
  it('names a way in that walks the job much quicker than the one chosen (north bug hunt, 11 Nov 2026)', () => {
    // Two missions home, so the portal's cloud is off the open vale (`valeCloud.ts`).
    const progress = { ...chainBanked(6), reachedInsertions: ['greystone-vale-the-dam', 'greystone-vale-farmhouse', 'greystone-vale-moor-top'], cloudEarned: 2 };
    const contract = standingBoard(progress).find((one) => one.mapId === 'greystone-vale')!;
    const ways = availableInsertionIds(progress)
      .map((id) => requireInsertion(id))
      .filter((way) => way.mapId === contract.mapId);
    const walks = ways.map((way) => ({ way, walk: standingJobWalk(contract, way.position, progress)! }));
    const slowest = walks.reduce((one, other) => (other.walk > one.walk ? other : one));
    const quickest = walks.reduce((one, other) => (other.walk < one.walk ? other : one));
    // The case the hunt met: one way in is a long way round, another much nearer.
    expect((slowest.walk - quickest.walk) * STEP_DURATION_MS).toBeGreaterThanOrEqual(QUICKER_LANDING_MS);
    const { hub } = createHub(progress);
    hub.flow.togglePokemon('bulbasaur-1');
    hub.flow.chooseInsertion(slowest.way.id);
    hub.setView('rim');
    expect(markupOf(hub)).toContain(
      `From ${quickest.way.label} it takes ${formatRecoveryClock(quickest.walk * STEP_DURATION_MS)}.`,
    );
    // From the quickest, nothing more is said.
    hub.flow.chooseInsertion(quickest.way.id);
    expect(markupOf(hub)).not.toMatch(/From [A-Z' ]+ it takes/);
  });
});

describe('what the base screen leads with', () => {
  /** The markup the lobby actually renders, for the view it is currently on. */
  function markupOf(hub: HubInternals): string {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  }

  /** A save exactly as a new player has it: one starter, nothing lost yet. */
  function createFreshHub(): HubInternals {
    const { hub } = createHub();
    const stash = hub.stash;
    for (const stored of stash.listPokemon().slice(1)) {
      stash.removePokemon(stored.id);
    }
    return hub;
  }

  it("says in Brock's title bar what his parts come to at base, each by its picture", () => {
    const hub = createFreshHub();
    hub.setView('workshop');
    const aside = /class="px-title-aside">([\s\S]*?)<\/div>/.exec(markupOf(hub))?.[1] ?? '';
    const parts = MATERIAL_IDS.filter((itemId) => hub.stash.itemCount(itemId) > 0);
    if (parts.length === 0) {
      expect(aside).toBe('No parts yet');
    } else {
      expect(aside.startsWith('Parts ')).toBe(true);
      for (const itemId of parts) {
        expect(aside).toContain(`${itemIconName(itemId)}.png`);
      }
    }
  });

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

  it('lets each panel of the hall be left by the X on its title bar, with no Done button beside it', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    for (const panel of ['bench', 'rack', 'locker'] as const) {
      hub.setView(panel);
      const markup = markupOf(hub);
      expect(markup.slice(0, markup.indexOf('</header>'))).toContain('class="px-close" data-close');
      expect(markup).not.toContain('>Done<');
    }
    hub.setView('rim');
    const rim = markupOf(hub);
    expect(rim.slice(rim.indexOf('confirm-bar'))).toContain('data-start');
    expect(rim.slice(0, rim.indexOf('confirm-bar'))).not.toContain('data-start');
  });

  it('says at the rim what a wipe would take and what comes home', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.flow.setItemQuantity('potion', 3);
    hub.setView('rim');
    readyToDeploy(hub);
    const rim = markupOf(hub);
    // The pack and three Potions go; the Charmander filled the locker.
    // Said as a sentence says it, never "At risk: the Raid Pack, Potion ×3" (the first-missions hunt, 6 Dec 2026).
    expect(rimSays(rim, 'risk')).toMatch(/^A wipe takes your Raid Pack, 3 Potions[, ]/);
    expect(rimSays(rim, 'risk')).not.toMatch(/×|At risk:|Safe:/);
    expect(rimSays(rim, 'risk')).toMatch(/, but never Charmander\.$/);
  });

  it('tells two of a kind apart by level on the Safe line, as the Team line does', () => {
    // 'Pidgey Lv 6 comes. Pidgey Lv 4 stays home' over 'Safe: Pidgey' said
    // neither which one the locker keeps (scenario loop, 23 Nov 2026).
    const { hub } = createHub();
    const stash = (hub as unknown as { stash: { addPokemon(pokemon: Pokemon, id: string): void } }).stash;
    stash.addPokemon(new Pokemon(PIDGEY, 6), 'pidgey-6');
    stash.addPokemon(new Pokemon(PIDGEY, 4), 'pidgey-4');
    hub.flow.togglePokemon('pidgey-6');
    hub.setView('rim');
    readyToDeploy(hub);
    const rim = markupOf(hub);
    expect(rim).toContain('Pidgey Lv 6 comes.');
    // One of a kind keeps its bare name.
    expect(rim).toContain('Charmander and Pidgey Lv 4 stay home');
    expect(rimSays(rim, 'team')).toContain("A wipe can't touch Pidgey Lv 6.");
  });

  it('says at the rim who a wipe would lose for good, and never the partner, which is always safe', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    expect(markupOf(hub)).not.toContain('gone for good');
    hub.flow.toggleSecurePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    expect(rimSays(markupOf(hub), 'risk')).toContain('Charmander would be gone for good.');
    // The partner has a place of its own beside the container (11 Nov 2026,
    // option B), so marking the Charmander as the partner moves it from the
    // losses to what is safe - the hunt's "(your partner): lost for good" is gone.
    (hub as unknown as { stash: { adoptPartner(id: string): void } }).stash.adoptPartner('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    expect(markupOf(hub)).not.toContain('gone for good');
    expect(rimSays(markupOf(hub), 'team')).toContain("A wipe can't touch Charmander (your partner)");
  });

  it('says nothing in red at the rim about a wipe when nobody can go (first-hour hunt 2, finding 3)', () => {
    const { hub } = createHub();
    for (const stored of hub.stash.listPokemon()) {
      stored.pokemon.takeDamage(stored.pokemon.maxHp);
    }
    hub.setView('rim');
    hub.render();
    const rim = markupOf(hub);
    expect(rim).toContain('Joy can revive them');
    expect(rim).not.toContain('a wipe costs you everything');
    expect(rim).not.toContain('Safe:');
    expect(rim).not.toContain("can't touch");
  });

  it('says at the rim, with no one safe, that a wipe costs what you take rather than everything', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.flow.toggleSecurePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    expect(rimSays(markupOf(hub), 'team')).toContain('Nothing you take is safe from a wipe.');
  });

  it('warns on the card of a badly hurt team, with the cursor on its first row', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    const { pokemon } = hub.flow.party[0];
    pokemon.takeDamage(pokemon.currentHp - 1);
    pokemon.primaryStatus = 'burn';
    hub.setView('rim');
    readyToDeploy(hub);
    const rim = markupOf(hub);
    expect(rimSays(rim, 'team')).toMatch(/comes\. .* is at 1\/\d+ and burned/);
    expect(rim).toMatch(/<button data-cursor-start class="rim-choice[^"]*" data-rim-row="landing"/);
    expect(rim).not.toMatch(/data-start data-cursor-start/);
  });

  // The first session's look, 9 Dec 2026: a second session opened with
  // CHARMANDER at 6/18, and a card that keeps its tiles behind DETAILS kept the
  // team's there too - the landing was the first place HP showed. A hurt
  // team's card is marked, and `style.css` keeps its team tile out.
  it("marks a hurt team's card so its team tile stays out where the tiles wait behind DETAILS", () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    expect(markupOf(hub)).not.toContain('is-hurt');
    const { pokemon } = hub.flow.party[0];
    pokemon.takeDamage(pokemon.currentHp - Math.floor(pokemon.maxHp / 3));
    const rim = markupOf(hub);
    expect(rim).toMatch(/class="[^"]*rim-card[^"]*is-hurt/);
    expect(rim).toMatch(/data-rim-tile="team"[\s\S]*?HURT/);
    expect(rimSays(rim, 'team')).toMatch(/is at \d+\/\d+/);
  });


  /**
   * Presses `key` on the rim with the highlight on `on` - JUMP IN (`start`) or
   * one of the card's rows - and answers where the highlight is afterwards,
   * and whether JUMP IN was pressed (`HubScene.rimKey`). The press comes
   * `restMs` after the one before, by default long enough not to be a mash.
   */
  function pressOnTheRim(hub: HubInternals, on: string, key: string, shiftKey = false): string {
    return pressOnTheRimFully(hub, on, key, shiftKey).at;
  }

  let rimClock = 0;

  function pressOnTheRimFully(
    hub: HubInternals,
    on: string,
    key: string,
    shiftKey = false,
    restMs = RIM_MASH_MS,
  ): { at: string; jumped: boolean; winked: boolean } {
    rimClock += restMs;
    const clock = vi.spyOn(performance, 'now').mockReturnValue(rimClock);
    const document = { activeElement: null as unknown };
    let jumped = false;
    let winked = false;
    const make = (name: string) => {
      const control = {
        name,
        tagName: 'BUTTON',
        dataset: name === 'start' ? {} : { rimRow: name },
        hasAttribute: () => false,
        matches: () => false,
        closest: () => null,
        getBoundingClientRect: () => ({}),
        classList: {
          add: (token: string) => {
            winked ||= name === 'start' && token === 'is-pointed';
          },
          remove: () => undefined,
        },
        focus: () => {
          document.activeElement = control;
        },
        click: () => {
          jumped = true;
        },
      };
      return control;
    };
    const start = make('start');
    const rows = new Map(['landing', 'job', 'sky'].map((name) => [name, make(name)]));
    const root = (hub as unknown as { overlay: { root: { querySelectorAll: (selector: string) => unknown[]; querySelector: (selector: string) => unknown } } }).overlay.root;
    const saved = { all: root.querySelectorAll, one: root.querySelector };
    root.querySelectorAll = (selector) =>
      selector === '[data-rim-row], .rim-actions button' ? [...rows.values(), start] : selector === '.rim-actions button' ? [start] : saved.all(selector);
    root.querySelector = (selector) =>
      selector === '.rim-actions [data-start]' ? start : (rows.get(/data-rim-row="(\w+)"/.exec(selector)?.[1] ?? '') ?? null);
    document.activeElement = on === 'start' ? start : rows.get(on);
    vi.stubGlobal('document', document);
    try {
      (hub as unknown as { handleKey(event: KeyboardEvent): void }).handleKey({ key, shiftKey, preventDefault: () => undefined } as KeyboardEvent);
    } finally {
      vi.unstubAllGlobals();
      clock.mockRestore();
      root.querySelectorAll = saved.all;
      root.querySelector = saved.one;
    }
    return { at: (document.activeElement as { name: string } | undefined)?.name ?? 'nothing', jumped, winked };
  }

  // The second characters hunt of 11 Nov 2026, finding 1: a hurt team's card
  // opened away from JUMP IN and nothing said how to reach it. Tab walks down
  // the card to it, and the arrows never move the highlight.
  it('lets a hurt team Tab down the card to JUMP IN, and the arrows never move the highlight', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    const { pokemon } = hub.flow.party[0];
    pokemon.takeDamage(pokemon.currentHp - 1);
    hub.setView('rim');
    readyToDeploy(hub);
    const landing = hub.flow.insertionId;
    expect(pressOnTheRim(hub, 'landing', 'Tab')).toBe('job');
    expect(pressOnTheRim(hub, 'sky', 'Tab')).toBe('start');
    expect(pressOnTheRim(hub, 'start', 'Tab')).toBe('landing');
    expect(pressOnTheRim(hub, 'landing', 'Tab', true)).toBe('start');
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      expect(pressOnTheRim(hub, 'landing', key)).toBe('landing');
    }
    expect(hub.flow.insertionId).toBe(landing);
  });

  // Every card opens off JUMP IN: a press meant for the screen before never
  // spends the raid, so the first Enter only puts the highlight on JUMP IN,
  // from a row or from nothing at all.
  it('takes two Enters to jump with a hurt team, and one with the highlight on JUMP IN', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    const { pokemon } = hub.flow.party[0];
    pokemon.takeDamage(pokemon.currentHp - 1);
    hub.setView('rim');
    readyToDeploy(hub);
    expect(pressOnTheRimFully(hub, 'landing', 'Enter')).toMatchObject({ at: 'start', jumped: false });
    expect(pressOnTheRimFully(hub, 'nothing', 'Enter')).toMatchObject({ at: 'start', jumped: false });
    expect(pressOnTheRimFully(hub, 'start', 'Enter')).toMatchObject({ at: 'start', jumped: true });
  });

  // The launch playtest, 11 Dec 2026: from the second raid on, SPACE only
  // winked JUMP IN and let go of it, so SPACE, SPACE, SPACE never went (Sam,
  // and Tilly on her retry). SPACE is ENTER on the card: the first press puts
  // the gold ring on JUMP IN with a wink, the next one jumps.
  it('takes SPACE as ENTER: the first puts the ring on JUMP IN, the next jumps', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    const landing = hub.flow.insertionId;
    expect(pressOnTheRimFully(hub, 'landing', ' ')).toEqual({ at: 'start', jumped: false, winked: true });
    expect(pressOnTheRimFully(hub, 'nothing', ' ')).toEqual({ at: 'start', jumped: false, winked: true });
    expect(pressOnTheRimFully(hub, 'start', ' ')).toEqual({ at: 'start', jumped: true, winked: false });
    expect(hub.flow.insertionId).toBe(landing);
    // On JOB or SKY the card leaves SPACE alone, and the row is stepped by it as
    // before (`overlayKeyboard.pressFocusedButton`).
    const rimKey = (hub as unknown as { rimKey(event: KeyboardEvent): boolean }).rimKey.bind(hub);
    const spaceTaken = (activeElement: unknown): boolean => {
      vi.stubGlobal('document', { activeElement });
      try {
        return rimKey({ key: ' ', shiftKey: false } as KeyboardEvent);
      } finally {
        vi.unstubAllGlobals();
      }
    };
    expect(spaceTaken({ tagName: 'BUTTON', dataset: { rimRow: 'job' } })).toBe(false);
  });

  // The fix's own phone run, 11 Dec 2026: a phone held upright opens the card
  // on MORE, and SPACE there turned it to LESS and back, 115 times, and never
  // jumped. SPACE is ENTER on whatever the card opened on; once Tab has taken
  // the highlight to a button, SPACE presses that button.
  it('takes SPACE as ENTER on the button the card opened on, and presses one Tab went to', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    const internals = hub as unknown as { rimKey(event: KeyboardEvent): boolean; rimTabbed: boolean };
    const more = { tagName: 'BUTTON', dataset: {} };
    const spaceTaken = (): boolean => {
      vi.stubGlobal('document', { activeElement: more });
      try {
        return internals.rimKey({ key: ' ', shiftKey: false } as KeyboardEvent);
      } finally {
        vi.unstubAllGlobals();
      }
    };
    expect(internals.rimTabbed).toBe(false);
    expect(spaceTaken()).toBe(true);
    pressOnTheRim(hub, 'landing', 'Tab');
    expect(internals.rimTabbed).toBe(true);
    expect(spaceTaken()).toBe(false);
  });

  // SPACE is the key mashed through Oak's words at the rail, so a mash stops on
  // the ring: a press too soon after the last winks it again and waits, and only
  // a press after a rest jumps. ENTER is held to the same.
  it.each([' ', 'Enter'])('stops a mash of %j on JUMP IN, and jumps on the press after a rest', (key) => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    const mash = RIM_MASH_MS / 2;
    expect(pressOnTheRimFully(hub, 'landing', key, false, mash)).toEqual({ at: 'start', jumped: false, winked: true });
    for (let press = 0; press < 8; press += 1) {
      expect(pressOnTheRimFully(hub, 'start', key, false, mash)).toEqual({ at: 'start', jumped: false, winked: true });
    }
    expect(pressOnTheRimFully(hub, 'start', key)).toEqual({ at: 'start', jumped: true, winked: false });
  });

  it('takes two Enters to jump with a fit team too, from anywhere on the card', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    expect(pressOnTheRimFully(hub, 'job', 'Enter')).toMatchObject({ at: 'start', jumped: false });
    expect(pressOnTheRimFully(hub, 'start', 'Enter')).toMatchObject({ at: 'start', jumped: true });
  });

  it('has nothing beside JUMP IN for the highlight to reach: the way back is the X', () => {
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    expect(pressOnTheRim(hub, 'start', 'ArrowLeft')).toBe('start');
    expect(pressOnTheRim(hub, 'start', 'ArrowRight')).toBe('start');
    expect(markupOf(hub)).not.toContain('Not yet');
    expect(markupOf(hub)).toContain('class="px-close" data-close');
  });

  // The captain, 25 and 26 Nov 2026: one arrow moved the map's pointer on one
  // press and the buttons' highlight on the next; then reaching a landing was
  // three presses up. Now the arrows go between the drop-ins wherever the
  // highlight is, and move nothing else.
  it('moves the landing with the arrows wherever the highlight is, the way the lights lie, and never the highlight', () => {
    const { hub } = createHub({
      ...DEFAULT_RAID_PROGRESS,
      firstContractExtracted: true,
      completedContracts: [FIRST_CONTRACT_ID],
      unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
      defeatedBosses: ['overlook-warden'],
      reachedInsertions: ['route-1-overlook'],
    });
    (hub as unknown as { kit: Partial<ArenaKit> }).kit = { aim: () => undefined };
    hub.setView('rim');
    hub.flow.togglePokemon('charmander-1');
    hub.flow.chooseInsertion('route-1');
    const from = RUN_INSERTIONS['route-1'].position;
    const to = RUN_INSERTIONS['route-1-overlook'].position;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const toward = Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dy > 0 ? 'ArrowDown' : 'ArrowUp';
    const opposite = { ArrowRight: 'ArrowLeft', ArrowLeft: 'ArrowRight', ArrowUp: 'ArrowDown', ArrowDown: 'ArrowUp' }[toward];
    expect(pressOnTheRim(hub, 'start', toward)).toBe('start');
    expect(hub.flow.insertionId).toBe('route-1-overlook');
    expect(pressOnTheRim(hub, 'job', opposite)).toBe('job');
    expect(hub.flow.insertionId).toBe('route-1');
  });

  it('starts off JUMP IN for a team that is fit too, so OK mashed through words never jumps', () => {
    // Oak's words at the rail, then the card on JUMP IN: one more OK was the
    // raid, unread (first-hour playtest, 2 Dec 2026).
    const { hub } = createHub();
    hub.flow.togglePokemon('charmander-1');
    hub.setView('rim');
    readyToDeploy(hub);
    const rim = markupOf(hub);
    expect(rim).not.toContain('Hurt:');
    expect(rim).toMatch(/<button data-cursor-start class="rim-choice[^"]*" data-rim-row="landing"/);
    expect(rim).not.toMatch(/data-start data-cursor-start/);
  });
});

describe('Brock', () => {
  beforeEach(() => {
    if (activeRunManager.phase === RunPhase.InRun) {
      activeRunManager.resolveEscape();
    }
  });

  interface WorkshopInternals extends HubInternals {
    armUpgrade(upgradeId: string): void;
    buildUpgrade(upgradeId: string): void;
    workshopArmed: string | undefined;
  }

  function markupOf(hub: HubInternals): string {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  }

  /** A stored mid-game save: a partner, three catches, spare kit and materials, these upgrades. */
  function createWorkshopHub(workshopUpgrades: readonly string[] = []): {
    hub: WorkshopInternals;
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
    return { hub: hub as WorkshopInternals, start, storage };
  }

  it('says nothing of his favour over the workshop: it is asked in the room, before the screen opens', () => {
    const { hub, storage } = createWorkshopHub();
    hub.setView('workshop');
    expect(markupOf(hub)).not.toContain('GREYSTONE PEAKS');
    expect(markupOf(hub)).not.toContain('data-speech-done');
    // Opening his screen takes nothing on: only a YES in the room does.
    expect(new SaveManager(storage).load()!.raidProgress.errands ?? []).toEqual([]);

    // Nor is a crate that came home handed over by the screen.
    const saves = new SaveManager(storage);
    const game = saves.load()!;
    game.stash.addItem('brocks-crate', 1);
    saves.save({
      ...game,
      raidProgress: { ...game.raidProgress, errands: [{ id: 'brocks-crate', status: 'started', found: 1, lossesHeard: 0 }] },
    });
    const again = createHub(DEFAULT_RAID_PROGRESS, storage).hub as WorkshopInternals;
    again.setView('workshop');
    expect(markupOf(again)).not.toContain('You handed over');
    expect(new SaveManager(storage).load()!.stash.itemCount('brocks-crate')).toBe(1);
  });

  it('opens on the build Brock talked about, or the chalked bay walked up to, rather than the first it can afford', () => {
    const { hub } = createWorkshopHub();
    hub.init({ view: 'workshop', build: 'quarantine-ward' });
    const cards = markupOf(hub).match(/<button class="px-window px-card workshop-card[^>]*>/g) ?? [];
    expect(cards.filter((card) => card.includes('data-cursor-start'))).toEqual([expect.stringContaining('data-shows="quarantine-ward"')]);

    hub.init({ view: 'workshop' });
    const plain = markupOf(hub).match(/<button class="px-window px-card workshop-card[^>]*>/g) ?? [];
    expect(plain.filter((card) => card.includes('data-cursor-start'))).toEqual([expect.stringContaining('data-shows="radio-mast"')]);
  });

  it("stands Brock's Workshop, Bill's Cottage, the Day-Care and the Trader on the wood floor, and not Oak's own screens", () => {
    // 27 Nov 2026: the two shops were sheets of white paper (`docs/screens/wood-floor/`).
    const { hub } = createWorkshopHub();
    const floor = (hub as unknown as { overlay: { root: { classList: { toggle: ReturnType<typeof vi.fn> } } } }).overlay.root.classList.toggle;
    hub.init({ view: 'workshop' });
    markupOf(hub);
    expect(floor).toHaveBeenLastCalledWith('wood-floor', true);
    hub.setView('trader');
    markupOf(hub);
    expect(floor).toHaveBeenLastCalledWith('wood-floor', true);
    for (const view of ['daycare', 'trades'] as const) {
      hub.setView(view);
      markupOf(hub);
      expect(floor).toHaveBeenLastCalledWith('wood-floor', true);
    }
    hub.setView('summary');
    markupOf(hub);
    expect(floor).toHaveBeenLastCalledWith('wood-floor', false);
  });

  it('says ALL HERE only of a build still to pay for, never of one that stands', () => {
    const { hub } = createWorkshopHub(['secure-locker-1']);
    hub.init({ view: 'workshop', build: 'secure-locker-1' });
    const pane = markupOf(hub).match(/<div class="px-detail shop-card" data-shown-by="secure-locker-1"[^]*?<p class="ws-tally">/)?.[0] ?? '';
    expect(pane).toContain('Built with');
    expect(pane).not.toContain('All here');
  });

  it('is its own building, walked into rather than chosen off the lab screen', () => {
    const { hub } = createWorkshopHub();

    expect(markupOf(hub)).not.toContain('data-view="workshop"');
    hub.setView('workshop');
    expect(markupOf(hub)).toContain('Locker I');
  });

  it('lists every rung with its price in materials, and marks what this vault cannot pay yet', () => {
    const { hub } = createWorkshopHub();

    hub.setView('workshop');
    const ladder = markupOf(hub);
    expect(ladder).toContain('Locker I');
    // The price is on the rung's card, one part a salvage's icon and its count,
    // and it is materials and nothing else (playtest 42, option A).
    const lockerOne = ladder.slice(ladder.indexOf('data-outfit="secure-locker-1"'), ladder.indexOf('data-outfit="secure-locker-2"'));
    expect(lockerOne).toMatch(/<span class="workshop-cost"><span class="item-icon"><img src="[^"]*parts-crate\.png"[^]*?<small>×4<\/small>/);
    expect(ladder).not.toContain('Pokémon</small>');
    // A part the base cannot pay is a red chip of what it has against what it
    // takes, "1 of 4", on whichever card asks it (the cynic's row 22).
    expect(ladder).toMatch(/<span class="workshop-cost is-short"><span class="item-icon"><img src="[^"]*\.png"[^]*?<small>\d+ of \d+<\/small>/);
    // The second locker waits on the first, and its card says so with a lock
    // where its price would be: its price is in the card on the right.
    const lockerTwo = ladder.slice(ladder.indexOf('data-outfit="secure-locker-2"'));
    const lockerTwoCard = lockerTwo.slice(0, lockerTwo.indexOf('</button>'));
    expect(lockerTwoCard).toContain('aria-label="After Locker I"');
    // LOCKER I is kept whole, so a narrow card breaks before it rather than leaving its I on a line alone (the phone hunt, 6 Dec 2026).
    expect(lockerTwoCard).toMatch(/padlock\.png[^]*?Needs Locker\u00a0I<\/span>/);
    // Its words are a box of their own, so the padlock stands beside them
    // rather than at the card's edge when they take two lines (the first
    // session's look, 9 Dec 2026).
    expect(lockerTwoCard).toMatch(/padlock\.png[^]*?<span class="workshop-after-words">Needs Locker\u00a0I<\/span><\/span>/);
    // Short is said in words as well as red, never colour alone (playtest 40
    // #4), so the row needs no legend strip over it.
    expect(ladder).not.toContain('Red is not yet spare');
    expect(ladder).not.toMatch(/class="workshop-cost is-short"><span class="cost-mark"/);
    // A rung that cannot be built is still a control, so the cursor can reach it
    // and the pane under the list can say what it does.
    expect(ladder).toMatch(/data-outfit="secure-locker-1"(?![^>]*aria-disabled)[^>]* data-shows/);
    expect(ladder).toMatch(/data-outfit="secure-locker-2" aria-disabled="true"/);
    expect(ladder).not.toMatch(/<button[^>]* disabled/);
    expect(ladder).toContain('data-shown-by="secure-locker-2"');
    // What ENTER on a rung it can pay does, as the player hears it: "you are
    // asked once more" was the screen talking about itself (the first-missions hunt, 6 Dec 2026).
    expect(lockerOne).toMatch(/data-help="Build Locker I(, then pick its spot in the yard)?\. Nothing is spent until you say yes\."/);
    expect(ladder).not.toContain('you are asked');
  });

  /**
   * The fault this screen was rebuilt for. A rung's own line used to be its
   * price until it was built and its effect afterwards, so the one moment a
   * player needed to know what a thing did - deciding whether to buy it - was
   * the moment it was hidden, and the screen explained the purchase only once
   * the money was gone.
   */
  it('says what every rung does, bought or not, and never in place of its price', () => {
    const { hub } = createWorkshopHub(['secure-locker-1']);

    hub.setView('workshop');
    const ladder = markupOf(hub);
    const rowOf = (id: string): string =>
      /<button[^>]*>(?:(?!<\/button>)[\s\S])*<\/button>/g
        .exec(ladder.slice(ladder.indexOf(`data-shows="${id}"`) - 400))![0];

    // Unbought: the card says what it does, and the price is under it.
    const unbought = rowOf('quarantine-ward');
    expect(unbought).toContain('Between raids, three fainted Pokémon brought round free.');
    expect(unbought).toContain('<span class="workshop-costs">');
    // Built: the same line, still there, gold and tagged BUILT, and what it
    // cost with nothing marked short.
    const built = rowOf('secure-locker-1');
    expect(built).toContain('Two more squares in THE LOCKER.');
    expect(built).toContain('workshop-card is-built');
    expect(built).toContain('>Built<');
    expect(built).not.toContain('is-short');
  });

  it('prices the pointed-at build against what this base actually holds, as part tags', () => {
    const { hub } = createWorkshopHub();

    hub.setView('workshop');
    const ladder = markupOf(hub);
    const paneOf = (id: string): string => {
      // The card on the right, not the gold ring over the room, which answers to the same id.
      const from = ladder.slice(ladder.indexOf(`shop-card" data-shown-by="${id}"`));
      return from.slice(0, from.indexOf('shop-card" data-shown-by=', 1));
    };

    // Four parts crates asked, five spare: a green tag, and ALL HERE.
    const lockerOne = paneOf('secure-locker-1');
    expect(lockerOne).toMatch(/<span class="part-tag"><span class="item-icon"><img src="[^"]*parts-crate\.png"[^]*?<small>×4<\/small>/);
    expect(lockerOne).toContain('All here');
    expect(lockerOne).toContain('Build it');
    // What it does in a raid, as a picture of THE LOCKER's squares.
    expect(lockerOne).toContain('In a raid');
    expect(lockerOne).toContain('ws-squares');
    // The second waits on the first, and says so by name with a lock.
    expect(paneOf('secure-locker-2')).toContain('After Locker I');
    expect(paneOf('secure-locker-2')).not.toContain('Build it');
  });

  it('shows what a build still needs as red chips of what is spare, and offers no key to build it', () => {
    const { hub } = createWorkshopHub();

    hub.setView('workshop');
    const markup = markupOf(hub);
    const from = markup.slice(markup.indexOf('shop-card" data-shown-by="beacon"'));
    const pane = from.slice(0, from.indexOf('shop-card" data-shown-by=', 1));

    // No lamp oil and no cable at all: both "0 of" chips, as the card under it
    // says them, and the head says SHORT.
    expect(pane).toMatch(/<span class="part-tag is-short"><span class="item-icon"><img src="[^"]*lamp-oil\.png"[^]*?<small>0 of 4<\/small>/);
    expect(pane).toMatch(/<span class="part-tag is-short">[^]*?cable-coil\.png[^]*?<small>0 of 3<\/small>/);
    expect(pane).not.toContain('cost-mark');
    expect(pane).toContain('<span>Short</span>');
    expect(pane).not.toContain('All here');
    expect(pane).not.toContain('Build it');
  });

  it('names the materials it is spending, and asks before it spends them', () => {
    const { hub, storage } = createWorkshopHub();
    hub.setView('workshop');
    // Walking in is when Brock asks his favour, which is a write of its own.
    (hub as unknown as { render(): void }).render();
    const before = storage.getItem(SAVE_KEY);
    hub.armUpgrade('secure-locker-1');
    const armed = markupOf(hub);
    // The row becomes the question, as Bill's barters do, with the cursor on
    // the answer that changes nothing and on no other row.
    expect(hub.workshopArmed).toBe('secure-locker-1');
    expect(armed).toContain('Spend the parts for good?');
    expect(armed).toContain('data-help="Spends 4 Parts Crates for good."');
    expect(armed).toContain('data-outfit-confirm="secure-locker-1"');
    expect(armed).toMatch(/data-deal-cancel data-cursor-start[^>]*>Not now</);
    expect(armed.match(/data-cursor-start/g)).toHaveLength(1);
    // Nothing about a Pokemon is asked or named.
    expect(armed).not.toContain('release');
    // Arming spends nothing.
    expect(storage.getItem(SAVE_KEY)).toBe(before);
  });

  it('puts the question down, not the screen, when backed out of', () => {
    const { hub, storage } = createWorkshopHub();
    hub.setView('workshop');
    (hub as unknown as { render(): void }).render();
    const before = storage.getItem(SAVE_KEY);
    hub.armUpgrade('radio-mast');

    hub.goBack();

    expect((hub as unknown as { view: string }).view).toBe('workshop');
    expect(hub.workshopArmed).toBeUndefined();
    expect(markupOf(hub)).not.toContain('data-outfit-confirm');
    expect(storage.getItem(SAVE_KEY)).toBe(before);
  });

  it('builds the locker out of materials, keeps every Pokémon, and protects a wider container from then on', () => {
    const { hub, storage } = createWorkshopHub();
    expect(hub.flow.secureGrid).toEqual({ width: 2, height: 2 });

    hub.setView('workshop');
    hub.armUpgrade('secure-locker-1');
    hub.buildUpgrade('secure-locker-1');

    expect(statusOf(hub)).toBe('Locker I built.');
    expect(hub.stash.listPokemon().map(({ id }) => id)).toEqual(['charmander-1', 'pidgey-1', 'pidgey-2', 'bulbasaur-9']);
    expect(hub.stash.itemCount('parts-crate')).toBe(1);
    expect(hub.stash.itemCount('poke-ball')).toBe(9);
    expect(hub.stash.itemCount('potion')).toBe(7);
    expect(hub.flow.secureGrid).toEqual({ width: 3, height: 2 });
    expect(markupOf(hub)).toMatch(/data-built="secure-locker-1"[\s\S]*?has-tick">Built</);
    // The upgrade is in storage, not just on screen.
    expect(new SaveManager(storage).load()?.raidProgress.workshopUpgrades).toEqual(['secure-locker-1']);
  });

  it('builds for a player down to one Pokémon, which is the player who used to get nothing', () => {
    const { hub } = createWorkshopHub();
    for (const stored of hub.stash.listPokemon().slice(1)) {
      hub.stash.removePokemon(stored.id);
    }
    (hub as unknown as { saveManager: SaveManager }).saveManager.save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash: hub.stash,
      starterSpeciesId: 'charmander',
      raidProgress: (hub as unknown as { savedGame: { raidProgress: RaidProgress } }).savedGame.raidProgress,
    });

    hub.setView('workshop');
    hub.armUpgrade('radio-mast');
    hub.buildUpgrade('radio-mast');

    expect(statusOf(hub)).toBe('Radio Mast built.');
    expect(hub.stash.listPokemon().map(({ id }) => id)).toEqual(['charmander-1']);
  });

  it('offers a base with no materials nothing to build', () => {
    const { hub } = createHub();
    const workshop = hub as WorkshopInternals;

    hub.setView('workshop');
    expect(markupOf(hub)).not.toMatch(/data-outfit="[a-z0-9-]+"(?! aria-disabled="true")/);

    // Choosing a rung that cannot be paid for is answered, and goes nowhere.
    workshop.armUpgrade('radio-mast');
    const refused = markupOf(hub);
    expect(refused).toContain('Radio Mast still needs 3 Radio Valves and 1 Mooring Rope.');
    expect(refused).not.toContain('data-outfit-confirm');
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
    hub.setView('rim');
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
    hub.setView('rim');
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
    views.setView('trader');
    internals.setStatus('Bought a Potion.');

    views.setView('workshop');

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

/**
 * Bill's counter, as the lobby draws it.
 *
 * The screen is held to the thing the whole design rests on: two panes, never
 * one, because a shelf priced in money and a barter table that money cannot
 * touch read as a shop the moment they are one list.
 */
describe('HubScene - Bill', () => {
  function markupOf(hub: HubInternals): string {
    hub.render();
    return (hub as unknown as { overlay: { root: { innerHTML: string } } }).overlay.root.innerHTML;
  }

  /** A save standing high enough with him to be sold and bartered anything. */
  function createTraderHub(money = 1_000): {
    hub: HubInternals;
    storage: MemoryStorage;
    start: ReturnType<typeof vi.fn>;
  } {
    const storage = new MemoryStorage();
    const stash = createStartingStash(CHARMANDER);
    stash.addPokemon(new Pokemon(PIDGEY, 4), 'pidgey-1');
    stash.addItem('money', money);
    stash.addItem('parts-crate', 4);
    stash.addItem('cable-coil', 3);
    stash.addItem('lamp-oil', 3);
    stash.addItem('mooring-rope', 2);
    stash.addItem('linen-roll', 3);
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
        completedContracts: [FIRST_CONTRACT_ID, 'survey-the-braid', 'cordon-ledger', 'wardens-resupply'],
        unlockedInsertions: ['floodplain-relay', 'town-square', 'route-1', 'viridian-forest'],
        workshopUpgrades: [],
        defeatedBosses: ['floodplain-toll-keeper', 'floodplain-sluice-keeper', 'floodplain-orchard-warden'],
        reachedInsertions: [],
        standingContractsBanked: 2,
        giftsReceived: [],
      },
    });
    const { hub, start } = createHub(DEFAULT_RAID_PROGRESS, storage);
    return { hub, storage, start };
  }

  it('is the quay, a walk away from Brock, so the pair reads as two places', () => {
    const { hub } = createTraderHub();
    expect(markupOf(hub)).not.toContain('data-view="trader"');

    hub.setView('trader');
    const boat = markupOf(hub);
    // Money leads, because it is the one number found rather than earned and
    // the screen behind the door turns on it.
    expect(boat).toContain('₽1000');
    // In FireRed's MONEY box in the top corner, as a Poké Mart has it.
    const bar = boat.slice(0, boat.indexOf('</header>'));
    expect(bar).toContain('<span class="px-money-label">Money</span><span class="px-money-amount" data-money-roll>₽1000</span>');
  });

  it('keeps the shelf and the barter table apart, the second only once parts are home', () => {
    const { hub } = createTraderHub();
    hub.setView('trader');
    const boat = markupOf(hub);

    expect(boat).toContain('For money');
    expect(boat).toContain('For parts');
    expect(boat).not.toContain('No money buys these');
    // The shelf prices in money, on a gold tag; the table prices in found
    // goods, each part a tag with its picture and how many.
    expect(boat).toContain('data-buy="potion"');
    expect(boat).toContain('<span class="price-tag">₽120</span>');
    expect(boat).toContain('data-barter="barter-quick-claw"');
    const quickClaw = boat.slice(boat.indexOf('data-barter="barter-quick-claw"'));
    expect(quickClaw.slice(0, quickClaw.indexOf('</button>'))).toMatch(/parts-crate\.png[^]*?<small>×2<\/small>[^]*?cable-coil\.png[^]*?<small>×1<\/small>/);
    // Nothing on the shelf is gear, at any standing.
    expect(boat).not.toContain('data-buy="quick-claw"');
    expect(boat).not.toContain('data-buy="leftovers"');
  });

  it('is a small counter: a handful of things, and no rank, bar or lock anywhere', () => {
    const { hub } = createTraderHub();
    hub.setView('trader');
    const boat = markupOf(hub);

    expect(boat).not.toContain('trader-rank');
    expect(boat).not.toContain('trader-trust');
    expect(boat).not.toContain('trader-lock');
    expect(boat).not.toContain('padlock');
    const cards = boat.match(/class="px-window px-card trader-card/g) ?? [];
    expect(cards.length).toBeGreaterThan(0);
    expect(cards.length).toBeLessThanOrEqual(8);
  });

  it('offers a stranger Potions and Poké Balls only, and keeps every shut row reachable by the cursor', () => {
    const storage = new MemoryStorage();
    const stash = createStartingStash(CHARMANDER);
    stash.addItem('money', 5_000);
    new SaveManager(storage).save({
      party: new PokemonParty(),
      mapId: 'pallet-town',
      position: { x: 6, y: 8 },
      bag: new Bag(),
      stash,
      starterSpeciesId: 'charmander',
      raidProgress: DEFAULT_RAID_PROGRESS,
    });
    const { hub } = createHub(DEFAULT_RAID_PROGRESS, storage);
    hub.setView('trader');
    const boat = markupOf(hub);

    // ₽5000 buys Potions and Poké Balls and nothing else: standing is the
    // first gate to the rest, and money can never open it.
    expect([...boat.matchAll(/data-buy="([^"]+)"/g)].map((match) => match[1]).sort()).toEqual(['poke-ball', 'potion']);
    // Nothing he keeps back is on the counter at all, and with no parts
    // brought home there is no barter table either.
    expect(boat).not.toMatch(/data-shows="(antidote|super-potion|great-ball|berth)"/);
    expect(boat).not.toContain('trader-table');
    expect(boat).not.toMatch(/<button[^>]* disabled/);
  });

  it("rents a berth in the shelf, and names it against Brock's locker", () => {
    const { hub } = createTraderHub();
    hub.setView('trader');
    const boat = markupOf(hub);

    expect(boat).toContain('data-berth');
    // The price is the card's own gold tag, as every money price on the shelf
    // is; the card says THIS RAID, and its pane what the berth *does*.
    expect(boat).toContain('<span class="price-tag">₽250</span>');
    expect(boat).toContain('<span class="trader-limit">This raid</span>');
    // The one sentence that tells the two places apart, on the row itself.
    // The squares come from the grid rather than a number typed beside it.
    expect(boat).toMatch(/\+\d+ safe squares, this raid\./);
    // The comparison with the built locker is the help bar's, because on the
    // row it wrapped to three lines and ate the shelf above it.
    expect(boat).toMatch(/data-help="[^"]*Brock builds them for good/);
    expect(boat).not.toMatch(/<small[^>]*>[^<]*Brock builds them for good/);
  });

  /**
   * The same fault Brock had, and worse on the barter table: a row
   * that named only what it took said nothing about what it handed back, so
   * QUICK CLAW, FOCUS BAND and LIFE ORB were three prices and three names.
   */
  it('says what every deal hands over and what it hands back, both on the row', () => {
    const { hub } = createTraderHub();
    hub.setView('trader');
    const boat = markupOf(hub);

    // The shelf: a Potion's card is its picture, name and price; what it does
    // is the card on the right, which answers for the card the cursor is on.
    expect(boat).toContain('<strong class="px-name">Potion</strong><span class="price-tag">₽120</span>');
    const potion = boat.slice(boat.indexOf('data-shown-by="potion"'));
    expect(potion.slice(0, potion.indexOf('data-shown-by=', 1))).toContain('Restores 20 HP.');
    // The table: what the gear does, from the item's own catalogue line.
    expect(boat).toContain('Sometimes the holder strikes first, whatever the Speed says.');
    expect(boat).toContain('Once a battle, the holder survives a knockout blow on 1 HP.');
  });

  it('prices both counters against what the vault is actually holding', () => {
    const { hub } = createTraderHub(200);
    hub.setView('trader');
    const boat = markupOf(hub);
    const paneOf = (id: string): string => {
      const from = boat.slice(boat.indexOf(`data-shown-by="${id}"`));
      return from.slice(0, from.indexOf('data-shown-by=', 1));
    };

    // ₽260 against ₽200 held: the purse line runs out, and says so in red.
    expect(paneOf('super-potion')).toMatch(/<span>₽200<\/span><span class="shop-roll-to"><span class="shop-arrow"><\/span><strong class="is-short">₽0<\/strong><\/span>/);
    // A Potion at ₽120 leaves ₽80, written as the number the purse will roll down to.
    expect(paneOf('potion')).toMatch(/<span>₽200<\/span><span class="shop-roll-to"><span class="shop-arrow"><\/span><strong class="">₽80<\/strong><\/span>/);

    // Two parts crates asked, four held: a green tag and ALL HERE.
    const table = paneOf('barter-quick-claw');
    expect(table).toMatch(/<span class="part-tag"><span class="item-icon"><img src="[^"]*parts-crate\.png"[^]*?<small>×2<\/small>/);
    expect(table).toContain('All here');
  });

  it('shows nothing he keeps back for standing, not even a shut card', () => {
    const { hub } = createTraderHub();
    hub.setView('trader');
    const boat = markupOf(hub);

    // The Life Orb is a partner's; this save is not one.
    expect(boat).not.toContain('barter-life-orb');
    expect(boat).not.toContain('He keeps that back');
  });

  /**
   * Found goods are gone for good, so a barter is never one press. The second
   * press is a different button with the cursor on the one that changes
   * nothing, because the key that armed the deal is still under the finger -
   * the same rule `trainerChallengePrompt` opens on BACK AWAY for.
   */
  it('asks again before it takes found goods, with the cursor on keeping them', () => {
    const { hub } = createTraderHub();
    const armed = hub as unknown as { traderArmed: string | undefined };
    hub.setView('trader');

    // Unarmed, the row is the question and nothing on screen strikes the deal.
    const offered = markupOf(hub);
    expect(offered).toContain('data-barter="barter-quick-claw"');
    expect(offered).not.toContain('data-barter-confirm');
    // The help says the deal; it no longer ends on a designer's "He asks again" (the harbour critic tour).
    expect(offered).toMatch(/data-barter="barter-quick-claw"[^>]*data-help="Hand over [^"]*\."/);
    expect(offered).not.toContain('He asks again');

    armed.traderArmed = 'barter-quick-claw';
    const asking = markupOf(hub);

    expect(asking).toContain('Hand over 2 Parts Crates and 1 Cable Coil for good?');
    expect(asking).toMatch(/data-deal-cancel[^>]*data-cursor-start/);
    expect(asking).toContain('data-barter-confirm="barter-quick-claw"');
    // The armed row is no longer the one-press deal it replaced.
    expect(asking).not.toContain('data-barter="barter-quick-claw"');
    // Keeping them is offered ahead of handing them over, so the first control
    // the cursor can reach is the one that costs nothing.
    expect(asking.indexOf('data-deal-cancel')).toBeLessThan(asking.indexOf('data-barter-confirm'));
  });

  it('asks again before it rents a berth, which is a raid of scavenging in money', () => {
    const { hub } = createTraderHub();
    const armed = hub as unknown as { traderArmed: string | undefined };
    hub.setView('trader');

    armed.traderArmed = 'berth';
    const asking = markupOf(hub);

    expect(asking).toContain('Pay ₽250 for one raid, used or not?');
    expect(asking).toContain('data-berth-confirm');
    expect(asking).toMatch(/data-deal-cancel[^>]*data-cursor-start/);
    expect(asking).not.toMatch(/data-berth(?![-\w])/);
  });

  /**
   * The midgame bug hunt of 11 Nov 2026: a double ENTER on POTION bought two,
   * spent a TRUSTED save's whole ration and said "Bought one". The shelf asks
   * as the barters do, so a press arms the row and the second lands on KEEP.
   */
  it('asks before it buys off the shelf, so a double ENTER on a row buys nothing', () => {
    const { hub } = createTraderHub();
    const buttons = new Map<string, { dataset: Record<string, string>; onclick?: (event: { detail: number }) => void }>();
    const internals = hub as unknown as {
      traderArmed: string | undefined;
      overlay: { root: { querySelectorAll(selector: string): unknown[] }; focus: ReturnType<typeof vi.fn> };
    };
    const datasets: Record<string, Record<string, string>> = {
      '[data-buy]': { buy: 'potion' },
      '[data-buy-confirm]': { buyConfirm: 'potion' },
      '[data-deal-cancel]': {},
    };
    internals.overlay.root.querySelectorAll = (selector: string) => {
      const dataset = datasets[selector];
      if (!dataset) return [];
      const button = buttons.get(selector) ?? { dataset };
      buttons.set(selector, button);
      return [button];
    };
    const press = (selector: string, detail = 0): void => buttons.get(selector)!.onclick!({ detail });
    const money = (): number => hub.stash.itemCount('money');
    const potions = hub.stash.itemCount('potion');
    let now = 1_000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    hub.setView('trader');
    hub.render();
    // The small counter prints no ration note; the rationed card carries it.
    expect(markupOf(hub)).toContain('Buy a Super Potion for ₽260. Up to 2 till you raid.');
    // Off the ration, the money is the ceiling, said as a person would (the first-missions hunt, 6 Dec 2026).
    expect(markupOf(hub)).toMatch(/Buy a Potion for ₽\d+\. (You can afford \d+|It's all you can afford)\./);
    expect(markupOf(hub)).not.toMatch(/Buy 1 |money covers/);
    // A Potion is off that ration, so buying one leaves it as it was.

    // ENTER twice on the row: the first asks, the second asks again, and
    // nothing is spent either time.
    press('[data-buy]');
    press('[data-buy]');
    expect(money()).toBe(1_000);
    expect(hub.stash.itemCount('potion')).toBe(potions);
    const asking = markupOf(hub);
    expect(asking).toContain('Pay ₽120 for a Potion?');
    expect(asking).toMatch(/data-deal-cancel[^>]*data-cursor-start/);
    expect(asking.indexOf('data-deal-cancel')).toBeLessThan(asking.indexOf('data-buy-confirm'));
    expect(asking).not.toMatch(/data-buy="potion"/);

    // The second ENTER of a real double press lands on KEEP THEM: nothing is
    // spent, and the cursor goes back to the Potion rather than the top of the shelf.
    press('[data-deal-cancel]');
    expect(internals.traderArmed).toBeUndefined();
    expect(money()).toBe(1_000);
    expect(internals.overlay.focus).toHaveBeenLastCalledWith('[data-buy="potion"]');
    press('[data-buy]');

    // The second half of a double-click that armed it lands on BUY and is swallowed.
    now += 120;
    press('[data-buy-confirm]', 2);
    expect(money()).toBe(1_000);
    expect(internals.overlay.focus).toHaveBeenLastCalledWith('[data-deal-cancel]');

    // A deliberate BUY buys exactly one, and says so.
    press('[data-buy-confirm]');
    expect(money()).toBe(880);
    expect(hub.stash.itemCount('potion')).toBe(potions + 1);
    expect(internals.traderArmed).toBeUndefined();
    const after = markupOf(hub);
    expect(after).toContain('Bought one for ₽120.');
    expect(after).toContain('data-money-roll>₽880</span>');
    expect(after).toContain('Buy a Super Potion for ₽260. Up to 2 till you raid.');
    vi.restoreAllMocks();
  });

  it('says on the question when it spends the rest of the trip', () => {
    const { hub } = createTraderHub();
    const internals = hub as unknown as { traderArmed: string | undefined; counterCounts: Map<string, number> };
    hub.setView('trader');
    internals.counterCounts.set('buy:antidote', 2);
    internals.traderArmed = 'stock:antidote';
    const asking = markupOf(hub);
    expect(asking).toContain("Pay ₽160 for 2 Antidotes? That's your last till you raid.");
    expect(asking).toContain('data-buy-confirm="antidote"');
    // A Potion is off the ration, so two of them are never the last.
    internals.counterCounts.set('buy:potion', 2);
    internals.traderArmed = 'stock:potion';
    expect(markupOf(hub)).toContain('Pay ₽240 for 2 Potions?</');
  });

  it('forgets a deal it had asked about the moment the screen changes', () => {
    const { hub } = createTraderHub();
    const armed = hub as unknown as { traderArmed: string | undefined };
    hub.setView('trader');
    armed.traderArmed = 'barter-quick-claw';

    hub.setView('workshop');
    hub.setView('trader');

    expect(armed.traderArmed).toBeUndefined();
    expect(markupOf(hub)).not.toContain('data-barter-confirm');
  });

  /**
   * ESC on a question is NO, as B is on FireRed's YES/NO box: it puts the deal
   * down and leaves the player at the counter, rather than walking them out of
   * the cottage with the question still unanswered.
   */
  it('takes ESC on an armed deal as keeping the goods, and stays at the counter', () => {
    const { hub, start } = createTraderHub();
    const armed = hub as unknown as { traderArmed: string | undefined };
    hub.setView('trader');
    armed.traderArmed = 'barter-quick-claw';
    hub.render();

    vi.stubGlobal('document', { activeElement: null });
    try {
      (hub as unknown as { handleKey(event: KeyboardEvent): void }).handleKey({
        key: 'Escape',
        preventDefault: () => undefined,
      } as KeyboardEvent);
    } finally {
      vi.unstubAllGlobals();
    }

    expect(armed.traderArmed).toBeUndefined();
    expect(start).not.toHaveBeenCalled();
    const boat = markupOf(hub);
    expect(boat).not.toContain('data-barter-confirm');
    expect(boat).toContain('data-barter="barter-quick-claw"');
  });

  it('takes a deal he only had one of off the counter once it is struck', () => {
    const { storage } = createTraderHub();
    const save = JSON.parse(storage.getItem(SAVE_KEY)!) as { raidProgress: { traderBarters?: string[] } };
    save.raidProgress.traderBarters = ['barter-quick-claw'];
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    const { hub } = createHub(DEFAULT_RAID_PROGRESS, storage);

    hub.setView('trader');
    const boat = markupOf(hub);

    expect(boat).not.toContain('barter-quick-claw');
    expect(boat).not.toContain('Traded');
  });

  it('types no arrow and no tick, exactly as every other pixel screen', () => {
    const { hub } = createTraderHub();
    hub.setView('trader');
    const boat = markupOf(hub);

    expect(boat).not.toMatch(/[▶▲▼◀→←↑↓✓✔]/u);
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

  it('sends a save with a raid behind it into Greystone Vale on a contract that lives there', () => {
    const { hub, start } = createHub({ ...DEFAULT_RAID_PROGRESS, raidRecord: { 'greystone-vale': { deployed: 1, extracted: 0, wiped: 1 } } });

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

describe("the rim's Safe line", () => {
  /**
   * The overnight retest's explorer (23 Nov 2026) pressed + on a torn chart
   * in the locker's "Room for what you find", and every raid's card then said
   * "Safe: ... Torn chart (moor) x1": a chart they had never found.
   */
  it('names room kept for a found good as room, not as a thing carried', () => {
    expect(roomKeptFor({ itemId: 'torn-chart-moor', quantity: 1 }, 'Torn Chart (Moor)')).toBe('room for a Torn Chart (Moor)');
    expect(roomKeptFor({ itemId: 'radio-valve', quantity: 2 }, 'Radio Valve')).toBe('room for 2 Radio Valve');
    expect(roomKeptFor({ itemId: 'money', quantity: 250 }, 'Pokédollars')).toBe('room for ₽250');
  });
});

describe("Oak's wall's wildlife line", () => {
  it('keeps each kind and its level range together, and breaks only between kinds', () => {
    expect(wildlifeKinds([{ name: 'Pidgey', min: 3, max: 4 }, { name: 'Charmander', min: 4, max: 6 }])).toBe(
      '<span class="wildlife-kind">Pidgey 3-4</span> · <span class="wildlife-kind">Charmander 4-6</span>',
    );
  });
});
