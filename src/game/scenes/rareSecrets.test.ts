import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: { Container: class {} },
    Input: { Keyboard: { JustDown: () => false } },
  },
}));

import { audioManager } from '../audio/AudioManager';
import { Bag } from '../items';
import type { GridPosition } from '../movement/gridMovement';
import type { OpenSecret } from '../run/runGeneration';
import { getWorldMap } from '../worldMap';
import { gateKeys, gatesForMap } from '../world/gates';
import { FIRST_HUNTER_RIVAL } from '../world/hunters';
import type { WorldEntity } from '../world/npcs';
import { HERON_STILL_MS, secretById, type RaidConditions } from '../world/secrets';
import { MISTY_BOSS_ID } from '../world/valeQuarters';
import { MAX_PENDING_RECOVERY_MS } from '../hub/recovery';
import { GLINT_FIRST_MS, ShinyGlints } from '../base/shinyGlint';
import { STOMPS } from '../feel/snorlaxSleeps';
import type { Woken } from '../ui/SnorlaxSleeps';
import { WorldScene } from './WorldScene';

/**
 * The second wave of the vale's secrets as the scene meets them
 * (`world/secrets.ts`): the sleeper in the pines, who lies there every raid and
 * wakes only for the flute, and the drowned bell's rope, which calls its
 * Pokemon up only at low water. The scene as `tryInteract` needs it, and no
 * more, as `legendStanding.test.ts` stands a legend.
 */

const VALE = 'greystone-vale';
const STEPS: readonly [GridPosition, 'up' | 'down' | 'left' | 'right'][] = [
  [{ x: 0, y: -1 }, 'down'],
  [{ x: 1, y: 0 }, 'left'],
  [{ x: -1, y: 0 }, 'right'],
  [{ x: 0, y: 1 }, 'up'],
];

const CONDITIONS: RaidConditions = {
  hour: 'day',
  dawn: false,
  weekday: 3,
  month: 10,
  leadTypes: ['Grass'],
  fieldMoves: [],
  carried: [],
  badges: [],
  chartWhole: false, partySize: 2,
  leadShiny: false,
};

interface Plan {
  readonly conditions: RaidConditions;
  readonly secrets: readonly OpenSecret[];
  readonly sleeping?: readonly string[];
  /** What the Pokemon Center took off this raid's clock (`RunPlan.clockShortfallMs`). */
  readonly clockShortfallMs?: number;
}

/** The player beside the entity tagged with a secret, facing it, every door of the vale open. */
function beside(secretId: string, kind: 'pokemon' | 'sign', plan: Plan, elapsedMs = 0) {
  const map = getWorldMap(VALE, gateKeys(gatesForMap(VALE)));
  // A sign is asked for by its kind: a secret's clue may be a person standing beside its notice.
  const entity = map.entities.find(
    (candidate) =>
      candidate.secret === secretId &&
      (kind === 'pokemon') === (candidate.pokemon !== undefined) &&
      (kind !== 'sign' || candidate.kind === 'sign'),
  )!;
  const [offset, facing] = STEPS.find(
    ([step]) => map.collision[entity.position.y + step.y]?.[entity.position.x + step.x] === false,
  )!;
  const dialogBox = {
    shownMessages: [] as string[],
    showMessage: vi.fn((message: string) => dialogBox.shownMessages.push(message)),
    showMessages: vi.fn((messages: string[]) => dialogBox.shownMessages.push(...messages)),
  };
  const scene = Object.create(WorldScene.prototype) as WorldScene;
  Object.assign(scene as object, {
    currentMap: map,
    currentTile: { x: entity.position.x + offset.x, y: entity.position.y + offset.y },
    facing,
    trainerEncounters: [],
    defeatedTrainerIds: new Set<string>(),
    defeatedBosses: gateKeys(gatesForMap(VALE)),
    openedGates: [],
    completedContracts: [],
    caughtLegends: [],
    collectedLootIds: new Set<string>(),
    activatedPoiIds: new Set<string>(),
    npcSprites: new Map(),
    npcAppearances: new Map(),
    idleFigures: [],
    lootSprites: new Map(),
    poiSprites: new Map(),
    poiLabels: new Map(),
    bag: new Bag(),
    party: { pokemon: [] },
    runSession: {
      pokemonMet: [],
      plan: { loot: {}, hunter: { rivalId: FIRST_HUNTER_RIVAL }, ...plan },
      manager: { phase: 'resolved', snapshot: () => ({ elapsedMs }) },
    },
    dialogBox,
    cameras: { main: { flash: vi.fn() } },
  });
  const internals = scene as unknown as {
    tryInteract(): void;
    wasMet(entity: WorldEntity): boolean;
    pendingWildBattle: unknown;
    runSession: { pokemonMet: string[] };
    snorlax?: unknown;
  };
  return { internals, dialogBox, entity };
}

describe('THE SLEEPER IN THE PINES', () => {
  const sleeper = secretById('the-sleeper-in-the-pines')!;
  const snorlax = { kind: 'meet', speciesId: 'snorlax', level: 25 } as const;

  it('lies across his glade without the flute, and only snores when spoken to', () => {
    const { internals, dialogBox, entity } = beside(sleeper.id, 'pokemon', {
      conditions: CONDITIONS,
      secrets: [],
      sleeping: [sleeper.id],
    });
    expect(internals.wasMet(entity)).toBe(false);

    internals.tryInteract();

    expect(dialogBox.shownMessages).toEqual(sleeper.shutLines);
    expect(internals.pendingWildBattle).toBeUndefined();
    expect(internals.runSession.pokemonMet).toEqual([]);
  });

  it('wakes to the flute in the pack, grumpy, and fights once', () => {
    const { internals, dialogBox, entity } = beside(sleeper.id, 'pokemon', {
      conditions: { ...CONDITIONS, carried: ['poke-flute'] },
      secrets: [{ id: sleeper.id, reward: snorlax }],
    });

    internals.tryInteract();

    expect(dialogBox.shownMessages[0]).toBe(sleeper.foundLine);
    expect(internals.pendingWildBattle).toEqual({ speciesId: 'snorlax', level: 25, secret: 'the-sleeper-in-the-pines/snorlax' });
    expect(internals.wasMet(entity)).toBe(true);
  });

  it('rocks and snores to a prod, and is not woken by it', () => {
    const { internals } = beside(sleeper.id, 'pokemon', { conditions: CONDITIONS, secrets: [], sleeping: [sleeper.id] });
    const figure = { prodded: vi.fn(), wakes: vi.fn() };
    internals.snorlax = figure;

    internals.tryInteract();

    expect(figure.prodded).toHaveBeenCalledOnce();
    expect(figure.wakes).not.toHaveBeenCalled();
  });

  it('is asleep until the flute has been played, and only cries once he has come down on his feet', () => {
    const { internals, entity } = beside(sleeper.id, 'pokemon', {
      conditions: { ...CONDITIONS, carried: ['poke-flute'] },
      secrets: [{ id: sleeper.id, reward: snorlax }],
    });
    const showBubble = vi.fn();
    const shake = vi.fn();
    const figure = { wakes: vi.fn<(by: Woken) => void>() };
    const player = { x: 100, y: 80, texture: { key: 'player' } };
    const setFollowOffset = vi.fn();
    const setDropHeight = vi.fn();
    const camera = { shake, followOffset: { x: -8, y: 3 }, setFollowOffset };
    const bee = { x: (entity.position.x + 3) * 16, y: entity.position.y * 16, visible: true };
    const farOff = { x: (entity.position.x + 60) * 16, y: entity.position.y * 16, visible: true };
    Object.assign(internals, {
      snorlax: figure,
      player,
      headDrop: () => 5,
      partner: { setDropHeight, showBubble },
      cameras: { main: camera },
      npcSprites: new Map([[entity.id, { x: 0, y: 0, visible: true }], ['bee', bee], ['far-off', farOff]]),
    });
    const play = vi.spyOn(audioManager, 'play').mockImplementation(() => true);

    internals.tryInteract();

    expect(play.mock.calls.map(([name]) => name)).toContain('pokeFlute');
    expect(play.mock.calls.map(([name]) => name)).not.toContain('cry');
    const [woken] = figure.wakes.mock.calls[0];
    // The glade is a clearing in the pines: there are trees round it to shake.
    expect(woken.crowns.length).toBeGreaterThan(4);
    STOMPS.forEach((stomp) => woken.stomped(stomp));
    expect(play.mock.calls.filter(([name]) => name === 'cry')).toHaveLength(1);
    expect(shake).toHaveBeenCalledTimes(STOMPS.length);
    expect(showBubble).toHaveBeenCalledExactlyOnceWith('exclaim');

    // Up they all go, and the view does not go with them.
    const wasAt = bee.y;
    woken.bystanders.forEach(({ lift }) => lift(6));
    expect([player.y, bee.y, farOff.y]).toEqual([74, wasAt - 6, wasAt]);
    expect(setFollowOffset).toHaveBeenLastCalledWith(-8, -3);
    expect(setDropHeight).toHaveBeenLastCalledWith(6);
    // Moved by somebody else meanwhile, it is put down where they put it.
    bee.y = wasAt + 16;
    woken.bystanders.forEach(({ lift }) => lift(2));
    expect(bee.y).toBe(wasAt + 14);
    woken.bystanders.forEach(({ lift }) => lift(0));
    expect([player.y, bee.y]).toEqual([80, wasAt + 16]);
    play.mockRestore();
  });

  it('is not there at all once he has been had', () => {
    const { internals, entity } = beside(sleeper.id, 'pokemon', { conditions: CONDITIONS, secrets: [] });
    expect(internals.wasMet(entity)).toBe(true);
  });
});

describe('THE DROWNED BELL', () => {
  const bell = secretById('the-drowned-bell')!;
  const kabutops = { kind: 'meet', speciesId: 'kabutops', level: 28 } as const;
  const open: Plan = {
    conditions: { ...CONDITIONS, badges: [MISTY_BOSS_ID] },
    secrets: [{ id: bell.id, reward: kabutops }],
  };

  it('reads as its clue before low water', () => {
    const { internals, dialogBox, entity } = beside(bell.id, 'sign', open, 30_000);
    internals.tryInteract();
    expect(dialogBox.shownMessages).toEqual(entity.dialogLines);
    expect(internals.pendingWildBattle).toBeUndefined();
  });

  it('tolls at low water and calls up what lives in the belfry, once a raid', () => {
    const { internals, dialogBox } = beside(bell.id, 'sign', open, 90_000);

    internals.tryInteract();

    expect(dialogBox.shownMessages).toEqual([bell.foundLine]);
    expect(internals.pendingWildBattle).toEqual({ speciesId: 'kabutops', level: 28, secret: 'the-drowned-bell/kabutops' });
    expect(internals.runSession.pokemonMet).toEqual([`secret:${bell.id}`]);
  });

  it('reads as its clue at low water without the badge, and after the tide has turned', () => {
    for (const [plan, elapsedMs] of [
      [{ conditions: CONDITIONS, secrets: [] }, 90_000],
      [open, 125_000],
    ] as const) {
      const { internals, entity, dialogBox } = beside(bell.id, 'sign', plan, elapsedMs);
      internals.tryInteract();
      expect(dialogBox.shownMessages).toEqual(entity.dialogLines);
      expect(internals.pendingWildBattle).toBeUndefined();
    }
  });

  it('keeps the time its clue gives after a heal at the Pokemon Center: a minute in, until two', () => {
    // The bug hunt of 10 Nov: the bell was read against the tide, which runs
    // ahead by what the Center took off the raid, so with 100 seconds owed it
    // rang only in the raid's first twenty, and with two minutes or more not
    // at all. The rope's own words are the raid's time gone by.
    for (const clockShortfallMs of [100_000, MAX_PENDING_RECOVERY_MS]) {
      const healed: Plan = { ...open, clockShortfallMs };
      for (const [elapsedMs, tolls] of [
        [10_000, false],
        [71_000, true],
        [119_000, true],
        [121_000, false],
      ] as const) {
        const { internals, dialogBox, entity } = beside(bell.id, 'sign', healed, elapsedMs);
        internals.tryInteract();
        expect(dialogBox.shownMessages, `${clockShortfallMs / 1_000}s owed, ${elapsedMs / 1_000}s in`).toEqual(
          tolls ? [bell.foundLine] : entity.dialogLines,
        );
        expect(internals.pendingWildBattle !== undefined).toBe(tolls);
      }
    }
  });
});

describe('THE PINK ONE', () => {
  const pink = secretById('the-pink-one')!;
  const open: OpenSecret = { id: pink.id, reward: pink.rewards[0] };
  const led = { conditions: { ...CONDITIONS, leadTypes: ['Bug' as const] }, secrets: [open] };

  it('stands on the ride in its other colours while the raid is led by a Bug, and in none on any other figure', () => {
    const { internals, entity } = beside(pink.id, 'pokemon', led);
    const colours = internals as unknown as { otherColours(entity: WorldEntity): number | undefined };
    expect(colours.otherColours(entity)).toBe(pink.figureTint);
    expect(pink.figureTint).toBeDefined();

    // The sleeper is an ordinary Snorlax in ordinary colours, open or shut.
    const sleeper = secretById('the-sleeper-in-the-pines')!;
    const awake = beside(sleeper.id, 'pokemon', {
      conditions: { ...CONDITIONS, carried: ['poke-flute'] },
      secrets: [{ id: sleeper.id, reward: sleeper.rewards[0] }],
    });
    expect((awake.internals as unknown as typeof colours).otherColours(awake.entity)).toBeUndefined();
  });

  it('gives off a shiny’s stars where it stands while the raid is led by a Bug, and nobody else does', () => {
    const shines = (at: ReturnType<typeof beside>): boolean =>
      (at.internals as unknown as { standsShiny(entity: WorldEntity): boolean }).standsShiny(at.entity);
    expect(shines(beside(pink.id, 'pokemon', led))).toBe(true);
    // Not led by a Bug, it is not on the ride to shine; had, there is nothing to meet.
    expect(shines(beside(pink.id, 'pokemon', { conditions: CONDITIONS, secrets: [] }))).toBe(false);
    expect(shines(beside(pink.id, 'pokemon', { conditions: led.conditions, secrets: [{ id: pink.id }] }))).toBe(false);
    // A secret's Pokemon in its ordinary colours gives off none, open or shut.
    const sleeper = secretById('the-sleeper-in-the-pines')!;
    expect(
      shines(beside(sleeper.id, 'pokemon', { conditions: { ...CONDITIONS, carried: ['poke-flute'] }, secrets: [{ id: sleeper.id, reward: sleeper.rewards[0] }] })),
    ).toBe(false);
    expect(shines(beside(sleeper.id, 'pokemon', { conditions: CONDITIONS, secrets: [], sleeping: [sleeper.id] }))).toBe(false);
  });

  it('stands its stars round the figure it is, a frame at a time, and takes them down with the map', () => {
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    const drawn: { x: number; y: number; visible: boolean; gone: boolean }[] = [];
    const graphics = () => {
      const made = {
        x: 0, y: 0, visible: true, gone: false,
        clear: () => made, fillStyle: () => made, fillRect: () => made,
        setPosition: (x: number, y: number) => ((made.x = x), (made.y = y), made),
        setDepth: () => made, setAlpha: () => made,
        setVisible: (visible: boolean) => ((made.visible = visible), made),
        destroy: () => void (made.gone = true),
      };
      drawn.push(made);
      return made;
    };
    const sprite = { x: 400, y: 320, depth: 5, alpha: 1, visible: true };
    const stage = { add: { graphics } };
    Object.assign(scene as object, {
      figureGlints: [{ glints: new ShinyGlints(stage as never), sprite, species: 'butterfree' }],
    });
    const tend = (ms: number): void => (scene as unknown as { tendFigureGlints(ms: number): void }).tendFigureGlints(ms);

    tend(GLINT_FIRST_MS + 10);
    const lit = drawn.filter((each) => each.visible);
    expect(lit.length).toBeGreaterThan(0);
    // Round the figure's own icon: within a tile of it, and above its feet.
    for (const star of lit) {
      expect(Math.abs(star.x - sprite.x)).toBeLessThanOrEqual(16);
      expect(star.y).toBeLessThan(sprite.y);
    }

    // A figure not on show has no stars on show.
    sprite.visible = false;
    tend(16);
    expect(drawn.some((each) => each.visible)).toBe(false);
  });

  it('is met in its other colours: the fight is promised a shiny Butterfree', () => {
    const { internals, dialogBox } = beside(pink.id, 'pokemon', led);
    internals.tryInteract();
    // The words of finding it, and then its cry.
    expect(dialogBox.shownMessages[0]).toBe(pink.foundLine);
    expect(internals.pendingWildBattle).toEqual({ speciesId: 'butterfree', level: 28, shiny: true, secret: 'the-pink-one/butterfree' });
  });
});

describe('THE ELEVENTH STONE', () => {
  const stone = secretById('the-eleventh-stone')!;

  it('sits with its eyes shut for a party of two, and says so, with no cry and no fight', () => {
    const { internals, dialogBox } = beside(stone.id, 'pokemon', { conditions: CONDITIONS, secrets: [], sleeping: [stone.id] });
    internals.tryInteract();
    expect(dialogBox.shownMessages).toEqual([...stone.shutLines!]);
    expect(internals.pendingWildBattle).toBeUndefined();
    expect(internals.runSession.pokemonMet).toEqual([]);
  });

  it('opens its eyes for a raid gone on alone', () => {
    const { internals, dialogBox } = beside(stone.id, 'pokemon', {
      conditions: { ...CONDITIONS, partySize: 1 },
      secrets: [{ id: stone.id, reward: stone.rewards[0] }],
    });
    internals.tryInteract();
    expect(dialogBox.shownMessages[0]).toBe(stone.foundLine);
    expect(internals.pendingWildBattle).toEqual({ speciesId: 'alakazam', level: 18, secret: 'the-eleventh-stone/alakazam' });
  });
});

describe('THE HERON THAT IS NOT', () => {
  const heron = secretById('the-heron-that-is-not')!;
  const dragonair = { kind: 'meet', speciesId: 'dragonair', level: 24 } as const;
  const plan: Plan = { conditions: CONDITIONS, secrets: [{ id: heron.id, reward: dragonair }] };
  /** The scene at the end of the boards, having stood for `stillMs`. */
  const stood = (stillMs: number, laid: Plan = plan) => {
    const at = beside(heron.id, 'sign', laid);
    Object.assign(at.internals, { stoodStillMs: stillMs });
    return at;
  };

  it('reads as its notice to anybody who has just walked up, or who has not stood long enough', () => {
    for (const stillMs of [0, 3_000, HERON_STILL_MS - 1]) {
      const { internals, dialogBox, entity } = stood(stillMs);
      internals.tryInteract();
      expect(dialogBox.shownMessages, `${stillMs}ms`).toEqual(entity.dialogLines);
      expect(internals.pendingWildBattle).toBeUndefined();
      expect(internals.runSession.pokemonMet).toEqual([]);
    }
  });

  it('looks round at somebody who has stood as still as it does, once a raid', () => {
    const { internals, dialogBox, entity } = stood(HERON_STILL_MS);

    internals.tryInteract();

    expect(dialogBox.shownMessages).toEqual([heron.foundLine]);
    expect(internals.pendingWildBattle).toEqual({ speciesId: 'dragonair', level: 24, secret: 'the-heron-that-is-not/dragonair' });
    expect(internals.runSession.pokemonMet).toEqual([`secret:${heron.id}`]);

    // Run from, it does not come back the same raid: the notice is a notice again.
    Object.assign(internals, { pendingWildBattle: undefined });
    dialogBox.shownMessages.length = 0;
    internals.tryInteract();
    expect(dialogBox.shownMessages).toEqual(entity.dialogLines);
    expect(internals.pendingWildBattle).toBeUndefined();
  });

  it('is a notice and nothing else once it has been had', () => {
    const { internals, dialogBox, entity } = stood(HERON_STILL_MS * 2, { conditions: CONDITIONS, secrets: [{ id: heron.id }] });
    internals.tryInteract();
    expect(dialogBox.shownMessages).toEqual(entity.dialogLines);
    expect(internals.pendingWildBattle).toBeUndefined();
  });

  it("seats the Heron Man's call clear of the notice the player has walked up to read, and clear of the player", () => {
    const { internals, entity: notice } = stood(0);
    const scene = internals as unknown as Record<string, unknown> & { advanceVillageCalls(deltaMs: number): void };
    const map = scene.currentMap as { entities: readonly WorldEntity[] };
    const heronMan = map.entities.find((candidate) => candidate.secret === heron.id && candidate.kind === 'npc' && candidate.pokemon === undefined)!;
    expect(heronMan.dialogLines.length).toBeGreaterThan(0);
    // Stands under the notice, as the map places him, which is what put his bubble over it.
    expect(heronMan.position).toEqual({ x: notice.position.x, y: notice.position.y + 1 });
    // His figure as `createFigure` stands it (top-left at its tile, the sheet's feet on the tile's foot),
    // and a bubble as `SpeechBubble` draws one: a window and its words, anything asked of them handed back.
    const top = heronMan.position.y * 16 + 16 - 27;
    const sprite = {
      x: heronMan.position.x * 16,
      y: top,
      getBounds: () => ({ centerX: heronMan.position.x * 16 + 8, top }),
    };
    const drawn = (): unknown => new Proxy({}, { get: (_target, key) => (key === 'width' ? 84 : key === 'height' ? 12 : () => drawn()) });
    Object.assign(scene, {
      npcSprites: new Map([[heronMan.id, sprite]]),
      add: { graphics: drawn, text: drawn },
      targetTile: null,
      voyaging: null,
      isWarping: false,
      pendingHubTransition: false,
      trainerPrompt: undefined,
      dialogBox: { visible: false },
      villageBubble: null,
      villageCall: { saying: { id: heronMan.id, words: 'Hush. There it goes.', leftMs: 2_000 }, untilNextMs: 0, lastId: heronMan.id },
    });

    scene.advanceVillageCalls(16);

    const bubble = (scene.villageBubble as { box: { x: number; y: number; width: number; height: number } }).box;
    const covers = (tile: GridPosition) =>
      bubble.x < (tile.x + 1) * 16 && tile.x * 16 < bubble.x + bubble.width && bubble.y < (tile.y + 1) * 16 && tile.y * 16 < bubble.y + bubble.height;
    expect(covers(notice.position)).toBe(false);
    expect(covers(scene.currentTile as GridPosition)).toBe(false);
    // And still over him, its tail on its speaker.
    expect(bubble.x).toBeLessThan(heronMan.position.x * 16 + 8);
    expect(bubble.x + bubble.width).toBeGreaterThan(heronMan.position.x * 16 + 8);
  });

  it("never seats a call's bubble over somebody else standing about (the 10 Dec playtest: \"Pip! Wait for me!\" over a townsperson)", () => {
    const { internals } = stood(0);
    const scene = internals as unknown as Record<string, unknown> & { advanceVillageCalls(deltaMs: number): void };
    const map = scene.currentMap as { entities: readonly WorldEntity[] };
    const heronMan = map.entities.find((candidate) => candidate.secret === heron.id && candidate.kind === 'npc' && candidate.pokemon === undefined)!;
    const top = heronMan.position.y * 16 + 16 - 27;
    const sprite = { x: heronMan.position.x * 16, y: top, visible: true, getBounds: () => ({ centerX: heronMan.position.x * 16 + 8, top }) };
    const drawn = (): unknown => new Proxy({}, { get: (_target, key) => (key === 'width' ? 84 : key === 'height' ? 12 : () => drawn()) });
    const call = (others: ReadonlyMap<string, { x: number; y: number; visible: boolean }>) => {
      Object.assign(scene, {
        npcSprites: new Map<string, unknown>([[heronMan.id, sprite], ...others]),
        npcAppearances: new Map<string, unknown>([[heronMan.id, {}], ...[...others.keys()].map((id) => [id, {}] as const)]),
        add: { graphics: drawn, text: drawn },
        targetTile: null,
        voyaging: null,
        isWarping: false,
        pendingHubTransition: false,
        trainerPrompt: undefined,
        dialogBox: { visible: false },
        villageBubble: null,
        villageCall: { saying: { id: heronMan.id, words: 'Hush. There it goes.', leftMs: 2_000 }, untilNextMs: 0, lastId: heronMan.id },
      });
      scene.advanceVillageCalls(16);
      return (scene.villageBubble as { box: { x: number; y: number; width: number; height: number } } | null)?.box ?? null;
    };
    const view = { left: 32, top: 16, width: 4_000, height: 4_000 };
    Object.assign((scene.cameras as { main: object }).main, { worldView: view });
    const free = call(new Map())!;
    // A townsperson standing with their head where that bubble was seated: their drawn part,
    // hair (five pixels down the sheet) to soles, as `createFigure` stands a sprite.
    const neighbour = { x: free.x, y: free.y - 5, visible: true };
    const seated = call(new Map([['neighbour', neighbour]]));
    const body = { x: neighbour.x, y: neighbour.y + 5, width: 16, height: 23 };
    // Slid clear of them over the Heron Man, or not said at all: never over them.
    if (seated) {
      const over = seated.x < body.x + body.width && body.x < seated.x + seated.width && seated.y < body.y + body.height && body.y < seated.y + seated.height;
      expect(over).toBe(false);
      expect(seated.x).toBeLessThan(heronMan.position.x * 16 + 8);
      expect(seated.x + seated.width).toBeGreaterThan(heronMan.position.x * 16 + 8);
    }
    // One hidden away is nobody in the way.
    expect(call(new Map([['neighbour', { ...neighbour, visible: false }]]))).toEqual(free);
  });

  it("never seats a call's bubble under an open search panel (the fresh-player playtest, 2 Dec 2026: \"Not fai\")", () => {
    const { internals } = stood(0);
    const scene = internals as unknown as Record<string, unknown> & { advanceVillageCalls(deltaMs: number): void };
    const map = scene.currentMap as { entities: readonly WorldEntity[] };
    const heronMan = map.entities.find((candidate) => candidate.secret === heron.id && candidate.kind === 'npc' && candidate.pokemon === undefined)!;
    const top = heronMan.position.y * 16 + 16 - 27;
    const sprite = { x: heronMan.position.x * 16, y: top, getBounds: () => ({ centerX: heronMan.position.x * 16 + 8, top }) };
    const drawn = (): unknown => new Proxy({}, { get: (_target, key) => (key === 'width' ? 84 : key === 'height' ? 12 : () => drawn()) });
    const call = () => {
      Object.assign(scene, {
        npcSprites: new Map([[heronMan.id, sprite]]),
        add: { graphics: drawn, text: drawn },
        targetTile: null,
        voyaging: null,
        isWarping: false,
        pendingHubTransition: false,
        trainerPrompt: undefined,
        dialogBox: { visible: false },
        villageBubble: null,
        villageCall: { saying: { id: heronMan.id, words: 'Hush. There it goes.', leftMs: 2_000 }, untilNextMs: 0, lastId: heronMan.id },
      });
      scene.advanceVillageCalls(16);
      return (scene.villageBubble as { box: { x: number; y: number; width: number; height: number } } | null)?.box ?? null;
    };
    // The camera a little way into the map, so screen and world are told apart,
    // and big enough that the bubble is on it (a bubble off the screen is unsaid).
    const view = { left: 32, top: 16, width: 4_000, height: 4_000 };
    Object.assign((scene.cameras as { main: object }).main, { worldView: view });
    // Where it is said with nothing open, and a search panel opened over exactly there.
    const free = call()!;
    const panel = { x: free.x - view.left, y: free.y - view.top, width: free.width, height: free.height };
    Object.assign(scene, { searchPanel: { occupied: panel } });

    const seated = call();
    // Slid clear of it, or not said at all: never under it.
    if (seated) {
      const under = seated.x < free.x + free.width && free.x < seated.x + seated.width && seated.y < free.y + free.height && free.y < seated.y + seated.height;
      expect(under).toBe(false);
    }
  });

  it("leaves a call unsaid when a search panel over its speaker would lift it over the panel (the phone hunt, 7 Dec 2026: \"Baskets!\" stood on the panel's edge)", () => {
    const { internals } = stood(0);
    const scene = internals as unknown as Record<string, unknown> & { advanceVillageCalls(deltaMs: number): void };
    const map = scene.currentMap as { entities: readonly WorldEntity[] };
    const heronMan = map.entities.find((candidate) => candidate.secret === heron.id && candidate.kind === 'npc' && candidate.pokemon === undefined)!;
    const centre = heronMan.position.x * 16 + 8;
    const top = heronMan.position.y * 16 + 16 - 27;
    const sprite = { x: heronMan.position.x * 16, y: top, getBounds: () => ({ centerX: centre, top }) };
    const drawn = (): unknown => new Proxy({}, { get: (_target, key) => (key === 'width' ? 84 : key === 'height' ? 12 : () => drawn()) });
    const call = () => {
      Object.assign(scene, {
        npcSprites: new Map([[heronMan.id, sprite]]),
        add: { graphics: drawn, text: drawn },
        targetTile: null,
        voyaging: null,
        isWarping: false,
        pendingHubTransition: false,
        trainerPrompt: undefined,
        dialogBox: { visible: false },
        villageBubble: null,
        villageCall: { saying: { id: heronMan.id, words: 'Baskets! Good baskets!', leftMs: 2_000 }, untilNextMs: 0, lastId: heronMan.id },
      });
      scene.advanceVillageCalls(16);
      return (scene.villageBubble as { box: { x: number; y: number; width: number; height: number } } | null)?.box ?? null;
    };
    const view = { left: 32, top: 16, width: 4_000, height: 4_000 };
    Object.assign((scene.cameras as { main: object }).main, { worldView: view });
    expect(call()).not.toBeNull();
    // A panel over his head, wider than any slide that keeps the tail on him: there is no seeing who says it.
    const over = { x: centre - 120 - view.left, y: top - 40 - view.top, width: 240, height: 80 };
    Object.assign(scene, { searchPanel: { occupied: over } });
    expect(call()).toBeNull();
    // A panel off to one side leaves him said, his bubble slid clear of it if it must be.
    const beside = { x: centre + 200 - view.left, y: top - 40 - view.top, width: 240, height: 80 };
    Object.assign(scene, { searchPanel: { occupied: beside } });
    expect(call()).not.toBeNull();
  });

  it('counts standing still in raid clock, and a step or a turn starts the count again', () => {
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    const stance = { currentTile: { x: 5, y: 5 }, facing: 'left', targetTile: null as GridPosition | null, stoodStillMs: 0, stoodAs: '' };
    Object.assign(scene as object, stance);
    const count = (ms: number): number => {
      (scene as unknown as { countStandingStill(ms: number): void }).countStandingStill(ms);
      return (scene as unknown as { stoodStillMs: number }).stoodStillMs;
    };

    // The frame it arrives is not a frame stood.
    expect(count(1_000)).toBe(0);
    expect(count(1_000)).toBe(1_000);
    expect(count(4_000)).toBe(5_000);
    // A frame the clock was not charged for - a fight queued, a beat running - adds nothing.
    expect(count(0)).toBe(5_000);

    Object.assign(scene as object, { facing: 'up' });
    expect(count(1_000)).toBe(0);
    expect(count(1_000)).toBe(1_000);

    Object.assign(scene as object, { targetTile: { x: 5, y: 4 } });
    expect(count(1_000)).toBe(0);
    Object.assign(scene as object, { targetTile: null, currentTile: { x: 5, y: 4 } });
    expect(count(1_000)).toBe(0);
    expect(count(HERON_STILL_MS)).toBe(HERON_STILL_MS);
  });
});

describe('THE LIGHT THAT ANSWERS', () => {
  const light = secretById('the-light-that-answers')!;

  it('lies signalling under the light for an ordinary lead, and says so, with no cry and no fight', () => {
    const { internals, dialogBox } = beside(light.id, 'pokemon', { conditions: CONDITIONS, secrets: [], sleeping: [light.id] });
    internals.tryInteract();
    expect(dialogBox.shownMessages).toEqual([...light.shutLines!]);
    expect(internals.pendingWildBattle).toBeUndefined();
    expect(internals.runSession.pokemonMet).toEqual([]);
  });

  it('answers a shiny walking in front', () => {
    const { internals, dialogBox } = beside(light.id, 'pokemon', {
      conditions: { ...CONDITIONS, leadShiny: true },
      secrets: [{ id: light.id, reward: light.rewards[0] }],
    });
    internals.tryInteract();
    expect(dialogBox.shownMessages[0]).toBe(light.foundLine);
    expect(internals.pendingWildBattle).toEqual({ speciesId: 'starmie', level: 22, secret: 'the-light-that-answers/starmie' });
  });
});

describe('THE KITE THIEF', () => {
  const thief = secretById('the-kite-thief')!;

  it('sits on its four kites for anybody with nothing flying in front, and says so, with no cry and no fight', () => {
    const { internals, dialogBox } = beside(thief.id, 'pokemon', { conditions: CONDITIONS, secrets: [], sleeping: [thief.id] });
    internals.tryInteract();
    expect(dialogBox.shownMessages).toEqual([...thief.shutLines!]);
    expect(internals.pendingWildBattle).toBeUndefined();
    expect(internals.runSession.pokemonMet).toEqual([]);
  });

  it('comes for a Flying type walking in front', () => {
    const { internals, dialogBox } = beside(thief.id, 'pokemon', {
      conditions: { ...CONDITIONS, leadTypes: ['Normal', 'Flying'] },
      secrets: [{ id: thief.id, reward: thief.rewards[0] }],
    });
    internals.tryInteract();
    expect(dialogBox.shownMessages[0]).toBe(thief.foundLine);
    expect(internals.pendingWildBattle).toEqual({ speciesId: 'kingler', level: 20, secret: 'the-kite-thief/kingler' });
  });
});

describe('THE LAPRAS DOLL', () => {
  const doll = secretById('the-lapras-doll')!;
  const lapras = { kind: 'meet', speciesId: 'lapras', level: 25 } as const;
  const plan: Plan = { conditions: CONDITIONS, secrets: [{ id: doll.id, reward: lapras }] };
  /** The scene in front of the duck hide's notice, with boots dry or not. */
  const arrived = (wadedGrass: boolean | undefined, laid: Plan = plan) => {
    const at = beside(doll.id, 'sign', laid);
    Object.assign(at.internals.runSession, wadedGrass === undefined ? {} : { wadedGrass });
    return at;
  };

  it('is a doll, as its notice says, to anybody who waded on the way', () => {
    const { internals, dialogBox, entity } = arrived(true);
    internals.tryInteract();
    expect(dialogBox.shownMessages).toEqual(entity.dialogLines);
    expect(internals.pendingWildBattle).toBeUndefined();
    expect(internals.runSession.pokemonMet).toEqual([]);
  });

  it('lifts its head for dry boots, once a raid', () => {
    for (const dry of [false, undefined]) {
      const { internals, dialogBox, entity } = arrived(dry);

      internals.tryInteract();

      expect(dialogBox.shownMessages).toEqual([doll.foundLine]);
      expect(internals.pendingWildBattle).toEqual({ speciesId: 'lapras', level: 25, secret: 'the-lapras-doll/lapras' });
      expect(internals.runSession.pokemonMet).toEqual([`secret:${doll.id}`]);

      Object.assign(internals, { pendingWildBattle: undefined });
      dialogBox.shownMessages.length = 0;
      internals.tryInteract();
      expect(dialogBox.shownMessages).toEqual(entity.dialogLines);
    }
  });

  it('is a doll and nothing else once it has been had', () => {
    const { internals, dialogBox, entity } = arrived(false, { conditions: CONDITIONS, secrets: [{ id: doll.id }] });
    internals.tryInteract();
    expect(dialogBox.shownMessages).toEqual(entity.dialogLines);
    expect(internals.pendingWildBattle).toBeUndefined();
  });

  it('wets the boots for good on the first step that ends in tall grass, and on no other ground', () => {
    const map = getWorldMap(VALE);
    const tile = (grass: boolean): GridPosition => {
      for (let y = 0; y < map.height; y += 1) {
        for (let x = 0; x < map.width; x += 1) {
          if (map.collision[y][x] === false && (map.tallGrass[y]?.[x] === true) === grass) return { x, y };
        }
      }
      throw new Error('no such tile');
    };
    const scene = Object.create(WorldScene.prototype) as WorldScene;
    const session: { wadedGrass?: boolean } = {};
    Object.assign(scene as object, { currentMap: map, currentTile: tile(false), runSession: session });
    const step = (): void => (scene as unknown as { noteWading(): void }).noteWading();

    step();
    expect(session.wadedGrass).toBeUndefined();

    Object.assign(scene as object, { currentTile: tile(true) });
    step();
    expect(session.wadedGrass).toBe(true);

    // Back on the boards, they are still wet.
    Object.assign(scene as object, { currentTile: tile(false) });
    step();
    expect(session.wadedGrass).toBe(true);
  });
});
