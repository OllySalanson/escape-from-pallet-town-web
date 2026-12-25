import { afterEach, describe, expect, it, vi } from 'vitest';
import { SHOWS_OFF_AFTER_MS } from '../feel/showsOff';
import { BLOWS } from '../feel/bigHitBlow';
import { WHO_STAYS } from '../ui/whoStays';
import { FightTurns } from '../feel/fightTurns';
import { HitStop } from '../feel/hitStop';
import { RELEASE_ARMING_MS } from '../ui/spatialFocus';
import { UI } from '../ui/uiPalette';
import { WINDOW_INK } from '../ui/pixelWindow';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    GameObjects: {
      Container: class {},
    },
    Cameras: {
      Scene2D: {
        Events: {
          FADE_OUT_COMPLETE: 'fade-out-complete',
        },
      },
    },
  },
}));

/**
 * The naming screen is a DOM overlay, and this suite has no DOM: the stand-in
 * records who it was opened for and hands the test the answer to give.
 */
interface NamedInTheBox {
  readonly heard: (more: boolean) => void;
}
const naming = vi.hoisted(() => ({
  opened: [] as { pokemon: unknown; answer: (typed: string | null) => void; inTheBox: NamedInTheBox | undefined }[],
}));
vi.mock('../ui/NamingScreenOverlay', () => ({
  openNamingScreen: (_scene: unknown, view: { pokemon: unknown }, answer: (typed: string | null) => void, inTheBox?: NamedInTheBox) => {
    naming.opened.push({ pokemon: view.pokemon, answer, inTheBox });
  },
}));

/** The move chooser is a DOM overlay too: the stand-in keeps the answer for the test. */
type ChooserAnswer = (choice: { kind: 'forget'; index: number } | { kind: 'decline' }) => void;
const chooser = vi.hoisted(() => ({ answers: [] as ChooserAnswer[] }));
vi.mock('../ui/MoveChooserOverlay', () => ({
  openMoveChooser: (_scene: unknown, _view: unknown, onChoice: ChooserAnswer) => {
    chooser.answers.push(onChoice);
  },
}));

import { Bag, RAID_BAG_GRID } from '../items';
import { usableBattleItems } from '../pokemon/battle/battleItems';
import {
  CHARMANDER,
  Pokemon,
  PokemonParty,
  experienceAwardForDefeat,
  experienceForLevel,
} from '../pokemon';
import {
  createBattleState,
  createTrainerBattleState,
  slotRef,
  unitAt,
  type BattleCombatant,
  type BattleEvent,
  type BattleState,
} from '../pokemon/battle/battleEngine';
import { BULBASAUR, PIDGEY, SQUIRTLE, getSpeciesById } from '../pokemon/species';
import { Move } from '../pokemon/Move';
import { GROWL, SUPERSONIC, TACKLE, TAIL_WHIP } from '../pokemon/moves';
import { GENERATED_MOVES } from '../pokemon/generated/moveCatalogue';
import type { MoveBase } from '../pokemon/MoveBase';
import { pokemonCargo } from '../pokemon/pokemonCargo';
import { RunManager } from '../run/RunManager';
import { createActiveRunSession } from '../run/RunSession';
import type { RunPlan } from '../run/runGeneration';
import { FIRST_CONTRACT } from '../objectives/contracts';
import type { ExtractionReport } from '../run/extractionReport';
import { heldTrainerId } from '../world/heldThings';
import { HUNTER_SEARCH_MS, createHunterState } from '../world/hunter';
import { SaveManager } from '../save/SaveManager';
import { BALL_THROWN_LINE_MS, BattleScene, CATCH_SHAKE_LINE_MS, SAID_BLOW_MS, SAID_LINE_MS, UNSEEN_TEXTURE } from './BattleScene';
import { combatantSpot, partySlotLayout, PARTY_SLOT, seatedSpriteY } from './battlePresentation';
import { iconTextureKey, itemIconName } from '../ui/icons';
import { audioManager } from '../audio/AudioManager';

/** The width the stub reports for "▶ ", which is how far every row is moved right. */
const CURSOR_GUTTER = 10;
/** A bag card's picture and the room after it: the cursor stands before the picture, not the name. */
const BAG_ICON_ROOM = 18;

/** A stretch of the screen that takes the pointer for a card (`add.zone`), as the scene laid it. */
interface RenderedZone {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly handlers: Record<string, (pointer?: { readonly event: { readonly type: string } }) => void>;
}

/** Every zone a harness's scene has laid, kept beside its texts so a test reaches both through one array. */
const zones = new WeakMap<RenderedText[], RenderedZone[]>();
const zonesOf = (texts: RenderedText[]): RenderedZone[] => {
  const known = zones.get(texts) ?? [];
  zones.set(texts, known);
  return known;
};

/** The card a row's words are written on: the last zone laid round where they stand. */
const cardOf = (texts: RenderedText[], row: RenderedText): RenderedZone | undefined =>
  zonesOf(texts).findLast((zone) => row.x >= zone.x && row.x < zone.x + zone.width && row.y >= zone.y && row.y < zone.y + zone.height);

const cursors = new WeakMap<RenderedText[], { cursor: RenderedText; after: number }[]>();
const cursorsOf = (texts: RenderedText[]): { cursor: RenderedText; after: number }[] => {
  const known = cursors.get(texts) ?? [];
  cursors.set(texts, known);
  return known;
};

/**
 * The texts as a player reads them: a row the cursor is on reads "▶ ROW" and
 * every other row of a list "  ROW", at the place the row's gutter starts.
 * The scene draws the cursor as its own text in a gutter (so a row never moves
 * when the cursor lands on it); this puts the two back together so a test can
 * say what is selected the way it always said it.
 */
const read = (texts: RenderedText[]): RenderedText[] =>
  texts.map((text, index) => {
    if (text.setX.mock.calls.length === 0) {
      return text;
    }
    const own = cursorsOf(texts).find(({ after }) => after > index)?.cursor;
    const home = text.x - CURSOR_GUTTER;
    const chosen = own !== undefined && own.visible && (own.x === home || own.x === home - BAG_ICON_ROOM) && own.y === text.y;
    return { ...text, x: home, text: `${chosen ? '▶ ' : '  '}${text.text}` };
  });

interface RenderedText {
  x: number;
  y: number;
  width: number;
  visible: boolean;
  readonly style: Record<string, unknown>;
  text: string;
  readonly handlers: Record<string, (pointer?: { readonly event: { readonly type: string } }) => void>;
  setInteractive: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
  setText: ReturnType<typeof vi.fn>;
  setBackgroundColor: ReturnType<typeof vi.fn>;
  setOrigin: ReturnType<typeof vi.fn>;
  setColor: ReturnType<typeof vi.fn>;
  setDepth: ReturnType<typeof vi.fn>;
  destroy: ReturnType<typeof vi.fn>;
  setX: ReturnType<typeof vi.fn>;
  setPosition: ReturnType<typeof vi.fn>;
  setVisible: ReturnType<typeof vi.fn>;
  setFixedSize: ReturnType<typeof vi.fn>;
  setWordWrapWidth: ReturnType<typeof vi.fn>;
}

interface HarnessOptions {
  /** Builds the hunter pursuit battle instead of the default wild encounter. */
  readonly hunterBattle?: boolean;
  /** Fights an authored trainer, which is the battle that cannot be left. */
  readonly authoredTrainer?: boolean;
  /**
   * The authored trainer's own party. A second Pokemon is what keeps a battle
   * alive across a knockout, which is the only way a level-up is ever seen
   * from inside one.
   */
  readonly trainerParty?: readonly Pokemon[];
  readonly runSession?: ReturnType<typeof createActiveRunSession>;
  /** The raid bag this fight is carrying. Defaults to two Potions and five balls. */
  readonly bag?: Bag;
  readonly party?: PokemonParty;
  /** The wild Pokemon of a wild fight. Defaults to a level-10 Bulbasaur. */
  readonly wild?: Pokemon;
  /** Whether the wild Pokemon is a legend (`world/legends.ts`). */
  readonly legendary?: boolean;
  /** The authored opening fight that explains the screen once a save. */
  readonly teachingBattle?: boolean;
  /**
   * A double battle: the authored trainer puts two out, and so does the
   * player - the party's first two.
   */
  readonly double?: boolean;
}

const graphicsStub = () => ({
  clear: vi.fn().mockReturnThis(),
  fillStyle: vi.fn().mockReturnThis(),
  fillRect: vi.fn().mockReturnThis(),
  lineStyle: vi.fn().mockReturnThis(),
  strokeRect: vi.fn().mockReturnThis(),
});

const spriteStub = () => ({
  x: 0,
  scaleX: 1,
  scaleY: 1,
  setTintFill: vi.fn().mockReturnThis(),
  clearTint: vi.fn().mockReturnThis(),
  setTexture: vi.fn().mockReturnThis(),
  setPosition: vi.fn().mockReturnThis(),
  setAlpha: vi.fn().mockReturnThis(),
  setScale: vi.fn().mockReturnThis(),
  setY: vi.fn().mockReturnThis(),
  setCrop: vi.fn().mockReturnThis(),
  setDepth: vi.fn().mockReturnThis(),
  setVisible: vi.fn().mockReturnThis(),
});

function createBattleSceneHarness(options: HarnessOptions = {}): {
  scene: BattleScene;
  renderedTexts: RenderedText[];
  dialog: {
    setVisible: ReturnType<typeof vi.fn>;
    showMessage: ReturnType<typeof vi.fn>;
    showMessages: ReturnType<typeof vi.fn>;
    advance: ReturnType<typeof vi.fn>;
    isCurrentMessageComplete: boolean;
    visibleText: string;
    shownMessages: string[];
    /** What the scene asked to hear as each line of a `showMessages` queue is put up. */
    lineShown?: (index: number) => void;
  };
  commandContainer: {
    add: ReturnType<typeof vi.fn>;
    removeAll: ReturnType<typeof vi.fn>;
    setVisible: ReturnType<typeof vi.fn>;
  };
} {
  const renderedTexts: RenderedText[] = [];
  const dialog = {
    setVisible: vi.fn(),
    showMessage: vi.fn((message: string) => {
      dialog.visibleText = message;
      dialog.shownMessages.push(message);
    }),
    showMessages: vi.fn((messages: string[], lineShown?: (index: number) => void) => {
      dialog.visibleText = messages[0] ?? '';
      dialog.shownMessages.push(...messages);
      dialog.lineShown = lineShown;
      if (messages.length > 0) {
        lineShown?.(0);
      }
    }),
    showPassing: vi.fn((message: string) => {
      dialog.showMessage(message);
      return true;
    }),
    advance: vi.fn(),
    holdWithNote: vi.fn(),
    showProgress: vi.fn(),
    isCurrentMessageComplete: false,
    visibleText: '',
    shownMessages: [] as string[],
    lineShown: undefined as ((index: number) => void) | undefined,
  };
  const commandContainer = {
    add: vi.fn(),
    removeAll: vi.fn(),
    setVisible: vi.fn(),
  };
  const player = options.party?.pokemon[0] ?? new Pokemon(CHARMANDER, 12);
  const enemy = options.wild ?? new Pokemon(BULBASAUR, 10);
  const trainer = options.hunterBattle
    ? {
        id: 'rival-hunter',
        name: 'BLUE',
        party: [new Pokemon(PIDGEY, 6)],
        defeatText: 'What?! I was just warming up... Smell ya later!',
      }
    : options.authoredTrainer || options.double
      ? {
          id: 'floodplain-checkpoint-maya',
          name: 'RAIDER MAYA',
          party:
            options.trainerParty ??
            (options.double ? [new Pokemon(PIDGEY, 7), new Pokemon(getSpeciesById('rattata')!, 7)] : [new Pokemon(PIDGEY, 7)]),
          defeatText: 'The checkpoint is open.',
          ...(options.double ? { unitCount: 2 } : {}),
        }
      : undefined;
  const state = trainer
    ? createTrainerBattleState(player, trainer, null, options.double ? (options.party?.pokemon[1] ?? null) : null)
    : createBattleState(player, enemy);
  const scene = Object.create(BattleScene.prototype) as BattleScene;

  // The scene keeps one plate per slot, so the harness builds one per slot too.
  // `playerLevelText` used to be a field of its own because a level reached
  // mid-battle has to reach the plate; it is now the plate's own.
  const plates = new Map<string, unknown>();
  const sprites = new Map<string, unknown>();
  const displayed = new Map<string, Pokemon>();
  const displayedHp = new Map<string, number>();
  for (const side of ['player', 'enemy'] as const) {
    for (const slot of [0, 1]) {
      const combatant = unitAt(state, slotRef(side, slot));
      if (!combatant) {
        continue;
      }
      const key = `${side}${slot}`;
      plates.set(key, {
        container: { add: vi.fn(), destroy: vi.fn(), setVisible: vi.fn(), setY: vi.fn() },
        hpBar: graphicsStub(),
        barX: 0,
        barY: 0,
        barWidth: 88,
        hpText: { setText: vi.fn() },
        nameText: { x: 9, width: 0 },
        hpLabel: { setVisible: vi.fn() },
        statusSeats: { home: 82, nameY: 8, hpLabelX: 15, barY: 25 },
        statusText: { x: 82, width: 0, text: '', setText: vi.fn(), setPosition: vi.fn() },
        levelText: {
          x: 135,
          width: 0,
          text: `Lv ${combatant.pokemon.level}`,
          setText: vi.fn(function (this: { text: string }, value: string) {
            this.text = value;
          }),
        },
        banner: { setText: vi.fn(), destroy: vi.fn() },
      });
      sprites.set(key, spriteStub());
      displayed.set(key, combatant.pokemon);
      displayedHp.set(key, combatant.currentHp);
    }
  }

  Object.assign(scene as object, {
    // Every ordinary picture arrived as the game booted; no shiny's has.
    textures: { exists: (key: string) => !key.includes('shiny'), addImage: vi.fn(), get: vi.fn() },
    add: {
      // The party screen - the target picker for an item as well as the switch
      // menu - is built inside a container, so the harness has to hold one.
      container: vi.fn(() => {
        const children: unknown[] = [];
        const stub: Record<string, unknown> = {
          children,
          add: vi.fn((child: unknown) => children.push(child)),
          destroy: vi.fn(),
          // A name plate is a container that is depth-sorted against the
          // combatant sprites, so the stub has to answer `setDepth` too.
          setDepth: vi.fn(() => stub),
          // A line of keys (`ui/keyedLine.ts`) is a container its size, drawn
          // again when touch play starts or stops, until it is destroyed.
          setSize: vi.fn(() => stub),
          removeAll: vi.fn(() => stub),
          once: vi.fn(() => stub),
          // And answers a tap on any key it names.
          setInteractive: vi.fn(() => stub),
          on: vi.fn(() => stub),
          // A plate leaves the field with the Pokemon called back, and bobs
          // with the one being asked.
          setVisible: vi.fn(() => stub),
          setY: vi.fn(() => stub),
        };
        return stub;
      }),
      // A party card takes the pointer over its whole face, not only its name.
      zone: vi.fn((x: number, y: number, width: number, height: number) => {
        const zone = {
          x,
          y,
          width,
          height,
          handlers: {} as RenderedZone['handlers'],
          setOrigin: vi.fn(() => zone),
          setInteractive: vi.fn(() => zone),
          on: vi.fn((event: string, handler: RenderedZone['handlers'][string]) => {
            zone.handlers[event] = handler;
            return zone;
          }),
        };
        zonesOf(renderedTexts).push(zone);
        return zone;
      }),
      // The ball a throw puts on the field, and what an attack is drawn with.
      image: vi.fn(() => ({
        ...spriteStub(),
        setDepth: vi.fn().mockReturnThis(),
        setAngle: vi.fn().mockReturnThis(),
        setVisible: vi.fn().mockReturnThis(),
        // An attack's little pictures (`feel/MovePictures.ts`).
        setFrame: vi.fn().mockReturnThis(),
        setFlip: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      })),
      graphics: vi.fn(() => ({
        clear: vi.fn().mockReturnThis(),
        fillStyle: vi.fn().mockReturnThis(),
        fillRect: vi.fn().mockReturnThis(),
        lineStyle: vi.fn().mockReturnThis(),
        strokeRect: vi.fn().mockReturnThis(),
        setDepth: vi.fn().mockReturnThis(),
        // The dark round a ball's last wobble comes up, and goes (`feel/lastWobble.ts`).
        setAlpha: vi.fn().mockReturnThis(),
        destroy: vi.fn(),
      })),
      text: vi.fn((x: number, y: number, raw: string, style: Record<string, unknown>) => {
        const text = raw.replace(/\u2004/g, ' ');
        const rendered = {
          x,
          y,
          style,
          text,
          handlers: {},
          setInteractive: vi.fn().mockReturnThis(),
          on: vi.fn(function (this: RenderedText, event: string, handler: (pointer?: { readonly event: { readonly type: string } }) => void) {
            this.handlers[event] = handler;
            return this;
          }),
          // A caption line's wide word space reads as a space; the width it is
          // drawn at is `battlePresentation.test.ts`'s business, not this file's.
          setText: vi.fn(function (this: RenderedText, value: string) {
            this.text = value.replace(/\u2004/g, ' ');
            return this;
          }),
          setBackgroundColor: vi.fn().mockReturnThis(),
          setColor: vi.fn().mockReturnThis(),
          setDepth: vi.fn().mockReturnThis(),
          setOrigin: vi.fn().mockReturnThis(),
          // A plate's banner is a text, and a plate is torn down when the next
          // Pokemon is sent into its slot.
          destroy: vi.fn(),
          // The list cursor stands in a gutter of its own: rows are moved right
          // by its width once and the cursor is moved from row to row. The
          // stub's text has no width, so the gutter here is the stub's own.
          width: text === '▶ ' ? CURSOR_GUTTER : 0,
          setX: vi.fn(function (this: { x: number }, value: number) {
            this.x = value;
            return this;
          }),
          setPosition: vi.fn(function (this: { x: number; y: number }, x: number, y: number) {
            this.x = x;
            this.y = y;
            return this;
          }),
          setVisible: vi.fn(function (this: { visible: boolean }, value: boolean) {
            this.visible = value;
            return this;
          }),
          visible: true,
          setFixedSize: vi.fn().mockReturnThis(),
          setWordWrapWidth: vi.fn().mockReturnThis(),
        } satisfies RenderedText;
        // The cursor and the probe that measures its gutter are the list's
        // furniture, not its rows: they are kept apart so a test reads the
        // rows exactly as it always has, through `read`.
        if (text === '▶' || text === '▶ ') {
          if (text === '▶') {
            cursorsOf(renderedTexts).push({ cursor: rendered, after: renderedTexts.length });
          }
          return rendered;
        }
        renderedTexts.push(rendered);
        return rendered;
      }),
    },
    commandContainer,
    dialog,
    // One plate and one sprite per occupied slot, keyed the way the scene keys
    // them. A single battle is two of each; a double is four.
    plates,
    sprites,
    displayed,
    displayedHp,
    shownStatus: new Map(),
    pendingCombatMessages: [],
    combatLinesShown: 0,
    repeatsRead: new Set(),
    pendingChoices: [],
    // What each slot has answered this turn: class fields too.
    struggleLines: new Map(),
    itemSlotsThisTurn: new Set(),
    itemLinesThisTurn: new Map(),
    switchesThisTurn: new Map(),
    choosingSlot: 0,
    aimingMoveIndex: 0,
    replacementSlot: 0,
    tweens: { add: vi.fn(), addCounter: vi.fn(), killTweensOf: vi.fn() },
    cameras: { main: { flash: vi.fn(), shake: vi.fn(), fadeOut: vi.fn(), once: vi.fn() } },
    // Raid resolution waits a beat before handing over; run it now.
    time: { delayedCall: vi.fn((_delayMs: number, callback: () => void) => callback()) },
    hunterBattle: options.hunterBattle ?? false,
    teachingBattle: options.teachingBattle ?? false,
    itemLessonGiven: false,
    hunterState: options.hunterBattle
      ? { ...createHunterState(), spawned: true, mapId: 'route-1', position: { x: 4, y: 4 } }
      : undefined,
    runSession: options.runSession,
    packedCatch: null,
    bag: options.bag ?? new Bag({ potion: 2, 'poke-ball': 5 }),
    pendingItem: undefined,
    wildEscapeAttempts: 0,
    pendingBattleExit: false,
    legendThrow: options.legendary ? 'fighting' : null,
    defeatedTrainerIds: new Set(),
    collectedLootIds: new Set(),
    seenPrizeIds: new Set(),
    activatedPoiIds: new Set(),
    forcedReplacement: false,
    isPresentingCombatEvents: false,
    // The question held over a trainer's next Pokemon, and which of its party
    // has already been asked about.
    aboutToUse: null,
    aboutToUseOffered: new Set<number>(),
    aboutToUseSwitching: false,
    nicknameAsked: false,
    // The evolution playing, and how many have been begun - class fields too.
    evolving: null,
    evolutionRuns: 0,
    // Class fields do not run for an Object.create'd scene, and experience is
    // awarded by walking this set.
    foesFacedBy: new Map(),
    metThisFight: new Set(),
    // Whose faint has been put on screen - also a class field.
    fallen: new Set(),
    victoryRewardsGranted: false,
    // The list cursor's own state - class fields, which an Object.create'd
    // scene does not run.
    cursorRows: [],
    rowHomes: new WeakMap(),
    cursorGutters: new Map(),
    // Caption lines are fitted to the panel by measuring them on the game's own
    // text, which the stub cannot do: every line fits here.
    captionWidth: () => 0,
    mode: 'events',
    party: options.party ?? new PokemonParty([player]),
    selectedCommand: 0,
    lastMainCommand: 0,
    lastMoveOf: new Map(),
    state,
    trainer,
  });

  // Whoever is out faces whoever is out opposite, as a battle opens.
  (scene as unknown as { noteWhoFacesWhom(): void }).noteWhoFacesWhom();

  return { scene, renderedTexts, dialog, commandContainer };
}

describe('BattleScene command presentation', () => {
  it('reads a LEFTOVERS heal once a fight, then shows the next ones without a line to press', () => {
    // Rosa's playtest, 12 Dec 2026: every turn of a hunter fight carried
    // "SQUIRTLE's LEFTOVERS restored its HP a little!", one more press each.
    const { scene, dialog } = createBattleSceneHarness();
    Object.assign(scene as object, { commandTexts: [] });
    const internals = scene as unknown as {
      showCombatEvents(events: readonly BattleEvent[]): void;
      onMessagesComplete(): void;
      isPresentingCombatEvents: boolean;
    };
    const turn: readonly BattleEvent[] = [
      { type: 'stat-stage-changed', user: 'enemy', name: 'Shellder', stat: 'defense', stages: 1 },
      { type: 'gear-heal', user: 'player', name: 'Squirtle', item: 'Leftovers', amount: 1 },
    ];
    const heals = (): string[] => dialog.shownMessages.filter((line) => line.includes('LEFTOVERS'));

    internals.showCombatEvents(turn);
    internals.onMessagesComplete();
    expect(heals()).toEqual(["Your SQUIRTLE's LEFTOVERS restored its HP a little!"]);
    internals.onMessagesComplete();
    expect(internals.isPresentingCombatEvents).toBe(false);

    internals.showCombatEvents(turn);
    internals.onMessagesComplete();
    // The heal is watched: no new line, and the turn read on by itself.
    expect(heals()).toHaveLength(1);
    expect((dialog as unknown as { showProgress: ReturnType<typeof vi.fn> }).showProgress).toHaveBeenCalledWith('');
    expect(internals.isPresentingCombatEvents).toBe(false);
  });

  it('reads a foe raising its own stat once a fight, then plays the same raise without lines', () => {
    // The same playtest: LORELEI's SHELLDER used WITHDRAW for eight turns, two
    // lines a turn. The engine is untouched; only the repeats are watched.
    const { scene, dialog } = createBattleSceneHarness();
    Object.assign(scene as object, { commandTexts: [] });
    const internals = scene as unknown as {
      showCombatEvents(events: readonly BattleEvent[]): void;
      onMessagesComplete(): void;
      isPresentingCombatEvents: boolean;
    };
    const withdraw: readonly BattleEvent[] = [
      { type: 'used-move', user: 'enemy', name: 'Shellder', move: 'Withdraw' },
      { type: 'stat-stage-changed', user: 'enemy', name: 'Shellder', stat: 'defense', stages: 1 },
    ];
    const read = (): number => dialog.shownMessages.filter((line) => line.includes('SHELLDER')).length;
    const playOut = (events: readonly BattleEvent[]): void => {
      internals.showCombatEvents(events);
      for (let presses = 0; internals.isPresentingCombatEvents && presses < 10; presses += 1) {
        internals.onMessagesComplete();
      }
    };

    playOut(withdraw);
    expect(read()).toBe(2);
    playOut(withdraw);
    playOut([withdraw[0], { type: 'stat-capped', user: 'enemy', name: 'Shellder', stat: 'defense', rising: true }]);
    expect(read()).toBe(2);
    // A move that hurts is always read, whoever used it before.
    playOut([{ type: 'used-move', user: 'enemy', name: 'Shellder', move: 'Tackle', target: 'player', damage: 3 }]);
    playOut([{ type: 'used-move', user: 'enemy', name: 'Shellder', move: 'Tackle', target: 'player', damage: 3 }]);
    expect(read()).toBe(4);
  });

  it('waits for a line to be read once a fight, and moves on by itself when it says the same again', () => {
    // A new phone player, 22 Dec 2026: 250 taps through one roadside fight, most
    // of them on "It's not very effective..." and the two TACKLEs beside it.
    const { scene, dialog } = createBattleSceneHarness({ authoredTrainer: true });
    Object.assign(scene as object, { commandTexts: [] });
    const timers: { ms: number; run: () => void }[] = [];
    Object.assign(scene as object, { time: { now: 0, delayedCall: (ms: number, run: () => void) => timers.push({ ms, run }) } });
    const internals = scene as unknown as {
      showCombatEvents(events: readonly BattleEvent[]): void;
      onMessagesComplete(): void;
      isPresentingCombatEvents: boolean;
    };
    const passing = (dialog as unknown as { showPassing: ReturnType<typeof vi.fn> }).showPassing;
    const turn: readonly BattleEvent[] = [
      { type: 'used-move', user: 'player', name: 'Bulbasaur', move: 'Tackle', target: 'enemy', damage: 2 },
      { type: 'effectiveness', multiplier: 0.5 },
      { type: 'fainted', user: 'enemy', name: 'Geodude' },
    ];
    const playOut = (): void => {
      internals.showCombatEvents(turn);
      for (let presses = 0; internals.isPresentingCombatEvents && presses < 10; presses += 1) {
        internals.onMessagesComplete();
      }
    };

    playOut();
    expect(passing).not.toHaveBeenCalled();
    expect(timers.filter(({ ms }) => ms === SAID_LINE_MS || ms === SAID_BLOW_MS)).toHaveLength(0);

    playOut();
    // The blow goes by whole, its thud says the rest, and only the faint waits to be read again.
    const [blow, , faint] = dialog.shownMessages;
    expect(dialog.shownMessages.slice(3)).toEqual([blow, faint]);
    expect(passing.mock.calls.map((call: unknown[]) => call[0])).toEqual([blow]);
    expect(timers.filter(({ ms }) => ms === SAID_BLOW_MS)).toHaveLength(1);

    // A blow that lands hard is worth saying again, and goes by itself too.
    const hard: readonly BattleEvent[] = [turn[0], { type: 'effectiveness', multiplier: 2 }];
    const play = (events: readonly BattleEvent[]): string[] => {
      const from = dialog.shownMessages.length;
      internals.showCombatEvents(events);
      for (let presses = 0; internals.isPresentingCombatEvents && presses < 10; presses += 1) {
        internals.onMessagesComplete();
      }
      return dialog.shownMessages.slice(from);
    };
    expect(play(hard)).toEqual([blow, "It's super effective!"]);
    expect(play(hard)).toEqual([blow, "It's super effective!"]);
    expect(timers.filter(({ ms }) => ms === SAID_LINE_MS)).toHaveLength(1);
  });

  it('tells test mode the HP the plate shows, which falls with the line that says so', () => {
    // Three AI playtesters on 23 Nov 2026 read the hit landing before it was
    // announced: the turn is resolved before its lines, and test mode read the
    // engine's HP rather than the plate's.
    const { scene } = createBattleSceneHarness();
    Object.assign(scene as object, { commandTexts: [] });
    const internals = scene as unknown as {
      state: { player: { currentHp: number; pokemon: { maxHp: number } } };
      displayed: Map<string, unknown>;
      displayedHp: Map<string, number>;
    };
    const shown = internals.state.player.pokemon.maxHp;
    internals.displayed.set('player0', internals.state.player.pokemon);
    internals.displayedHp.set('player0', shown);
    internals.state.player.currentHp = 0;
    const yours = (scene.describeForTest() as { yours: { hp: number; status: string | null } }).yours;
    expect(yours.hp).toBe(shown);
    expect(yours.status).not.toBe('fainted');
  });

  it('tells test mode how many of a trainer\'s Pokémon are left, counting down as they fall', () => {
    // "(3 left)" read the same all the way to Misty's last Pokémon (the
    // overnight retest's veteran, 23 Nov 2026): it counted the trainer's own
    // party, which never faints, rather than the fight's.
    const party = [new Pokemon(SQUIRTLE, 5), new Pokemon(SQUIRTLE, 5), new Pokemon(SQUIRTLE, 5)];
    const { scene } = createBattleSceneHarness({ authoredTrainer: true, trainerParty: party });
    Object.assign(scene as object, { commandTexts: [] });
    const left = (): number | null => (scene.describeForTest() as { foesLeft: number | null }).foesLeft;
    expect(left()).toBe(3);
    const internals = scene as unknown as { state: { enemy: { currentHp: number }; enemySentOut: number } };
    internals.state.enemy.currentHp = 0;
    expect(left()).toBe(2);
    internals.state.enemySentOut = 3;
    expect(left()).toBe(0);
  });

  it("tells test mode a status move is STATUS, not 'NORMAL DAMAGE'", () => {
    // AI playtest of 22 Nov 2026: 'Tail Whip Normal pow 0 ... NORMAL DAMAGE'.
    const { scene } = createBattleSceneHarness();
    Object.assign(scene as object, { commandTexts: [] });
    const moves = (scene.describeForTest() as { moves: { name: string; power: number; against: string }[] }).moves;

    for (const move of moves) {
      expect(move.against === 'STATUS').toBe(move.power <= 0);
    }
    expect(moves.some((move) => move.against === 'STATUS')).toBe(true);
  });

  it('renders the opening main commands, then restores them after move selection', () => {
    const { scene, renderedTexts, dialog } = createBattleSceneHarness();

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    // The dialogue panel is depth 1000 and occupies the command area. This
    // explicit handoff is the screenshot regression: PR #55 rendered the
    // labels but left this masking layer eligible to cover them.
    expect(dialog.setVisible).toHaveBeenCalledWith(false);
    expect(read(renderedTexts).map(({ text, x, y }) => ({ text, x, y }))).toEqual([
      { text: '▶ FIGHT', x: 18, y: 185 },
      { text: '  BALL ×5', x: 112, y: 185 },
      { text: '  POKéMON', x: 206, y: 185 },
      // What the loadout packed, counted on the command itself.
      { text: '  ITEM ×2', x: 18, y: 210 },
      // The escape command prices itself: Charmander outruns Bulbasaur 12 to 9,
      // and in FireRed the faster Pokemon always gets away.
      { text: '  RUN 100%', x: 112, y: 210 },
      // The sixth cell: the Pokémon fighting a Potion in one press (Olly).
      { text: '  HEAL', x: 206, y: 210 },
    ]);
    // Six commands are three columns of the same two rows four commands use:
    // as a third row the last one sat six pixels off the panel's border.
    expect(read(renderedTexts).every(({ y }) => y >= 174 && y < 238)).toBe(true);
    expect(read(renderedTexts).every(({ style }) => !('fixedWidth' in style))).toBe(true);

    read(renderedTexts)[0].handlers.pointerdown();

    // Two guidance lines are laid out first, then one row per known move.
    const [summaryLine, matchupLine, ...moveTexts] = read(renderedTexts).slice(6);
    expect(moveTexts).toHaveLength(3);
    expect([summaryLine, matchupLine, ...moveTexts].every(({ y }) => y >= 174 && y < 238)).toBe(
      true,
    );
    expect(moveTexts.map(({ text }) => text)).toEqual(['▶ SCRATCH', '  GROWL', '  EMBER']);
    expect(moveTexts.every(({ style }) => style.fixedWidth === 136 && style.fixedHeight === 16)).toBe(
      true,
    );
    // Charmander's Scratch is highlighted, so the panel describes that move.
    expect(summaryLine.text).toBe('NORMAL · POWER 40 · PP 35/35');
    // SCRATCH on BULBASAUR is neither, and FireRed's fight says nothing of that.
    expect(matchupLine.text).toBe('');

    (scene as unknown as { goBack(): void }).goBack();

    expect(read(renderedTexts).slice(11).map(({ text }) => text)).toEqual([
      '▶ FIGHT',
      '  BALL ×5',
      '  POKéMON',
      '  ITEM ×2',
      '  RUN 100%',
      '  HEAL',
    ]);
  });

  it('keeps every row still and moves only the cursor (playtest section 3, item 2)', () => {
    const { scene, renderedTexts } = createBattleSceneHarness();
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    const rows = renderedTexts.slice(0, 5);
    const before = rows.map(({ x, y, text }) => `${text}@${x},${y}`);
    const cursor = cursorsOf(renderedTexts).at(-1)!.cursor;
    const first = { x: cursor.x, y: cursor.y };

    (scene as unknown as { moveSelection(direction: string): void }).moveSelection('down');

    // The text of a row never carries the cursor, so nothing about a row
    // changes when the cursor lands on it: only the cursor moves.
    expect(rows.map(({ x, y, text }) => `${text}@${x},${y}`)).toEqual(before);
    expect(rows.every(({ text }) => !text.startsWith('▶'))).toBe(true);
    expect({ x: cursor.x, y: cursor.y }).not.toEqual(first);
    expect(read(renderedTexts).slice(0, 5).map(({ text }) => text)).toContain('▶ ITEM ×2');
  });

  it('rewrites the guidance lines when the highlighted move changes', () => {
    const { scene, renderedTexts } = createBattleSceneHarness();

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts)[0].handlers.pointerdown();

    const [summaryLine, matchupLine, , , emberRow] = read(renderedTexts).slice(6);
    emberRow.handlers.pointerover();

    expect(summaryLine.text).toBe('FIRE · POWER 40 · PP 25/25');
    expect(matchupLine.text).toBe('vs BULBASAUR: SUPER EFFECTIVE');
    expect(matchupLine.setColor).toHaveBeenLastCalledWith('#1d6c2e');
  });

  it('prints a no-effect matchup in an ink that reads on the panel and is not the neutral one (playtest 40)', () => {
    const { scene, renderedTexts } = createBattleSceneHarness({
      wild: new Pokemon(getSpeciesById('gastly')!, 10),
    });

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts)[0].handlers.pointerdown();

    const [, matchupLine, scratchRow, , emberRow] = read(renderedTexts).slice(6);
    emberRow.handlers.pointerover();
    const neutralInk = matchupLine.setColor.mock.lastCall?.[0] as string;
    scratchRow.handlers.pointerover();
    const noEffectInk = matchupLine.setColor.mock.lastCall?.[0] as string;

    expect(matchupLine.text).toContain('NO EFFECT');
    const luminance = (hex: string): number => {
      const [r, g, b] = [1, 3, 5]
        .map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const panel = luminance('#ebeac5');
    // WCAG AA for normal text, against the battle panel's cream.
    expect((panel + 0.05) / (luminance(noEffectInk) + 0.05)).toBeGreaterThanOrEqual(4.5);
    expect(noEffectInk).not.toBe(neutralInk);
  });

  it('shows the Run outcome as visible dialogue and returns map control after it advances', () => {
    const { scene, renderedTexts, dialog, commandContainer } = createBattleSceneHarness();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    let returnedParty: PokemonParty | undefined;
    const start = vi.fn((sceneKey: string, data: { party: PokemonParty }) => {
      expect(sceneKey).toBe('world');
      returnedParty = data.party;
    });
    const fadeOut = vi.fn();

    Object.assign(scene as object, {
      launchedFromWorld: true,
      cameras: {
        main: {
          fadeOut,
          once: vi.fn((_event: unknown, callback: () => void) => callback()),
        },
      },
      scene: { manager: { keys: { world: {} } }, start },
    });

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts)[4].handlers.pointerdown();

    expect(dialog.visibleText).toBe('Got away safely!');
    expect(dialog.showMessage).toHaveBeenCalledWith('Got away safely!');
    expect(commandContainer.setVisible).toHaveBeenLastCalledWith(false);
    expect((scene as unknown as { mode: string }).mode).toBe('events');

    dialog.isCurrentMessageComplete = true;
    (scene as unknown as { confirm(): void }).confirm();
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    expect(dialog.advance).toHaveBeenCalledOnce();
    expect(fadeOut).toHaveBeenCalledWith(180, 0, 0, 0);
    expect(start).toHaveBeenCalledOnce();
    expect(returnedParty).toBeInstanceOf(PokemonParty);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

const startedRunSession = () => {
  const manager = new RunManager();
  manager.startRun(
    { party: [new Pokemon(CHARMANDER, 12)], items: [] },
    { mapId: 'route-1', durationMs: 18 * 60 * 1_000 },
  );
  return createActiveRunSession(manager, {}, {}, [], []);
};

describe("a hunter's picture", () => {
  type Intro = {
    standTrainerOnField(id: 'blue'): void;
    trainerMakesWay(): void;
    slides: Map<unknown, { readonly toX: number }>;
    add: { image: ReturnType<typeof vi.fn> };
    plates: Map<string, { container: Stub }>;
    sprites: Map<string, Stub>;
  };
  type Stub = { setVisible: ReturnType<typeof vi.fn> };

  it('stands on the field while they challenge, with their Pokemon and its plate not out yet', () => {
    const { scene } = createBattleSceneHarness({ hunterBattle: true, runSession: startedRunSession() });
    const intro = scene as unknown as Intro;
    const { plates, sprites } = intro;

    intro.standTrainerOnField('blue');

    expect(intro.add.image).toHaveBeenCalledWith(expect.any(Number), expect.any(Number), 'trainer-front-blue');
    const pic: unknown = intro.add.image.mock.results.at(-1)?.value;
    expect(intro.slides.get(pic)?.toX).toBe(combatantSpot('enemy', 0, 1).x);
    expect(sprites.get('enemy0')?.setVisible).toHaveBeenLastCalledWith(false);
    expect(plates.get('enemy0')?.container.setVisible).toHaveBeenLastCalledWith(false);
  });

  it('slides back off the way it came as they send out, and their Pokemon is on its spot with its plate', () => {
    const { scene } = createBattleSceneHarness({ hunterBattle: true, runSession: startedRunSession() });
    const intro = scene as unknown as Intro;
    const { plates, sprites } = intro;
    intro.standTrainerOnField('blue');
    const pic: unknown = intro.add.image.mock.results.at(-1)?.value;

    intro.trainerMakesWay();

    expect(intro.slides.get(pic)?.toX).toBeGreaterThan(combatantSpot('enemy', 0, 1).x);
    expect(sprites.get('enemy0')?.setVisible).toHaveBeenLastCalledWith(true);
    expect(plates.get('enemy0')?.container.setVisible).toHaveBeenLastCalledWith(true);
    // Said once: a second send-out line moves nothing.
    intro.trainerMakesWay();
    expect(intro.slides.get(pic)?.toX).toBeGreaterThan(combatantSpot('enemy', 0, 1).x);
  });

  it('steps back behind them and stays if it is a hunter who does, one against one', () => {
    for (const [frontPic, stays] of [['blue', true], ['lorelei', true], ['bruno', true], ['agatha', true], ['lance', true], ['rufus', true], ['giovanni', false]] as const) {
      const { scene } = createBattleSceneHarness({ hunterBattle: true, runSession: startedRunSession() });
      const intro = scene as unknown as Intro & { trainer: object };
      intro.trainer = { ...intro.trainer, frontPic };
      intro.standTrainerOnField('blue');
      const pic: unknown = intro.add.image.mock.results.at(-1)?.value;

      intro.trainerMakesWay();

      expect(intro.slides.get(pic)?.toX === WHO_STAYS[frontPic]?.x).toBe(stays);
      expect(intro.sprites.get('enemy0')?.setVisible).toHaveBeenLastCalledWith(true);
    }
  });

  it('hears how the fight is going from the bars as they move, not from the turn worked out before them', () => {
    const { scene } = createBattleSceneHarness({ hunterBattle: true, runSession: startedRunSession() });
    const battle = scene as unknown as {
      displayed: Map<string, Pokemon>;
      displayedHp: Map<string, number>;
      state: { enemy: { currentHp: number } };
      animateHpDelta(ref: { side: 'enemy'; slot: number }, damage: number): void;
    };
    const [yours, theirs] = [battle.displayed.get('player0')!, battle.displayed.get('enemy0')!];
    battle.displayedHp.set('player0', yours.maxHp).set('enemy0', theirs.maxHp);
    const turned = vi.fn();
    Object.assign(scene as object, {
      fallen: new Set(),
      fighters: { yours: [yours], theirs: [theirs] },
      turning: new FightTurns({ yours: [1], theirs: [1] }),
      stayer: { turned },
    });
    // The whole turn is resolved before a line of it is read.
    battle.state.enemy.currentHp = 0;

    battle.animateHpDelta({ side: 'enemy', slot: 0 }, 1);
    expect(turned).not.toHaveBeenCalled();
    battle.animateHpDelta({ side: 'enemy', slot: 0 }, Math.ceil(theirs.maxHp * 0.7));
    expect(turned.mock.calls).toEqual([['nearly']]);
    battle.animateHpDelta({ side: 'enemy', slot: 0 }, theirs.maxHp);
    expect(turned.mock.calls).toEqual([['nearly'], ['last']]);
  });
});

describe('escaping the hunter', () => {
  it('prices the escape on the command before the player commits to it', () => {
    const runSession = startedRunSession();
    const { scene, renderedTexts } = createBattleSceneHarness({ hunterBattle: true, runSession });

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    expect(read(renderedTexts).map(({ text }) => text)).toEqual([
      '▶ FIGHT',
      '  FLEE -40s',
      '  POKéMON',
      '  ITEM ×2',
    ]);
  });

  /**
   * Playtest 3, D3: FLEE -60s with 1:24 on the clock left 24 seconds, and the
   * raid ran out eight steps from the exit. The price was honest; nothing
   * related it to what was left.
   */
  it('says what is left of the clock once the price is most of it', () => {
    const runSession = startedRunSession();
    runSession.manager.registerHunterFlee();
    runSession.manager.tick(18 * 60 * 1_000 - 40_000 - 84_000);
    const { scene, renderedTexts } = createBattleSceneHarness({ hunterBattle: true, runSession });

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    expect(read(renderedTexts).map(({ text }) => text)).toContain('  FLEE -60s OF 84s');
  });

  it('says a beaten hunter\'s last word in their name, as their getaway is (the missions tester, 6 Dec 2026)', () => {
    const { scene, dialog } = createBattleSceneHarness({ hunterBattle: true, runSession: startedRunSession() });
    const fight = scene as unknown as { state: { enemy: object }; onMessagesComplete(): void };
    fight.state = { ...fight.state, outcome: 'victory', enemy: { ...fight.state.enemy, currentHp: 0 } } as typeof fight.state;

    fight.onMessagesComplete();

    expect(dialog.shownMessages[0]).toBe('BLUE: "What?! I was just warming up... Smell ya later!"');
  });

  it('charges the raid clock, never rolls for it, and marks the hunter as having lost the trail', () => {
    const runSession = startedRunSession();
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      hunterBattle: true,
      runSession,
    });
    const returned = vi.fn();
    Object.assign(scene as object, { returnToWorld: returned });
    // A roll that would fail any chance-based escape: the hunter's exit must not have one.
    vi.spyOn(Math, 'random').mockReturnValue(0.999);

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts)[1].handlers.pointerdown();

    expect(runSession.manager.snapshot().elapsedMs).toBe(40_000);
    expect(runSession.manager.snapshot().hunterFlees).toBe(1);
    // Nothing to read and nothing to press: the clock and the hunter's "?" say
    // it on the map (`getawaySeen.test.ts`).
    expect(dialog.shownMessages).toEqual([]);
    expect(returned).toHaveBeenCalledTimes(1);
    const hunterState = (scene as unknown as { hunterState: { searchRemainingMs?: number; pendingBreakaway?: boolean } })
      .hunterState;
    expect(hunterState.searchRemainingMs).toBe(HUNTER_SEARCH_MS);
    expect(hunterState.pendingBreakaway).toBe(true);
  });

  /** GIOVANNI's hurt MEOWTH came back a minute later unhurt and seven levels down (a veteran, 22 Dec 2026). */
  it('leaves the hunter as hurt as the fight did, for the next time they are met', () => {
    const runSession = startedRunSession();
    const { scene } = createBattleSceneHarness({ hunterBattle: true, runSession });
    const fight = scene as unknown as { trainer: { party: Pokemon[] }; foesFought: Pokemon[]; state: { enemy: object }; fleeFromHunter(): void };
    const [lead] = fight.trainer.party;
    runSession.hunterTeams = { blue: { late: false, party: fight.trainer.party, gotAway: false } };
    fight.foesFought = [...fight.trainer.party];
    fight.state = { ...fight.state, enemy: { ...fight.state.enemy, currentHp: 3 } };
    Object.assign(scene as object, { returnToWorld: vi.fn() });

    fight.fleeFromHunter();

    expect(lead.currentHp).toBe(3);
    expect(runSession.hunterTeams.blue).toEqual({ late: false, party: [lead], gotAway: true });
  });

  it('hands the disengaged hunter back to the world so pursuit resumes from the fallback tile', () => {
    const runSession = startedRunSession();
    const { scene, renderedTexts } = createBattleSceneHarness({
      hunterBattle: true,
      runSession,
    });
    let worldData: { hunterState?: { searchRemainingMs?: number; pendingBreakaway?: boolean } } = {};
    Object.assign(scene as object, {
      launchedFromWorld: true,
      cameras: {
        main: {
          flash: vi.fn(),
          shake: vi.fn(),
          fadeOut: vi.fn(),
          once: vi.fn((_event: unknown, callback: () => void) => callback()),
        },
      },
      scene: {
        manager: { keys: { world: {} } },
        start: vi.fn((_key: string, data: typeof worldData) => {
          worldData = data;
        }),
      },
    });

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts)[1].handlers.pointerdown();

    expect(worldData.hunterState?.searchRemainingMs).toBe(HUNTER_SEARCH_MS);
    expect(worldData.hunterState?.pendingBreakaway).toBe(true);
  });

  it('escalates the cost of every further escape in the same raid', () => {
    const runSession = startedRunSession();

    expect(runSession.manager.registerHunterFlee().penaltyMs).toBe(40_000);
    expect(runSession.manager.registerHunterFlee().penaltyMs).toBe(60_000);
    expect(runSession.manager.registerHunterFlee().penaltyMs).toBe(80_000);
    expect(runSession.manager.snapshot().elapsedMs).toBe(180_000);
  });
});

describe('escaping a wild encounter', () => {
  // A level-20 Pidgey (Speed 27) outruns a level-12 Charmander (Speed 20), so the
  // escape is FireRed's roll: floor(20 * 128 / 27) = 94 of 256.
  const fasterWild = () => new Pokemon(PIDGEY, 20);

  it('keeps the fight going on a failed roll instead of closing the exit', () => {
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({ wild: fasterWild() });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    expect(read(renderedTexts)[4].text).toBe('  RUN 37%');
    read(renderedTexts)[4].handlers.pointerdown();

    // FireRed's own line, which names nobody (`sText_CantEscape2`).
    expect(dialog.shownMessages[0]).toBe("Can't escape!");
    expect((scene as unknown as { pendingBattleExit: boolean }).pendingBattleExit).toBe(false);
    expect((scene as unknown as { wildEscapeAttempts: number }).wildEscapeAttempts).toBe(1);
  });

  it('says the runs that failed when the fight is lost, not hits the player never threw', () => {
    // The gyms playtest of 26 Nov 2026: two "Can't escape!" and a faint were
    // put down to 'you for about 0'.
    const { scene, renderedTexts } = createBattleSceneHarness({ wild: fasterWild() });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const fighting = scene as unknown as { onMessagesComplete(): void; showCommands(): void; mode: string; whatBeatThePlayer(): string | null };
    fighting.onMessagesComplete();
    read(renderedTexts)[4].handlers.pointerdown();
    fighting.mode = 'main';
    fighting.showCommands();
    read(renderedTexts)[4].handlers.pointerdown();

    expect(fighting.whatBeatThePlayer()).toBe("Can't escape: PIDGEY kept you from running twice.");
  });

  it('improves the odds it shows after every failure, so the exit is never closed off', () => {
    const { scene, renderedTexts } = createBattleSceneHarness({ wild: fasterWild() });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts)[4].handlers.pointerdown();

    (scene as unknown as { mode: string }).mode = 'main';
    (scene as unknown as { showCommands(): void }).showCommands();

    // 94 + 30 = 124 of 256.
    expect(read(renderedTexts).at(-2)?.text).toBe('▶ RUN 48%');
  });

  it('always gets away when the player is the faster, whatever the roll (playtest 45)', () => {
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      party: new PokemonParty([new Pokemon(CHARMANDER, 5)]),
      wild: new Pokemon(PIDGEY, 3),
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.999);

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    expect(read(renderedTexts)[4].text).toBe('  RUN 100%');
    read(renderedTexts)[4].handlers.pointerdown();

    expect(dialog.shownMessages[0]).toBe('Got away safely!');
    expect((scene as unknown as { pendingBattleExit: boolean }).pendingBattleExit).toBe(true);
  });
});

describe('a status tag on a plate', () => {
  it('changes on the line that says so, never before the turn is read', () => {
    const player = new Pokemon(BULBASAUR, 12);
    player.moves.splice(0, player.moves.length, new Move(SUPERSONIC));
    const foe = new Pokemon(PIDGEY, 3);
    // A Pokemon that knows no move stands still, so the foe's turn says nothing.
    foe.moves.splice(0, foe.moves.length);
    const { scene, dialog } = createBattleSceneHarness({ party: new PokemonParty([player]), wild: foe });
    vi.spyOn(Math, 'random').mockReturnValue(0.01);
    const foeTag = (scene as unknown as { plates: Map<string, { statusText: { setText: ReturnType<typeof vi.fn> } }> })
      .plates.get('enemy0')!.statusText.setText;
    const tagNow = (): string => (foeTag.mock.calls.at(-1)?.[0] as string | undefined) ?? '';

    (scene as unknown as { useMove(index: number): void }).useMove(0);

    // The turn is already resolved and the foe already confused, but the line
    // up is the move being used: the tag waits for the line that confuses it.
    expect(dialog.visibleText).toBe('Your BULBASAUR used SUPERSONIC!');
    expect(tagNow()).toBe('');

    for (let guard = 0; guard < 10 && !dialog.visibleText.includes('confused'); guard += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    expect(dialog.visibleText).toBe('Wild PIDGEY became confused!');
    expect(tagNow()).toBe('CNF');
  });

  it("opens a party screen whose every slot holds its name, level and health (the cynic's row 8)", () => {
    const butterfree = new Pokemon(getSpeciesById('butterfree')!, 14);
    butterfree.currentHp = 32;
    const party = new PokemonParty([
      new Pokemon(getSpeciesById('ivysaur')!, 18),
      butterfree,
      new Pokemon(getSpeciesById('pidgeotto')!, 17),
    ]);
    const { scene, renderedTexts } = createBattleSceneHarness({ party });
    const harness = scene as unknown as {
      add: { text: (...args: unknown[]) => RenderedText };
      captionWidth(line: string): number;
    };
    // Measured as Orange Kid draws a caption: "BUTTERFREE Lv 14 HP 32/32" came
    // out 141 pixels wide, against 131 to the panel's inner edge.
    const drawnWidth = (line: string): number => line.length * 5.6;
    harness.captionWidth = drawnWidth;
    const unmeasured = harness.add.text;
    harness.add.text = (...args: unknown[]) => {
      const text = unmeasured(...args);
      text.width = text.text === '▶ ' ? CURSOR_GUTTER : drawnWidth(text.text);
      return text;
    };
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    renderedTexts.filter(({ text }) => text.includes('POKéMON')).at(-1)!.handlers.pointerdown();
    expect((scene as unknown as { mode: string }).mode).toBe('party');

    party.pokemon.forEach((pokemon, index) => {
      const slot = { ...partySlotLayout(index), ...PARTY_SLOT };
      const name = renderedTexts.filter((text) => text.text === pokemon.name.toUpperCase()).at(-1)!;
      // The name, moved on by the cursor's gutter, stands inside its own slot's frame.
      expect(name.x + name.width, name.text).toBeLessThanOrEqual(slot.x + slot.width - 4);
      expect(name.x).toBeGreaterThan(slot.x);
      // And its slot says its level and its health, in words of their own.
      const inSlot = renderedTexts.filter((text) => text.x >= slot.x && text.x <= slot.x + slot.width && text.y >= slot.y && text.y < slot.y + slot.height);
      expect(inSlot.map((text) => text.text)).toEqual(expect.arrayContaining([`Lv ${pokemon.level}`, `${pokemon.currentHp}/${pokemon.maxHp}`]));
    });
  });

  it('never runs into a ten-letter name: "CHARMANDERPSN" (playtest 47)', () => {
    const { scene, renderedTexts } = createBattleSceneHarness();
    const harness = scene as unknown as {
      add: { text: (...args: unknown[]) => RenderedText };
      state: BattleState;
      createStatusBox(ref: ReturnType<typeof slotRef>, combatant: BattleCombatant): unknown;
    };
    // The stub's text has no width; measure it as Orange Kid draws capitals,
    // about seven pixels a letter at the plate's name size.
    const unmeasured = harness.add.text;
    harness.add.text = (...args: unknown[]) => {
      const text = unmeasured(...args);
      text.width = text.text.length * 7;
      text.setText = vi.fn(function (this: RenderedText, value: string) {
        this.text = value;
        this.width = value.length * 7;
        return this;
      });
      return text;
    };
    const lead = unitAt(harness.state, slotRef('player', 0))!;
    expect(lead.pokemon.name.length).toBe(10);
    harness.createStatusBox(slotRef('player', 0), { ...lead, primaryStatus: 'poison' });

    const at = (words: string): RenderedText => renderedTexts.filter((text) => text.text === words).at(-1)!;
    const name = at('CHARMANDER');
    const tag = at('PSN');
    const level = at(`Lv ${lead.pokemon.level}`);
    const hpLabel = at('HP:');
    const overlaps = (a: RenderedText, b: RenderedText): boolean =>
      a.y === b.y && a.x < b.x + b.width && b.x < a.x + a.width;
    expect(overlaps(tag, name)).toBe(false);
    // The level is set from its right edge, so its box runs leftwards from x.
    expect(overlaps(tag, { ...level, x: level.x - level.width })).toBe(false);
    // With no room between the name and the level it stands where "HP:" did.
    expect(tag.x).toBe(hpLabel.x);
    expect(hpLabel.visible).toBe(false);
  });
});

describe('using an item in a battle', () => {
  /** Walks the command tree the way a player does: ITEM, the medicine, the target. */
  const chooseItemFor = (
    scene: BattleScene,
    renderedTexts: RenderedText[],
    itemName = 'POTION',
  ): void => {
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    const clickLast = (match: string, from = 0): void => {
      const row = read(renderedTexts).slice(from).filter(({ text }) => text.includes(match)).at(-1);
      if (!row) {
        throw new Error(`No command row matching ${match}`);
      }
      row.handlers.pointerdown();
    };
    const beforeItemList = renderedTexts.length;
    clickLast('ITEM ×');
    const beforeTargetList = zonesOf(renderedTexts).length;
    clickLast(`${itemName} ×`, beforeItemList);
    // The target is picked on the party screen by a slot's card, anywhere on it.
    const cards = zonesOf(renderedTexts).slice(beforeTargetList);
    if (cards.length === 0) {
      throw new Error('No party slot to choose');
    }
    cards.at(-1)!.handlers.pointerdown();
  };

  it('is offered in an authored trainer battle, which is the fight that cannot be left', () => {
    const { scene, renderedTexts } = createBattleSceneHarness({ authoredTrainer: true });

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    expect(read(renderedTexts).map(({ text }) => text)).toEqual([
      '▶ FIGHT',
      '  POKéMON',
      '  ITEM ×2',
    ]);
  });

  it('heals the Pokemon that is out and spends the item from the raid bag', () => {
    const hurt = new Pokemon(CHARMANDER, 12);
    hurt.takeDamage(15);
    const bag = new Bag({ potion: 2 });
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      bag,
      party: new PokemonParty([hurt]),
    });
    // The enemy's reply is deterministic, so only the heal is under test here.
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    const state = () => (scene as unknown as { state: { player: { currentHp: number } } }).state;
    const hpBefore = state().player.currentHp;

    chooseItemFor(scene, renderedTexts);

    expect(dialog.shownMessages[0]).toBe("CHARMANDER's HP was restored by 15 points.");
    expect(state().player.currentHp).toBeGreaterThan(hpBefore);
    expect(hurt.currentHp).toBe(state().player.currentHp);
    // One Potion, out of the bag the raid deployed with.
    expect(bag.count('potion')).toBe(1);
  });

  // Amira, usability test, 15 Dec 2026: three thumbs on CHARMANDER's card at
  // 5 HP did nothing, because only the name a few pixels high took a tap.
  it('takes the target from anywhere on its card, not only its name', () => {
    const hurt = new Pokemon(CHARMANDER, 12);
    hurt.takeDamage(15);
    const benched = new Pokemon(PIDGEY, 8);
    benched.takeDamage(10);
    const bag = new Bag({ potion: 1 });
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({ bag, party: new PokemonParty([hurt, benched]) });
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    renderedTexts.filter(({ text }) => text.includes('ITEM ×')).at(-1)!.handlers.pointerdown();
    renderedTexts.filter(({ text }) => text.includes('POTION ×')).at(-1)!.handlers.pointerdown();
    expect((scene as unknown as { mode: string }).mode).toBe('party');

    const cards = [hurt, benched].map((pokemon, index) => {
      const name = renderedTexts.findLast(({ text }) => text === pokemon.name.toUpperCase())!;
      const card = cardOf(renderedTexts, name)!;
      // The card's whole frame, icon, level, bar and health with the name.
      expect({ x: card.x, y: card.y, width: card.width, height: card.height }).toEqual({ ...partySlotLayout(index), ...PARTY_SLOT });
      // And the name is the card's words, not a target of its own over it.
      expect(name.handlers.pointerdown).toBeUndefined();
      return card;
    });
    cards[1].handlers.pointerdown();

    expect(dialog.shownMessages[0]).toBe("PIDGEY's HP was restored by 10 points.");
    expect(benched.currentHp).toBe(benched.maxHp);
    expect(bag.count('potion')).toBe(0);
  });

  it('costs the turn, so the enemy answers the heal', () => {
    const hurt = new Pokemon(CHARMANDER, 12);
    hurt.takeDamage(15);
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      bag: new Bag({ potion: 1 }),
      party: new PokemonParty([hurt]),
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.01);

    chooseItemFor(scene, renderedTexts);

    // The heal is said first; the rest of the log is the turn it was paid with.
    expect(dialog.shownMessages[0]).toBe("CHARMANDER's HP was restored by 15 points.");
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    expect(dialog.shownMessages.slice(1).join(' ')).toContain('Wild BULBASAUR used');
  });

  it('holds a page of four medicines and pages on to the rest, never drawing one off the panel', () => {
    const hurt = new Pokemon(CHARMANDER, 12);
    hurt.takeDamage(15);
    // Six kinds: a raid pack can carry ten, and drawn whole the fifth sat on
    // the guidance line and the sixth below the panel, out of reach.
    const bag = new Bag({
      potion: 1,
      'super-potion': 1,
      antidote: 1,
      'oran-berry': 1,
      'pecha-berry': 1,
      'cheri-berry': 1,
    });
    const { scene, renderedTexts } = createBattleSceneHarness({ bag, party: new PokemonParty([hurt]) });
    const battle = scene as unknown as { onMessagesComplete(): void; moveSelection(direction: string): void };
    battle.onMessagesComplete();
    const rowsFrom = (from: number): string[] =>
      read(renderedTexts)
        .slice(from)
        .map(({ text }) => text)
        .filter((text) => / ×\d+$/.test(text));

    const beforeList = renderedTexts.length;
    read(renderedTexts).filter(({ text }) => text.includes('ITEM ×')).at(-1)!.handlers.pointerdown();

    expect(rowsFrom(beforeList)).toEqual([
      '▶ POTION ×1',
      '  SUPER POTION ×1',
      '  ANTIDOTE ×1',
      '  ORAN BERRY ×1',
    ]);
    expect(renderedTexts.slice(beforeList).some(({ text }) => text === '1/2 ▼')).toBe(true);
    // Each row is a card with its item's picture beside the name (the round-3 look's bag in a fight).
    const pictures = (scene as unknown as { add: { image: { mock: { calls: unknown[][] } } } }).add.image.mock.calls.map((call) => call[2]);
    for (const id of ['potion', 'super-potion', 'antidote', 'oran-berry']) {
      expect(pictures).toContain(iconTextureKey(itemIconName(id)));
    }

    battle.moveSelection('down');
    const beforePage = renderedTexts.length;
    battle.moveSelection('down');

    expect(rowsFrom(beforePage)).toEqual(['▶ PECHA BERRY ×1', '  CHERI BERRY ×1']);
    expect(renderedTexts.slice(beforePage).some(({ text }) => text === '2/2 ▲')).toBe(true);

    // The rows on the second page are the list's own fifth and sixth: the
    // pointer on CHERI BERRY chooses Cheri Berry, not the second row of page one.
    read(renderedTexts).slice(beforePage).find(({ text }) => text.includes('CHERI BERRY'))!.handlers.pointerdown();
    expect(renderedTexts.some(({ text }) => text.includes('CHERI BERRY on whom?'))).toBe(true);
  });

  it("keeps a berry's guidance inside the panel, saying what it does", () => {
    const hurt = new Pokemon(CHARMANDER, 12);
    hurt.takeDamage(15);
    const { scene, renderedTexts } = createBattleSceneHarness({
      bag: new Bag({ 'pecha-berry': 1 }),
      party: new PokemonParty([hurt]),
    });
    const harness = scene as unknown as {
      add: { text: (...args: unknown[]) => RenderedText };
      captionWidth(line: string): number;
    };
    // Measured as Orange Kid draws a caption, about 5.6 pixels a character:
    // "Cures poison. Held, it is eaten the moment its holder is poisoned."
    // runs past the 284 pixels of line.
    const drawnWidth = (line: string): number => line.length * 5.6;
    harness.captionWidth = drawnWidth;
    const unmeasured = harness.add.text;
    harness.add.text = (...args: unknown[]) => {
      const text = unmeasured(...args);
      text.width = text.text === '▶ ' ? CURSOR_GUTTER : drawnWidth(text.text);
      return text;
    };
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts).filter(({ text }) => text.includes('ITEM ×')).at(-1)!.handlers.pointerdown();

    const guidance = renderedTexts.filter((text) => text.text.includes('Cures poison')).at(-1)!;
    expect(guidance.text).not.toContain('turn');
    expect(guidance.x + drawnWidth(guidance.text)).toBeLessThanOrEqual(302);
  });

  it('names the wild Pokemon Wild on every line, never Foe, under its WILD banner', () => {
    const hurt = new Pokemon(CHARMANDER, 12);
    hurt.takeDamage(15);
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      bag: new Bag({ potion: 1 }),
      party: new PokemonParty([hurt]),
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.01);

    chooseItemFor(scene, renderedTexts);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    const enemyLines = dialog.shownMessages.filter((line) => line.includes('BULBASAUR'));
    expect(enemyLines.length).toBeGreaterThan(0);
    expect(enemyLines.every((line) => line.startsWith('Wild BULBASAUR'))).toBe(true);
    expect(dialog.shownMessages.some((line) => line.startsWith('Foe '))).toBe(false);
  });

  it('keeps the item and the turn when the medicine would do nothing', () => {
    const bag = new Bag({ potion: 1 });
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({ bag });

    chooseItemFor(scene, renderedTexts);

    expect(bag.count('potion')).toBe(1);
    expect(dialog.shownMessages).toEqual([]);
    expect((scene as unknown as { mode: string }).mode).toBe('party');
    expect(
      read(renderedTexts).filter(({ text }) => text.includes("It won't have any effect.")),
    ).toHaveLength(1);
  });

  it('says the pocket is empty rather than opening on nothing', () => {
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      bag: new Bag({ 'poke-ball': 3 }),
    });

    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    const itemCommand = read(renderedTexts).find(({ text }) => text.includes('ITEM ×'));

    expect(itemCommand?.text).toBe('  ITEM ×0');

    itemCommand!.handlers.pointerdown();

    expect(dialog.shownMessages).toEqual(['No medicine in your pack!']);
    expect((scene as unknown as { mode: string }).mode).toBe('events');
  });
});

/**
 * Playtest 47, finding 1: the teaching fight taught FIGHT and never ITEM, so a
 * newcomer met the toll past it half drained and lost with Potions unused.
 */
describe('the teaching fight teaching ITEM', () => {
  const ITEM_LESSON = 'OAK: Hurt? HEAL gives it a POTION!';
  const playTurn = (scene: BattleScene): void => {
    (scene as unknown as { useMove(choice: number): void }).useMove(0);
  };

  it('says what ITEM does after the first turn that leaves it at half or under, and only once', () => {
    const charmander = new Pokemon(CHARMANDER, 5);
    // One Tackle short of half: the turn that takes it under is the one the lesson follows.
    charmander.currentHp = Math.floor(charmander.maxHp / 2) + 1;
    const { scene, dialog } = createBattleSceneHarness({
      teachingBattle: true,
      party: new PokemonParty([charmander]),
      wild: new Pokemon(PIDGEY, 5),
    });
    // Low rolls: every move lands, nothing crits, and the Pidgey Tackles.
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const hp = () => (scene as unknown as { state: { player: { currentHp: number } } }).state.player.currentHp;

    const turns: string[][] = [];
    for (let turn = 0; turn < 3; turn += 1) {
      const before = dialog.shownMessages.length;
      playTurn(scene);
      for (let step = 0; step < 20 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
        (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
      }
      turns.push(dialog.shownMessages.slice(before));
    }

    expect(hp()).toBeLessThan(charmander.maxHp);
    // Read at the end of the first turn, after the hit it is about.
    expect(turns[0].at(-1)).toBe(ITEM_LESSON);
    expect(turns.flat().filter((line) => line === ITEM_LESSON)).toHaveLength(1);
  });

  // Playtest of 2026-10-14: the newcomer ran from the teaching Pidgey before it
  // landed a hit, so the lesson was never said, and lost to Raider Maya on the
  // same raid with four Potions in the pack.
  it('is owed to the whole first-contract raid, so a teaching fight left unhurt does not lose it', () => {
    const firstRaid = (contract = FIRST_CONTRACT) => ({
      ...createActiveRunSession(new RunManager(), {}, {}, [], []),
      plan: { contract } as unknown as RunPlan,
      teachingEncounterUsed: true,
    });
    const fight = (runSession: ReturnType<typeof firstRaid>) => {
      const charmander = new Pokemon(CHARMANDER, 5);
      charmander.currentHp = Math.floor(charmander.maxHp / 2) + 1;
      const { scene, dialog } = createBattleSceneHarness({
        runSession,
        party: new PokemonParty([charmander]),
        wild: new Pokemon(PIDGEY, 5),
      });
      vi.spyOn(Math, 'random').mockReturnValue(0.1);
      playTurn(scene);
      for (let step = 0; step < 20 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
        (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
      }
      return dialog.shownMessages.filter((line) => line === ITEM_LESSON).length;
    };

    const raid = firstRaid();
    expect(fight(raid)).toBe(1);
    // Said once a raid: the next fight of the same raid leaves it alone.
    expect(fight(raid)).toBe(0);
    // A raid on any later contract has been taught already.
    expect(fight(firstRaid({ ...FIRST_CONTRACT, id: 'some-later-contract' }))).toBe(0);
  });

  it('is never said in an ordinary fight, nor with no medicine packed', () => {
    for (const options of [
      { teachingBattle: false, bag: new Bag({ potion: 2 }) },
      { teachingBattle: true, bag: new Bag({ 'poke-ball': 5 }) },
    ]) {
      const { scene, dialog } = createBattleSceneHarness({
        ...options,
        party: new PokemonParty([new Pokemon(CHARMANDER, 5)]),
        wild: new Pokemon(PIDGEY, 5),
      });
      vi.spyOn(Math, 'random').mockReturnValue(0.1);
      playTurn(scene);
      for (let step = 0; step < 20 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
        (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
      }
      expect(dialog.shownMessages.join(' ')).not.toContain('HEAL gives it');
    }
  });

  // Missions first-hour playtest, 6 Dec 2026: BLUE's fight on a new save's
  // first raid said "HEAL gives it a POTION!" over a menu of FIGHT, FLEE,
  // POKéMON and ITEM.
  it("names ITEM, never HEAL, in a hunter's fight, whose menu has no HEAL", () => {
    const runSession = {
      ...createActiveRunSession(new RunManager(), {}, {}, [], []),
      plan: { stagedChase: true } as unknown as RunPlan,
    };
    const charmander = new Pokemon(CHARMANDER, 5);
    charmander.currentHp = Math.floor(charmander.maxHp / 2) + 1;
    const { scene, dialog } = createBattleSceneHarness({
      hunterBattle: true,
      runSession,
      party: new PokemonParty([charmander]),
      wild: new Pokemon(PIDGEY, 5),
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    expect((scene as unknown as { mainCommandLabels(): readonly string[] }).mainCommandLabels()).not.toContain('HEAL');
    playTurn(scene);
    for (let step = 0; step < 20 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    expect(dialog.shownMessages).toContain('OAK: Hurt? Open ITEM and give it a POTION!');
    expect(dialog.shownMessages.join(' ')).not.toContain('HEAL gives it');
    // And the menu is back on ITEM, the command the line names.
    const battle = scene as unknown as { selectedCommand: number; mainActions(): readonly { readonly type: string }[] };
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-item');
  });

  // The launch rounds, 11 Dec 2026: a ten-year-old threw before fighting. Three
  // balls broke open, the PIDGEY's TACKLE landed after each - 18, 11, 8, 5 -
  // and Oak said nothing until a turn of moves left 2 of 18.
  it('says it after a ball that broke open, too, and brings the menu back on HEAL', () => {
    const charmander = new Pokemon(CHARMANDER, 5);
    charmander.currentHp = Math.floor(charmander.maxHp / 2) + 1;
    const { scene, dialog } = createBattleSceneHarness({
      teachingBattle: true,
      party: new PokemonParty([charmander]),
      wild: new Pokemon(PIDGEY, 5),
    });
    // The first shake fails, so the ball breaks open; then low rolls, and the Pidgey's Tackle lands.
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.99).mockReturnValue(0.1);
    const battle = scene as unknown as {
      mode: string;
      selectedCommand: number;
      throwBall(index: number): void;
      onMessagesComplete(): void;
      mainActions(): readonly { readonly type: string }[];
      state: { outcome: string; player: { currentHp: number } };
    };
    battle.onMessagesComplete();

    battle.throwBall(0);
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) {
      battle.onMessagesComplete();
    }

    expect(battle.state.outcome).toBe('active');
    expect(dialog.shownMessages.some((line) => line.includes('broke free'))).toBe(true);
    expect(battle.state.player.currentHp).toBeLessThanOrEqual(charmander.maxHp / 2);
    expect(dialog.shownMessages.filter((line) => line === ITEM_LESSON)).toHaveLength(1);
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('quick-heal');
  });

  it('says nothing of HEAL after a ball that broke open with the Pokémon still over half', () => {
    const { scene, dialog } = createBattleSceneHarness({
      teachingBattle: true,
      party: new PokemonParty([new Pokemon(CHARMANDER, 5)]),
      wild: new Pokemon(PIDGEY, 5),
    });
    vi.spyOn(Math, 'random').mockReturnValueOnce(0.99).mockReturnValue(0.1);
    const battle = scene as unknown as {
      mode: string;
      selectedCommand: number;
      throwBall(index: number): void;
      onMessagesComplete(): void;
      mainActions(): readonly { readonly type: string }[];
    };
    battle.onMessagesComplete();

    battle.throwBall(0);
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) {
      battle.onMessagesComplete();
    }

    expect(dialog.shownMessages.some((line) => line.includes('broke free'))).toBe(true);
    expect(dialog.shownMessages).not.toContain(ITEM_LESSON);
  });

  // The launch rounds, 11 Dec 2026: a newcomer pressing only OK heard "Hurt?
  // HEAL gives it a POTION!" at 3 of 18 HP with the cursor on FIGHT, scratched
  // on, and lost the first raid with three Potions unopened.
  it('brings the menu back on HEAL, the command the line names, and on FIGHT once it is drunk', () => {
    const charmander = new Pokemon(CHARMANDER, 5);
    charmander.currentHp = Math.floor(charmander.maxHp / 2) + 1;
    const { scene, dialog } = createBattleSceneHarness({
      teachingBattle: true,
      party: new PokemonParty([charmander]),
      wild: new Pokemon(PIDGEY, 5),
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const battle = scene as unknown as {
      mode: string;
      selectedCommand: number;
      confirm(): void;
      onMessagesComplete(): void;
      mainActions(): readonly { readonly type: string }[];
      state: { player: { currentHp: number } };
    };
    const readOn = (): void => {
      dialog.isCurrentMessageComplete = true;
      for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) {
        battle.onMessagesComplete();
      }
    };
    playTurn(scene);
    readOn();
    expect(dialog.shownMessages).toContain(ITEM_LESSON);
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('quick-heal');

    // One OK drinks the Potion, and the next menu is on FIGHT again.
    const hurt = battle.state.player.currentHp;
    battle.confirm();
    readOn();
    expect(battle.state.player.currentHp).toBeGreaterThan(hurt);
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-fight');
  });
});

describe('a lost raid resolved inside a battle', () => {
  it('prices the supplies against the bag the raid carried, not the persisted one', () => {
    const manager = new RunManager();
    const deployed = new Pokemon(CHARMANDER, 5);
    manager.startRun(
      { party: [deployed], items: [{ itemId: 'potion', quantity: 2 }] },
      { mapId: 'floodplain-relay', durationMs: 300_000 },
    );
    const runSession = createActiveRunSession(manager, {}, {}, ['charmander-1'], [
      { itemId: 'potion', quantity: 2 },
    ]);
    const start = vi.fn();
    // Two Potions deployed, one drunk in this fight, one still in the pack.
    const { scene } = createBattleSceneHarness({ runSession, bag: new Bag({ potion: 1 }) });
    Object.assign(scene as object, {
      scene: { manager: { keys: { world: {}, base: {}, extraction: {} } }, start },
    });

    (scene as unknown as { resolveRunWipe(): void }).resolveRunWipe();

    const { report } = start.mock.calls[0][1] as {
      report: { spent: readonly { readonly label: string; readonly quantity: number }[] };
    };
    // Read from the persisted save's bag - which is the free-roam inventory and
    // has nothing to do with a raid - this said the raid spent everything it
    // carried, or nothing at all, depending on what was in that other bag.
    expect(report.spent.map(({ label, quantity }) => `${quantity}x ${label}`)).toEqual([
      '1x Potion',
    ]);
  });

  it('splits what the raid drank from what went down with it, so neither counts twice', () => {
    const manager = new RunManager();
    const deployed = new Pokemon(CHARMANDER, 5);
    manager.startRun(
      { party: [deployed], items: [{ itemId: 'potion', quantity: 2 }] },
      { mapId: 'floodplain-relay', durationMs: 300_000 },
    );
    const runSession = createActiveRunSession(manager, {}, {}, ['charmander-1'], [
      { itemId: 'potion', quantity: 2 },
    ]);
    const start = vi.fn();
    // Two Potions deployed, one drunk in this fight, one still in the pack.
    const { scene } = createBattleSceneHarness({ runSession, bag: new Bag({ potion: 1 }) });
    Object.assign(scene as object, {
      scene: { manager: { keys: { world: {}, base: {}, extraction: {} } }, start },
    });

    (scene as unknown as { resolveRunWipe(): void }).resolveRunWipe();

    const { report } = start.mock.calls[0][1] as {
      report: {
        ledger: { items: readonly { readonly itemId: string; readonly quantity: number }[] };
        spent: readonly { readonly itemId: string; readonly quantity: number }[];
      };
    };
    // "Gone for good" is what was still on the player when the raid ended;
    // "Supplies spent" is what the raid drank. Listing the whole loadout under
    // the first while the second named part of it again made two Potions read
    // as four on one screen.
    expect(report.ledger.items.map(({ itemId, quantity }) => [itemId, quantity])).toEqual([
      ['potion', 1],
    ]);
    expect(report.spent.map(({ itemId, quantity }) => [itemId, quantity])).toEqual([['potion', 1]]);
  });

  // The other way to lose a raid (`run/catchKeptSafe.ts`); the clock's is in `consecutiveRaids.test.ts`.
  it('hands the save a Pokemon caught on the way when the raid is lost in a fight, in the medicine’s place', () => {
    const manager = new RunManager();
    const items = [{ itemId: 'potion', quantity: 3 }] as const;
    const partner = new Pokemon(CHARMANDER, 5);
    manager.startRun({ party: [partner], items }, { mapId: 'floodplain-relay', durationMs: 300_000 }, { partner, items });
    const runSession = createActiveRunSession(manager, { partner, items }, { items }, ['charmander-1'], items, [], undefined, [], undefined, partner);
    const pidgey = new Pokemon(PIDGEY, 4);
    manager.registerCaughtPokemon(pidgey);
    const settled = vi.spyOn(SaveManager.prototype, 'settleWipe');
    const start = vi.fn();
    const { scene } = createBattleSceneHarness({ runSession, bag: new Bag({ potion: 3 }) });
    Object.assign(scene as unknown as Record<string, unknown>, {
      scene: { manager: { keys: { world: {}, base: {}, extraction: {} } }, start },
    });

    (scene as unknown as { resolveRunWipe(): void }).resolveRunWipe();

    expect(settled.mock.calls[0][2]).toEqual({ items: [], caught: [pidgey] });
    settled.mockRestore();
    const { report } = start.mock.calls[0][1] as { report: ExtractionReport };
    expect(report.secured.pokemon.map(({ name }) => name)).toEqual(['Pidgey']);
    expect(report.ledger.pokemon).toEqual([]);
  });

  it('leaves a catch where the fight was lost, and a gift with whoever gave it', () => {
    const manager = new RunManager();
    manager.startRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] }, { mapId: 'floodplain-relay', durationMs: 300_000 });
    const runSession = createActiveRunSession(manager, {}, {}, ['charmander-1'], []);
    const gift = new Pokemon(getSpeciesById('machamp')!, 40);
    manager.registerGiftedPokemon('foreman-machamp', gift);
    // The first catch is kept safe (`run/catchKeptSafe.ts`), so it is the second that waits.
    manager.registerCaughtPokemon(new Pokemon(BULBASAUR, 5));
    manager.registerCaughtPokemon(new Pokemon(PIDGEY, 4));
    const settled = vi.spyOn(SaveManager.prototype, 'settleWipe');
    const start = vi.fn();
    const { scene } = createBattleSceneHarness({ runSession, bag: new Bag() });
    Object.assign(scene as unknown as Record<string, unknown>, {
      returnLocation: { mapId: 'greystone-vale', position: { x: 3, y: 4 }, facing: 'up' },
      scene: { manager: { keys: { world: {}, base: {}, extraction: {} } }, start },
    });

    (scene as unknown as { resolveRunWipe(): void }).resolveRunWipe();

    const haul = settled.mock.calls[0][8] as { pokemon: readonly { speciesId: string }[] };
    settled.mockRestore();
    expect(haul.pokemon.map(({ speciesId }) => speciesId)).toEqual(['pidgey']);
    // The card says the same: one waits where they fell, and the other is lost.
    const { report } = start.mock.calls[0][1] as { report: ExtractionReport };
    expect(report.waiting?.pokemon.map(({ name }) => name)).toEqual(['Pidgey']);
    const gone = report.ledger.pokemon.map(({ name }) => name);
    expect(gone).toContain('Machamp');
    expect(gone).not.toContain('Pidgey');
  });

  /**
   * The loss card stands the Pokémon that was out on the other side over what
   * beat the player (`run/lossMoment.ts`), in a wild fight, a trainer's and a
   * hunter's alike.
   */
  it.each([[{}], [{ authoredTrainer: true }], [{ hunterBattle: true }]] as const)(
    'names which of theirs was out when the raid is lost in a fight (%o)', (fight) => {
    const manager = new RunManager();
    const deployed = new Pokemon(CHARMANDER, 5);
    manager.startRun(
      { party: [deployed], items: [{ itemId: 'potion', quantity: 2 }] },
      { mapId: 'floodplain-relay', durationMs: 300_000 },
    );
    const runSession = createActiveRunSession(manager, {}, {}, ['charmander-1'], [
      { itemId: 'potion', quantity: 2 },
    ]);
    const start = vi.fn();
    const { scene } = createBattleSceneHarness({ ...fight, runSession, bag: new Bag({ potion: 2 }) });
    Object.assign(scene as object, {
      scene: { manager: { keys: { world: {}, base: {}, extraction: {} } }, start },
    });

    (scene as unknown as { resolveRunWipe(): void }).resolveRunWipe();

    const { report } = start.mock.calls[0][1] as { report: ExtractionReport };
    const out = (scene as unknown as { state: { enemy: { pokemon: Pokemon } } }).state.enemy.pokemon;
    expect(report.foe).toMatchObject({ name: out.name, dexId: out.base.dexId, level: out.level });
  },
  );

  it('never claims supplies were spent by a raid that did not open the pack', () => {
    const manager = new RunManager();
    const deployed = new Pokemon(CHARMANDER, 5);
    manager.startRun(
      { party: [deployed], items: [{ itemId: 'potion', quantity: 2 }] },
      { mapId: 'floodplain-relay', durationMs: 300_000 },
    );
    const runSession = createActiveRunSession(manager, {}, {}, ['charmander-1'], [
      { itemId: 'potion', quantity: 2 },
    ]);
    const start = vi.fn();
    // The whole loadout is still in the pack: this raid healed nobody.
    const { scene } = createBattleSceneHarness({ runSession, bag: new Bag({ potion: 2 }) });
    Object.assign(scene as object, {
      scene: { manager: { keys: { world: {}, base: {}, extraction: {} } }, start },
    });

    (scene as unknown as { resolveRunWipe(): void }).resolveRunWipe();

    const { report } = start.mock.calls[0][1] as {
      report: {
        ledger: { items: readonly { readonly itemId: string; readonly quantity: number }[] };
        spent: readonly unknown[];
      };
    };
    expect(report.spent).toEqual([]);
    expect(report.ledger.items.map(({ itemId, quantity }) => [itemId, quantity])).toEqual([
      ['potion', 2],
    ]);
  });

  it('hands the wipe to the result screen instead of racing the hub to it', () => {
    const manager = new RunManager();
    const deployed = new Pokemon(CHARMANDER, 5);
    manager.startRun(
      { party: [deployed], items: [{ itemId: 'potion', quantity: 2 }] },
      { mapId: 'floodplain-relay', durationMs: 300_000 },
    );
    const runSession = createActiveRunSession(manager, {}, {}, ['charmander-1'], [
      { itemId: 'potion', quantity: 2 },
    ]);
    const start = vi.fn();
    const { scene } = createBattleSceneHarness({ runSession });
    Object.assign(scene as object, {
      scene: { manager: { keys: { world: {}, base: {}, extraction: {} } }, start },
    });
    const internals = scene as unknown as {
      resolveRunWipe(): void;
      completeReturnToWorld(): void;
    };

    internals.resolveRunWipe();

    expect(start).toHaveBeenCalledTimes(1);
    expect(start.mock.calls[0][0]).toBe('extraction');
    expect(start.mock.calls[0][1]).toMatchObject({
      report: { outcome: 'WIPED', cause: 'defeated' },
    });

    // The faint narration finishes behind the hand-off. Before this was guarded
    // it started the hub here and the result screen was never seen at all.
    start.mockClear();
    internals.completeReturnToWorld();

    expect(start).not.toHaveBeenCalled();
  });

  it('reports the raid clock the raid actually ran on, not the base duration', () => {
    const manager = new RunManager();
    const deployed = new Pokemon(CHARMANDER, 5);
    // A recovery booked at base shortens the raid; the screen has to say so.
    const shortenedMs = 180_000;
    manager.startRun(
      { party: [deployed], items: [] },
      { mapId: 'floodplain-relay', durationMs: shortenedMs },
    );
    manager.tick(60_000);
    const runSession = createActiveRunSession(manager, {}, {}, ['charmander-1'], []);
    const start = vi.fn();
    const { scene } = createBattleSceneHarness({ runSession });
    Object.assign(scene as object, {
      scene: { manager: { keys: { world: {}, base: {}, extraction: {} } }, start },
    });

    (scene as unknown as { resolveRunWipe(): void }).resolveRunWipe();

    expect(start.mock.calls[0][1]).toMatchObject({
      report: { durationMs: shortenedMs, clockLabel: '1:00 used of 3:00' },
    });
  });
});

describe('a level reached in the middle of a trainer battle', () => {
  /**
   * The reported fight, reduced to its moving parts: a Squirtle one knockout
   * short of level 7 - where it learns Bubble - against a trainer whose lead
   * is on its last point of HP and who has a second Pokemon behind it. Only
   * that second Pokemon keeps the battle alive long enough for the level-up to
   * be looked at; a wild battle ends on the knockout that awards it, which is
   * why this was only ever reported from a trainer fight.
   */
  const levellingBattle = () => {
    const lead = new Pokemon(PIDGEY, 3);
    const squirtle = new Pokemon(SQUIRTLE, 6);
    // One knockout short of 7 on its own curve: the Pidgey's FireRed yield,
    // and half as much again because a trainer's Pokemon pays it.
    squirtle.experience =
      experienceForLevel(7, SQUIRTLE.growthRate) - experienceAwardForDefeat(lead, { trainer: true });
    squirtle.takeDamage(4);
    lead.takeDamage(lead.maxHp - 1);
    const harness = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [lead, new Pokemon(PIDGEY, 5)],
      party: new PokemonParty([squirtle]),
    });
    return { ...harness, squirtle };
  };

  /**
   * Plays the queued narration out the way pressing through it does - including
   * the one thing pressing through it can run into, the question asked before a
   * trainer's next Pokemon lands. Declining is what a player holding the key
   * gets, because the cursor starts on NO.
   */
  const readThroughNarration = (scene: BattleScene, dialog: { isCurrentMessageComplete: boolean }): void => {
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40; step += 1) {
      if ((scene as unknown as { mode: string }).mode === 'main') {
        return;
      }
      if ((scene as unknown as { mode: string }).mode === 'about-to-use') {
        (scene as unknown as { confirm(): void }).confirm();
        continue;
      }
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    throw new Error('The battle never handed the commands back.');
  };

  const knockOutTheLead = (scene: BattleScene, renderedTexts: RenderedText[]): void => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts).find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    const tackle = read(renderedTexts).filter(({ text }) => text.includes('TACKLE')).at(-1);
    if (!tackle) {
      throw new Error('The move menu did not offer Tackle.');
    }
    tackle.handlers.pointerdown();
  };

  it('puts the new level on the plate the player is reading', () => {
    const { scene, renderedTexts, dialog, squirtle } = levellingBattle();

    knockOutTheLead(scene, renderedTexts);

    expect(squirtle.level).toBe(7);
    // The plate is rewritten as the line that says the level goes up, not before
    // it and not on the way out of the battle: the rest of this fight is played
    // against it. It is the plate of the slot that Pokemon is standing in, which
    // in a single battle is the one plate there is.
    const levelOnThePlate = (): string =>
      (scene as unknown as { plates: Map<string, { levelText: { text: string } }> }).plates.get('player0')!.levelText.text;
    expect(levelOnThePlate()).toBe('Lv 6');
    readThroughNarration(scene, dialog);
    expect(levelOnThePlate()).toBe('Lv 7');
    expect(dialog.shownMessages).toContain('SQUIRTLE grew to Lv 7!');
  });

  it('says what the knockout paid straight after the faint, before the next Pokemon comes in', () => {
    const { scene, renderedTexts, dialog } = levellingBattle();

    knockOutTheLead(scene, renderedTexts);
    readThroughNarration(scene, dialog);

    const shown = dialog.shownMessages;
    const fainted = shown.indexOf('Foe PIDGEY fainted!');
    const sentOut = shown.indexOf('RAIDER MAYA sent out PIDGEY!');
    expect(fainted).toBeGreaterThanOrEqual(0);
    expect(shown[fainted + 1]).toMatch(/^SQUIRTLE gained \d+ EXP\. Points!$/);
    expect(sentOut).toBeGreaterThan(fainted);
    // And the newcomer takes nothing on its way in: its first move is next turn.
    expect(shown.slice(fainted, sentOut + 1).some((line) => line.startsWith('Foe PIDGEY used'))).toBe(false);
    expect(shown.slice(sentOut + 1).some((line) => line.startsWith('Foe PIDGEY used'))).toBe(false);
  });

  it("asks about a fifth move in FireRed's two lines, and opens the chooser only after the second", () => {
    const { scene, renderedTexts, dialog, squirtle } = levellingBattle();
    // Four moves already, so Bubble at level 7 has nowhere to go.
    squirtle.moves.push(new Move(GROWL), new Move(SUPERSONIC));
    expect(squirtle.moves).toHaveLength(4);

    knockOutTheLead(scene, renderedTexts);
    const internals = scene as unknown as {
      moveOffer: unknown;
      openMoveOffer(offer: unknown): void;
      onMessagesComplete(): void;
    };
    const opened: unknown[] = [];
    internals.openMoveOffer = (offer) => opened.push(offer);
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && opened.length === 0; step += 1) {
      internals.onMessagesComplete();
    }

    const shown = dialog.shownMessages;
    const trying = shown.indexOf('SQUIRTLE is trying to learn BUBBLE.');
    expect(trying).toBeGreaterThanOrEqual(0);
    expect(shown[trying + 1]).toBe("But, SQUIRTLE can't learn more than four moves.");
    expect(shown.at(-1)).toBe("But, SQUIRTLE can't learn more than four moves.");
    expect(shown.some((line) => line.includes('wants to learn'))).toBe(false);
    expect(opened).toHaveLength(1);
  });

  it("says a forgotten move in FireRed's four boxes, the fanfare on the last", () => {
    const { scene, renderedTexts, dialog, squirtle } = levellingBattle();
    squirtle.moves.push(new Move(GROWL), new Move(SUPERSONIC));
    knockOutTheLead(scene, renderedTexts);
    const internals = scene as unknown as { onMessagesComplete(): void };
    chooser.answers.length = 0;
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && chooser.answers.length === 0; step += 1) {
      internals.onMessagesComplete();
    }
    expect(chooser.answers).toHaveLength(1);
    const played = vi.spyOn(audioManager, 'play');
    const before = dialog.shownMessages.length;

    chooser.answers[0]({ kind: 'forget', index: 0 });
    for (let step = 0; step < 3; step += 1) {
      internals.onMessagesComplete();
    }

    // The poof is seen, over the fight (`ui/MoveChooserOverlay.ts`), and only what came of it is said.
    expect(dialog.shownMessages.slice(before, before + 2)).toEqual(['SQUIRTLE forgot TACKLE.', 'SQUIRTLE learned BUBBLE!']);
    expect(played.mock.calls.filter(([name]) => name === 'moveLearned')).toHaveLength(1);
    played.mockRestore();
  });

  it('throws the move it has just learned at the patch the beaten one left, if its line is still up', () => {
    const { scene, renderedTexts, dialog } = levellingBattle();
    knockOutTheLead(scene, renderedTexts);
    const played: unknown[] = [];
    const later: { ms: number; run: () => void }[] = [];
    const internals = scene as unknown as { onMessagesComplete(): void; time: unknown; movePictures: unknown };
    internals.movePictures = { play: (look: string, lands: number, from: { x: number }, at: { x: number }) => played.push({ look, across: at.x > from.x, lands: lands > 0 }), also: () => undefined, still: () => undefined, update: () => undefined };
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && dialog.shownMessages.at(-1) !== 'SQUIRTLE learned BUBBLE!'; step += 1) {
      later.length = 0;
      internals.time = { now: 0, delayedCall: (ms: number, run: () => void) => later.push({ ms, run }) };
      internals.onMessagesComplete();
    }

    const shows = later.find(({ ms }) => ms === SHOWS_OFF_AFTER_MS);
    expect(shows, 'asked for as its line goes up').toBeDefined();
    expect(played, 'and not before the breath after it').toEqual([]);
    shows!.run();
    expect(played).toEqual([{ look: 'bubbles', across: true, lands: true }]);

    // Read on before it has begun, it would be thrown at whoever is sent out next.
    internals.onMessagesComplete();
    shows!.run();
    expect(played).toHaveLength(1);
  });

  it('offers the move it just said was learned, with the PP of the old moves untouched', () => {
    const { scene, renderedTexts, dialog } = levellingBattle();

    knockOutTheLead(scene, renderedTexts);

    // The battle's own move list, which is what the menu is built from.
    const { player } = (scene as unknown as { state: BattleState }).state;
    expect(player.moves.map(({ base, pp }) => `${base.name} ${pp}`)).toEqual([
      // One Tackle spent on the knockout, and nothing else refilled behind it.
      'Tackle 34',
      'Tail Whip 30',
      'Bubble 30',
    ]);

    readThroughNarration(scene, dialog);
    expect(dialog.shownMessages).toContain('SQUIRTLE learned BUBBLE!');
    const beforeMenu = renderedTexts.length;
    read(renderedTexts).filter(({ text }) => text.includes('FIGHT')).at(-1)?.handlers.pointerdown();

    expect(
      read(renderedTexts)
        .slice(beforeMenu)
        .map(({ text }) => text.trim())
        .filter((text) => /^[▶ ]*[A-Z]/.test(text) && !text.includes('·')),
    ).toEqual(['▶ TACKLE', 'TAIL WHIP', 'BUBBLE']);
  });

  it('carries the HP the higher maximum granted instead of dropping it on the way out', () => {
    const { scene, squirtle, renderedTexts, dialog } = levellingBattle();
    const maxHpBefore = squirtle.maxHp;

    knockOutTheLead(scene, renderedTexts);

    const { player } = (scene as unknown as { state: BattleState }).state;
    expect(maxHpBefore).toBe(21);
    expect(player.pokemon.maxHp).toBe(23);
    // `Pokemon.gainExperience` grants the two points the new maximum brings.
    // The battle's own count is what is written back to the party on the way
    // out, so if it does not pick the same two up they are quietly lost.
    expect(player.currentHp).toBe(squirtle.currentHp);
    expect(player.currentHp).toBeGreaterThan(0);
    readThroughNarration(scene, dialog);
  });

  it('leaves a benched Pokemon to be read live when it is sent out', () => {
    const lead = new Pokemon(PIDGEY, 3);
    // Both faced the lead, so they share what it pays, as FireRed shares it.
    const share = experienceAwardForDefeat(lead, { participants: 2, trainer: true });
    const squirtle = new Pokemon(SQUIRTLE, 6);
    squirtle.experience = experienceForLevel(7, SQUIRTLE.growthRate) - share;
    const benched = new Pokemon(SQUIRTLE, 6);
    benched.experience = experienceForLevel(7, SQUIRTLE.growthRate) - share;
    lead.takeDamage(lead.maxHp - 1);
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [lead, new Pokemon(PIDGEY, 5)],
      party: new PokemonParty([squirtle, benched]),
    });
    // It was out against the lead earlier in the fight and is benched now.
    (scene as unknown as { foesFacedBy: Map<Pokemon, Set<Pokemon>> }).foesFacedBy.get(lead)!.add(benched);

    knockOutTheLead(scene, renderedTexts);
    readThroughNarration(scene, dialog);
    (scene as unknown as { switchPokemon(index: number): void }).switchPokemon(1);

    const { player } = (scene as unknown as { state: BattleState }).state;
    expect(benched.level).toBe(7);
    expect(player.pokemon).toBe(benched);
    expect(player.moves.map(({ base }) => base.name)).toContain('Bubble');
  });
});

/**
 * A knockout in a trainer fight used to be a cutscene: the next Pokemon arrived
 * and the player read about it. Named before it lands, it is a decision - and
 * the switch is free, because nothing has moved yet.
 */
describe('a Pokemon with no PP left', () => {
  it('says it has no moves left and Struggles, instead of offering a list it cannot use', () => {
    const squirtle = new Pokemon(SQUIRTLE, 8);
    squirtle.moves.forEach((move) => move.setPp(0));
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [new Pokemon(PIDGEY, 5)],
      party: new PokemonParty([squirtle]),
    });

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts).find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 20 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }

    const shown = dialog.shownMessages;
    const said = shown.indexOf('SQUIRTLE has no moves left!');
    expect(said).toBeGreaterThanOrEqual(0);
    expect(shown.slice(said + 1).some((line) => line.startsWith('Your SQUIRTLE used STRUGGLE!'))).toBe(true);
  });

  it('Struggles too when it knows no move at all, so a prize Abra never stalls an authored fight', () => {
    // Teleport is a move the engine leaves out, so an Abra knows nothing until
    // it is a Kadabra (`docs/pokemon/roster.md`); with no bench and no bag an
    // authored trainer fight had no button that moved it on.
    const abra = new Pokemon(getSpeciesById('abra')!, 9);
    expect(abra.moves).toHaveLength(0);
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [new Pokemon(PIDGEY, 5)],
      party: new PokemonParty([abra]),
    });

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts).find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 20 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }

    const shown = dialog.shownMessages;
    const said = shown.indexOf('ABRA has no moves left!');
    expect(said).toBeGreaterThanOrEqual(0);
    expect(shown.slice(said + 1).some((line) => line.startsWith('Your ABRA used STRUGGLE!'))).toBe(true);
  });
});

/**
 * Playtest 20, N2: after the player's Pokemon fainted, choosing its
 * replacement ran a whole enemy turn first, so the foe got a free hit on every
 * replacement - the mirror image of the trainer's free hit B1 removed. In
 * FireRed the replacement comes in free and the next turn starts with both
 * sides choosing.
 */
describe('a replacement sent in after a faint', () => {
  it('comes in free, and the foe does not act until the next turn', () => {
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.moves.splice(0, pidgey.moves.length, new Move(GROWL));
    pidgey.currentHp = 1;
    const charmander = new Pokemon(CHARMANDER, 30);
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [new Pokemon(getSpeciesById('rattata')!, 15)],
      party: new PokemonParty([pidgey, charmander]),
    });

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    renderedTexts.find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    renderedTexts.filter(({ text }) => text.includes('GROWL')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    const mode = () => (scene as unknown as { mode: string }).mode;
    for (let step = 0; step < 40 && mode() !== 'party'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    expect(dialog.shownMessages).toContain('Your PIDGEY fainted!');

    (scene as unknown as { switchPokemon(index: number): void }).switchPokemon(1);
    for (let step = 0; step < 40 && mode() !== 'main'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }

    const shown = dialog.shownMessages;
    const goLine = shown.lastIndexOf('Go! CHARMANDER!');
    expect(goLine).toBeGreaterThanOrEqual(0);
    expect(shown.slice(goLine + 1).some((line) => line.startsWith('Foe RATTATA used'))).toBe(false);
    expect(mode()).toBe('main');
    const { state } = scene as unknown as { state: BattleState };
    expect(state.player.pokemon).toBe(charmander);
    expect(state.player.currentHp).toBe(charmander.maxHp);
  });
});

describe('the list a faint opens', () => {
  // The churchyard critic, round 2, 26 Nov 2026: the presses that read
  // "fainted!" sent the first Pokémon in the list, and nobody was chosen.
  it('takes no OK until it has been up a moment, then sends the one chosen', () => {
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.moves.splice(0, pidgey.moves.length, new Move(GROWL));
    pidgey.currentHp = 1;
    const charmander = new Pokemon(CHARMANDER, 30);
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [new Pokemon(getSpeciesById('rattata')!, 15)],
      party: new PokemonParty([pidgey, charmander]),
    });
    const clock = createFakeClock();
    Object.assign(scene as object, { tweens: clock.tweens, time: clock.time });
    const battle = scene as unknown as { onMessagesComplete(): void; confirm(): void; mode: string; state: BattleState };
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    battle.onMessagesComplete();
    clock.advance(RELEASE_ARMING_MS);
    renderedTexts.find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    renderedTexts.filter(({ text }) => text.includes('GROWL')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && battle.mode !== 'party'; step += 1) battle.onMessagesComplete();
    expect(battle.mode).toBe('party');

    battle.confirm();
    expect(battle.mode).toBe('party');
    expect(battle.state.player.pokemon).toBe(pidgey);

    clock.advance(RELEASE_ARMING_MS);
    battle.confirm();
    expect(battle.mode).not.toBe('party');
    expect(battle.state.player.pokemon).toBe(charmander);
  });
});

describe('the menu after a Pokémon is sent out', () => {
  // Olly, 26 Nov 2026, against the graveyard's Gastly: he switched to Pikachu,
  // mashed OK to attack, and the menu was still on SWITCH, so the team opened again.
  it('comes back on FIGHT after a switch the player chose', () => {
    const pidgey = new Pokemon(PIDGEY, 5);
    const charmander = new Pokemon(CHARMANDER, 6);
    const { scene, dialog } = createBattleSceneHarness({
      party: new PokemonParty([pidgey, charmander]),
      wild: new Pokemon(getSpeciesById('rattata')!, 3),
    });
    const battle = scene as unknown as {
      onMessagesComplete(): void;
      switchPokemon(index: number): void;
      confirm(): void;
      mode: string;
      selectedCommand: number;
      mainActions(): readonly { readonly type: string }[];
    };
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    for (let step = 0; step < 5 && battle.mode !== 'main'; step += 1) battle.onMessagesComplete();
    battle.selectedCommand = battle.mainActions().findIndex((action) => action.type === 'choose-pokemon');
    battle.confirm();
    expect(battle.mode).toBe('party');
    battle.switchPokemon(1);
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) battle.onMessagesComplete();
    expect(battle.mode).toBe('main');
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-fight');
  });
});

describe('medicine in a fight', () => {
  // Olly, 26 Nov 2026: no lines that teach. A low Pokémon is told by its plate
  // alone, as in FireRed, and the commands come back on FIGHT.
  it('says nothing about medicine when the lead is low, and the commands come back on FIGHT', () => {
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.currentHp = 1;
    const { scene, dialog } = createBattleSceneHarness({
      party: new PokemonParty([pidgey]),
      wild: new Pokemon(getSpeciesById('rattata')!, 3),
    });
    const battle = scene as unknown as {
      onMessagesComplete(): void;
      mode: string;
      selectedCommand: number;
      mainActions(): readonly { readonly type: string }[];
    };
    battle.onMessagesComplete();
    expect(battle.mode).toBe('main');
    expect(dialog.shownMessages.some((line) => line.includes('low on HP'))).toBe(false);
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-fight');
  });

  it('puts the cursor back on FIGHT once the Potion is drunk, so an OK masher attacks again', () => {
    // The overnight critic, 25 Nov 2026 (6.50-6.52): the menu remembered ITEM,
    // so every later turn came back on it and a player pressing only OK drank
    // the pack dry and never attacked again.
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.currentHp = 1;
    const { scene, dialog } = createBattleSceneHarness({
      party: new PokemonParty([pidgey]),
      wild: new Pokemon(getSpeciesById('rattata')!, 3),
    });
    const battle = scene as unknown as {
      onMessagesComplete(): void;
      useItem(partyIndex: number): void;
      mode: string;
      selectedCommand: number;
      pendingItem: unknown;
      bag: Bag;
      mainActions(): readonly { readonly type: string }[];
    };
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    battle.onMessagesComplete();
    battle.selectedCommand = battle.mainActions().findIndex((action) => action.type === 'choose-item');
    battle.pendingItem = usableBattleItems(battle.bag).find((item) => item.effect.type === 'heal');
    expect(battle.pendingItem).toBeDefined();
    battle.useItem(0);
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) {
      battle.onMessagesComplete();
    }
    expect(battle.mode).toBe('main');
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-fight');
  });
});

describe('a ball a healthy Pokémon breaks out of', () => {
  // Olly, 26 Nov 2026: no lines that teach. The ball's own FireRed line is
  // all a break-out says, however healthy the Pokémon was.
  it("says only FireRed's line, with no tip after it", () => {
    const { scene, dialog } = createBattleSceneHarness({
      party: new PokemonParty([new Pokemon(SQUIRTLE, 8)]),
      wild: new Pokemon(getSpeciesById('caterpie')!, 4),
    });
    const battle = scene as unknown as { onMessagesComplete(): void; throwBall(index: number): void; mode: string };
    // Every shake fails, and Caterpie's Tackle misses.
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    battle.onMessagesComplete();
    battle.throwBall(0);
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) {
      battle.onMessagesComplete();
    }
    const said = dialog.shownMessages;
    const brokeFree = said.findIndex((line) => line.includes('broke free'));
    expect(brokeFree).toBeGreaterThanOrEqual(0);
    expect(said.some((line) => line.includes('plenty of fight'))).toBe(false);
  });
});

describe('the forced replacement list', () => {
  /** A lead on its last point of HP that only Growls, a bench behind it, and a trainer that will knock it out. */
  const readToTheReplacement = () => {
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.moves.splice(0, pidgey.moves.length, new Move(GROWL));
    pidgey.currentHp = 1;
    const charmander = new Pokemon(CHARMANDER, 30);
    const harness = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [new Pokemon(getSpeciesById('rattata')!, 15)],
      party: new PokemonParty([pidgey, charmander]),
    });
    const { scene, renderedTexts, dialog } = harness;
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    renderedTexts.find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    renderedTexts.filter(({ text }) => text.includes('GROWL')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && (scene as unknown as { mode: string }).mode !== 'party'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    expect((scene as unknown as { mode: string }).mode).toBe('party');
    return { ...harness, pidgey, charmander };
  };

  it('opens on the first Pokemon that can fight, so the key already held sends it in (playtest 45)', () => {
    const { scene, renderedTexts, charmander } = readToTheReplacement();

    expect((scene as unknown as { selectedCommand: number }).selectedCommand).toBe(1);
    expect(read(renderedTexts).some(({ text }) => text.startsWith('▶ CHARMANDER'))).toBe(true);
    (scene as unknown as { confirm(): void }).confirm();
    expect((scene as unknown as { state: BattleState }).state.player.pokemon).toBe(charmander);
  });

  it('opens a Potion on the Pokemon now out, never on the fainted lead (playtest 42)', () => {
    const { scene, renderedTexts, charmander } = readToTheReplacement();
    const battle = scene as unknown as {
      confirm(): void;
      showItemSelection(): void;
      selectItem(index: number): void;
      selectedCommand: number;
      mode: string;
    };
    battle.confirm();
    expect((scene as unknown as { state: BattleState }).state.player.pokemon).toBe(charmander);

    battle.showItemSelection();
    battle.selectItem(0);

    expect(battle.mode).toBe('party');
    expect(battle.selectedCommand).toBe(1);
    expect(read(renderedTexts).some(({ text }) => text.startsWith('▶ CHARMANDER'))).toBe(true);
    expect(read(renderedTexts).some(({ text }) => text.startsWith('▶ PIDGEY'))).toBe(false);
  });

  it('says the fainted Pokemon has no energy left, not that it is already out', () => {
    const { scene, renderedTexts } = readToTheReplacement();

    (scene as unknown as { switchPokemon(index: number): void }).switchPokemon(0);
    const texts = read(renderedTexts).map(({ text }) => text.trim());
    expect(texts).toContain('PIDGEY has no energy left to battle!');
    expect(texts.some((text) => text.includes('already in battle'))).toBe(false);
  });
});

describe('the party list with nobody else to send out', () => {
  it('keeps the way back on the line that says the lead is already out (playtest 47)', () => {
    const { scene, renderedTexts } = createBattleSceneHarness({
      party: new PokemonParty([new Pokemon(CHARMANDER, 7)]),
      wild: new Pokemon(PIDGEY, 3),
    });
    const battle = scene as unknown as {
      onMessagesComplete(): void;
      showPartySelection(forced: boolean): void;
      switchPokemon(index: number): void;
      mode: string;
    };
    battle.onMessagesComplete();
    battle.showPartySelection(false);
    battle.switchPokemon(0);

    const texts = read(renderedTexts).map(({ text }) => text.trim());
    // FireRed's party menu words it `gText_PkmnAlreadyInBattle`.
    // Said with its key as a keycap: the words, then ESC on a cap of its own.
    expect(texts).toContain('CHARMANDER is already in battle!');
    expect(texts).toContain('ESC');
    expect(battle.mode).toBe('party');
  });
});

describe('the battle menu remembers where the cursor was left, as FireRed does', () => {
  it('opens the next turn on RUN after a failed escape, so trying again is one press (playtest 45)', () => {
    // A wild Pokemon faster than the player, or there is no failed escape to try again.
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({ wild: new Pokemon(PIDGEY, 20) });
    // A roll no escape chance clears.
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts).find(({ text }) => text.includes('RUN'))!.handlers.pointerdown();

    dialog.isCurrentMessageComplete = true;
    const mode = () => (scene as unknown as { mode: string }).mode;
    for (let step = 0; step < 40 && mode() !== 'main'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }

    expect(mode()).toBe('main');
    const commands = read(renderedTexts).slice(-5).map(({ text }) => text);
    expect(commands.find((text) => text.startsWith('▶'))).toMatch(/^▶ RUN/);
  });

  it("opens FIGHT on the move each Pokemon used last, and backing out returns to FIGHT", () => {
    const { scene, renderedTexts, dialog } = createBattleSceneHarness();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const mode = () => (scene as unknown as { mode: string }).mode;
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts).find(({ text }) => text.includes('FIGHT'))!.handlers.pointerdown();
    read(renderedTexts).filter(({ text }) => text.includes('GROWL')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && mode() !== 'main'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    expect(mode()).toBe('main');
    expect(read(renderedTexts).slice(-6).find(({ text }) => text.startsWith('▶'))?.text).toBe('▶ FIGHT');

    (scene as unknown as { confirm(): void }).confirm();
    expect(mode()).toBe('moves');
    expect(read(renderedTexts).filter(({ text }) => text.startsWith('▶')).at(-1)?.text).toBe('▶ GROWL');

    (scene as unknown as { goBack(): void }).goBack();
    expect(mode()).toBe('main');
    expect(read(renderedTexts).slice(-6).find(({ text }) => text.startsWith('▶'))?.text).toBe('▶ FIGHT');
  });
});

describe('a remembered command whose stack is spent', () => {
  // The launch rounds, 11 Dec 2026: the third ball broke open on the first
  // raid's Pidgey, the menu came back on BALL x0, and a newcomer pressing only
  // OK was told there were no POKé BALLS in the pack for as long as they pressed.
  it('comes back on FIGHT after the last ball is thrown, never on BALL x0', () => {
    const { scene, dialog } = createBattleSceneHarness({
      bag: new Bag({ 'poke-ball': 1 }),
      party: new PokemonParty([new Pokemon(CHARMANDER, 5)]),
      wild: new Pokemon(PIDGEY, 5),
    });
    // A roll no shake check clears: the ball breaks open.
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    const battle = scene as unknown as {
      mode: string;
      selectedCommand: number;
      bag: Bag;
      confirm(): void;
      onMessagesComplete(): void;
      mainActions(): readonly { readonly type: string }[];
      mainCommandLabels(): readonly string[];
    };
    const readOn = (): void => {
      dialog.isCurrentMessageComplete = true;
      for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) {
        battle.onMessagesComplete();
      }
    };
    battle.onMessagesComplete();
    expect(battle.mode).toBe('main');
    battle.selectedCommand = battle.mainActions().findIndex((action) => action.type === 'choose-ball');
    battle.confirm();
    expect(battle.mode).toBe('balls');
    battle.confirm();
    readOn();

    expect(battle.bag.count('poke-ball')).toBe(0);
    expect(battle.mainCommandLabels()).toContain('BALL ×0');
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-fight');
  });

  it('still comes back on BALL while a ball is left, so the next throw is one press', () => {
    const { scene, dialog } = createBattleSceneHarness({
      bag: new Bag({ 'poke-ball': 2 }),
      party: new PokemonParty([new Pokemon(CHARMANDER, 5)]),
      wild: new Pokemon(PIDGEY, 5),
    });
    vi.spyOn(Math, 'random').mockReturnValue(0.999);
    const battle = scene as unknown as {
      mode: string;
      selectedCommand: number;
      confirm(): void;
      onMessagesComplete(): void;
      mainActions(): readonly { readonly type: string }[];
    };
    battle.onMessagesComplete();
    battle.selectedCommand = battle.mainActions().findIndex((action) => action.type === 'choose-ball');
    battle.confirm();
    battle.confirm();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) {
      battle.onMessagesComplete();
    }
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-ball');
  });
});

describe("HEAL, the wild fight's sixth command", () => {
  // Olly, 25 Nov 2026: keep the 3x2 grid so catching stays one press,
  // and fill the empty cell with something useful not already one press away.
  it('gives the Pokémon fighting a Potion in one press, at the cost of the turn, and comes back on FIGHT', () => {
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.currentHp = 8;
    const { scene, dialog } = createBattleSceneHarness({
      party: new PokemonParty([pidgey]),
      wild: new Pokemon(getSpeciesById('rattata')!, 3),
    });
    const battle = scene as unknown as {
      onMessagesComplete(): void;
      dispatchAction(action: { type: string }): void;
      mode: string;
      selectedCommand: number;
      bag: Bag;
      mainActions(): readonly { readonly type: string }[];
    };
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    for (let step = 0; step < 5 && battle.mode !== 'main'; step += 1) battle.onMessagesComplete();
    expect(battle.mainActions().map((action) => action.type)).toContain('quick-heal');
    const before = battle.bag.count('potion');
    battle.dispatchAction({ type: 'quick-heal' });
    expect(battle.bag.count('potion')).toBe(before - 1);
    expect(pidgey.currentHp).toBeGreaterThan(8);
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) battle.onMessagesComplete();
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-fight');
  });

  it('spends nothing on a Pokémon at full HP, says so, and is drawn as a refusal', () => {
    const pidgey = new Pokemon(PIDGEY, 5);
    const { scene, dialog, renderedTexts } = createBattleSceneHarness({
      party: new PokemonParty([pidgey]),
      wild: new Pokemon(getSpeciesById('rattata')!, 3),
    });
    const battle = scene as unknown as { onMessagesComplete(): void; dispatchAction(action: { type: string }): void; mode: string; bag: Bag };
    for (let step = 0; step < 5 && battle.mode !== 'main'; step += 1) battle.onMessagesComplete();
    // Drawn as a refusal is: it would do nothing.
    expect(renderedTexts.filter(({ text }) => text.includes('HEAL')).at(-1)?.style.color).toBe(UI.inkSoft.css);
    const before = battle.bag.count('potion');
    battle.dispatchAction({ type: 'quick-heal' });
    expect(battle.bag.count('potion')).toBe(before);
    expect(dialog.shownMessages).toContain('PIDGEY is already at full HP!');
  });
});

describe('BattleScene about-to-use switch prompt', () => {
  /** A trainer on their last point of HP with a second Pokemon, and a bench to answer it with. */
  const fightWithABench = () => {
    const squirtle = new Pokemon(SQUIRTLE, 8);
    const benched = new Pokemon(BULBASAUR, 8);
    const lead = new Pokemon(PIDGEY, 3);
    lead.takeDamage(lead.maxHp - 1);
    const harness = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [lead, new Pokemon(PIDGEY, 5)],
      party: new PokemonParty([squirtle, benched]),
    });
    return { ...harness, squirtle, benched };
  };

  /** Knocks the lead out and reads up to the question the send-out is held behind. */
  const readUpToTheQuestion = (
    scene: BattleScene,
    renderedTexts: RenderedText[],
    dialog: { isCurrentMessageComplete: boolean },
  ): void => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts).find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    read(renderedTexts).filter(({ text }) => text.includes('TACKLE')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40; step += 1) {
      if ((scene as unknown as { mode: string }).mode === 'about-to-use') {
        return;
      }
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    throw new Error('The battle never offered the switch.');
  };

  it('names the Pokemon that is coming and starts the cursor on the answer that costs nothing', () => {
    const { scene, renderedTexts, dialog } = fightWithABench();

    readUpToTheQuestion(scene, renderedTexts, dialog);

    const panel = read(renderedTexts).slice(read(renderedTexts).findLastIndex(({ text }) => text.includes('is about to use')));
    expect(panel[0].text).toBe('RAIDER MAYA is about to use PIDGEY.');
    expect(panel[1].text).toBe('Will you switch POKéMON?');
    expect(panel.slice(2).map(({ text }) => text)).toEqual(['  YES', '▶ NO']);
    // Every line of it is inside the one panel the rest of the fight is drawn in.
    expect(panel.every(({ y }) => y >= 174 && y < 238)).toBe(true);
    // The send-out it is holding back has not been read yet.
    expect(dialog.shownMessages).not.toContain('RAIDER MAYA sent out PIDGEY!');
  });

  it('carries straight on to the send-out when the offer is declined', () => {
    const { scene, renderedTexts, dialog, squirtle } = fightWithABench();

    readUpToTheQuestion(scene, renderedTexts, dialog);
    (scene as unknown as { confirm(): void }).confirm();

    expect(dialog.shownMessages).toContain('RAIDER MAYA sent out PIDGEY!');
    expect((scene as unknown as { state: BattleState }).state.player.pokemon).toBe(squirtle);
  });

  it('takes B as NO, as FireRed does on a YES/NO box', () => {
    const { scene, renderedTexts, dialog, squirtle } = fightWithABench();

    readUpToTheQuestion(scene, renderedTexts, dialog);
    (scene as unknown as { goBack(): void }).goBack();

    expect(dialog.shownMessages).toContain('RAIDER MAYA sent out PIDGEY!');
    expect((scene as unknown as { state: BattleState }).state.player.pokemon).toBe(squirtle);
  });

  it('switches for free: the bench lands before the trainer does, and nothing moves in return', () => {
    const { scene, renderedTexts, dialog, benched } = fightWithABench();

    readUpToTheQuestion(scene, renderedTexts, dialog);
    const yes = read(renderedTexts).findLast(({ text }) => text.includes('YES'))!;
    yes.handlers.pointerover();
    yes.handlers.pointerdown();
    expect((scene as unknown as { mode: string }).mode).toBe('party');
    cardOf(renderedTexts, renderedTexts.findLast(({ text }) => text === 'BULBASAUR')!)!.handlers.pointerdown();

    const { state } = scene as unknown as { state: BattleState };
    expect(state.player.pokemon).toBe(benched);
    // A switch taken from the main commands spends the enemy's turn. This one
    // cannot: the Pokemon it is made against has not been sent out yet.
    expect(state.player.currentHp).toBe(benched.maxHp);
    for (let step = 0; step < 40 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    const shown = dialog.shownMessages;
    // The switch lands in front of the send-out it was offered against, and the
    // turn that was already queued behind it carries on unchanged.
    expect(shown.slice(shown.indexOf('SQUIRTLE, come back!'), shown.indexOf('SQUIRTLE, come back!') + 3)).toEqual([
      'SQUIRTLE, come back!',
      'Go! BULBASAUR!',
      'RAIDER MAYA sent out PIDGEY!',
    ]);
  });

  it('is not asked of one that only got up again, and it is out of no ball', () => {
    const { scene, renderedTexts, dialog, squirtle } = fightWithABench();
    const fight = scene as unknown as { state: BattleState; mode: string; stayer: unknown; comeOut: unknown };
    fight.state = { ...fight.state, trainer: { ...fight.state.trainer!, again: "That one didn't count!" } };
    const again = vi.fn();
    Object.assign(fight, { stayer: { again }, comeOut: vi.fn() });

    expect(() => readUpToTheQuestion(scene, renderedTexts, dialog)).toThrow('never offered');

    expect(dialog.shownMessages.filter((line) => line.includes("didn't count"))).toHaveLength(1);
    expect(dialog.shownMessages.some((line) => line.includes('sent out'))).toBe(false);
    // And so it is paid for once, when it stays down.
    expect(dialog.shownMessages).toContain('Foe PIDGEY fainted!');
    expect(dialog.shownMessages.some((line) => line.includes('EXP'))).toBe(false);
    expect(again).toHaveBeenCalledOnce();
    expect(fight.comeOut).not.toHaveBeenCalled();
    expect(fight.state.player.pokemon).toBe(squirtle);
  });

  it('asks once per Pokemon, and never when there is nobody to switch to', () => {
    const squirtle = new Pokemon(SQUIRTLE, 8);
    const lead = new Pokemon(PIDGEY, 3);
    lead.takeDamage(lead.maxHp - 1);
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [lead, new Pokemon(PIDGEY, 5)],
      party: new PokemonParty([squirtle]),
    });

    vi.spyOn(Math, 'random').mockReturnValue(0);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts).find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    read(renderedTexts).filter(({ text }) => text.includes('TACKLE')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40; step += 1) {
      if ((scene as unknown as { mode: string }).mode === 'main') {
        break;
      }
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }

    expect(read(renderedTexts).some(({ text }) => text.includes('is about to use'))).toBe(false);
    expect(dialog.shownMessages).toContain('RAIDER MAYA sent out PIDGEY!');
  });
});

describe('throwing a ball in a wild battle', () => {
  const open = (bag: Bag) => {
    const harness = createBattleSceneHarness({ bag });
    (harness.scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    const press = (match: string, from = 0): void => {
      const row = read(harness.renderedTexts).slice(from).filter(({ text }) => text.includes(match)).at(-1);
      if (!row) {
        throw new Error(`No command row matching ${match}`);
      }
      row.handlers.pointerdown();
    };
    return { ...harness, press };
  };

  it('counts a Great Ball, and throws it only once it is chosen from the list', () => {
    const bag = new Bag({ 'great-ball': 2 });
    const { scene, renderedTexts, press } = open(bag);

    expect(read(renderedTexts).find(({ text }) => text.includes('BALL ×'))?.text).toBe('  BALL ×2');
    const before = renderedTexts.length;

    press('BALL ×');
    expect((scene as unknown as { mode: string }).mode).toBe('balls');
    expect(bag.count('great-ball')).toBe(2);

    press('GREAT BALL ×2', before);
    expect(bag.count('great-ball')).toBe(1);
  });

  it('puts the ball that was thrown on the field (playtest section 3, item 7)', () => {
    const bag = new Bag({ 'great-ball': 2 });
    const { scene, press } = open(bag);

    press('BALL ×');
    press('GREAT BALL ×');

    const images = (scene as unknown as { add: { image: { mock: { calls: unknown[][] } } } }).add.image.mock.calls;
    expect(images.map((call) => call[2])).toContain(iconTextureKey(itemIconName('great-ball')));
  });

  it('asks which ball when two kinds are carried, and spends only the one chosen', () => {
    const bag = new Bag({ 'poke-ball': 2, 'great-ball': 1 });
    const { scene, renderedTexts, press } = open(bag);

    expect(read(renderedTexts).find(({ text }) => text.includes('BALL ×'))?.text).toBe('  BALL ×3');
    const before = renderedTexts.length;
    press('BALL ×');

    expect((scene as unknown as { mode: string }).mode).toBe('balls');
    expect(bag.count('poke-ball')).toBe(2);
    expect(bag.count('great-ball')).toBe(1);

    press('POKé BALL ×', before);

    expect(bag.count('poke-ball')).toBe(1);
    expect(bag.count('great-ball')).toBe(1);
  });

  it('refuses honestly with no ball of any kind', () => {
    const { dialog, press } = open(new Bag({ potion: 1 }));

    press('BALL ×0');

    expect(dialog.shownMessages).toEqual(['There are no POKé BALLS in the pack!']);
  });

  it('applies the Great Ball\'s own 1.5 to the catch roll', () => {
    // The harness's wild Bulbasaur (catch rate 45) at full health: FireRed's
    // odds are 15 in a Poke Ball and 22 in a Great Ball, so each of the four
    // shake checks passes under 32767 and 36157 of 65536 - and a roll of 0.52
    // (34078) passes all four in the Great Ball and none in the Poke Ball.
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0.52);
    try {
      const poke = new Bag({ 'poke-ball': 1 });
      const great = new Bag({ 'great-ball': 1 });
      const pokeThrow = open(poke);
      pokeThrow.press('BALL ×');
      pokeThrow.press('POKé BALL ×');
      expect((pokeThrow.scene as unknown as { state: { outcome: string } }).state.outcome).not.toBe('caught');

      const greatThrow = open(great);
      greatThrow.press('BALL ×');
      greatThrow.press('GREAT BALL ×');
      expect((greatThrow.scene as unknown as { state: { outcome: string } }).state.outcome).toBe('caught');
    } finally {
      roll.mockRestore();
    }
  });
});

/**
 * Olly, 25 Nov 2026: one Poke Ball and two Great Balls carried, BALL opened a
 * list and the Poke Ball went; the very next BALL threw a Great Ball at once,
 * with no list, because one kind was left. A double press, a double click or
 * Enter read on through "broke free!" threw a ball nobody chose as well. BALL
 * now always opens the list, the list opens on the ball last chosen, and it
 * takes no OK - key, click or tap - in its first half second.
 */
describe('choosing which ball to throw', () => {
  type Battle = {
    mode: string;
    selectedCommand: number;
    onMessagesComplete(): void;
    goBack(): void;
    update(time: number, delta: number): void;
  };
  const meet = (bag: Bag, withClock = false) => {
    const harness = createBattleSceneHarness({
      party: new PokemonParty([new Pokemon(SQUIRTLE, 8)]),
      wild: new Pokemon(getSpeciesById('chansey')!, 4),
      bag,
    });
    const clock = createFakeClock();
    if (withClock) {
      const sprites = new Map([
        ['player0', standingSprite('player')],
        ['enemy0', standingSprite('enemy')],
      ]);
      Object.assign(harness.scene as object, { tweens: clock.tweens, time: clock.time, sprites });
    }
    const battle = harness.scene as unknown as Battle;
    battle.onMessagesComplete();
    const press = (match: string): void => {
      const row = read(harness.renderedTexts).filter(({ text }) => text.includes(match)).at(-1);
      if (!row) {
        throw new Error(`No row matching ${match}`);
      }
      row.handlers.pointerdown();
    };
    /** Reads every line of the turn, until the commands are back. */
    const readOn = (): void => {
      harness.dialog.isCurrentMessageComplete = true;
      for (let step = 0; step < 40 && battle.mode !== 'main'; step += 1) {
        battle.onMessagesComplete();
        clock.advance(400);
      }
    };
    return { ...harness, battle, clock, press, readOn };
  };
  /** The ball rows on screen, in the order the list drew them. */
  const ballRows = (texts: RenderedText[], from: number): string[] =>
    read(texts)
      .slice(from)
      .map(({ text }) => text.trim().replace(/^\u25b6\s*/, ''))
      .filter((text) => / BALL ×\d+$/.test(text) && !text.startsWith('BALL'));

  it("opens the list for the last kind left, as it did for two - Olly's Great Ball", () => {
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      const bag = new Bag({ 'poke-ball': 1, 'great-ball': 2 });
      const { battle, press, readOn, renderedTexts } = meet(bag);

      press('BALL ×3');
      expect(battle.mode).toBe('balls');
      press('POKé BALL ×1');
      expect(bag.count('poke-ball')).toBe(0);
      readOn();
      expect(battle.mode).toBe('main');

      const before = renderedTexts.length;
      press('BALL ×2');

      expect(battle.mode).toBe('balls');
      expect(bag.count('great-ball')).toBe(2);
      expect(ballRows(renderedTexts, before)).toEqual(['GREAT BALL ×2']);
    } finally {
      roll.mockRestore();
    }
  });

  it('opens on the weakest ball the first time, and on the ball last thrown after that', () => {
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      const bag = new Bag({ 'poke-ball': 3, 'great-ball': 3 });
      const { battle, press, readOn } = meet(bag);

      press('BALL ×6');
      expect(battle.selectedCommand).toBe(0);
      press('GREAT BALL ×3');
      expect(bag.count('great-ball')).toBe(2);
      readOn();

      press('BALL ×5');
      expect(battle.mode).toBe('balls');
      expect(battle.selectedCommand).toBe(1);
    } finally {
      roll.mockRestore();
    }
  });

  it('opens on the ball left highlighted when the list was backed out of', () => {
    const bag = new Bag({ 'poke-ball': 3, 'great-ball': 3 });
    const { battle, press } = meet(bag);

    press('BALL ×6');
    battle.selectedCommand = 1;
    battle.goBack();
    expect(battle.mode).toBe('main');

    press('BALL ×6');
    expect(battle.selectedCommand).toBe(1);
    expect(bag.count('poke-ball')).toBe(3);
    expect(bag.count('great-ball')).toBe(3);
  });

  it('takes no click in its first half second, so a double click on BALL throws nothing', () => {
    const bag = new Bag({ 'poke-ball': 2, 'great-ball': 1 });
    const { battle, clock, press } = meet(bag, true);
    clock.advance(RELEASE_ARMING_MS);

    press('BALL ×3');
    expect(battle.mode).toBe('balls');
    // The second click of a double click lands on the row where BALL was.
    clock.advance(120);
    press('POKé BALL ×2');
    expect(battle.mode).toBe('balls');
    expect(bag.count('poke-ball')).toBe(2);

    clock.advance(RELEASE_ARMING_MS);
    press('POKé BALL ×2');
    expect(bag.count('poke-ball')).toBe(1);
  });

  it('takes Enter through the same wait as Space, so reading on with Enter never throws', () => {
    const bag = new Bag({ 'poke-ball': 2, 'great-ball': 1 });
    const { battle, clock, scene } = meet(bag, true);
    const keyed = scene as unknown as {
      keyPresses: { justPressed(key: unknown): boolean };
      dialog: object;
    };
    // The harness has no keyboard, so each key is a token of its own.
    for (const key of ['confirmKey', 'enterKey', 'backKey', 'leftKey', 'rightKey', 'upKey', 'downKey']) {
      Object.assign(battle, { [key]: { key } });
    }
    const enter = (battle as unknown as { enterKey: unknown }).enterKey;
    keyed.keyPresses = { justPressed: (key) => key === enter };
    Object.assign(keyed.dialog, { update: () => undefined });
    const ballsBefore = (): number => bag.count('poke-ball') + bag.count('great-ball');

    // Enter on the menu the instant it came back: not taken.
    battle.update(0, 16);
    expect(battle.mode).toBe('main');
    // Pressed again 300ms later, then again: the second must not throw.
    clock.advance(RELEASE_ARMING_MS);
    battle.selectedCommand = 1;
    battle.update(0, 16);
    expect(battle.mode).toBe('balls');
    clock.advance(300);
    battle.update(0, 16);
    expect(battle.mode).toBe('balls');
    expect(ballsBefore()).toBe(3);

    clock.advance(RELEASE_ARMING_MS);
    battle.update(0, 16);
    expect(ballsBefore()).toBe(2);
  });
});

/**
 * The navigation audit (25 Nov 2026) found the battle's menus keeping rules of
 * their own: a click did not read a line on, the arrows wrapped round, W, A, S
 * and D did nothing, and pointing at a command moved the keyboard's cursor. The
 * game's one rule set: arrows (W, A, S, D among them) move the cursor and stop
 * at the ends, pointing only lights a row, and a click reads a line on.
 */
describe("the battle's keys and mouse", () => {
  type Battle = {
    mode: string;
    selectedCommand: number;
    onMessagesComplete(): void;
    update(time: number, delta: number): void;
    screenClicked(over: readonly unknown[]): void;
    moveSelection(direction: 'left' | 'right' | 'up' | 'down'): void;
    keyPresses: { justPressed(key: unknown): boolean };
  };
  /** A fight on its command menu, with each key a token the test can press. */
  const onTheMenu = () => {
    const harness = createBattleSceneHarness();
    const battle = harness.scene as unknown as Battle;
    battle.onMessagesComplete();
    for (const key of ['confirmKey', 'enterKey', 'backKey', 'leftKey', 'rightKey', 'upKey', 'downKey']) {
      Object.assign(battle, { [key]: { key } });
    }
    Object.assign(battle, { wasdKeys: ['W', 'A', 'S', 'D'].map((key) => ({ key })) });
    Object.assign(harness.dialog, { update: () => undefined });
    let pressed: string | undefined;
    battle.keyPresses = { justPressed: (key) => (key as { key: string } | undefined)?.key === pressed };
    const press = (key: string): void => {
      pressed = key;
      battle.update(0, 16);
      pressed = undefined;
    };
    return { ...harness, battle, press };
  };
  const command = (texts: RenderedText[], label: string) =>
    read(texts).filter(({ text }) => text.includes(label)).at(-1)!;

  it('moves the cursor with W, A, S and D as with the arrows', () => {
    const { battle, press } = onTheMenu();
    expect(battle.selectedCommand).toBe(0);
    press('D');
    expect(battle.selectedCommand).toBe(1);
    press('A');
    expect(battle.selectedCommand).toBe(0);
    press('S');
    expect(battle.selectedCommand).toBeGreaterThan(1);
    press('W');
    expect(battle.selectedCommand).toBe(0);
  });

  it('stops at the ends of the menu rather than wrapping round', () => {
    const { battle, press } = onTheMenu();
    press('leftKey');
    expect(battle.selectedCommand).toBe(0);
    press('upKey');
    expect(battle.selectedCommand).toBe(0);
    for (let step = 0; step < 6; step += 1) {
      press('rightKey');
    }
    const lastOfRow = battle.selectedCommand;
    expect(lastOfRow).toBeGreaterThan(0);
    press('rightKey');
    expect(battle.selectedCommand).toBe(lastOfRow);
  });

  it('lights a row the pointer is on without moving the cursor, and presses only on a click', () => {
    const { battle, renderedTexts } = onTheMenu();
    const item = command(renderedTexts, 'ITEM ×');
    item.handlers.pointerover();
    expect(battle.selectedCommand).toBe(0);
    expect(battle.mode).toBe('main');
    expect(item.setColor).toHaveBeenLastCalledWith(UI.pointed.css);
    item.handlers.pointerout();
    expect(item.setColor).toHaveBeenLastCalledWith(WINDOW_INK);

    item.handlers.pointerdown();
    expect(battle.mode).toBe('items');
  });

  it('reads a line on with a click on the screen, as Space does', () => {
    const { battle, dialog, renderedTexts } = onTheMenu();
    command(renderedTexts, 'BALL ×').handlers.pointerdown();
    command(renderedTexts, 'POKé BALL ×').handlers.pointerdown();
    expect(battle.mode).toBe('events');
    Object.assign(dialog, { visible: true });
    dialog.isCurrentMessageComplete = true;
    const advanced = dialog.advance.mock.calls.length;

    // A click on a row is the row's, and reads nothing on.
    battle.screenClicked([{}]);
    battle.update(0, 16);
    expect(dialog.advance.mock.calls.length).toBe(advanced);

    battle.screenClicked([]);
    battle.update(0, 16);
    expect(dialog.advance.mock.calls.length).toBe(advanced + 1);
  });

  it('reads a line on with B, Backspace or Escape, as FireRed reads one on with A or B', () => {
    // On a phone BACK did nothing under a battle line: a tap with no answer
    // (the phone hunt, 7 Dec 2026).
    const { battle, dialog, renderedTexts, press } = onTheMenu();
    command(renderedTexts, 'BALL ×').handlers.pointerdown();
    command(renderedTexts, 'POKé BALL ×').handlers.pointerdown();
    expect(battle.mode).toBe('events');
    Object.assign(dialog, { visible: true });
    dialog.isCurrentMessageComplete = true;
    const advanced = dialog.advance.mock.calls.length;

    press('backKey');
    expect(dialog.advance.mock.calls.length).toBe(advanced + 1);

    // Escape is answered on its own 'down', and read by the next frame.
    (battle as unknown as { goBack(): void }).goBack();
    expect(dialog.advance.mock.calls.length).toBe(advanced + 1);
    battle.update(0, 16);
    expect(dialog.advance.mock.calls.length).toBe(advanced + 2);
    // Once: the next frame reads nothing more on.
    battle.update(0, 16);
    expect(dialog.advance.mock.calls.length).toBe(advanced + 2);
  });
});

/**
 * Olly, 2026-09-20: "I'm just battling a Magikarp and it says that I need
 * to make space in my bag to catch a Magikarp - but there's no bag management."
 *
 * The pack refuses the catch and names the squares, which is right, and then
 * tells the player to do a thing the fight gives them no way to do: the bag
 * cannot be opened from a battle, and the only obedient move is to flee, which
 * loses the Pokemon the refusal was about. The refusal is now the doorway.
 */
describe('a catch the pack has no room for', () => {
  /** A pack packed to its last square, with one ball still in it. */
  const fullPack = () => new Bag({ potion: 17, 'poke-ball': 1 });

  const open = (bag: Bag) => {
    const harness = createBattleSceneHarness({ bag });
    (harness.scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    const press = (match: string, from = 0): void => {
      const row = harness.renderedTexts
        .slice(from)
        .filter(({ text }) => text.includes(match))
        .at(-1);
      if (!row) {
        throw new Error(`No command row matching ${match}`);
      }
      row.handlers.pointerdown();
    };
    const readPanel = (from: number): string[] =>
      read(harness.renderedTexts).slice(from).map(({ text }) => text);
    return { ...harness, press, readPanel };
  };

  it('spends no ball, and opens the choice of what to put down', () => {
    const bag = fullPack();
    const { scene, dialog, press, renderedTexts } = open(bag);

    press('BALL ×1');
    const before = renderedTexts.length;
    press('POKé BALL ×1');

    // Nothing is spent to find out, whichever ball was chosen.
    expect(bag.count('poke-ball')).toBe(1);
    // FireRed's few words; the panel that opens says the rest (Olly: the game's own way).
    expect(dialog.shownMessages[0]).toBe('No room in the pack!');
    // The refusal is read, and then the panel asks the question it raises.
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    expect((scene as unknown as { mode: string }).mode).toBe('make-room');
    const panel = read(renderedTexts).slice(before).map(({ text }) => text);
    expect(panel.some((text) => text.includes('POTION ×17 \u00b7 1sq'))).toBe(true);
    // The one ball left is what the room is being made for, so it is not on
    // the table: inviting the player to put it down would be a second trap in
    // the same breath as the first.
    expect(panel.some((text) => text.includes('POKé BALL'))).toBe(false);
    expect(panel.some((text) => text.includes('KEEP THE PACK'))).toBe(true);
  });

  /** One press of it threw a whole mission away (a tester, 22 Dec 2026). */
  it("never offers what somebody has asked a raid for, and a bout off a raid never asks", () => {
    const kinds = (runSession?: ReturnType<typeof startedRunSession>) => {
      const { scene } = createBattleSceneHarness({ bag: new Bag({ potion: 14, 'bolthole-key': 1, 'poke-ball': 1 }), runSession });
      return (scene as unknown as { makeRoomChoices(keepOne: string): { itemId: string }[] }).makeRoomChoices('poke-ball').map(({ itemId }) => itemId);
    };
    expect(kinds(startedRunSession())).toEqual(['potion']);
    expect(kinds()).toContain('bolthole-key');
  });

  /**
   * A new phone player's first ball, with a pack they had filled on the way:
   * "No room in the pack!", and a list of squares to free (22 Dec 2026).
   */
  it("never stops a save's very first catch, which walks out beside the player, and stops the next as ever", () => {
    const manager = new RunManager();
    const runSession = { ...createActiveRunSession(manager, {}, {}, [], []), plan: { catchLesson: true } as unknown as RunPlan };
    manager.startRun({ party: [new Pokemon(CHARMANDER, 5)], items: [] }, { mapId: 'route-1', durationMs: 60_000 });
    const bag = new Bag({ potion: 17, 'poke-ball': 2 }, RAID_BAG_GRID);
    const throwAt = (level: number) => {
      const { scene, dialog } = createBattleSceneHarness({ bag, runSession, wild: new Pokemon(PIDGEY, level) });
      vi.spyOn(Math, 'random').mockReturnValue(0);
      const battle = scene as unknown as { mode: string; throwBall(index: number): void; onMessagesComplete(): void };
      battle.throwBall(0);
      for (let step = 0; step < 20 && battle.mode !== 'make-room' && manager.snapshot().caughtPokemon.length === 0; step += 1) {
        battle.onMessagesComplete();
      }
      vi.restoreAllMocks();
      return dialog.shownMessages;
    };

    expect(throwAt(2)).not.toContain('No room in the pack!');
    expect(manager.snapshot().caughtPokemon).toHaveLength(1);
    expect(manager.snapshot().walkingCatch).toBe(manager.snapshot().caughtPokemon[0]);
    // Nothing was put down for it, and it takes no square.
    expect(bag.count('potion')).toBe(17);
    expect(bag.cargo).toEqual([]);

    expect(throwAt(3)).toContain('No room in the pack!');
    expect(bag.count('poke-ball')).toBe(1);
  });

  /**
   * KEEP THE PACK led the list and the cursor opened on it, so a steady press
   * called the catch off: Hana's MEOWTH (the usability re-test, 15 Dec 2026).
   * The kinds lead now, and the cursor opens on the one that makes the room
   * and would be missed least.
   */
  it('opens on what would be missed least of what makes the room, with KEEP THE PACK last', () => {
    // Three Potions would do it too; a found crate goes first.
    const bag = new Bag({ potion: 13, 'parts-crate': 1, 'poke-ball': 1 });
    const { scene, press, renderedTexts } = open(bag);
    const internals = scene as unknown as {
      mode: string;
      commandTexts: { text: string }[];
      selectedCommand: number;
      makeRoomPage: number;
      onMessagesComplete(): void;
    };
    const before = renderedTexts.length;

    press('BALL ×1');
    press('POKé BALL ×1');
    internals.onMessagesComplete();
    expect(internals.mode).toBe('make-room');
    const rows = read(renderedTexts).slice(before).map(({ text }) => text.trim());
    const listed = rows.filter((text) => /^(?:▶ )?(?:POTION|PARTS CRATE|KEEP THE PACK)/.test(text));
    expect(listed.map((text) => text.replace(/^▶ /, '').split(' ×')[0])).toEqual(['POTION', 'PARTS CRATE', 'KEEP THE PACK']);
    expect(internals.commandTexts[internals.selectedCommand - internals.makeRoomPage * 6]?.text).toContain('PARTS CRATE');
    // And the prompt above the rows answers that row.
    expect(rows).toContain('Put down 1 PARTS CRATE - the ball follows.');
  });

  it('takes no press for a moment, so the one made through the refusal never puts anything down', () => {
    // The characters bug hunt (11 Nov 2026): the SPACE that read the refusal
    // opened the panel and the next one dropped whatever the cursor stood on.
    const clock = { now: 1_000 };
    const bag = fullPack();
    const harness = createBattleSceneHarness({ bag });
    const internals = harness.scene as unknown as {
      mode: string;
      time: { now: number };
      onMessagesComplete(): void;
      confirm(): void;
      dispatchAction(action: { type: string; ballIndex?: number }): void;
    };
    Object.defineProperty(internals.time, 'now', { get: () => clock.now, configurable: true });
    internals.onMessagesComplete();
    internals.dispatchAction({ type: 'throw-ball', ballIndex: 0 });
    internals.onMessagesComplete();
    expect(internals.mode).toBe('make-room');

    internals.confirm();
    expect(bag.count('potion')).toBe(17);
    expect(internals.mode).toBe('make-room');

    clock.now += RELEASE_ARMING_MS;
    internals.confirm();
    expect(bag.count('potion')).toBe(14);
  });

  it('keeps every row inside the panel, a disc with a long name included', () => {
    const bag = new Bag({
      'poke-ball': 3,
      'super-potion': 2,
      'parts-crate': 2,
      'mooring-rope': 1,
      'thunder-stone': 1,
      'tm09-bullet-seed': 1,
    });
    const { scene, press, renderedTexts } = open(bag);
    const harness = scene as unknown as {
      add: { text: (...args: unknown[]) => RenderedText };
      captionWidth(line: string): number;
    };
    // Measured as Orange Kid draws a caption: "TM09 BULLET SEED ×1 · 1sq" came
    // out 131 pixels wide, and ran out to 308 against the inner edge at 302.
    const drawnWidth = (line: string): number => line.length * 5.6;
    harness.captionWidth = drawnWidth;
    const unmeasured = harness.add.text;
    harness.add.text = (...args: unknown[]) => {
      const text = unmeasured(...args);
      text.width = text.text === '▶ ' ? CURSOR_GUTTER : drawnWidth(text.text);
      return text;
    };

    press('BALL ×3');
    const before = renderedTexts.length;
    press('POKé BALL ×3');
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    expect((scene as unknown as { mode: string }).mode).toBe('make-room');
    // Seven rows are two pages - the six kinds, then KEEP THE PACK - and each
    // page is fitted on its own, so each is asked on its own.
    const cursor = scene as unknown as { selectedCommand: number; showCommands(): void };
    const kinds = ['POKé BALL', 'SUPER POTION', 'PARTS CRATE', 'MOORING ROPE', 'THUNDER STONE', 'TM09'];
    const pageRows = (from: number, to = renderedTexts.length) =>
      renderedTexts.slice(from, to).filter(({ text }) => kinds.some((name) => text.startsWith(name)));
    const firstPage = pageRows(before);
    const secondFrom = renderedTexts.length;
    cursor.selectedCommand = 6;
    cursor.showCommands();
    const secondPage = pageRows(secondFrom);
    expect(firstPage).toHaveLength(6);
    expect(secondPage).toHaveLength(0);
    expect(read(renderedTexts).slice(secondFrom).some(({ text }) => text.includes('KEEP THE PACK'))).toBe(true);
    const shown = [...firstPage, ...secondPage].map(({ text }) => text);
    expect(kinds.every((name) => shown.some((text) => text.startsWith(name)))).toBe(true);
    expect(shown.some((text) => text.startsWith('TM09 BULLET SEED'))).toBe(true);

    for (const rows of [firstPage, secondPage]) {
      // The panel's inner edge: its frame at 8 + 304, less the 10 its text keeps in.
      rows.forEach((row) => expect(row.x + row.width, row.text).toBeLessThanOrEqual(302));
      // The left column stops short of where the right column's cursor stands.
      const right = Math.max(...rows.map(({ x }) => x));
      rows
        .filter(({ x }) => x < right)
        .forEach((row) => expect(row.x + row.width, row.text).toBeLessThan(right - CURSOR_GUTTER));
      // Still says how many of each, in one form for the whole page.
      expect(rows.every(({ text }) => / ×\d/.test(text))).toBe(true);
      expect(rows.every(({ text }) => text.endsWith('sq')) || rows.every(({ text }) => !text.endsWith('sq'))).toBe(true);
    }
  });

  it('says there is no ball before asking for room, so nothing is put down for a throw that cannot happen', () => {
    const bag = new Bag({ potion: 18 });
    const { scene, dialog, press } = open(bag);

    press('BALL ×0');

    expect(dialog.shownMessages).toEqual(['There are no POKé BALLS in the pack!']);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    expect((scene as unknown as { mode: string }).mode).not.toBe('make-room');
    expect(bag.count('potion')).toBe(18);
  });

  it('never leaves the cursor on another kind after a drop, so the next press cannot put the money down', () => {
    // AI playtest of 22 Nov 2026: the last berry put down, the cursor slid onto
    // POKéDOLLARS at the foot of the list, and the next SPACE dropped them all.
    const bag = new Bag({ potion: 15, 'sitrus-berry': 1, money: 50, 'poke-ball': 1 });
    const { scene, press, renderedTexts } = open(bag);
    const before = renderedTexts.length;
    press('BALL ×1');
    press('POKé BALL ×1');
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    press('SITRUS BERRY', before);

    expect(bag.count('sitrus-berry')).toBe(0);
    expect((scene as unknown as { mode: string }).mode).toBe('make-room');
    // On KEEP THE PACK, the last row: POTION and POKéDOLLARS are left.
    expect((scene as unknown as { selectedCommand: number }).selectedCommand).toBe(2);
    expect(bag.count('money')).toBe(50);
  });

  it('throws the held ball the moment a drop has bought the room', () => {
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0.01);
    try {
      const bag = fullPack();
      const { scene, press, renderedTexts } = open(bag);

      const before = renderedTexts.length;
      press('BALL ×1');
      press('POKé BALL ×1');
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
      // A 2x2 Bulbasaur needs four squares together, and the ball thrown is
      // one of them - so three Potions buy the room, and one press puts the
      // three of them down.
      expect(read(renderedTexts).map(({ text }) => text)).toContain('Put down 3 POTIONS - the ball follows.');
      press('POTION ×', before);

      expect(bag.count('potion')).toBe(14);
      // Seen to go: the three of them on the field, and then the ball.
      const pictures = (scene as unknown as { add: { image: { mock: { calls: unknown[][] } } } }).add.image.mock.calls.map((call) => call[2]);
      expect(pictures.slice(-4)).toEqual([...Array.from({ length: 3 }, () => iconTextureKey(itemIconName('potion'))), iconTextureKey(itemIconName('poke-ball'))]);
      // The ball held over the refusal is the ball thrown, and only then.
      expect(bag.count('poke-ball')).toBe(0);
      expect((scene as unknown as { state: { outcome: string } }).state.outcome).toBe('caught');
    } finally {
      roll.mockRestore();
    }
  });

  it('tells the raid what was put down, so the result screen does not call it spent', () => {
    const bag = fullPack();
    const runSession = startedRunSession();
    const harness = createBattleSceneHarness({ bag, runSession });
    const { scene, renderedTexts } = harness;
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    const press = (match: string, from = 0): void => {
      const row = renderedTexts.slice(from).filter(({ text }) => text.includes(match)).at(-1);
      if (!row) {
        throw new Error(`No command row matching ${match}`);
      }
      row.handlers.pointerdown();
    };

    const before = renderedTexts.length;
    press('BALL ×1');
    press('POKé BALL ×1');
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    press('POTION ×', before);

    expect(runSession.manager.snapshot().droppedItems).toEqual([{ itemId: 'potion', quantity: 3 }]);
  });

  it('keeps the pack, spends nothing, and hands the fight back whole', () => {
    const bag = fullPack();
    const { scene, press, renderedTexts } = open(bag);

    const before = renderedTexts.length;
    press('BALL ×1');
    press('POKé BALL ×1');
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    press('KEEP THE PACK', before);

    expect(bag.count('potion')).toBe(17);
    expect(bag.count('poke-ball')).toBe(1);
    // Every command is back: fighting on is a way forward, and fleeing is only
    // one of five. The cursor is on BALL, where the player left it: on FIGHT,
    // a SPACE more than the panel needed attacked the Pokémon being caught.
    expect((scene as unknown as { mode: string }).mode).toBe('main');
    expect(read(renderedTexts).slice(-6).map(({ text }) => text)).toEqual([
      '  FIGHT',
      '\u25b6 BALL ×1',
      '  POKéMON',
      '  ITEM ×17',
      expect.stringContaining('RUN'),
      '  HEAL',
    ]);
  });

  it('Escape is the same answer as the row, so the panel is never a trap', () => {
    const bag = fullPack();
    const { scene, press } = open(bag);

    press('BALL ×1');
    press('POKé BALL ×1');
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    (scene as unknown as { goBack(): void }).goBack();

    expect((scene as unknown as { mode: string }).mode).toBe('main');
    expect(bag.count('potion')).toBe(17);
  });

  it('throws the ball that was chosen, not the one that ends up in its place', () => {
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      // A Great Ball was chosen; putting down the last Poke Ball renumbers the
      // list, and the throw must still be the Great Ball.
      const bag = new Bag({ potion: 15, 'poke-ball': 1, 'great-ball': 2 });
      const { scene, press, renderedTexts } = open(bag);
      const before = renderedTexts.length;

      press('BALL ×3');
      press('GREAT BALL ×', before);
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
      const panelFrom = renderedTexts.length;
      press('POKé BALL ×1', before);
      // The Great Ball thrown frees a square too, so two Potions finish the room, in one press.
      press('POTION ×', panelFrom);

      expect(bag.count('potion')).toBe(13);
      expect(bag.count('poke-ball')).toBe(0);
      expect(bag.count('great-ball')).toBe(1);
    } finally {
      roll.mockRestore();
    }
  });

  it('says so plainly when there is nothing in the pack to put down', () => {
    // Every square is a Pokemon already being carried home, so there is nothing
    // here the player could trade - which is a fact, not an instruction.
    const bag = new Bag({ 'poke-ball': 1 });
    bag.setCargo(
      [0, 1, 2, 3].map((index) => pokemonCargo(`carried-${index}`, new Pokemon(PIDGEY, 4))),
    );
    const { scene, dialog, press } = open(bag);

    press('BALL ×1');
    press('POKé BALL ×1');

    expect(dialog.shownMessages[0]).toContain('Nothing in the pack can be put down.');
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    expect((scene as unknown as { mode: string }).mode).toBe('main');
    expect(bag.count('poke-ball')).toBe(1);
  });

  it('says up front when nothing put down could make room, and offers nothing to put down', () => {
    // Veteran playtest (20 Nov 2026): a 12-square Satchel carrying a 6-square
    // Ivysaur, and a 9-square Alakazam. The panel took a Super Potion, an
    // Antidote, a Cheri Berry and a ball one at a time without ever reaching 9.
    const bag = new Bag({ potion: 2, 'poke-ball': 2 }, { width: 4, height: 3 });
    bag.setCargo([pokemonCargo('ivysaur-1', new Pokemon(getSpeciesById('ivysaur')!, 28))]);
    const harness = createBattleSceneHarness({ bag, wild: new Pokemon(getSpeciesById('alakazam')!, 22) });
    (harness.scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    harness.renderedTexts.filter(({ text }) => text.includes('BALL ×2')).at(-1)!.handlers.pointerdown();
    harness.renderedTexts.filter(({ text }) => text.includes('POKé BALL ×2')).at(-1)!.handlers.pointerdown();

    expect(harness.dialog.shownMessages[0]).toContain('Even with everything else put down, this pack cannot hold it.');
    (harness.scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    expect((harness.scene as unknown as { mode: string }).mode).toBe('main');
    expect(bag.count('potion')).toBe(2);
    expect(bag.count('poke-ball')).toBe(2);
  });
});

/**
 * Just enough of Phaser's tween manager and scene clock to watch a sprite over
 * time: a tween takes its start values when it first runs, which is what let
 * one started for a Pokemon that fainted go on writing to the next one.
 */
function createFakeClock() {
  type Value = number | { readonly from: number; readonly to: number };
  interface FakeTween {
    readonly target: Record<string, number>;
    readonly props: readonly (readonly [string, Value])[];
    readonly duration: number;
    readonly yoyo: boolean;
    readonly repeat: number;
    readonly onComplete?: () => void;
    readonly onUpdate?: (tween: { getValue(): number }) => void;
    readonly counter?: { from: number; to: number; value: number };
    start?: Record<string, number>;
    elapsed: number;
    live: boolean;
    /** Stopped where it is, and never heard from again. */
    remove(): void;
  }
  let tweens: FakeTween[] = [];
  let timers: { at: number; callback: () => void }[] = [];
  let now = 0;
  const reserved = new Set(['targets', 'duration', 'yoyo', 'repeat', 'ease', 'delay', 'onComplete', 'onUpdate']);
  const add = (config: Record<string, unknown>): FakeTween => {
    const tween: FakeTween = {
      target: config.targets as Record<string, number>,
      props: Object.entries(config).filter(([key]) => !reserved.has(key)) as [string, Value][],
      duration: (config.duration as number) ?? 0,
      yoyo: Boolean(config.yoyo),
      repeat: (config.repeat as number) ?? 0,
      onComplete: config.onComplete as (() => void) | undefined,
      elapsed: 0,
      live: true,
      remove: () => {
        tween.live = false;
      },
    };
    tweens.push(tween);
    return tween;
  };
  const step = (ms: number): void => {
    now += ms;
    for (const tween of [...tweens]) {
      if (!tween.live) {
        continue;
      }
      if (tween.counter) {
        tween.elapsed += ms;
        const progress = Math.min(1, tween.elapsed / tween.duration);
        tween.counter.value = tween.counter.from + (tween.counter.to - tween.counter.from) * progress;
        tween.onUpdate?.({ getValue: () => tween.counter!.value });
        if (progress === 1) {
          tween.live = false;
          tween.onComplete?.();
        }
        continue;
      }
      tween.start ??= Object.fromEntries(
        tween.props.map(([key, value]) => [key, typeof value === 'number' ? tween.target[key] : value.from]),
      );
      tween.elapsed += ms;
      const leg = tween.duration;
      const cycle = tween.yoyo ? leg * 2 : leg;
      const total = cycle * (tween.repeat + 1);
      const at = Math.min(tween.elapsed, total);
      const within = at === total ? cycle : at % cycle;
      const progress = within <= leg ? within / leg : 1 - (within - leg) / leg;
      for (const [key, value] of tween.props) {
        const to = typeof value === 'number' ? value : value.to;
        tween.target[key] = tween.start[key] + (to - tween.start[key]) * progress;
      }
      if (at === total) {
        tween.live = false;
        tween.onComplete?.();
      }
    }
    for (const timer of timers.filter(({ at }) => at <= now)) {
      timers = timers.filter((other) => other !== timer);
      timer.callback();
    }
    tweens = tweens.filter(({ live }) => live);
  };
  return {
    tweens: {
      add: vi.fn(add),
      addCounter: vi.fn((config: Pick<FakeTween, 'duration' | 'onUpdate' | 'onComplete'> & { from: number; to: number }) => {
        const tween: FakeTween = {
          target: {},
          props: [],
          duration: config.duration,
          yoyo: false,
          repeat: 0,
          onUpdate: config.onUpdate,
          onComplete: config.onComplete,
          counter: { from: config.from, to: config.to, value: config.from },
          elapsed: 0,
          live: true,
          remove: () => {
            tween.live = false;
          },
        };
        tweens.push(tween);
        return tween;
      }),
      killTweensOf: vi.fn((target: unknown) => {
        for (const tween of tweens) {
          if (tween.target === target) {
            tween.live = false;
          }
        }
      }),
    },
    time: {
      get now(): number {
        return now;
      },
      delayedCall: vi.fn((delayMs: number, callback: () => void) => {
        timers.push({ at: now + delayMs, callback });
      }),
    },
    /** Lets the given milliseconds pass, a frame at a time. */
    advance: (ms: number): void => {
      for (let spent = 0; spent < ms; spent += 16) {
        step(16);
      }
    },
  };
}

/** A sprite with real numbers on it, standing on its slot's spot. */
const standingSprite = (side: 'player' | 'enemy') => {
  const spot = combatantSpot(side, 0, 1);
  const sprite = {
    x: spot.x,
    y: spot.y,
    alpha: 1,
    scaleX: 1,
    scaleY: 1,
    tinted: false,
    texture: '',
    setTexture: (key: string) => ((sprite.texture = key), sprite),
    setPosition: (x: number, y: number) => ((sprite.x = x), (sprite.y = y), sprite),
    setAlpha: (alpha: number) => ((sprite.alpha = alpha), sprite),
    setScale: (scale: number) => ((sprite.scaleX = scale), (sprite.scaleY = scale), sprite),
    setTintFill: () => ((sprite.tinted = true), sprite),
    clearTint: () => ((sprite.tinted = false), sprite),
  };
  return sprite;
};

/**
 * A trainer's Pokemon are all drawn on the one sprite their slot keeps, and a
 * player who reads the knockout lines as fast as they come puts each new one on
 * it while the last one's faint is still playing. Olly met it as a
 * trainer whose third Pokemon never showed up and was fought anyway.
 */
describe('a trainer sending out Pokemon after a knockout', () => {
  const fightThree = () => {
    const party = [new Pokemon(PIDGEY, 3), new Pokemon(PIDGEY, 3), new Pokemon(BULBASAUR, 3)];
    for (const pokemon of party) {
      pokemon.takeDamage(pokemon.maxHp - 1);
    }
    const harness = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: party,
      party: new PokemonParty([new Pokemon(SQUIRTLE, 8)]),
    });
    const clock = createFakeClock();
    const sprites = new Map([
      ['player0', standingSprite('player')],
      ['enemy0', standingSprite('enemy')],
    ]);
    Object.assign(harness.scene as object, {
      tweens: clock.tweens,
      time: clock.time,
      sprites,
    });
    return { ...harness, party, clock, enemySprite: sprites.get('enemy0')! };
  };

  /**
   * One turn of TACKLE, every line read the instant it is up. The menu takes
   * no OK in its first half second, a click included, so that is waited out.
   */
  const knockOutAtOnce = (
    scene: BattleScene,
    renderedTexts: RenderedText[],
    dialog: { isCurrentMessageComplete: boolean },
    clock: { advance(ms: number): void },
  ): void => {
    clock.advance(RELEASE_ARMING_MS);
    read(renderedTexts).findLast(({ text }) => text.includes('FIGHT'))!.handlers.pointerdown();
    read(renderedTexts).filter(({ text }) => text.includes('TACKLE')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40; step += 1) {
      if ((scene as unknown as { mode: string }).mode === 'main') {
        return;
      }
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    throw new Error('The turn never handed the commands back.');
  };

  it('stands every Pokemon after the first on its spot, whole, however fast the lines are read', () => {
    const { scene, renderedTexts, dialog, party, clock, enemySprite } = fightThree();
    const spot = combatantSpot('enemy', 0, 1);
    vi.spyOn(Math, 'random').mockReturnValue(0);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    for (const next of party.slice(1)) {
      knockOutAtOnce(scene, renderedTexts, dialog, clock);
      expect(dialog.shownMessages).toContain(`RAIDER MAYA sent out ${next.base.name.toUpperCase()}!`);
      // Long enough for anything started by the knockout to have finished.
      clock.advance(1500);

      expect(enemySprite.texture).toBe(`pokemon-front-${next.base.dexId}`);
      expect({ x: enemySprite.x, y: enemySprite.y, alpha: enemySprite.alpha, tinted: enemySprite.tinted }).toEqual({
        x: spot.x,
        y: seatedSpriteY(spot, 'enemy', next.base.dexId),
        alpha: 1,
        tinted: false,
      });
    }
  });

  it('never lands the blow that knocked one Pokemon out on the plate of the one that replaced it', () => {
    const { scene, renderedTexts, dialog, party, clock } = fightThree();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    knockOutAtOnce(scene, renderedTexts, dialog, clock);
    clock.advance(1500);

    const { displayedHp } = scene as unknown as { displayedHp: Map<string, number> };
    expect(displayedHp.get('enemy0')).toBe(party[1].currentHp);
  });
});

/**
 * A ball arcs to the foe and only then draws it in, so a player who reads
 * "Threw a POKé BALL!" and "Oh no! The POKéMON broke free!" before the ball has
 * landed meets the break-out first. The landing used to shrink the foe into a
 * ball that was already gone, and it was fought at nothing for the rest of the
 * fight.
 */
describe('a wild Pokemon breaking free of a ball', () => {
  it('stands whole on its spot however fast the throw is read', () => {
    const caterpie = new Pokemon(getSpeciesById('caterpie')!, 2);
    const harness = createBattleSceneHarness({ party: new PokemonParty([new Pokemon(SQUIRTLE, 8)]), wild: caterpie });
    const clock = createFakeClock();
    const enemySprite = standingSprite('enemy');
    const sprites = new Map([
      ['player0', standingSprite('player')],
      ['enemy0', enemySprite],
    ]);
    Object.assign(harness.scene as object, { tweens: clock.tweens, time: clock.time, sprites });
    const { scene, dialog } = harness;
    const spot = combatantSpot('enemy', 0, 1);
    enemySprite.setScale(spot.scale);
    // Every shake fails: the ball breaks open at once, and Caterpie's Tackle misses.
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();

    (scene as unknown as { throwBall(index: number): void }).throwBall(0);
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    }
    expect(dialog.shownMessages.some((line) => line.includes('broke free'))).toBe(true);
    clock.advance(1500);

    expect({ x: enemySprite.x, y: enemySprite.y, alpha: enemySprite.alpha, scale: enemySprite.scaleX }).toEqual({
      x: spot.x,
      y: seatedSpriteY(spot, 'enemy', caterpie.base.dexId),
      alpha: 1,
      scale: spot.scale,
    });
  });
});

/**
 * A ball that opens says how close it came, in FireRed's own four lines: a
 * ball that shook three times and still opened is "so close", never the same
 * flat line as one that burst at once.
 */
describe('a ball that opens', () => {
  const throwWithShakes = (shakes: number): readonly string[] => {
    const harness = createBattleSceneHarness({
      party: new PokemonParty([new Pokemon(SQUIRTLE, 8)]),
      wild: new Pokemon(getSpeciesById('pidgey')!, 4),
    });
    const { scene, dialog } = harness;
    // Each shake check passes on a roll of 0 and fails on 0.99; everything
    // after the ball (Pidgey's turn) rolls high, so nothing else is decided.
    let rolls = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => (rolls++ < shakes ? 0 : 0.99));
    try {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
      (scene as unknown as { throwBall(index: number): void }).throwBall(0);
      dialog.isCurrentMessageComplete = true;
      for (let step = 0; step < 40 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
        (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
      }
    } finally {
      vi.restoreAllMocks();
    }
    return dialog.shownMessages;
  };

  it.each([
    [0, 'Oh, no! The POKéMON broke free!'],
    [1, 'Oh, no! The POKéMON broke free!'],
    [2, 'Aargh! Almost had it!'],
    [3, 'Shoot! It was so close, too!'],
  ])('after %i shakes says "%s"', (shakes, line) => {
    const shown = throwWithShakes(shakes);

    expect(shown.filter((message) => /^[123]\.\.\.$/.test(message))).toHaveLength(shakes);
    expect(shown).toContain(line);
  });

  it('goes dark for the third shake and no other, and is lit again by the line after it', () => {
    const { scene } = createBattleSceneHarness({ party: new PokemonParty([new Pokemon(SQUIRTLE, 8)]) });
    const field = scene as unknown as {
      throwBallSprite(): void;
      presentCombatEvent(event: BattleEvent): void;
      lastWobble: { readonly dark: { readonly destroy: ReturnType<typeof vi.fn> } } | undefined;
    };
    field.throwBallSprite();
    for (const count of [1, 2]) {
      field.presentCombatEvent({ type: 'catch-shake', count });
      expect(field.lastWobble).toBeUndefined();
    }
    field.presentCombatEvent({ type: 'catch-shake', count: 3 });
    const dark = field.lastWobble?.dark;
    expect(dark?.destroy).not.toHaveBeenCalled();
    field.presentCombatEvent({ type: 'broke-free', name: 'PIDGEY' });
    expect(field.lastWobble).toBeUndefined();
    expect(dark?.destroy).toHaveBeenCalledOnce();
  });
});

/**
 * A Pokemon blinks white when a blow takes HP off it, and only then. Growl and
 * Tail Whip used to blink their target and shake the screen exactly as a
 * Tackle does, so a move that lowered a stat looked like a hit that did no
 * damage.
 */
describe('the blink a blow lands with', () => {
  const fight = (playerMove: MoveBase, wildMove: MoveBase, startingSpeed = 0, wildLevel = 3, roll = 0.5) => {
    const pidgey = new Pokemon(PIDGEY, 8);
    pidgey.moves.splice(0, pidgey.moves.length, new Move(playerMove));
    const wild = new Pokemon(getSpeciesById('rattata')!, wildLevel);
    wild.moves.splice(0, wild.moves.length, new Move(wildMove));
    const harness = createBattleSceneHarness({ party: new PokemonParty([pidgey]), wild });
    const clock = createFakeClock();
    const blinked: string[] = [];
    const sprites = new Map(
      (['player', 'enemy'] as const).map((side) => {
        const sprite = standingSprite(side);
        const setTintFill = sprite.setTintFill;
        sprite.setTintFill = () => (blinked.push(side), setTintFill());
        return [`${side}0`, sprite];
      }),
    );
    const shake = vi.fn();
    Object.assign(harness.scene as object, { tweens: clock.tweens, time: clock.time, sprites });
    (harness.scene as unknown as { cameras: { main: { shake: unknown } } }).cameras.main.shake = shake;
    vi.spyOn(Math, 'random').mockReturnValue(roll);
    const { scene, renderedTexts, dialog } = harness;
    const battle = scene as unknown as { state: BattleState };
    battle.state = {
      ...battle.state,
      player: { ...battle.state.player, statStages: { ...battle.state.player.statStages, speed: startingSpeed } },
    };
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    // The menu takes no OK in its first half second, a click included.
    clock.advance(RELEASE_ARMING_MS);
    read(renderedTexts).findLast(({ text }) => text.includes('FIGHT'))!.handlers.pointerdown();
    read(renderedTexts)
      .filter(({ text }) => text.includes(playerMove.name.toUpperCase()))
      .at(-1)!
      .handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    const hold = vi.spyOn(HitStop.prototype, 'hold');
    for (let step = 0; step < 40 && (scene as unknown as { mode: string }).mode !== 'main'; step += 1) {
      (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
      clock.advance(400);
      // What the scene's own update does each frame: a held picture lets go in its time.
      (scene as unknown as { hitStop?: HitStop }).hitStop?.advance(400);
    }
    const held = hold.mock.calls.map(([ms]) => ms);
    hold.mockRestore();
    return { blinked, shake, held, dialog, scene, clock };
  };

  /**
   * SPACE pressed to read on through a turn's last line, landing on the menu
   * the line brought back, answered it with whatever was under the cursor -
   * BALL, after a throw - and the overnight playtest of 20 Nov 2026 threw two
   * balls it meant as reading. The menu waits out one double-tap first.
   */
  it('takes no key on the command menu until a read-on press could no longer be meant for the lines', () => {
    const { scene, clock } = fight(GROWL, TAIL_WHIP);
    const battle = scene as unknown as {
      mode: string;
      confirmKey: unknown;
      keyPresses: { justPressed(key: unknown): boolean };
      update(time: number, delta: number): void;
    };
    expect(battle.mode).toBe('main');
    // The harness has no keyboard, so each key is a token of its own.
    for (const key of ['confirmKey', 'backKey', 'leftKey', 'rightKey', 'upKey', 'downKey']) {
      Object.assign(battle, { [key]: { key } });
    }
    battle.keyPresses = { justPressed: (key) => key === battle.confirmKey };
    // The harness's box is a recorder; the frame's typing is not what is asked.
    Object.assign((scene as unknown as { dialog: object }).dialog, { update: () => undefined });

    battle.update(0, 16);
    expect(battle.mode).toBe('main');

    clock.advance(RELEASE_ARMING_MS);
    battle.update(0, 16);
    expect(battle.mode).toBe('moves');
  });

  it('does not blink or shake for a move that only lowers a stat', () => {
    const { blinked, shake, dialog } = fight(GROWL, TAIL_WHIP);
    expect(dialog.shownMessages).toContain("Wild RATTATA's ATTACK fell!");
    expect(dialog.shownMessages).toContain("Your PIDGEY's DEFENSE fell!");
    // The foe's move is named on the line before what it did, so a fall never
    // reads as the player's own move lowering their own stat (the overnight
    // playtest of 20 Nov 2026 asked).
    const fell = dialog.shownMessages.indexOf("Your PIDGEY's DEFENSE fell!");
    expect(dialog.shownMessages[fell - 1]).toBe('Wild RATTATA used TAIL WHIP!');
    expect(blinked).toEqual([]);
    expect(shake).not.toHaveBeenCalled();
  });

  it('says a stat moved by two stages sharply rose or harshly fell, as FireRed does', () => {
    const { dialog } = fight(GENERATED_MOVES.agility, GENERATED_MOVES.screech);
    expect(dialog.shownMessages).toContain("Your PIDGEY's SPEED sharply rose!");
    expect(dialog.shownMessages).toContain("Your PIDGEY's DEFENSE harshly fell!");
  });

  it("says a stat already at its cap won't go higher, as FireRed does, rather than saying nothing", () => {
    const { dialog } = fight(GENERATED_MOVES.agility, GENERATED_MOVES.screech, 6);
    const used = dialog.shownMessages.indexOf('Your PIDGEY used AGILITY!');
    expect(used).toBeGreaterThanOrEqual(0);
    expect(dialog.shownMessages[used + 1]).toBe("Your PIDGEY's SPEED won't go higher!");
  });

  it("says whose attack missed, as FireRed does, rather than an attack nobody threw", () => {
    // The fight holds every roll at a half, which a 50% move misses.
    const { dialog } = fight(GENERATED_MOVES['zap-cannon'], GENERATED_MOVES['dynamic-punch']);
    const used = dialog.shownMessages.indexOf('Your PIDGEY used ZAP CANNON!');
    expect(used).toBeGreaterThanOrEqual(0);
    expect(dialog.shownMessages[used + 1]).toBe("Your PIDGEY's attack missed!");
    expect(dialog.shownMessages).toContain("Wild RATTATA's attack missed!");
    expect(dialog.shownMessages).not.toContain('The attack missed!');
  });

  it("says there's no PP left for this move, as FireRed does, and spends no turn", () => {
    const pidgey = new Pokemon(PIDGEY, 8);
    const spent = new Move(TACKLE);
    spent.setPp(0);
    pidgey.moves.splice(0, pidgey.moves.length, spent, new Move(GROWL));
    const harness = createBattleSceneHarness({
      party: new PokemonParty([pidgey]),
      wild: new Pokemon(getSpeciesById('rattata')!, 3),
    });
    const { scene, renderedTexts, dialog } = harness;
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    read(renderedTexts).findLast(({ text }) => text.includes('FIGHT'))!.handlers.pointerdown();
    read(renderedTexts)
      .filter(({ text }) => text.includes('TACKLE'))
      .at(-1)!
      .handlers.pointerdown();

    expect(dialog.shownMessages).toContain("There's no PP left for this move!");
    expect(dialog.shownMessages.some((line) => line.startsWith('No PP left'))).toBe(false);
    expect(dialog.shownMessages.some((line) => line.includes('used'))).toBe(false);
  });

  it("says a Pokemon at full HP that tries to heal has its HP full, as FireRed does", () => {
    const { dialog } = fight(GENERATED_MOVES.recover, GROWL);
    expect(dialog.shownMessages).toContain("Your PIDGEY's HP is full!");
    expect(dialog.shownMessages.some((line) => line.includes('already at full HP'))).toBe(false);
  });

  it('still blinks the Pokemon a damaging move hits, and only that one', () => {
    const { blinked, shake } = fight(TACKLE, TAIL_WHIP);
    expect(blinked).toEqual(['enemy']);
    expect(shake).toHaveBeenCalledTimes(1);
  });

  it('holds the picture still for a big blow before it shakes, and shakes at once for a small one', () => {
    // A level 8 Tackle is over two fifths of a level 3's bar, and a scratch to a level 30's.
    const big = fight(TACKLE, TAIL_WHIP);
    expect(big.held).toEqual([BLOWS.big.holdMs]);
    expect(big.shake).toHaveBeenCalledWith(BLOWS.big.shake.ms, BLOWS.big.shake.strength);
    const small = fight(TACKLE, TAIL_WHIP, 0, 30);
    expect(small.held).toEqual([]);
    expect(small.shake).toHaveBeenCalledWith(60, 0.003);
  });

  it('keeps the hardest for a blow that earned it: the same scratch, as a critical', () => {
    const critical = fight(TACKLE, TAIL_WHIP, 0, 30, 0.01);
    expect(critical.dialog.shownMessages).toContain('A critical hit!');
    expect(critical.held).toEqual([BLOWS.hardest.holdMs]);
    expect(critical.shake).toHaveBeenCalledWith(BLOWS.hardest.shake.ms, BLOWS.hardest.shake.strength);
  });

  it("turns the field red for a big blow on the player's own Pokemon, and never for one they land", () => {
    const wentRed = (scene: BattleScene) => (scene as unknown as { hurtRedAtMs: number | undefined }).hurtRedAtMs !== undefined;
    expect(wentRed(fight(TAIL_WHIP, TACKLE, 0, 30).scene)).toBe(true);
    expect(wentRed(fight(TACKLE, TAIL_WHIP).scene)).toBe(false);
  });

  it('has no stop, no shake and no red for a player who asks for less motion', () => {
    vi.stubGlobal('window', { location: { search: '' }, matchMedia: (query: string) => ({ matches: query.includes('prefers-reduced-motion') }) });
    try {
      const landed = fight(TACKLE, TAIL_WHIP);
      expect(landed.blinked).toEqual(['enemy']);
      const taken = fight(TAIL_WHIP, TACKLE, 0, 30);
      for (const { held, shake } of [landed, taken]) {
        expect(held).toEqual([]);
        expect(shake).not.toHaveBeenCalled();
      }
      expect((taken.scene as unknown as { hurtRedAtMs: number | undefined }).hurtRedAtMs).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("a Pokemon's own cry", () => {
  const RATTATA = getSpeciesById('rattata')!;
  const onMessagesComplete = (scene: BattleScene): void =>
    (scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
  const mode = (scene: BattleScene): string => (scene as unknown as { mode: string }).mode;
  /** Every cry asked for, in order, as `[effect, dex number]`. */
  const criesHeard = (play: { mock: { calls: unknown[][] } }): [string, number | undefined][] =>
    play.mock.calls
      .filter(([name]) => name === 'cry' || name === 'faintCry')
      .map(([name, options]) => [name as string, (options as { species?: number } | undefined)?.species]);

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("cries the trainer's Pokemon as it faints and the next one as it is sent out", () => {
    const play = vi.spyOn(audioManager, 'play');
    const lead = new Pokemon(PIDGEY, 3);
    lead.takeDamage(lead.maxHp - 1);
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [lead, new Pokemon(RATTATA, 5)],
      party: new PokemonParty([new Pokemon(SQUIRTLE, 12)]),
    });

    vi.spyOn(Math, 'random').mockReturnValue(0);
    onMessagesComplete(scene);
    read(renderedTexts).find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    read(renderedTexts).filter(({ text }) => text.includes('TACKLE')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && mode(scene) !== 'main'; step += 1) {
      if (mode(scene) === 'about-to-use') {
        (scene as unknown as { confirm(): void }).confirm();
        continue;
      }
      onMessagesComplete(scene);
    }

    expect(dialog.shownMessages).toContain('RAIDER MAYA sent out RATTATA!');
    expect(criesHeard(play)).toEqual([
      ['faintCry', PIDGEY.dexId],
      ['cry', RATTATA.dexId],
    ]);
    // The newcomer comes out of a ball, so the pop is heard before its cry.
    const names = play.mock.calls.map(([name]) => name);
    expect(names.lastIndexOf('sendOut')).toBeLessThan(names.lastIndexOf('cry'));
  });

  it('cries your Pokemon as it faints, and the one you send in after it', () => {
    const play = vi.spyOn(audioManager, 'play');
    const pidgey = new Pokemon(PIDGEY, 5);
    pidgey.moves.splice(0, pidgey.moves.length, new Move(GROWL));
    pidgey.currentHp = 1;
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [new Pokemon(RATTATA, 15)],
      party: new PokemonParty([pidgey, new Pokemon(CHARMANDER, 30)]),
    });

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    onMessagesComplete(scene);
    renderedTexts.find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    renderedTexts.filter(({ text }) => text.includes('GROWL')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 40 && mode(scene) !== 'party'; step += 1) {
      onMessagesComplete(scene);
    }
    (scene as unknown as { switchPokemon(index: number): void }).switchPokemon(1);
    for (let step = 0; step < 40 && mode(scene) !== 'main'; step += 1) {
      onMessagesComplete(scene);
    }

    expect(criesHeard(play)).toEqual([
      ['faintCry', PIDGEY.dexId],
      ['cry', CHARMANDER.dexId],
    ]);
  });

  it("moves a catch's shake lines on by themselves, and only the line each timer was set for", () => {
    const wild = new Pokemon(PIDGEY, 3);
    wild.takeDamage(wild.maxHp - 1);
    const harness = createBattleSceneHarness({ wild });
    type Shaking = { onMessagesComplete(): void; throwBall(index: number): void; time: unknown; cameras: unknown };
    const scene = harness.scene as unknown as Shaking;
    scene.cameras = { main: { flash: vi.fn(), shake: vi.fn(), fadeOut: vi.fn(), once: vi.fn() } };
    const timers: { ms: number; run: () => void }[] = [];
    scene.time = { delayedCall: (ms: number, run: () => void) => timers.push({ ms, run }) };
    vi.spyOn(Math, 'random').mockReturnValue(0);
    scene.onMessagesComplete();
    scene.throwBall(0);
    harness.dialog.isCurrentMessageComplete = true;
    // Read on to the first shake.
    for (let step = 0; step < 10 && harness.dialog.visibleText !== '1...'; step += 1) {
      scene.onMessagesComplete();
    }
    expect(harness.dialog.visibleText).toBe('1...');
    const shake = timers.filter((timer) => timer.ms === CATCH_SHAKE_LINE_MS);
    expect(shake).toHaveLength(1);
    harness.dialog.advance.mockClear();
    shake[0].run();
    expect(harness.dialog.advance).toHaveBeenCalledTimes(1);
    // Pressed on before its timer ran: the timer leaves the next line alone.
    scene.onMessagesComplete();
    expect(harness.dialog.visibleText).toBe('2...');
    harness.dialog.advance.mockClear();
    shake[0].run();
    expect(harness.dialog.advance).not.toHaveBeenCalled();
  });

  it('moves the throw line on by itself once the ball has landed, and waits for a line still typing', () => {
    // The fresh-player playtest of 2 Dec 2026: "Threw a POKé BALL at PIDGEY!"
    // asked for a press before the shakes, so a catch was four presses.
    const wild = new Pokemon(PIDGEY, 3);
    wild.takeDamage(wild.maxHp - 1);
    const harness = createBattleSceneHarness({ wild });
    type Throwing = { onMessagesComplete(): void; throwBall(index: number): void; time: unknown; cameras: unknown };
    const scene = harness.scene as unknown as Throwing;
    scene.cameras = { main: { flash: vi.fn(), shake: vi.fn(), fadeOut: vi.fn(), once: vi.fn() } };
    const timers: { ms: number; run: () => void }[] = [];
    scene.time = { delayedCall: (ms: number, run: () => void) => timers.push({ ms, run }) };
    vi.spyOn(Math, 'random').mockReturnValue(0);
    scene.onMessagesComplete();
    scene.throwBall(0);
    harness.dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 10 && !harness.dialog.visibleText.startsWith('Threw'); step += 1) {
      scene.onMessagesComplete();
    }
    expect(harness.dialog.visibleText).toMatch(/^Threw a POKé BALL at PIDGEY!/);
    const thrown = timers.filter((timer) => timer.ms === BALL_THROWN_LINE_MS);
    expect(thrown).toHaveLength(1);
    // Still typing when the timer runs: it looks again shortly, and reads on once whole.
    harness.dialog.isCurrentMessageComplete = false;
    harness.dialog.advance.mockClear();
    thrown[0].run();
    expect(harness.dialog.advance).not.toHaveBeenCalled();
    harness.dialog.isCurrentMessageComplete = true;
    timers.at(-1)!.run();
    expect(harness.dialog.advance).toHaveBeenCalledTimes(1);
  });

  // Usability re-test, 15 Dec 2026: nothing said a catch takes room in the
  // pack until it was full, so the world shows it going in (`ui/packJar.ts`).
  it('hands the world the catch it put into the pack, with how full the pack was before it', () => {
    const wild = new Pokemon(PIDGEY, 3);
    wild.takeDamage(wild.maxHp - 1);
    const harness = createBattleSceneHarness({ wild, runSession: startedRunSession() });
    type Catching = {
      onMessagesComplete(): void;
      throwBall(index: number): void;
      cameras: unknown;
      packedCatch: unknown;
      bag: Bag;
      raidCarriageNow(): { packedCatch: unknown };
    };
    const scene = harness.scene as unknown as Catching;
    scene.cameras = { main: { flash: vi.fn(), shake: vi.fn(), fadeOut: vi.fn(), once: vi.fn() } };
    const before = scene.bag.layout();
    expect(scene.raidCarriageNow().packedCatch).toBeNull();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    scene.onMessagesComplete();
    scene.throwBall(0);
    harness.dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 20 && scene.packedCatch === null; step += 1) {
      scene.onMessagesComplete();
    }
    // The ball thrown is gone from the pack before the catch is in it, so "before" is the pack the throw left.
    const packed = scene.raidCarriageNow().packedCatch as { speciesId: string; name: string; fillBefore: number };
    expect([packed.speciesId, packed.name]).toEqual(['pidgey', 'PIDGEY']);
    expect(packed.fillBefore).toBeCloseTo((before.cellsUsed - 1) / before.cellsTotal, 5);
    expect(scene.bag.layout().cellsUsed).toBe(before.cellsUsed - 1 + 4);
  });

  describe('a nickname for the catch', () => {
    type Catching = {
      mode: string;
      selectedCommand: number;
      onMessagesComplete(): void;
      throwBall(index: number): void;
      confirm(): void;
      goBack(): void;
      party: PokemonParty;
    };

    /** A Pidgey on its last point of HP, caught by the first ball, every line read. */
    const caughtPidgey = () => {
      naming.opened.length = 0;
      const wild = new Pokemon(PIDGEY, 3);
      wild.takeDamage(wild.maxHp - 1);
      const fadeOut = vi.fn();
      const harness = createBattleSceneHarness({ wild });
      const scene = harness.scene as unknown as Catching & { cameras: unknown };
      scene.cameras = { main: { flash: vi.fn(), shake: vi.fn(), fadeOut, once: vi.fn() } };
      vi.spyOn(Math, 'random').mockReturnValue(0);
      scene.onMessagesComplete();
      scene.throwBall(0);
      harness.dialog.isCurrentMessageComplete = true;
      for (let step = 0; step < 20 && scene.mode !== 'nickname'; step += 1) {
        scene.onMessagesComplete();
      }
      return { ...harness, scene, wild, fadeOut };
    };

    it("asks FireRed's question once the catch is read, with the cursor on NO", () => {
      const { scene, renderedTexts, dialog, fadeOut } = caughtPidgey();

      expect(dialog.shownMessages).toContain('Gotcha! PIDGEY was caught!');
      expect(scene.mode).toBe('nickname');
      const panel = read(renderedTexts).map(({ text }) => text);
      expect(panel).toContain('Give a nickname to the');
      expect(panel).toContain('captured PIDGEY?');
      expect(panel).toContain('  YES');
      expect(panel).toContain('▶ NO');
      // Nothing moves on until it is answered.
      scene.onMessagesComplete();
      expect(scene.mode).toBe('nickname');
      expect(fadeOut).not.toHaveBeenCalled();
    });

    it('NO leaves the catch its species name and ends the fight', () => {
      const { scene, wild, fadeOut } = caughtPidgey();

      scene.confirm();

      expect(naming.opened).toEqual([]);
      expect(wild.nickname).toBeNull();
      expect(wild.name).toBe('Pidgey');
      expect(fadeOut).toHaveBeenCalledTimes(1);
    });

    it('B is NO, as it is on any YES/NO box', () => {
      const { scene, fadeOut } = caughtPidgey();

      scene.goBack();

      expect(naming.opened).toEqual([]);
      expect(fadeOut).toHaveBeenCalledTimes(1);
    });

    it('YES names the very Pokemon that joined the party, and the fight ends once it is named', () => {
      const { scene, wild, fadeOut } = caughtPidgey();

      // Nobody came over to your side, as in a fight of two a side: it is named on the page.
      Object.assign(scene, { joinsYou: undefined });
      scene.selectedCommand = 0;
      scene.confirm();

      expect(scene.mode).toBe('naming');
      expect(naming.opened).toHaveLength(1);
      expect(naming.opened[0].pokemon).toBe(wild);
      // The fight waits on the screen: no key a Phaser scene still hears moves it.
      scene.onMessagesComplete();
      expect(fadeOut).not.toHaveBeenCalled();

      naming.opened[0].answer('  Sparky  ');

      expect(wild.name).toBe('Sparky');
      expect(scene.party.pokemon).toContain(wild);
      expect(scene.party.pokemon.find((member) => member === wild)?.name).toBe('Sparky');
      expect(fadeOut).toHaveBeenCalledTimes(1);
    });

    /** The same, with the one caught standing beside the player's own (`feel/hearsItsName.ts`). */
    const namedWhereItStands = () => {
      const caught = caughtPidgey();
      const friend = { listens: vi.fn(), hears: vi.fn(), lovesIt: vi.fn(), update: vi.fn() };
      const stage = { width: 320, height: 240, zoom: 1 };
      const said = { setScale: vi.fn(), destroy: vi.fn() };
      const { add } = caught.scene as unknown as { add: object };
      Object.assign(caught.scene, { joinsYou: friend, scale: stage, add: { ...add, text: () => said, graphics: graphicsStub } });
      caught.scene.selectedCommand = 0;
      caught.scene.confirm();
      return { ...caught, friend };
    };

    it('is named where it stands: it turns round, hears every letter, and has jumped for its name before the picture goes dark', () => {
      const { scene, wild, fadeOut, friend } = namedWhereItStands();
      // What the map says went into the pack, once it is back.
      Object.assign(scene, { packedCatch: { speciesId: 'pidgey', name: 'PIDGEY', fillBefore: 0 } });

      expect(friend.listens).toHaveBeenCalledWith('pokemon-front-16', expect.any(Number));
      naming.opened[0].inTheBox?.heard(true);
      naming.opened[0].inTheBox?.heard(false);
      expect(friend.hears.mock.calls).toEqual([[true], [false]]);

      naming.opened[0].answer('Biscuit');

      expect(wild.name).toBe('Biscuit');
      expect((scene as unknown as { packedCatch: { name: string } }).packedCatch.name).toBe('BISCUIT');
      expect(friend.lovesIt).toHaveBeenCalledTimes(1);
      expect(fadeOut).not.toHaveBeenCalled();
      expect((scene as unknown as { lovingIt: number }).lovingIt).toBeLessThanOrEqual(400);
    });

    it('has nothing to jump for with its name left blank, and the picture goes dark at once', () => {
      const { fadeOut, friend } = namedWhereItStands();

      naming.opened[0].answer(' ');

      expect(friend.lovesIt).not.toHaveBeenCalled();
      expect(fadeOut).toHaveBeenCalledTimes(1);
    });

    it('a name left blank keeps the species name', () => {
      const { scene, wild, fadeOut } = caughtPidgey();

      scene.selectedCommand = 0;
      scene.confirm();
      naming.opened[0].answer('   ');

      expect(wild.nickname).toBeNull();
      expect(wild.name).toBe('Pidgey');
      expect(fadeOut).toHaveBeenCalledTimes(1);
    });
  });

  it('cries the Pokemon you caught, once the catch has held', () => {
    const play = vi.spyOn(audioManager, 'play');
    const wild = new Pokemon(PIDGEY, 3);
    wild.takeDamage(wild.maxHp - 1);
    const { scene, dialog } = createBattleSceneHarness({ wild });

    vi.spyOn(Math, 'random').mockReturnValue(0);
    onMessagesComplete(scene);
    (scene as unknown as { throwBall(index: number): void }).throwBall(0);
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 20 && !dialog.shownMessages.some((line) => line.startsWith('Gotcha!')); step += 1) {
      onMessagesComplete(scene);
    }

    expect(dialog.shownMessages).toContain('Gotcha! PIDGEY was caught!');
    expect(criesHeard(play)).toEqual([['cry', PIDGEY.dexId]]);
    const names = play.mock.calls.map(([name]) => name);
    expect(names.indexOf('catchSuccess')).toBeLessThan(names.indexOf('cry'));
  });
});

describe('an evolution B can stop, as FireRed lets you', () => {
  type Driven = {
    mode: string;
    onMessagesComplete(): void;
    confirm(): void;
    goBack(): void;
    state: BattleState;
    time: { delayedCall: (ms: number, callback: () => void) => void };
  };

  /**
   * A Charmander one knockout short of 16 against a trainer with two Pidgey on
   * their last point of HP, so the fight is still going after the first level.
   * The evolution's own wait is held back for the test to run out (or not);
   * every other delay - a lunge's blow - lands at once.
   */
  const evolvingBattle = () => {
    const first = new Pokemon(PIDGEY, 3);
    const second = new Pokemon(PIDGEY, 3);
    first.takeDamage(first.maxHp - 1);
    second.takeDamage(second.maxHp - 1);
    const charmander = new Pokemon(CHARMANDER, 15);
    charmander.experience =
      experienceForLevel(16, CHARMANDER.growthRate) -
      experienceAwardForDefeat(first, { trainer: true });
    const harness = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [first, second],
      party: new PokemonParty([charmander]),
    });
    const scene = harness.scene as unknown as Driven;
    const evolutionTimers: (() => void)[] = [];
    scene.time = {
      delayedCall: (ms: number, callback: () => void) => {
        if (ms >= 3000) {
          evolutionTimers.push(callback);
          return;
        }
        callback();
      },
    };
    return { ...harness, driven: scene, charmander, second, evolutionTimers };
  };

  const scratch = (renderedTexts: RenderedText[]): void => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    read(renderedTexts).filter(({ text }) => text.includes('FIGHT')).at(-1)?.handlers.pointerdown();
    const move = read(renderedTexts).filter(({ text }) => text.includes('SCRATCH')).at(-1);
    if (!move) {
      throw new Error('The move menu did not offer Scratch.');
    }
    move.handlers.pointerdown();
  };

  /** Reads lines as pressing through them does, until `until` is the panel's mode. */
  const readUntil = (
    scene: Driven,
    dialog: { isCurrentMessageComplete: boolean },
    until: string,
  ): void => {
    dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 60; step += 1) {
      if (scene.mode === until) {
        return;
      }
      if (scene.mode === 'about-to-use') {
        scene.confirm();
        continue;
      }
      scene.onMessagesComplete();
    }
    throw new Error(`The battle never reached ${until}.`);
  };

  afterEach(() => vi.restoreAllMocks());

  it('comes out into the middle to evolve, stands there while its line does, and goes home when that is read', () => {
    const { driven, renderedTexts, dialog, evolutionTimers } = evolvingBattle();
    const stage = () => (driven as unknown as { evolves?: { isDone: boolean; leaves(): void } }).evolves;
    driven.onMessagesComplete();
    scratch(renderedTexts);
    expect(stage()).toBeUndefined();
    readUntil(driven, dialog, 'evolving');
    expect(stage()?.isDone).toBe(false);

    evolutionTimers.at(-1)?.();
    expect(dialog.visibleText).toBe('Congratulations! Your CHARMANDER evolved into CHARMELEON!');
    expect(stage()?.isDone).toBe(true);
    const leaves = vi.spyOn(stage()!, 'leaves');
    driven.onMessagesComplete();
    expect(leaves).toHaveBeenCalledTimes(1);
  });

  it('says it is evolving after the level, and B stops it with FireRed\'s own words', () => {
    const { driven, renderedTexts, dialog, charmander, evolutionTimers } = evolvingBattle();
    driven.onMessagesComplete();
    scratch(renderedTexts);
    const clock = driven.time as unknown as { now: number };
    clock.now = 1000;
    readUntil(driven, dialog, 'evolving');

    expect(charmander.level).toBe(16);
    expect(dialog.visibleText).toBe('What? CHARMANDER is evolving!');
    const grew = dialog.shownMessages.indexOf('CHARMANDER grew to Lv 16!');
    expect(grew).toBeGreaterThanOrEqual(0);
    expect(dialog.shownMessages.indexOf('What? CHARMANDER is evolving!')).toBeGreaterThan(grew);
    // Nothing but B moves it on: a press of the key that reads lines is ignored.
    driven.confirm();
    expect(driven.mode).toBe('evolving');
    // B reads lines on too, so the second half of a double press that read the
    // level up on is not taken as stopping it: it takes no B at first.
    clock.now = 1000 + RELEASE_ARMING_MS - 1;
    driven.goBack();
    expect(driven.mode).toBe('evolving');
    clock.now += 1;

    driven.goBack();

    expect(dialog.visibleText).toBe('Huh? CHARMANDER stopped evolving!');
    expect(charmander.base).toBe(CHARMANDER);
    // The wait running out afterwards is a stale run, not a second chance.
    evolutionTimers.forEach((fire) => fire());
    expect(charmander.base).toBe(CHARMANDER);
    expect(dialog.shownMessages.some((line) => line.startsWith('Congratulations!'))).toBe(false);
    readUntil(driven, dialog, 'main');
    expect(driven.state.player.pokemon.base).toBe(CHARMANDER);
  });

  // On a phone its corner says BACK: STOP EVOLVING, which looks like a button
  // (the new-phone testers' finding on `[OK] LOOK DOWN`, 22 Dec 2026).
  it('stops for a tap on the words that say so, and for a tap nowhere else', () => {
    const { driven, renderedTexts, dialog, charmander } = evolvingBattle();
    driven.onMessagesComplete();
    scratch(renderedTexts);
    const clock = driven.time as unknown as { now: number };
    clock.now = 1000;
    readUntil(driven, dialog, 'evolving');
    clock.now += RELEASE_ARMING_MS;
    Object.assign(dialog, { promptHolds: (x: number) => x > 100 });
    const screen = driven as unknown as { screenClicked(over: readonly unknown[], at: { x: number; y: number }): void };

    screen.screenClicked([], { x: 20, y: 5 });
    expect(driven.mode).toBe('evolving');

    screen.screenClicked([], { x: 180, y: 5 });
    expect(dialog.visibleText).toBe('Huh? CHARMANDER stopped evolving!');
    expect(charmander.base).toBe(CHARMANDER);
  });

  it('tries again at its next level, and evolves when it is left alone', () => {
    const { driven, renderedTexts, dialog, charmander, second, evolutionTimers } = evolvingBattle();
    driven.onMessagesComplete();
    scratch(renderedTexts);
    readUntil(driven, dialog, 'evolving');
    driven.goBack();
    readUntil(driven, dialog, 'main');

    // One knockout short of 17 now, with the second Pidgey in front of it.
    charmander.experience =
      experienceForLevel(17, CHARMANDER.growthRate) -
      experienceAwardForDefeat(second, { trainer: true });
    scratch(renderedTexts);
    readUntil(driven, dialog, 'evolving');

    expect(charmander.level).toBe(17);
    expect(dialog.visibleText).toBe('What? CHARMANDER is evolving!');
    evolutionTimers.at(-1)!();

    expect(dialog.visibleText).toBe('Congratulations! Your CHARMANDER evolved into CHARMELEON!');
    expect(charmander.base.id).toBe('charmeleon');
    // The fight's own snapshot reads the species live, and its HP took the
    // raised maximum's gain.
    expect(driven.state.player.pokemon.base.id).toBe('charmeleon');
    expect(driven.state.player.currentHp).toBe(charmander.currentHp);
  });

  it("cries as FireRed's evolution scene does: the old species, then the new one, or the old one again on B", () => {
    const play = vi.spyOn(audioManager, 'play');
    const cries = (): [unknown, number | undefined][] =>
      play.mock.calls
        .filter(([name]) => name === 'cry')
        .map(([name, options]) => [name, options?.species]);
    const { driven, renderedTexts, dialog, charmander, second, evolutionTimers } = evolvingBattle();
    driven.onMessagesComplete();
    scratch(renderedTexts);
    play.mockClear();
    readUntil(driven, dialog, 'evolving');
    expect(cries().at(-1)).toEqual(['cry', CHARMANDER.dexId]);

    play.mockClear();
    driven.goBack();
    expect(cries()).toEqual([['cry', CHARMANDER.dexId]]);
    readUntil(driven, dialog, 'main');

    charmander.experience =
      experienceForLevel(17, CHARMANDER.growthRate) -
      experienceAwardForDefeat(second, { trainer: true });
    scratch(renderedTexts);
    play.mockClear();
    readUntil(driven, dialog, 'evolving');
    expect(cries().at(-1)).toEqual(['cry', CHARMANDER.dexId]);

    play.mockClear();
    evolutionTimers.at(-1)!();
    expect(dialog.visibleText).toBe('Congratulations! Your CHARMANDER evolved into CHARMELEON!');
    expect(cries()).toEqual([['cry', getSpeciesById('charmeleon')!.dexId]]);
  });

  /**
   * AI playtest of 22 Nov 2026: straight after 'Congratulations! Your
   * CHARMANDER evolved into CHARMELEON!' came 'Foe HORSEA used SMOKESCREEN!' and
   * 'Your CHARMANDER's accuracy fell!' - the rest of the turn was written
   * before it evolved.
   */
  it('reads the rest of the turn under the new name', () => {
    const { driven, renderedTexts, dialog, evolutionTimers } = evolvingBattle();
    driven.onMessagesComplete();
    scratch(renderedTexts);
    readUntil(driven, dialog, 'evolving');
    const queued = driven as unknown as { pendingCombatMessages: { event?: unknown; message: string }[] };
    queued.pendingCombatMessages.push(
      { event: { type: 'stat-stage-changed', user: 'player', name: 'Charmander', stat: 'accuracy', stages: -1 }, message: 'stale' },
      { event: { type: 'stat-stage-changed', user: 'enemy', name: 'Charmander', stat: 'accuracy', stages: -1 }, message: 'kept' },
    );

    evolutionTimers.at(-1)!();

    const lines = queued.pendingCombatMessages.map((pending) => pending.message);
    expect(lines).toContain("Your CHARMELEON's accuracy fell!");
    expect(lines).not.toContain('stale');
    // A foe of the kind it was keeps its own name.
    expect(lines).toContain('kept');
  });

  it('leaves the bar where the turn has been read to, so the poison after it comes off once', () => {
    const { driven, renderedTexts, dialog, charmander, evolutionTimers } = evolvingBattle();
    driven.state = { ...driven.state, player: { ...driven.state.player, primaryStatus: 'poison' } };
    charmander.primaryStatus = 'poison';
    const shown = (): number | undefined => (driven as unknown as { displayedHp: Map<string, number> }).displayedHp.get('player0');
    driven.onMessagesComplete();
    scratch(renderedTexts);
    readUntil(driven, dialog, 'evolving');
    // The state is at the end of the turn, and the poison has still to be read.
    evolutionTimers.at(-1)!();
    expect(charmander.base.id).toBe('charmeleon');
    expect(shown()).toBeGreaterThan(driven.state.player.currentHp);

    readUntil(driven, dialog, 'main');
    expect(dialog.shownMessages.some((line) => line.includes('hurt by poison'))).toBe(true);
    expect(shown()).toBe(driven.state.player.currentHp);
  });

  it('is never asked of a Pokemon that did not level', () => {
    const { driven, renderedTexts, dialog, charmander } = evolvingBattle();
    // Past its evolution level already - stopped there once - but this
    // knockout brings no level of its own.
    charmander.gainExperience(experienceForLevel(16, CHARMANDER.growthRate) - charmander.experience, {
      evolve: false,
    });
    expect(charmander.levelEvolutionDue?.id).toBe('charmeleon');
    driven.onMessagesComplete();
    scratch(renderedTexts);
    readUntil(driven, dialog, 'main');

    expect(dialog.shownMessages.some((line) => line.includes('is evolving'))).toBe(false);
  });
});

describe('BattleScene shiny Pokemon', () => {
  const shinyBulbasaur = (): Pokemon => {
    const pokemon = new Pokemon(BULBASAUR, 10);
    pokemon.shiny = true;
    return pokemon;
  };

  /** The scene's own texture manager, as far as a shiny needs one: every texture has arrived. */
  const withTextures = (scene: BattleScene) => {
    const frames = new Set<string>();
    Object.assign(scene as object, {
      textures: {
        exists: () => true,
        get: () => ({ has: (name: string) => frames.has(name), add: (name: string) => frames.add(name) }),
      },
    });
  };

  /** Lands a Pokemon in the foe's slot the way a send-out does. */
  const land = (scene: BattleScene, pokemon: Pokemon): void => {
    const driven = scene as unknown as {
      state: { enemy: { pokemon: Pokemon } };
      displayed: Map<string, Pokemon>;
      refreshCombatant(ref: { side: 'enemy'; slot: number }): void;
    };
    driven.state = { ...driven.state, enemy: { ...driven.state.enemy, pokemon } };
    driven.refreshCombatant({ side: 'enemy', slot: 0 });
  };

  it('keeps a caught shiny shiny: the Pokemon in the party is the one that was fought', () => {
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      const wild = shinyBulbasaur();
      const harness = createBattleSceneHarness({ wild, bag: new Bag({ 'poke-ball': 1 }) });
      (harness.scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
      read(harness.renderedTexts).filter(({ text }) => text.includes('BALL ×')).at(-1)!.handlers.pointerdown();
      read(harness.renderedTexts).filter(({ text }) => text.includes('POKé BALL ×')).at(-1)!.handlers.pointerdown();

      const party = (harness.scene as unknown as { party: PokemonParty }).party.pokemon;
      expect(party).toContain(wild);
      expect(party.find((member) => member === wild)?.shiny).toBe(true);
    } finally {
      roll.mockRestore();
    }
  });

  it('draws a shiny landing in its shiny colours and sparkles it, as FireRed does', () => {
    const play = vi.spyOn(audioManager, 'play').mockImplementation(() => true);
    try {
      const { scene } = createBattleSceneHarness();
      withTextures(scene);
      type Counter = { onUpdate(tween: { getValue(): number }): void; onComplete(): void };
      const counters: Counter[] = [];
      Object.assign(scene as object, {
        tweens: { add: vi.fn(), killTweensOf: vi.fn(), addCounter: vi.fn((config: Counter) => counters.push(config)) },
      });
      const sprite = (scene as unknown as { sprites: Map<string, ReturnType<typeof spriteStub>> }).sprites.get('enemy0')!;

      land(scene, shinyBulbasaur());

      expect(sprite.setTexture).toHaveBeenLastCalledWith('pokemon-shiny-front-1');
      expect(counters).toHaveLength(1);
      const image = (scene as unknown as { add: { image: ReturnType<typeof vi.fn> } }).add.image;
      image.mockClear();
      // Nothing for the first second: both of FireRed's tasks wait 60 frames.
      counters[0].onUpdate({ getValue: () => 59 });
      expect(image).not.toHaveBeenCalled();
      expect(play).not.toHaveBeenCalledWith('shinySparkle');
      // Then the wish star, from FireRed's gold stars, and SE_SHINY with it.
      counters[0].onUpdate({ getValue: () => 60 });
      expect(image).toHaveBeenCalledWith(0, 0, 'shiny-sparkle', 'star');
      expect(play).toHaveBeenCalledWith('shinySparkle');
    } finally {
      play.mockRestore();
    }
  });

  it('sparkles only a shiny, and only as it lands - never on an evolution in the slot', () => {
    const { scene } = createBattleSceneHarness();
    withTextures(scene);
    const addCounter = vi.fn();
    Object.assign(scene as object, { tweens: { add: vi.fn(), killTweensOf: vi.fn(), addCounter } });
    const sprite = (scene as unknown as { sprites: Map<string, ReturnType<typeof spriteStub>> }).sprites.get('enemy0')!;

    land(scene, new Pokemon(PIDGEY, 5));
    expect(sprite.setTexture).toHaveBeenLastCalledWith('pokemon-front-16');
    expect(addCounter).not.toHaveBeenCalled();

    const shiny = shinyBulbasaur();
    land(scene, shiny);
    expect(addCounter).toHaveBeenCalledTimes(1);
    // The same Pokemon redrawn in its slot - what an evolution or a level does -
    // has not landed again.
    land(scene, shiny);
    expect(addCounter).toHaveBeenCalledTimes(1);
  });

  it('falls back to the ordinary colours when a shiny texture never arrived', () => {
    const { scene } = createBattleSceneHarness();
    Object.assign(scene as object, {
      textures: { exists: (key: string) => !key.includes('shiny'), get: vi.fn() },
    });
    const sprite = (scene as unknown as { sprites: Map<string, ReturnType<typeof spriteStub>> }).sprites.get('enemy0')!;

    land(scene, shinyBulbasaur());

    expect(sprite.setTexture).toHaveBeenLastCalledWith('pokemon-front-1');
  });

  // Olly's black screen before a Caterpie (25 Nov 2026): a fight that
  // fielded a shiny held its first frame in `preload` until the shiny's
  // sprites had downloaded. A fight draws at once and recolours on arrival.
  it('waits on no download before its first frame', () => {
    expect(Object.getOwnPropertyNames(BattleScene.prototype)).not.toContain('preload');
  });

  it('recolours a shiny already on the field when its colours arrive', () => {
    const { scene } = createBattleSceneHarness();
    let arrived = false;
    Object.assign(scene as object, {
      textures: { exists: (key: string) => arrived || !key.includes('shiny'), get: vi.fn() },
    });
    const sprite = (scene as unknown as { sprites: Map<string, ReturnType<typeof spriteStub>> }).sprites.get('enemy0')!;
    const player = (scene as unknown as { sprites: Map<string, ReturnType<typeof spriteStub>> }).sprites.get('player0')!;
    land(scene, shinyBulbasaur());
    expect(sprite.setTexture).toHaveBeenLastCalledWith('pokemon-front-1');
    Object.assign(sprite, { active: true });

    arrived = true;
    Object.assign(sprite, { texture: { key: 'pokemon-front-1' } });
    const playerDexId = (scene as unknown as { displayed: Map<string, Pokemon> }).displayed.get('player0')!.base.dexId;
    Object.assign(player, { active: true, texture: { key: `pokemon-back-${playerDexId}` } });
    (scene as unknown as { redrawArrivals(): void }).redrawArrivals();

    expect(sprite.setTexture).toHaveBeenLastCalledWith('pokemon-shiny-front-1');
    // The player's own Pokemon is not shiny and is left as it stands.
    expect(player.setTexture).not.toHaveBeenCalled();
  });

  // Olly's LORELEI fight (1 Dec 2026): SHELLDER's front picture had
  // failed to download as the game booted, and the fight drew Phaser's
  // missing-texture square - a black box with a green line across it - where
  // SHELLDER stood. A picture that is not there is asked for again, and the
  // Pokemon is drawn from it once it comes.
  it('asks again for a picture the boot never got, and draws the Pokemon from it when it comes', async () => {
    const { scene } = createBattleSceneHarness();
    const have = new Set<string>();
    const fetched: string[] = [];
    const image = { width: 64, height: 64 } as HTMLImageElement;
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        set src(url: string) {
          fetched.push(url);
          queueMicrotask(() => {
            Object.assign(image, { src: url });
            this.onload?.();
          });
        }
      },
    );
    try {
      Object.assign(scene as object, {
        textures: { exists: (key: string) => have.has(key), addImage: (key: string) => have.add(key), get: vi.fn() },
      });
      const sprite = (scene as unknown as { sprites: Map<string, ReturnType<typeof spriteStub>> }).sprites.get('enemy0')!;
      Object.assign(sprite, { active: true });

      land(scene, new Pokemon(BULBASAUR, 10));

      // Never the missing-texture square: unseen, for the moment it takes.
      expect(sprite.setTexture).toHaveBeenLastCalledWith(UNSEEN_TEXTURE);
      expect(fetched.some((url) => url.endsWith('assets/pokemon/front/1.png'))).toBe(true);

      Object.assign(sprite, { texture: { key: UNSEEN_TEXTURE } });
      await vi.waitFor(() => expect(sprite.setTexture).toHaveBeenLastCalledWith('pokemon-front-1'));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('asks again while the fight lasts when the line is still down', async () => {
    const { scene } = createBattleSceneHarness();
    const have = new Set<string>();
    let lineUp = false;
    const asks: string[] = [];
    vi.stubGlobal(
      'Image',
      class {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(url: string) {
          asks.push(url);
          queueMicrotask(() => (lineUp ? this.onload?.() : this.onerror?.()));
        }
      },
    );
    const later: (() => void)[] = [];
    try {
      Object.assign(scene as object, {
        textures: { exists: (key: string) => have.has(key), addImage: (key: string) => have.add(key), get: vi.fn() },
        time: { now: 0, delayedCall: (_ms: number, callback: () => void) => later.push(callback) },
      });
      const sprite = (scene as unknown as { sprites: Map<string, ReturnType<typeof spriteStub>> }).sprites.get('enemy0')!;
      Object.assign(sprite, { active: true, texture: { key: UNSEEN_TEXTURE } });

      land(scene, new Pokemon(getSpeciesById('shellder')!, 13));
      await vi.waitFor(() => expect(later).toHaveLength(1));
      expect(sprite.setTexture).toHaveBeenLastCalledWith(UNSEEN_TEXTURE);

      lineUp = true;
      later.shift()!();

      await vi.waitFor(() => expect(sprite.setTexture).toHaveBeenLastCalledWith('pokemon-front-90'));
      expect(asks.filter((url) => url.endsWith('assets/pokemon/front/90.png'))).toHaveLength(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

/**
 * A legend is a boss you can keep (`world/legends.ts`): no ball goes near it
 * while it can fight, and once it is beaten there is time for one throw.
 */
describe('a legend', () => {
  type LegendInternals = {
    onMessagesComplete(): void;
    returnToWorld(): void;
    mode: string;
    state: { outcome: string; enemy: { currentHp: number } };
    victoryRewardsGranted: boolean;
  };

  const meet = (bag: Bag, party?: PokemonParty) => {
    const harness = createBattleSceneHarness({
      bag,
      party,
      wild: new Pokemon(getSpeciesById('articuno')!, 50),
      legendary: true,
    });
    const scene = harness.scene as unknown as LegendInternals;
    const returned = vi.fn();
    scene.returnToWorld = returned;
    scene.onMessagesComplete();
    const press = (match: string, from = 0): void => {
      const row = read(harness.renderedTexts).slice(from).filter(({ text }) => text.includes(match)).at(-1);
      if (!row) {
        throw new Error(`No command row matching ${match}`);
      }
      row.handlers.pointerdown();
    };
    /** Reads every line on screen until the panel asks something or the fight ends. */
    const readOn = (): void => {
      for (let line = 0; line < 20 && scene.mode === 'events'; line += 1) {
        scene.onMessagesComplete();
      }
    };
    /** Knocks it out, with the experience already paid. */
    const beat = (): void => {
      scene.state = { ...scene.state, outcome: 'victory', enemy: { ...scene.state.enemy, currentHp: 0 } };
      scene.victoryRewardsGranted = true;
      scene.mode = 'events';
      readOn();
    };
    return { ...harness, scene, press, readOn, beat, returned };
  };

  it('cannot be caught while it can still fight, and the refusal costs no ball and no turn', () => {
    const bag = new Bag({ 'poke-ball': 3 });
    const { scene, dialog, press } = meet(bag);
    const playerHp = (scene.state as unknown as { player: { currentHp: number } }).player.currentHp;

    press('BALL ×');

    expect(dialog.shownMessages).toEqual(['ARTICUNO is too strong to catch while it can still fight!']);
    expect(bag.count('poke-ball')).toBe(3);
    expect(scene.state.outcome).toBe('active');
    expect((scene.state as unknown as { player: { currentHp: number } }).player.currentHp).toBe(playerHp);
  });

  it('refuses before the ball list with two kinds carried, so no chance is offered that the throw would break', () => {
    const bag = new Bag({ 'poke-ball': 3, 'great-ball': 1 });
    const { scene, dialog, press } = meet(bag);

    press('BALL ×');

    expect(scene.mode).not.toBe('balls');
    expect(dialog.shownMessages).toEqual(['ARTICUNO is too strong to catch while it can still fight!']);
    expect(bag.count('poke-ball')).toBe(3);
    expect(bag.count('great-ball')).toBe(1);
  });

  it('beaten, gives one throw from the ball list, and a miss lets it go for good', () => {
    const bag = new Bag({ 'poke-ball': 3 });
    const { scene, dialog, press, readOn, beat, renderedTexts, returned } = meet(bag);

    const before = renderedTexts.length;
    beat();

    expect(dialog.shownMessages).toContain('ARTICUNO is too weak to get away! There is time for one throw.');
    // The list is opened even with one kind carried, so its chance is read first.
    expect(scene.mode).toBe('balls');
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0.99);
    try {
      press('POKé BALL ×', before);
    } finally {
      roll.mockRestore();
    }
    readOn();

    expect(bag.count('poke-ball')).toBe(2);
    expect(dialog.shownMessages).toContain('Oh, no! The POKéMON broke free!');
    expect(dialog.shownMessages.slice(-2)).toEqual(['Wild ARTICUNO fled!', 'ARTICUNO will be slower to get away next time.']);
    expect(scene.state.outcome).toBe('victory');
    expect(returned).toHaveBeenCalledTimes(1);
  });

  it('a miss is written down against its kind, and a legend worn down enough cannot get away', () => {
    const recorded = vi.spyOn(SaveManager.prototype, 'recordLegendMiss').mockReturnValue(true);
    try {
      const missed = meet(new Bag({ 'poke-ball': 1 }));
      const before = missed.renderedTexts.length;
      missed.beat();
      const roll = vi.spyOn(Math, 'random').mockReturnValue(0.99);
      try {
        missed.press('POKé BALL ×', before);
      } finally {
        roll.mockRestore();
      }
      missed.readOn();
      expect(recorded).toHaveBeenCalledWith(getSpeciesById('articuno')!.dexId);

      // Four times away: the fifth beating's throw cannot miss, even on the worst roll.
      const worn = meet(new Bag({ 'poke-ball': 1 }));
      (worn.scene as unknown as { legendMisses: number }).legendMisses = 4;
      const start = worn.renderedTexts.length;
      worn.beat();
      const worst = vi.spyOn(Math, 'random').mockReturnValue(0.99);
      try {
        worn.press('POKé BALL ×', start);
      } finally {
        worst.mockRestore();
      }
      worn.readOn();
      expect(worn.scene.state.outcome).toBe('caught');
    } finally {
      recorded.mockRestore();
    }
  });

  it('beaten and hit, is caught like any wild Pokemon and joins the party', () => {
    const bag = new Bag({ 'poke-ball': 1 });
    const party = new PokemonParty([new Pokemon(CHARMANDER, 50)]);
    const { scene, dialog, press, beat, readOn, renderedTexts } = meet(bag, party);

    const before = renderedTexts.length;
    beat();
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      press('POKé BALL ×', before);
    } finally {
      roll.mockRestore();
    }
    readOn();

    expect(scene.state.outcome).toBe('caught');
    expect(dialog.shownMessages).toContain('Gotcha! ARTICUNO was caught!');
    expect(party.pokemon.map((pokemon) => pokemon.base.id)).toContain('articuno');
    expect(bag.count('poke-ball')).toBe(0);
  });

  it('caught after its one throw, comes away hanging on at 1 HP rather than fainted', () => {
    // The throw is rolled against a legend with nothing left, but a Pokemon in
    // a ball is never one that fainted: it joins the party able to stand.
    const party = new PokemonParty([new Pokemon(CHARMANDER, 50)]);
    const { press, beat, readOn, renderedTexts } = meet(new Bag({ 'poke-ball': 1 }), party);

    const before = renderedTexts.length;
    beat();
    const roll = vi.spyOn(Math, 'random').mockReturnValue(0);
    try {
      press('POKé BALL ×', before);
    } finally {
      roll.mockRestore();
    }
    readOn();

    const articuno = party.pokemon.find((pokemon) => pokemon.base.id === 'articuno');
    expect(articuno?.currentHp).toBe(1);
    expect(articuno?.isFainted).toBe(false);
  });

  it('beaten with no ball in the pack, gets away', () => {
    const { dialog, beat, readOn, returned } = meet(new Bag({ potion: 1 }));

    beat();
    readOn();

    expect(dialog.shownMessages.slice(-2)).toEqual(['There are no POKé BALLS in the pack!', 'Wild ARTICUNO fled!']);
    expect(returned).toHaveBeenCalledTimes(1);
  });

  /**
   * The endgame bug hunt (12 Nov 2026), finding 2: a legend costs most of a raid
   * and a hard fight, and one stray key threw the one throw away. Backing out,
   * or keeping a full pack, now asks first, on NO; and the list opens on the
   * best ball carried, because the one throw is the one to spend it on.
   */
  type Asking = LegendInternals & {
    goBack(): void;
    confirm(): void;
    selectedCommand: number;
    commandTexts: { text: string }[];
  };

  it('backing out of the one throw asks first, on NO, and B on the question is NO', () => {
    const bag = new Bag({ 'poke-ball': 2 });
    const { scene, dialog, beat, readOn, returned, renderedTexts } = meet(bag);
    const asking = scene as unknown as Asking;

    beat();
    const before = renderedTexts.length;
    asking.goBack();

    expect(asking.mode).toBe('let-go');
    expect(read(renderedTexts).slice(before).map(({ text }) => text)).toContain('Let ARTICUNO go?');
    expect(asking.commandTexts[asking.selectedCommand]?.text).toContain('NO');
    // A press straight through the question is NO, and so is B: back to the list.
    asking.confirm();
    expect(asking.mode).toBe('balls');
    asking.goBack();
    asking.goBack();
    expect(asking.mode).toBe('balls');
    expect(returned).not.toHaveBeenCalled();
    expect(dialog.shownMessages).not.toContain('Wild ARTICUNO fled!');

    // YES lets it go, and spends nothing.
    asking.goBack();
    asking.selectedCommand = 0;
    asking.confirm();
    readOn();
    expect(bag.count('poke-ball')).toBe(2);
    expect(dialog.shownMessages.at(-1)).toBe('Wild ARTICUNO fled!');
    expect(returned).toHaveBeenCalledTimes(1);
  });

  it('opens the one throw on the best ball carried', () => {
    const bag = new Bag({ 'poke-ball': 3, 'great-ball': 1 });
    const { scene, beat } = meet(bag);
    const asking = scene as unknown as Asking;

    beat();

    expect(asking.mode).toBe('balls');
    expect(asking.commandTexts[asking.selectedCommand]?.text).toContain('GREAT BALL');
  });

  it('with a full pack, KEEP THE PACK says the legend leaves and asks first, so two presses lose nothing', () => {
    const bag = new Bag({ potion: 17, 'poke-ball': 1 });
    const { scene, dialog, beat, readOn, returned, press, renderedTexts } = meet(bag);
    const asking = scene as unknown as Asking;

    beat();
    press('POKé BALL ×', 0);
    readOn();
    expect(asking.mode).toBe('make-room');

    // KEEP THE PACK, the last row: the question, on NO, and back to the row
    // whose line says the legend leaves.
    press('KEEP THE PACK');
    expect(asking.mode).toBe('let-go');
    asking.confirm();
    expect(asking.mode).toBe('make-room');
    expect(read(renderedTexts).map(({ text }) => text)).toContain('Keep everything. ARTICUNO gets away.');
    // Two presses more on it: the question again, and NO again.
    asking.confirm();
    expect(asking.mode).toBe('let-go');
    asking.confirm();
    expect(asking.mode).toBe('make-room');
    // Escape out of the panel is KEEP THE PACK by another name, and asks too.
    asking.goBack();
    expect(asking.mode).toBe('let-go');
    asking.goBack();
    expect(asking.mode).toBe('make-room');

    expect(bag.count('potion')).toBe(17);
    expect(bag.count('poke-ball')).toBe(1);
    expect(returned).not.toHaveBeenCalled();
    expect(dialog.shownMessages).not.toContain('Wild ARTICUNO fled!');
  });
});

describe('the end of a won fight', () => {
  it('goes back to the map on its last line, with no "You won the battle!" after it, as FireRed does', () => {
    const { scene, dialog } = createBattleSceneHarness();
    const driven = scene as unknown as {
      onMessagesComplete(): void;
      returnToWorld(): void;
      mode: string;
      state: { outcome: string; enemy: { currentHp: number } };
    };
    const returned = vi.fn();
    driven.returnToWorld = returned;
    driven.onMessagesComplete();
    driven.state = { ...driven.state, outcome: 'victory', enemy: { ...driven.state.enemy, currentHp: 0 } };
    driven.mode = 'events';

    // Reads the experience lines as pressing through them does.
    for (let line = 0; line < 20 && returned.mock.calls.length === 0; line += 1) {
      driven.onMessagesComplete();
    }

    expect(returned).toHaveBeenCalledTimes(1);
    expect(dialog.shownMessages.some((message) => message.includes('gained'))).toBe(true);
    expect(dialog.shownMessages).not.toContain('You won the battle!');
  });
});

/**
 * The battles hunt, finding 2: your Pokemon and the wild one fainting on the
 * same turn, with somebody on the bench, made the player send that somebody in
 * and then ended the fight without paying any experience - the forced switch
 * wrote `active` over the `victory` the engine had already decided.
 */
describe('both sides fainting on the same turn', () => {
  const RATTATA = getSpeciesById('rattata')!;
  const internals = (scene: BattleScene) =>
    scene as unknown as {
      mode: string;
      forcedReplacement: boolean;
      state: BattleState;
      foesFacedBy: Map<Pokemon, Set<Pokemon>>;
      onMessagesComplete(): void;
      returnToWorld(): void;
    };

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ends the fight with the win, asks for nobody, and pays whoever faced it and is standing', () => {
    // A Double-Edge that knocks the Rattata out, and whose recoil does the same to the Squirtle.
    const squirtle = new Pokemon(SQUIRTLE, 30);
    squirtle.moves.splice(0, squirtle.moves.length, new Move(GENERATED_MOVES['double-edge']));
    squirtle.currentHp = 1;
    const charmander = new Pokemon(CHARMANDER, 8);
    const wild = new Pokemon(RATTATA, 6);
    const { scene, renderedTexts, dialog } = createBattleSceneHarness({
      wild,
      party: new PokemonParty([squirtle, charmander]),
    });
    const fight = internals(scene);
    // The whole party rides on the state, as `BattleScene.create` puts it there.
    fight.state = { ...fight.state, playerParty: [squirtle, charmander] };
    // Charmander was out earlier in this fight, so it has faced the Rattata.
    fight.foesFacedBy.get(wild)!.add(charmander);
    const returned = vi.fn();
    fight.returnToWorld = returned;
    const before = charmander.experience;

    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    fight.onMessagesComplete();
    renderedTexts.find(({ text }) => text.includes('FIGHT'))?.handlers.pointerdown();
    renderedTexts.filter(({ text }) => text.includes('DOUBLE-EDGE')).at(-1)!.handlers.pointerdown();
    dialog.isCurrentMessageComplete = true;
    const modes = new Set<string>();
    for (let step = 0; step < 40 && returned.mock.calls.length === 0; step += 1) {
      fight.onMessagesComplete();
      modes.add(fight.mode);
    }

    expect(dialog.shownMessages).toContain('Your SQUIRTLE fainted!');
    expect(dialog.shownMessages).toContain('Wild RATTATA fainted!');
    expect(modes.has('party')).toBe(false);
    expect(fight.forcedReplacement).toBe(false);
    expect(fight.state.outcome).toBe('victory');
    expect(charmander.experience).toBeGreaterThan(before);
    expect(dialog.shownMessages.some((line) => line.startsWith('CHARMANDER gained'))).toBe(true);
    expect(returned).toHaveBeenCalledTimes(1);
  });
});

/**
 * The Pokédex's "met" (`hub/pokedex.ts`): a kind is registered the moment it
 * stands opposite, as FireRed sets its seen flag, and written at once so a raid
 * lost afterwards has still met it.
 */
describe('what a fight tells the Pokédex it met', () => {
  afterEach(() => vi.restoreAllMocks());

  const noting = (scene: BattleScene): void => (scene as unknown as { noteWhoFacesWhom(): void }).noteWhoFacesWhom();

  it('registers a wild Pokémon as met, once however often the field is looked at', () => {
    const registered = vi.spyOn(SaveManager.prototype, 'registerSeen').mockReturnValue([]);
    const { scene } = createBattleSceneHarness({ wild: new Pokemon(getSpeciesById('gastly')!, 10) });

    noting(scene);
    noting(scene);

    expect(registered).toHaveBeenCalledTimes(1);
    expect(registered).toHaveBeenCalledWith([92]);
  });

  it('registers what a trainer has out, and not what is still in a ball', () => {
    const registered = vi.spyOn(SaveManager.prototype, 'registerSeen').mockReturnValue([]);
    const { scene } = createBattleSceneHarness({
      authoredTrainer: true,
      trainerParty: [new Pokemon(PIDGEY, 7), new Pokemon(getSpeciesById('snorlax')!, 9)],
    });

    noting(scene);

    expect(registered.mock.calls).toEqual([[[16]]]);
  });

  it('registers nothing in a bout for show, which writes nothing but its result', () => {
    const registered = vi.spyOn(SaveManager.prototype, 'registerSeen').mockReturnValue([]);
    const { scene } = createBattleSceneHarness({ wild: new Pokemon(PIDGEY, 3) });
    // The harness has already stood the fight up as a raid's: start it again as a bout.
    Object.assign(scene as object, { exhibition: { rival: 'blue', at: { x: 32, y: 8 } }, metThisFight: new Set() });
    registered.mockClear();

    noting(scene);

    expect(registered).not.toHaveBeenCalled();
  });
});

/**
 * The overnight critic, problem 16 (25 Nov 2026): "Trainers pay nothing when
 * you beat them." A win pays FireRed's prize into the raid's own pack
 * (`world/prizeMoney.ts`), and what the pack has no room for is put down where
 * the fight began rather than lost.
 */
describe('prize money for a win', () => {
  type Payer = { prizeMoney: number; returnLocation?: { mapId: string; position: { x: number; y: number } }; payPrizeMoney(): { message: string }[] };

  it('puts the prize in the pack and says so, once', () => {
    const bag = new Bag({ potion: 2 });
    const { scene } = createBattleSceneHarness({ authoredTrainer: true, bag });
    const payer = scene as unknown as Payer;
    payer.prizeMoney = 80;
    expect(payer.payPrizeMoney().map(({ message }) => message)).toEqual(['You got ₽80 for winning!']);
    expect(bag.count('money')).toBe(80);
    expect(payer.payPrizeMoney()).toEqual([]);
    expect(bag.count('money')).toBe(80);
  });

  it('takes what the pack has room for and lays the rest on the ground', () => {
    // Eighteen squares: seventeen Potions and one free, which holds ₽250.
    const bag = new Bag({ potion: 17 });
    const runSession = startedRunSession();
    const { scene } = createBattleSceneHarness({ authoredTrainer: true, bag, runSession });
    const payer = scene as unknown as Payer;
    payer.prizeMoney = 1_000;
    payer.returnLocation = { mapId: 'greystone-vale', position: { x: 3, y: 4 } };
    expect(payer.payPrizeMoney().map(({ message }) => message)).toEqual([
      'You got ₽1000 for winning!',
      '₽750 is on the ground. No room!',
    ]);
    expect(bag.count('money')).toBe(250);
    expect(runSession.droppedOnTheGround?.['greystone-vale']).toMatchObject([
      { itemId: 'money', quantity: 750, position: { x: 3, y: 4 } },
    ]);
    // Counted as found in full, and the part on the ground as put down.
    expect(runSession.manager.snapshot().foundItems).toEqual([{ itemId: 'money', quantity: 1_000 }]);
    expect(runSession.manager.snapshot().droppedItems).toEqual([{ itemId: 'money', quantity: 750 }]);
  });

  it('leaves the room for what they hold too, so the ground is one sum', () => {
    // A square free and a half-full one, and a belt they hand over next that
    // needs a square of its own: the money beside it is put down now, not twice.
    const bag = new Bag({ potion: 17 });
    const runSession = startedRunSession();
    const { scene } = createBattleSceneHarness({ authoredTrainer: true, bag, runSession });
    const payer = scene as unknown as Payer & { trainer: { id: string } };
    const plan = {
      ...runSession.plan,
      loot: {
        'greystone-vale': [
          { id: 'errand-belt', itemId: 'great-ball', quantity: 1, position: { x: 3, y: 4 }, heldBy: { name: 'RUFUS' } } as never,
        ],
      },
    };
    Object.assign(runSession, { plan });
    payer.trainer = { ...payer.trainer, id: heldTrainerId('errand-belt') };
    payer.prizeMoney = 1_000;
    payer.returnLocation = { mapId: 'greystone-vale', position: { x: 3, y: 4 } };
    expect(payer.payPrizeMoney().map(({ message }) => message)).toEqual([
      'You got ₽1000 for winning!',
      '₽1000 is on the ground. No room!',
    ]);
    expect(bag.wouldTakeFind('great-ball', 1)).toBe(true);
  });

  it('says why a trainer who paid before pays nothing, once', () => {
    const { scene } = createBattleSceneHarness({ authoredTrainer: true, bag: new Bag({}) });
    const payer = scene as unknown as Payer & { prizePaidBefore: boolean; trainer: { name: string } };
    payer.prizeMoney = 0;
    payer.prizePaidBefore = true;
    expect(payer.payPrizeMoney().map(({ message }) => message)).toEqual([
      `${payer.trainer.name} paid you last time. Trainers you haven't beaten still pay!`,
    ]);
    expect(payer.payPrizeMoney()).toEqual([]);
  });

  it('pays only the first hunter a raid beats', () => {
    const runSession = startedRunSession();
    const { scene } = createBattleSceneHarness({ hunterBattle: true, runSession });
    const payer = scene as unknown as Payer;
    const recorded = vi.spyOn(SaveManager.prototype, 'recordPaidTrainers').mockReturnValue([]);
    payer.prizeMoney = 28;
    payer.payPrizeMoney();
    expect(runSession.hunterPrizePaid).toBe(true);
    // A hunter is new every raid: nothing to write down for the save.
    expect(recorded).not.toHaveBeenCalled();
    recorded.mockRestore();
  });

  it('writes down a trainer who has paid on the raid, for the save to take only if the raid is banked', () => {
    const runSession = startedRunSession();
    const { scene } = createBattleSceneHarness({ authoredTrainer: true, bag: new Bag({}), runSession });
    const payer = scene as unknown as Payer & { trainer: { id: string } };
    const recorded = vi.spyOn(SaveManager.prototype, 'recordPaidTrainers').mockReturnValue([]);
    payer.prizeMoney = 72;
    payer.payPrizeMoney();
    expect(runSession.trainersPaid).toEqual([payer.trainer.id]);
    // Not the save: a wipe loses the prize with the pack, and the trainer pays again.
    expect(recorded).not.toHaveBeenCalled();
    recorded.mockRestore();
  });
});

describe("a double battle asks each of the player's two what it will do", () => {
  // Olly, 1 Dec 2026, with Pikachu and Rattata out: "I change my Pokemon, I can
  // only change my first Pokemon, the Pikachu". The menu was the side's: POKéMON
  // always swapped the lead, the partner lost its turn to the swap, and the
  // partner was only ever offered its moves.
  type Double = {
    onMessagesComplete(): void;
    confirm(): void;
    goBack(): void;
    bobChooser(now: number): void;
    describeForTest(): { choosing?: string | null };
    mainActions(): readonly { readonly type: string }[];
    mode: string;
    selectedCommand: number;
    choosingSlot: number;
    partyMessage: string;
    switchesThisTurn: Map<number, Pokemon>;
    pendingChoices: readonly unknown[];
    state: BattleState;
    displayed: Map<string, Pokemon>;
    displayedHp: Map<string, number>;
    sprites: Map<string, ReturnType<typeof spriteStub>>;
    commandTexts: { text: string; visible: boolean }[];
  };
  const doubleFight = (bag = new Bag({ potion: 2 })) => {
    const pikachu = new Pokemon(getSpeciesById('pikachu')!, 12);
    const rattata = new Pokemon(getSpeciesById('rattata')!, 10);
    const pidgey = new Pokemon(PIDGEY, 11);
    const caterpie = new Pokemon(getSpeciesById('caterpie')!, 9);
    rattata.currentHp = 14;
    const harness = createBattleSceneHarness({
      party: new PokemonParty([pikachu, rattata, pidgey, caterpie]),
      double: true,
      bag,
    });
    const battle = harness.scene as unknown as Double;
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    harness.dialog.isCurrentMessageComplete = true;
    for (let step = 0; step < 10 && battle.mode !== 'main'; step += 1) battle.onMessagesComplete();
    const choose = (type: string): void => {
      battle.selectedCommand = battle.mainActions().findIndex((action) => action.type === type);
      battle.confirm();
    };
    const pickRow = (index: number): void => {
      battle.selectedCommand = index;
      battle.confirm();
    };
    const fight = (): void => {
      choose('choose-fight');
      pickRow(0);
      if (battle.mode === 'target') pickRow(0);
    };
    /** Plays the presses that take the turn, reads it through, and answers what it said. */
    const turn = (presses: () => void): string[] => {
      const from = harness.dialog.shownMessages.length;
      presses();
      for (let step = 0; step < 80 && battle.mode !== 'main' && battle.mode !== 'party'; step += 1) {
        battle.onMessagesComplete();
      }
      return harness.dialog.shownMessages.slice(from);
    };
    const prompts = (): string[] =>
      harness.renderedTexts.map(({ text }) => text).filter((text) => text.startsWith('What will'));
    return { ...harness, battle, pikachu, rattata, pidgey, caterpie, choose, pickRow, fight, turn, prompts };
  };
  afterEach(() => vi.restoreAllMocks());

  it('asks PIKACHU, then RATTATA, each over its own FIGHT, POKéMON and ITEM', () => {
    const { battle, fight, prompts } = doubleFight();

    expect(battle.mode).toBe('main');
    expect(prompts().at(-1)).toBe('What will PIKACHU do?');
    expect(battle.describeForTest().choosing).toBe('Pikachu');
    fight();

    expect(battle.mode).toBe('main');
    expect(prompts().at(-1)).toBe('What will RATTATA do?');
    expect(battle.describeForTest().choosing).toBe('Rattata');
    expect(battle.mainActions().map((action) => action.type)).toEqual(['choose-fight', 'choose-pokemon', 'choose-item']);
  });

  it("calls RATTATA back for a POKéMON chosen from RATTATA's menu, and PIKACHU still fights", () => {
    const { battle, fight, choose, pickRow, turn, pikachu, rattata, pidgey } = doubleFight();
    fight();
    choose('choose-pokemon');

    // The team opens on the one being asked about.
    expect(battle.mode).toBe('party');
    expect(battle.selectedCommand).toBe(1);
    const said = turn(() => pickRow(2));

    expect(said.slice(0, 2)).toEqual(['RATTATA, come back!', 'Go! PIDGEY!']);
    expect(said.some((line) => line.startsWith('Your PIKACHU used'))).toBe(true);
    expect(battle.state.player.pokemon).toBe(pikachu);
    expect(battle.state.playerPartner?.pokemon).toBe(pidgey);
    // RATTATA went back with the HP it had.
    expect(rattata.currentHp).toBe(14);
  });

  it('gives RATTATA its own turn when PIKACHU is the one switched', () => {
    const { battle, fight, choose, pickRow, turn, pidgey, rattata } = doubleFight();
    choose('choose-pokemon');
    expect(battle.selectedCommand).toBe(0);
    pickRow(2);

    // The swap waits for the turn: RATTATA is asked first.
    expect(battle.mode).toBe('main');
    expect(battle.choosingSlot).toBe(1);
    expect(battle.state.player.pokemon.base.id).toBe('pikachu');
    const said = turn(fight);

    expect(said.slice(0, 2)).toEqual(['PIKACHU, come back!', 'Go! PIDGEY!']);
    expect(said.some((line) => line.startsWith('Your RATTATA used'))).toBe(true);
    expect(battle.state.player.pokemon).toBe(pidgey);
    expect(battle.state.playerPartner?.pokemon).toBe(rattata);
  });

  it('switches both in one turn, and will not send the same Pokemon out for both', () => {
    const { battle, choose, pickRow, turn, pidgey, caterpie } = doubleFight();
    choose('choose-pokemon');
    pickRow(2);
    choose('choose-pokemon');
    pickRow(2);

    // FireRed's gText_PkmnAlreadySelected, and still choosing.
    expect(battle.mode).toBe('party');
    expect(battle.partyMessage).toBe('PIDGEY has already been selected.');
    const said = turn(() => pickRow(3));

    expect(said.slice(0, 4)).toEqual(['PIKACHU, come back!', 'Go! PIDGEY!', 'RATTATA, come back!', 'Go! CATERPIE!']);
    expect(battle.state.player.pokemon).toBe(pidgey);
    expect(battle.state.playerPartner?.pokemon).toBe(caterpie);
  });

  it("takes PIKACHU's answer back on B from RATTATA's menu, and asks PIKACHU again", () => {
    const { battle, choose, pickRow, fight } = doubleFight();
    choose('choose-pokemon');
    pickRow(2);
    battle.goBack();

    expect(battle.mode).toBe('main');
    expect(battle.choosingSlot).toBe(0);
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-pokemon');
    expect(battle.switchesThisTurn.size).toBe(0);

    fight();
    battle.goBack();
    expect(battle.choosingSlot).toBe(0);
    expect(battle.mainActions()[battle.selectedCommand]?.type).toBe('choose-fight');
    expect(battle.pendingChoices).toEqual([]);

    // B on the first menu has nothing before it.
    battle.goBack();
    expect(battle.mode).toBe('main');
    expect(battle.choosingSlot).toBe(0);
  });

  it("gives RATTATA the bag from its own menu, and PIKACHU's move is still played", () => {
    const { battle, fight, choose, pickRow, turn, rattata } = doubleFight();
    fight();
    choose('choose-item');
    pickRow(0);
    expect(battle.mode).toBe('party');
    const said = turn(() => pickRow(1));

    expect(said[0]).toMatch(/^RATTATA's HP was restored/);
    expect(said.some((line) => line.startsWith('Your PIKACHU used'))).toBe(true);
    expect(said.some((line) => line.includes('come back'))).toBe(false);
    expect(rattata.currentHp).toBeGreaterThan(14);
  });

  it('draws the newcomer on the line that sends it out, never before', () => {
    const { battle, fight, choose, pickRow, rattata, pidgey, dialog } = doubleFight();
    fight();
    choose('choose-pokemon');
    pickRow(2);

    // "RATTATA, come back!" is up: RATTATA is still the one drawn there.
    expect(dialog.visibleText).toBe('RATTATA, come back!');
    expect(battle.displayed.get('player1')).toBe(rattata);
    battle.onMessagesComplete();

    expect(dialog.visibleText).toBe('Go! PIDGEY!');
    expect(battle.displayed.get('player1')).toBe(pidgey);
    // As it landed, not as the turn it landed in left it.
    expect(battle.displayedHp.get('player1')).toBe(pidgey.maxHp);
  });

  it("keeps PIKACHU's switch when RATTATA chooses a move with no PP, and asks RATTATA again", () => {
    const { battle, choose, pickRow, rattata, dialog, pikachu } = doubleFight();
    const spent = new Move(TACKLE);
    spent.setPp(0);
    rattata.moves.splice(0, rattata.moves.length, spent, new Move(TAIL_WHIP));
    battle.state = { ...battle.state, playerPartner: { ...battle.state.playerPartner!, moves: [{ base: TACKLE, pp: 0 }, { base: TAIL_WHIP, pp: 30 }] } };
    choose('choose-pokemon');
    pickRow(2);
    choose('choose-fight');
    pickRow(0);

    expect(dialog.visibleText).toBe("There's no PP left for this move!");
    battle.onMessagesComplete();
    expect(battle.mode).toBe('main');
    expect(battle.choosingSlot).toBe(1);
    expect(battle.switchesThisTurn.size).toBe(1);
    expect(battle.state.player.pokemon).toBe(pikachu);
  });

  it('fills the slot that emptied when RATTATA faints, says nothing about calling it back, and asks both next turn', () => {
    const { battle, pikachu, rattata, pidgey, dialog } = doubleFight();
    const scene = battle as unknown as Double & { prepareForcedReplacement(): void };
    rattata.currentHp = 0;
    scene.state = { ...scene.state, playerPartner: { ...scene.state.playerPartner!, currentHp: 0 } };
    scene.prepareForcedReplacement();
    scene.mode = 'events';
    scene.onMessagesComplete();

    expect(scene.mode).toBe('party');
    // Opened on the first who can go in.
    expect(scene.selectedCommand).toBe(2);
    const from = dialog.shownMessages.length;
    scene.confirm();
    for (let step = 0; step < 20 && scene.mode !== 'main'; step += 1) scene.onMessagesComplete();

    expect(dialog.shownMessages.slice(from)).toEqual(['Go! PIDGEY!']);
    expect(scene.state.player.pokemon).toBe(pikachu);
    expect(scene.state.playerPartner?.pokemon).toBe(pidgey);
    expect(scene.mode).toBe('main');
    expect(scene.describeForTest().choosing).toBe('Pikachu');
  });

  it('bobs the Pokemon being asked about, and only that one, until the turn is taken', () => {
    const { battle, fight } = doubleFight();
    fight();
    const right = battle.sprites.get('player1')!;
    const left = battle.sprites.get('player0')!;
    left.setY.mockClear();
    battle.bobChooser(150);

    expect(right.setY).toHaveBeenCalled();
    expect(left.setY).not.toHaveBeenCalled();
    const lifted = right.setY.mock.calls.at(-1)![0] as number;
    fight();
    battle.bobChooser(150);
    // Taken: back on its spot.
    expect(right.setY.mock.calls.at(-1)![0]).toBe(lifted + 1);
  });
});

/**
 * Every motion a Pokémon's picture makes in a fight - sliding in, lunging,
 * blinking under a blow, fainting, the double battle's bob - ends where its
 * picture belongs, by each species' own seat (`seatedSpriteY`): "these
 * animation bugs of the Pokemon. They can't be wrong" (Olly, 1 Dec
 * 2026). Where that seat stands each species against its platform, its plate
 * and the panel is `battleSpritePlacement.test.ts`; this is that every motion
 * comes back to it, for the species whose seats are the hardest - a back
 * picture cut through its shell (Wartortle), a floater (Geodude), the tallest
 * (Gyarados), a flier with no room over its head (Moltres) and the smallest
 * (Diglett).
 */
describe("where a Pokémon's picture comes to rest after every motion (Olly's Wartortle, 1 Dec 2026)", () => {
  const species = (name: string) => getSpeciesById(name)!;
  type Standing = ReturnType<typeof standingSprite> & { setDepth(): Standing; setY(y: number): Standing; setFrame(): Standing; setFlip(): Standing; setVisible(): Standing };
  const seatOf = (side: 'player' | 'enemy', slot: number, unitCount: number, dexId: number) => {
    const spot = combatantSpot(side, slot, unitCount);
    return { x: spot.x, y: seatedSpriteY(spot, side, dexId), alpha: 1, tinted: false };
  };
  const restingOf = (sprite: Standing) => ({ x: sprite.x, y: sprite.y, alpha: sprite.alpha, tinted: sprite.tinted });
  const standing = (x: number, y: number): Standing => {
    const sprite = standingSprite('player') as Standing;
    sprite.x = x;
    sprite.y = y;
    sprite.setDepth = () => sprite;
    sprite.setY = (to: number) => ((sprite.y = to), sprite);
    // What the attack it lunges with is drawn by (`feel/MovePictures.ts`).
    sprite.setFrame = sprite.setFlip = sprite.setVisible = () => sprite;
    return sprite;
  };

  const fightOf = (unitCount: 1 | 2, players: readonly string[], foes: readonly string[]) => {
    const party = new PokemonParty(players.map((name) => new Pokemon(species(name), 30)));
    const foeParty = foes.map((name) => new Pokemon(species(name), 30));
    const harness = createBattleSceneHarness(
      unitCount === 2 ? { double: true, party, trainerParty: foeParty } : { party, wild: foeParty[0] },
    );
    const clock = createFakeClock();
    const sprites = new Map<string, Standing>();
    const scene = harness.scene as unknown as {
      add: { image: unknown };
      drawCombatants(): void;
      advanceSlides(): void;
      presentCombatEvent(event: unknown): void;
      bobChooser(now: number): void;
      mode: string;
      choosingSlot: number;
    };
    Object.assign(scene as object, { tweens: clock.tweens, time: clock.time, sprites, slides: undefined });
    // The entrance builds the sprites itself, off the field, and slides them on.
    scene.add.image = vi.fn((x: number, y: number) => standing(x, y));
    return { scene, clock, sprites, harness };
  };
  const slotsOf = (unitCount: number) =>
    (['player', 'enemy'] as const).flatMap((side) => Array.from({ length: unitCount }, (_, slot) => ({ side, slot })));
  const dexOf = (name: string) => species(name).dexId;

  const pairs = [
    ['wartortle', 'geodude'],
    ['gyarados', 'moltres'],
    ['diglett', 'gyarados'],
  ] as const;

  it.each(pairs)('slides %s and %s in from off the screen and stands each on its seat, in a single battle', (mine, theirs) => {
    const { scene, clock, sprites } = fightOf(1, [mine], [theirs]);
    scene.drawCombatants();
    for (const [key, sprite] of sprites) {
      // In from past the screen's edge, already at its seat's height.
      expect(sprite.x < 0 || sprite.x > 320).toBe(true);
      const side = key.startsWith('player') ? 'player' : 'enemy';
      expect(sprite.y).toBe(seatOf(side, 0, 1, dexOf(side === 'player' ? mine : theirs)).y);
    }
    for (let frame = 0; frame < 90; frame += 1) {
      clock.advance(16);
      scene.advanceSlides();
    }
    expect(restingOf(sprites.get('player0')!)).toEqual(seatOf('player', 0, 1, dexOf(mine)));
    expect(restingOf(sprites.get('enemy0')!)).toEqual(seatOf('enemy', 0, 1, dexOf(theirs)));
  });

  it.each(pairs)('slides two %s and two %s onto their seats in a double battle', (mine, theirs) => {
    const { scene, clock, sprites } = fightOf(2, [mine, mine], [theirs, theirs]);
    scene.drawCombatants();
    for (let frame = 0; frame < 120; frame += 1) {
      clock.advance(16);
      scene.advanceSlides();
    }
    for (const { side, slot } of slotsOf(2)) {
      expect(restingOf(sprites.get(`${side}${slot}`)!)).toEqual(seatOf(side, slot, 2, dexOf(side === 'player' ? mine : theirs)));
    }
  });

  it.each(pairs)('brings %s and %s home from a lunge and a blink, both ways', (mine, theirs) => {
    const { scene, clock, sprites } = fightOf(1, [mine], [theirs]);
    sprites.set('player0', standing(seatOf('player', 0, 1, dexOf(mine)).x, seatOf('player', 0, 1, dexOf(mine)).y));
    sprites.set('enemy0', standing(seatOf('enemy', 0, 1, dexOf(theirs)).x, seatOf('enemy', 0, 1, dexOf(theirs)).y));
    scene.presentCombatEvent({ type: 'used-move', user: 'player', move: 'Tackle', target: 'enemy', damage: 3 });
    clock.advance(200);
    // Mid-lunge it is off its seat, across and never up or down.
    expect(sprites.get('player0')!.x).not.toBe(seatOf('player', 0, 1, dexOf(mine)).x);
    expect(sprites.get('player0')!.y).toBe(seatOf('player', 0, 1, dexOf(mine)).y);
    clock.advance(1500);
    scene.presentCombatEvent({ type: 'used-move', user: 'enemy', move: 'Tackle', target: 'player', damage: 3 });
    clock.advance(1500);
    expect(restingOf(sprites.get('player0')!)).toEqual(seatOf('player', 0, 1, dexOf(mine)));
    expect(restingOf(sprites.get('enemy0')!)).toEqual(seatOf('enemy', 0, 1, dexOf(theirs)));
  });

  it.each(pairs)('faints %s and %s straight down off their seats, out of sight, from the seat whatever was moving them', (mine, theirs) => {
    const { scene, clock, sprites } = fightOf(1, [mine], [theirs]);
    for (const side of ['player', 'enemy'] as const) {
      const seat = seatOf(side, 0, 1, dexOf(side === 'player' ? mine : theirs));
      sprites.set(`${side}0`, standing(seat.x, seat.y));
    }
    // A lunge still moving the foe when it falls: the fall starts from its seat.
    scene.presentCombatEvent({ type: 'used-move', user: 'enemy', move: 'Tackle', target: 'player', damage: 3 });
    clock.advance(100);
    for (const side of ['enemy', 'player'] as const) {
      scene.presentCombatEvent({ type: 'fainted', user: side });
    }
    clock.advance(1500);
    for (const side of ['player', 'enemy'] as const) {
      const seat = seatOf(side, 0, 1, dexOf(side === 'player' ? mine : theirs));
      const sprite = sprites.get(`${side}0`)!;
      expect(sprite.x).toBe(seat.x);
      expect(sprite.y).toBeGreaterThan(seat.y);
      expect(sprite.alpha).toBe(0);
    }
  });

  it('bobs the one of a double battle’s pair being asked by a pixel, and stands it back on its seat once it has answered', () => {
    const { scene, sprites } = fightOf(2, ['wartortle', 'gyarados'], ['geodude', 'moltres']);
    const players = [dexOf('wartortle'), dexOf('gyarados')];
    players.forEach((dexId, slot) => {
      const seat = seatOf('player', slot, 2, dexId);
      sprites.set(`player${slot}`, standing(seat.x, seat.y));
    });
    scene.mode = 'main';
    scene.choosingSlot = 0;
    const heights = new Set<number>();
    for (let now = 0; now < 1200; now += 50) {
      scene.bobChooser(now);
      heights.add(sprites.get('player0')!.y - seatOf('player', 0, 2, players[0]).y);
    }
    expect([...heights].every((lift) => Math.abs(lift) <= 1)).toBe(true);
    expect(heights.size).toBeGreaterThan(1);
    scene.choosingSlot = 1;
    scene.bobChooser(1250);
    expect(restingOf(sprites.get('player0')!)).toEqual(seatOf('player', 0, 2, players[0]));
    scene.mode = 'events';
    scene.bobChooser(1300);
    expect(restingOf(sprites.get('player1')!)).toEqual(seatOf('player', 1, 2, players[1]));
  });
});

describe('a click aimed at a row the moment the commands come up', () => {
  // The fresh-player playtest of 2 Dec 2026: the mouse went to RUN, RUN lit
  // gold, the click did nothing, and only a second one ran. A click is dropped
  // just after the commands come up so a press meant for the line before
  // cannot spend; a pointer moved on to the row since was aimed at it.
  function commandsUp() {
    const harness = createBattleSceneHarness();
    const clock = createFakeClock();
    clock.advance(10_000);
    Object.assign(harness.scene as object, { tweens: clock.tweens, time: clock.time });
    (harness.scene as unknown as { onMessagesComplete(): void }).onMessagesComplete();
    const fight = read(harness.renderedTexts).find(({ text }) => text.includes('FIGHT'))!;
    const mode = () => (harness.scene as unknown as { mode: string }).mode;
    return { ...harness, clock, fight, mode };
  }

  it('is taken at once when the pointer came on to the row after they did', () => {
    const { clock, fight, mode } = commandsUp();
    clock.advance(100);
    fight.handlers.pointerover();
    fight.handlers.pointerdown();
    expect(mode()).toBe('moves');
  });

  it('is still dropped from a pointer that was resting there before they came up', () => {
    const { clock, fight, mode } = commandsUp();
    clock.advance(100);
    fight.handlers.pointerdown();
    expect(mode()).toBe('main');
    clock.advance(RELEASE_ARMING_MS);
    fight.handlers.pointerdown();
    expect(mode()).toBe('moves');
  });

  it('is still dropped when the pointer was only found over the row by the click before it, as a mashed click is', () => {
    const { clock, fight, mode } = commandsUp();
    clock.advance(100);
    fight.handlers.pointerdown();
    // Phaser's own order on a press: the row's pointerdown, then its
    // pointerover; and on the release, pointerover again if it came up since.
    fight.handlers.pointerover({ event: { type: 'mousedown' } });
    fight.handlers.pointerover({ event: { type: 'mouseup' } });
    clock.advance(100);
    fight.handlers.pointerdown();
    expect(mode()).toBe('main');
    fight.handlers.pointerover({ event: { type: 'mousemove' } });
    fight.handlers.pointerdown();
    expect(mode()).toBe('moves');
  });
});
