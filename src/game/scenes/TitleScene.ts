import Phaser from 'phaser';
import { MUTE_KEY } from '../input/keyBindings';
import { aimedThere } from '../input/pointerAim';
import { canvasDips, dipCanvas } from '../ui/canvasDip';
import { audioManager } from '../audio/AudioManager';
import { planetLogo } from '../film/titleShot';
import { DEFAULT_RAID_PROGRESS, SaveManager, type SaveSummary } from '../save/SaveManager';
import { owesResetNotice } from '../save/betaReset';
import { getStarterSpecies } from '../stash';
import { GAME_FONT } from '../ui/gameFont';
import { letteringMask, stampMask, tintedMask } from '../ui/stampedLettering';
import { drawFramedWindow, drawMenuCursor, WINDOW_BORDER, WINDOW_INK } from '../ui/pixelWindow';
import { UI } from '../ui/uiPalette';
import {
  eraseMenu,
  giveUpMenu,
  layoutTitleMenu,
  moveTitleChoice,
  moveTitleChoiceAcross,
  needsEraseConfirmation,
  playtestMenu,
  sandboxMenu,
  titleHint,
  titleMenu,
  type TitleChoiceId,
  type TitleMenu,
  type TitleRow,
} from '../ui/titleMenu';
import {
  chaseAt,
  CHASE_LANE,
  cursorNudge,
  duskBands,
  hash01,
  logoGlint,
  shineColumn,
  shineStrength,
  sparkleAt,
  sparklePixels,
  townDrift,
  vignetteBands,
} from '../ui/titleScenery';
import { raidHeartbeat } from '../run/raidInFlight';
import { forgetPlaytestRequest, isPlaytestRequest, setActiveSaveSlot } from '../dev/playtestMode';
import { giveUpPlayerName, givenUpPlayerName, loadPlayerName } from '../console/playerName';
import { missionsDone } from '../base/wantedPosters';
import { nameMayBeAsked } from '../names/nameDue';
import { nameService, type NameService } from '../names/nameService';
import type { MenuOverlay } from '../ui/MenuOverlay';
import { openNameScreen } from '../ui/PlayerNameOverlay';
import { forgetStatsRequest, isReviewReturn, isStatsRequest, takeSignInDestination } from '../maker/review';
import { createPlaytestGame, withPlaytestCurrent } from '../dev/playtestSave';
import { CHIP_FONT_SIZE, DIALOG_FONT_SIZE } from '../ui/screenType';
import { letterGap } from '../ui/pixelText';
import { addKeyedLine, type KeyedLine } from '../ui/keyedLine';
import { TILE_SIZE } from '../worldMap';
import {
  LOGO_GAP,
  LOGO_PAD,
  logoAt,
  NAME_BANDS,
  NAME_DEPTH,
  NAME_DEPTH_PX,
  NAME_EDGE,
  NAME_FILL,
  NAME_RIM,
  NAME_SIZE,
  OVERLINE_FILL,
  OVERLINE_SIZE,
} from '../ui/titleLettering';
import { TitleOrbit } from '../ui/titleOrbit';
import { mooring, TitleOvercast } from '../ui/titleOvercast';
import { TITLE_TOWN_BAND } from '../ui/titleTown';
import { characterDesignTextureKey, getCharacterDesign } from '../world/characterDesigns';
import { CHARACTER_FEET_PIXEL_Y, CHARACTER_FRAME_HEIGHT } from '../playerFrames';
import { lookTexture, lookWalkKey } from '../look/lookTexture';
import { isPartnerSpecies, partnerFrame, partnerTextureKey, PARTNER_FEET_PIXEL_Y, type PartnerSpeciesId } from '../base/partner';
import type { SceneDescription } from '../dev/testDescribe';
import type { FilmSceneData } from './FilmScene';
import { filmsAreShown, requestedTestMode } from '../dev/testMode';
import { windowLight } from '../base/homeClock';
import { passThroughCloud } from '../ui/cloudPass';
import { forgetPrebuiltExcept, prebuildPitFloor, prebuildStandingBoard, whenPrebuiltSettle } from '../world/prebuiltCompositions';

/**
 * The first screen anyone sees: Viridian City drifting by at dusk under a
 * sky's worth of sparkles, the name lit gold with a shine crossing it, a
 * trainer legging it along the foot of the screen with their partner at their
 * heel and Blue right behind - and the menu, on the game's own windows.
 *
 * Nothing here is new art. The town is the real map drawn through the same
 * layers the raid uses; the figures are the overworld's own FireRed sheets and
 * the partner the harbour's HeartGold follower; every letter is Orange Kid cut
 * by `pixelText.ts`, and the name's outline, depth and shine are that same
 * lettering stamped again in other colours. What moves, and when, is
 * `ui/titleScenery.ts`, which is pure and tested; this only draws it.
 */

/** While another tab plays the save's raid, how often the title asks whether it still is. */
const ASK_THE_OTHER_TAB_MS = 3000;
const DUSK = 0x0a1428;
/** The menus' ink: the prompt's plate and the buttons' shadow are menu, not dusk. */
const PLATE_INK = 0x121011;
const RAID_RED = 0xb0201c;

const TITLE_MAIN = '#f8f5d7';
const TAGLINE = '#cfdce6';
/** What a window casts on the town under it. */
const SHADOW_ALPHA = 0.55;
/**
 * Where a two-line choice's label and detail are centred, from the top of its
 * `TITLE_ROW_HEIGHT_WITH_DETAIL` window: the pair sits in the paper inside the
 * frame's bevel, three pixels of paper over the label and three under the
 * detail. The detail used to be centred four pixels off the bottom of a
 * 32-high window, on the frame itself (the captain, 25 Nov 2026). Between the
 * two, room for an accent on the detail's capitals with a clear row over it
 * (`TITLE_ROW_HEIGHT_WITH_DETAIL`).
 */
const DETAIL_LABEL_Y = 11;
const DETAIL_LINE_Y = 24;
/**
 * The hint's words, on its dark band: the tagline's pale ink, and its keys pale
 * caps lettered in the band's own dusk, as the search panel's caps stand on
 * its dark plate.
 */
const PROMPT_STYLE = {
  fontFamily: GAME_FONT,
  fontSize: CHIP_FONT_SIZE,
  color: TAGLINE,
  capFill: Number.parseInt(TAGLINE.slice(1), 16),
  capInk: `#${PLATE_INK.toString(16).padStart(6, '0')}`,
} as const;
/** The hint's dark band: see `TitleScene.promptPlate`. */
const PROMPT_PLATE_ALPHA = 0.8;
const PROMPT_PLATE_PAD_X = 4;
const PROMPT_PLATE_PAD_Y = 1;

const SHINE = { r: 255, g: 255, b: 255 };

const SPARKLE_COUNT = 12;
/** Blue's "!" is an 11x11 window and a two-row tail. */
const RIVAL_MARK_HEIGHT = 13;
const SPARKLE_INK = 0xfff6c8;
const PARTNER_STARTERS: readonly PartnerSpeciesId[] = ['bulbasaur', 'charmander', 'squirtle'];

/** The tagline, as the front page says it. */
const TAGLINE_TEXT = 'GRAB THE LOOT. BEAT THE CLOCK. LEG IT.';

/** One canvas the logo is stamped into, and the pixels the shine may light. */
interface Logo {
  readonly key: string;
  readonly canvas: HTMLCanvasElement;
  readonly base: ImageData;
  /** Indexes of the pixels that are the name's own fill, which is all a shine lights. */
  readonly fill: Uint8Array;
  /** Where the name's fill sits inside the canvas, for the shine's slant. */
  readonly name: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
}

export class TitleScene extends Phaser.Scene {
  private hasStarted = false;
  /** YOUR NAME?, while it is being asked over the title (`names/`). */
  private naming: MenuOverlay | null = null;
  /** While the device's name is being made sure of on the way in (`keepName`). */
  private keepingName = false;
  /** Which showing of the title this is: an answer for an earlier one is dropped. */
  private sitting = 0;
  /**
   * The key hint under the menu, its keys as keycaps; it pulses until
   * something is chosen. Its words change (`setPrompt`), so it is drawn again
   * from `promptText` where `promptAt` says, as one of the menu's objects.
   */
  private prompt: KeyedLine | null = null;
  private promptText = '';
  private promptAt: { readonly x: number; readonly y: number } | null = null;
  /**
   * The dark band the hint is set on. Over the drifting town its pale words
   * were lost on the pale roofs and paths, worst as the touch pad's D-PAD
   * CHOOSES · OK SELECTS (the mobile lane, 25 Nov 2026). Dusk, not the
   * buttons' cream, and with no rim, so it never reads as a fifth button.
   */
  private promptPlate: Phaser.GameObjects.Graphics | null = null;
  private built: Phaser.GameObjects.GameObject[] = [];
  /** The menu's own objects, so moving the cursor redraws the menu and nothing under it. */
  private menuBuilt: Phaser.GameObjects.GameObject[] = [];
  /** The logo, its glint and the tagline: with the menu, what HELP or SETTINGS hides (`cover`). */
  private faceBuilt: Phaser.GameObjects.GameObject[] = [];
  /**
   * Whether a screen - HELP, SETTINGS, FEEDBACK - is open over the title,
   * which pauses it. The town drifts on under the screen's dim, but the logo
   * and the menu go: read through the dim, CONTINUE and MAKE A MAP stood
   * between HELP's cards as if they were HELP's own, and SETTINGS' one board
   * sat on the logo as part of it (the menus hunt, 2 Dec 2026).
   */
  private covered = false;
  private titleBottom = 0;
  private readonly saveManager = new SaveManager();
  private summary: SaveSummary = { kind: 'none' };
  /**
   * The explorer run's save, read through a manager pinned to that slot: the
   * title has to say whether there is one to carry on without switching the
   * game into it.
   */
  private readonly playtestSaveManager = new SaveManager(undefined, 'playtest');
  private playtestSummary: SaveSummary = { kind: 'none' };
  /** Whether the beta's reset took this device's game and the title still owes word of it (`save/betaReset.ts`). */
  private restarted = false;
  private menu: TitleMenu = titleMenu({ kind: 'none' });
  private choice: TitleChoiceId = 'new';
  private redrawPending = false;
  /** Each choice's plate and what is written on it, which a press puts down (`canvasDip.ts`), and how proud of its shadow it stands. */
  private plates = new Map<TitleChoiceId, { readonly things: readonly { y: number }[]; readonly lift: number }>();
  /** While the plate just pressed is still down: its menu is about to be drawn again. */
  private platePressed = false;

  /** When this visit began: everything that moves is a function of the time since. */
  private bornAt = 0;
  /** People who asked their system for less motion get the picture, still. */
  private still = false;
  private townLayers: Phaser.Tilemaps.TilemapLayer[] = [];
  private townSpan = 0;
  /** TEAM PLANET's cloud and ship, over the town of a save that has not won it all back. */
  private overcast: TitleOvercast | null = null;
  private orbit: TitleOrbit | null = null;
  private townStart = 0;
  private sky!: Phaser.GameObjects.Graphics;
  private glint!: Phaser.GameObjects.Graphics;
  private trainer!: Phaser.GameObjects.Sprite;
  private partner!: Phaser.GameObjects.Sprite;
  private rival!: Phaser.GameObjects.Sprite;
  private rivalMark!: Phaser.GameObjects.Graphics;
  private partnerSpecies: PartnerSpeciesId = 'charmander';
  private chaseHeading: 1 | -1 | 0 = 0;
  private logo: Logo | null = null;
  private shineAt: number | null = null;
  /** Where the logo was put on screen, for the glint the shine leaves on it. */
  private logoAt = { x: 0, y: 0 };
  private cursor: { graphics: Phaser.GameObjects.Graphics; x: number; y: number } | null = null;

  /** The title's menu and where its cursor is, for test mode's `describe()` (`dev/testDescribe.ts`). */
  public describeForTest(): SceneDescription {
    return {
      question: this.menu.question ?? null,
      ...(this.menu.notice ? { notice: this.menu.notice } : {}),
      choices: this.menu.choices.map((choice) => ({
        label: choice.label,
        ...(choice.detail ? { detail: choice.detail } : {}),
        ...(choice.enabled ? {} : { off: true }),
        ...(choice.id === this.choice ? { cursor: true } : {}),
      })),
      naming: this.naming !== null,
      ...(this.keepingName ? { asking: true } : {}),
    };
  }

  public constructor() {
    super('title');
  }

  public create(): void {
    this.hasStarted = false;
    this.naming = null;
    this.keepingName = false;
    this.platePressed = false;
    this.sitting += 1;
    this.redrawPending = false;
    this.built = [];
    this.menuBuilt = [];
    this.faceBuilt = [];
    this.covered = false;
    this.prompt = null;
    this.promptText = '';
    this.promptAt = null;
    // The title is the one screen both games are reached from, so it is where
    // the slot is set - every ordinary path leaves it on the ordinary save, and
    // only the playtest row moves it. That is what makes an explorer run
    // unreachable by accident rather than merely unlikely.
    setActiveSaveSlot('normal');
    // GitHub sends the map reviewer back to the game's own address; the
    // review list is where they were going, so they go straight there.
    if (isReviewReturn()) {
      this.hasStarted = true;
      if (takeSignInDestination() === 'stats') {
        this.scene.start('stats', { signIn: true });
      } else {
        this.scene.start('mapmaker', { review: true });
      }
      return;
    }
    // The owner's play stats, opened by address (`?stats`), once.
    if (isStatsRequest()) {
      forgetStatsRequest();
      this.hasStarted = true;
      this.scene.start('stats');
      return;
    }
    // Asked once per visit, not per frame: the summary reads the whole save.
    this.summary = this.saveManager.describe();
    this.playtestSummary = this.playtestSaveManager.describe();
    // The worker composing the vale deals this save's board next, for CONTINUE;
    // or, with no save to continue, paints the pit's floor a new game opens on.
    prebuildStandingBoard(this.summary.kind === 'game' ? this.summary.board : undefined);
    prebuildPitFloor(this.summary.kind === 'game' ? undefined : { light: windowLight(new Date()), progress: DEFAULT_RAID_PROGRESS });
    // `?playtest` goes straight into the explorer run, resumed if there is one
    // (`dev/playtestMode.ts`), once: the address forgets it on the way in.
    if (isPlaytestRequest()) {
      forgetPlaytestRequest();
      this.hasStarted = true;
      this.startPlaytestRun(this.playtestSummary.kind !== 'game');
      return;
    }
    this.restarted = owesResetNotice(this.summary.kind !== 'none');
    this.menu = this.menuNow();
    this.choice = this.menu.initial;
    this.askWhetherTheRaidIsLeft();
    this.bornAt = this.time.now;
    this.still = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    // Your own partner runs at your heel; a new player sees one of the three
    // they are about to choose between.
    const saved = this.summary.kind === 'game' ? this.summary.partner : undefined;
    this.partnerSpecies = saved && isPartnerSpecies(saved)
      ? saved
      : PARTNER_STARTERS[Math.floor(Math.random() * PARTNER_STARTERS.length)];
    this.logo = this.makeLogo();
    this.build();
    this.cameras.main.fadeIn(420, 10, 20, 40);

    const relayout = () => this.rebuild();
    this.scale.on?.(Phaser.Scale.Events.RESIZE, relayout);
    const cover = () => this.cover(true);
    const uncover = () => this.cover(false);
    this.events.on(Phaser.Scenes.Events.PAUSE, cover);
    this.events.on(Phaser.Scenes.Events.RESUME, uncover);
    const keyboard = this.input.keyboard;
    const onKey = (key: string, act: () => void) => keyboard?.on(`keydown-${key}`, act);
    onKey('ENTER', () => this.chooseSelected());
    onKey('SPACE', () => this.chooseSelected());
    onKey('UP', () => this.moveCursor(-1));
    onKey('DOWN', () => this.moveCursor(1));
    onKey('W', () => this.moveCursor(-1));
    onKey('S', () => this.moveCursor(1));
    onKey('LEFT', () => this.moveAcross(-1));
    onKey('RIGHT', () => this.moveAcross(1));
    onKey('A', () => this.moveAcross(-1));
    onKey('D', () => this.moveAcross(1));
    onKey('ESC', () => this.backOut());
    onKey(MUTE_KEY, () => audioManager.toggleMute());
    // Asked for now, and heard with the first thing pressed. It goes on into
    // whatever that starts: a film TEAM PLANET cut it short in, or the harbour.
    void audioManager.startTheme('title');
    void audioManager.prepareTheme('title').then(() => audioManager.prepareTheme('robbery'));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.naming?.destroy();
      this.naming = null;
      this.overcast?.destroy();
      this.overcast = null;
      this.orbit?.destroy();
      this.orbit = null;
      this.sitting += 1;
      this.scale.off?.(Phaser.Scale.Events.RESIZE, relayout);
      this.events.off(Phaser.Scenes.Events.PAUSE, cover);
      this.events.off(Phaser.Scenes.Events.RESUME, uncover);
      keyboard?.removeAllListeners();
      if (this.logo && this.textures.exists(this.logo.key)) {
        this.textures.remove(this.logo.key);
      }
      this.logo = null;
    });
  }

  public update(time: number): void {
    if (!this.prompt) {
      return;
    }
    const since = time - this.bornAt;
    this.animate(this.still ? 0 : since);
    if (this.hasStarted) {
      return;
    }
    const pulse = (Math.sin(time / 260) + 1) / 2;
    this.prompt.container.setAlpha(0.7 + pulse * 0.3);
  }

  /** The hint says `text`, drawn again on its band, shown or hidden as the menu is. */
  private setPrompt(text: string): void {
    const before = this.prompt?.container;
    const at = this.promptAt;
    this.promptText = text;
    if (!at) {
      return;
    }
    const shown = before ? before.visible : true;
    if (before) {
      this.menuBuilt = this.menuBuilt.filter((object) => object !== before);
      before.destroy();
    }
    this.prompt = addKeyedLine(this, at.x, at.y, text, PROMPT_STYLE, [0.5, 0]);
    this.prompt.container.setDepth(11).setVisible(shown);
    this.trackMenu(this.prompt.container);
    this.drawPromptPlate();
  }

  private rebuild(): void {
    const label = this.hasStarted ? this.promptText : null;
    for (const object of [...this.built, ...this.menuBuilt]) {
      object.destroy();
    }
    this.built = [];
    this.menuBuilt = [];
    this.faceBuilt = [];
    this.build();
    if (label) {
      this.setPrompt(label);
    }
  }

  private rebuildMenu(): void {
    for (const object of this.menuBuilt) {
      object.destroy();
    }
    this.menuBuilt = [];
    this.createMenu(this.scale.width, this.scale.height, this.titleBottom);
    this.animate(this.still ? 0 : this.time.now - this.bornAt);
    this.cover(this.covered);
  }

  /** Hides the logo, the tagline and the menu while a screen is open over the title, and shows them again after. */
  private cover(covered: boolean): void {
    this.covered = covered;
    for (const object of [...this.faceBuilt, ...this.menuBuilt]) {
      (object as unknown as Phaser.GameObjects.Components.Visible).setVisible(!covered);
    }
    this.overcast?.setVisible(!covered);
    this.orbit?.setVisible(!covered);
  }

  /** Drawn to the live screen size, on whole pixels. */
  private build(): void {
    const width = this.scale.width;
    const height = this.scale.height;
    this.drawTown(width, height);
    this.drawDusk(width, height);
    this.sky = this.track(this.add.graphics().setDepth(6));
    this.glint = this.trackFace(this.add.graphics().setDepth(12));
    this.createChase(height);
    this.titleBottom = this.createTitle(width, height);
    this.createMenu(width, height, this.titleBottom);
    this.hangTheShip(width, height);
    this.animate(this.still ? 0 : this.time.now - this.bornAt);
    this.cover(this.covered);
  }

  /** Over the town of a save that has not won it all back yet (`ui/titleOvercast.ts`). */
  private hangTheShip(width: number, height: number): void {
    const again = this.overcast !== null;
    this.overcast?.destroy();
    this.overcast = null;
    this.orbit?.destroy();
    this.orbit = this.summary.kind === 'game' && this.summary.ended && !this.still ? new TitleOrbit(this, { width, height }) : null;
    const home = this.shipOverhead();
    if (home !== undefined) {
      const [top] = layoutTitleMenu(this.menuNow(), width, height, this.titleBottom).rows;
      this.overcast = new TitleOvercast(this, { width, height }, mooring({ width, height }, this.titleBottom, top), home);
      if (again || this.still) {
        this.overcast.atOnce();
      }
    }
  }

  private track<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.built.push(object);
    return object;
  }

  private trackFace<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.faceBuilt.push(object);
    return this.track(object);
  }

  private trackMenu<T extends Phaser.GameObjects.GameObject>(object: T): T {
    this.menuBuilt.push(object);
    return object;
  }

  // -- the town --------------------------------------------------------------

  /**
   * A band of the real map, the whole width of the town, laid once and slid
   * under the screen a pixel at a time. The tiles are never scaled, so they
   * stay whole on any stage.
   */
  private drawTown(width: number, height: number): void {
    // Cut from the map ahead of time (`ui/titleTown.ts`): building Viridian City here was half a second of the boot.
    const band = TITLE_TOWN_BAND;
    const columns = band.width;
    const rows = band.rows;
    const tilemap = this.make.tilemap({ width: columns, height: rows, tileWidth: TILE_SIZE, tileHeight: TILE_SIZE });
    const sheets = band.sources.map((source) => {
      const sheet = tilemap.addTilesetImage(source.textureKey, source.textureKey, TILE_SIZE, TILE_SIZE, 0, 0, source.firstIndex);
      if (!sheet) {
        throw new Error(`Tileset '${source.textureKey}' failed to load.`);
      }
      return sheet;
    });

    const backing = this.add.graphics().setDepth(-1);
    backing.fillStyle(DUSK, 1);
    backing.fillRect(0, 0, width, height);
    this.track(backing);

    const originY = Math.floor((height - rows * TILE_SIZE) / 2);
    this.townLayers = [];
    let depth = 0;
    for (const layer of band.layers) {
      const created = tilemap.createBlankLayer(layer.name, sheets, 0, originY);
      if (!created) {
        throw new Error(`Tilemap layer '${layer.name}' failed to initialize.`);
      }
      created.putTilesAt(layer.tiles, 0, 0);
      created.forEachTile((tile) => {
        const tint = layer.tints[tile.y]?.[tile.x] ?? -1;
        if (tint >= 0) {
          tile.tint = tint;
        }
      });
      created.setDepth(depth);
      depth += 1;
      this.townLayers.push(this.track(created));
    }
    this.track(tilemap as unknown as Phaser.GameObjects.GameObject);
    this.townSpan = Math.max(0, columns * TILE_SIZE - width);
    // The first thing seen is the gym and the main street, not the wood at the town's edge.
    this.townStart = Math.min(this.townSpan, Math.max(0, Math.round(columns * TILE_SIZE * 0.42 - width / 2)));
  }

  /** Dusk, in stepped bands: heavy over the sky-end of the screen, lightest just under the middle. */
  private drawDusk(width: number, height: number): void {
    const dusk = this.add.graphics().setDepth(5);
    for (const band of duskBands(height)) {
      dusk.fillStyle(DUSK, band.alpha);
      dusk.fillRect(0, band.y, width, band.height);
    }
    for (const band of vignetteBands()) {
      dusk.fillStyle(DUSK, band.alpha);
      dusk.fillRect(band.inset, 0, band.width, height);
      dusk.fillRect(width - band.inset - band.width, 0, band.width, height);
    }
    this.track(dusk);
  }

  // -- the chase ---------------------------------------------------------------

  private createChase(height: number): void {
    // A figure's frame is 16x32 with its soles on row 27; the follower's is
    // 32x32 with its feet on row 29. Both stand on the same line of the road.
    const frameBottom = height;
    // The trainer is Red until the save has dressed them: then it is their own look.
    const look = this.summary.kind === 'game' ? this.summary.look : undefined;
    const honours = this.summary.kind === 'game' ? (this.summary.honours ?? []) : [];
    const trainerKey = look ? lookTexture(this, look, null, honours) : characterDesignTextureKey('protagonist-red');
    const rivalKey = characterDesignTextureKey('blue');
    this.trainer = this.track(this.add.sprite(-100, frameBottom, trainerKey).setOrigin(0.5, 1).setDepth(7));
    this.rival = this.track(this.add.sprite(-100, frameBottom, rivalKey).setOrigin(0.5, 1).setDepth(7));
    this.partner = this.track(
      this.add
        .sprite(-100, frameBottom + CHARACTER_FEET_PIXEL_Y - PARTNER_FEET_PIXEL_Y, partnerTextureKey(this.partnerSpecies))
        .setOrigin(0.5, 1)
        .setDepth(7),
    );
    // Blue's "!": the mark a trainer shows when they have seen you.
    this.rivalMark = this.track(this.add.graphics().setDepth(7));
    this.rivalMark.fillStyle(WINDOW_BORDER, 1);
    this.rivalMark.fillRect(1, 0, 9, 1);
    this.rivalMark.fillRect(1, 10, 9, 1);
    this.rivalMark.fillRect(0, 1, 1, 9);
    this.rivalMark.fillRect(10, 1, 1, 9);
    this.rivalMark.fillRect(4, 11, 3, 1);
    this.rivalMark.fillRect(5, 12, 1, 1);
    this.rivalMark.fillStyle(0xffffff, 1);
    this.rivalMark.fillRect(1, 1, 9, 9);
    this.rivalMark.fillStyle(RAID_RED, 1);
    this.rivalMark.fillRect(5, 2, 1, 5);
    this.rivalMark.fillRect(5, 8, 1, 1);
    this.chaseHeading = 0;
    for (const figure of [this.trainer, this.rival, this.partner, this.rivalMark]) {
      figure.setVisible(false);
    }
  }

  private placeChase(since: number): void {
    const width = this.scale.width;
    const chase = this.still || this.hasStarted ? null : chaseAt(since, width);
    const running = chase?.running === true;
    for (const figure of [this.trainer, this.rival, this.partner, this.rivalMark]) {
      figure.setVisible(running);
    }
    if (!chase || !running) {
      this.chaseHeading = 0;
      return;
    }
    if (chase.heading !== this.chaseHeading) {
      this.chaseHeading = chase.heading;
      const direction = chase.heading === 1 ? 'right' : 'left';
      for (const figure of [this.trainer, this.rival]) {
        const key = lookWalkKey(figure.texture.key, direction);
        figure.play({ key, frameRate: 14, repeat: -1 });
      }
    }
    this.trainer.setX(chase.trainerX);
    this.rival.setX(chase.rivalX);
    this.partner.setX(chase.partnerX);
    this.partner.setFrame(partnerFrame(chase.heading === 1 ? 'right' : 'left', (Math.floor(since / 130) % 2) as 0 | 1));
    // Over Blue's head, a pixel clear of it, hopping a pixel as a seen-you mark does.
    const hop = Math.floor(since / 250) % 2;
    const head = this.rival.y - CHARACTER_FRAME_HEIGHT + getCharacterDesign('blue').headPixelY;
    this.rivalMark.setPosition(chase.rivalX - 5, head - RIVAL_MARK_HEIGHT - 1 - hop);
  }

  // -- the name ------------------------------------------------------------------

  /**
   * The logo: ESCAPE FROM in mint over PALLET TOWN in banded gold, each rimmed,
   * edged and stood up off the town by the depth under it. Built once a visit
   * into a canvas the shine can re-light without redrawing anything else.
   */
  private makeLogo(): Logo {
    // For as long as their ship is over the town, it is theirs, and the sign says so.
    return this.shipOverhead() === undefined ? this.townLogo() : this.theirLogo();
  }

  /** PLANET TOWN, as TEAM PLANET left it (`film/titleShot.ts`). */
  private theirLogo(): Logo {
    const { picture, faces, name } = planetLogo();
    const canvas = document.createElement('canvas');
    canvas.width = picture.width;
    canvas.height = picture.height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.putImageData(new ImageData(new Uint8ClampedArray(picture.data.buffer as ArrayBuffer), picture.width, picture.height), 0, 0);
    return this.hangLogo(canvas, context.getImageData(0, 0, canvas.width, canvas.height), faces, name);
  }

  private hangLogo(canvas: HTMLCanvasElement, base: ImageData, fill: Uint8Array, name: Logo['name']): Logo {
    const key = 'title-logo';
    if (this.textures.exists(key)) {
      this.textures.remove(key);
    }
    this.textures.addCanvas(key, canvas);
    this.shineAt = null;
    return { key, canvas, base, fill, name };
  }

  /** How much of its ring the ship over the town is without, or nothing with no ship there. */
  private shipOverhead(): number | undefined {
    return this.summary.kind === 'game' ? this.summary.piecesHome : undefined;
  }

  private townLogo(): Logo {
    const name = letteringMask(this, 'PALLET TOWN', `${NAME_SIZE}px`);
    const overline = letteringMask(this, 'ESCAPE FROM', `${OVERLINE_SIZE}px`);
    const pad = LOGO_PAD;
    const width = Math.max(name.width, overline.width) + pad * 2;
    const overlineY = pad;
    const nameX = Math.round((width - name.width) / 2);
    const nameY = overlineY + overline.height + LOGO_GAP;
    const height = nameY + name.height + NAME_DEPTH_PX + pad;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;

    // The name: an edge round everything, the rim inside it, the depth below.
    stampMask(context, name, NAME_EDGE, nameX, nameY, 2, NAME_DEPTH_PX);
    stampMask(context, name, NAME_DEPTH, nameX, nameY, 1, NAME_DEPTH_PX - 1);
    stampMask(context, name, NAME_RIM, nameX, nameY, 1, 0);
    // The fill, banded top to bottom.
    const fill = document.createElement('canvas');
    fill.width = name.width;
    fill.height = name.height;
    const fillContext = fill.getContext('2d')!;
    NAME_FILL.forEach((color, index) => {
      const from = Math.round(name.height * NAME_BANDS[index]);
      const to = Math.round(name.height * NAME_BANDS[index + 1]);
      fillContext.fillStyle = color;
      fillContext.fillRect(0, from, name.width, to - from);
    });
    fillContext.globalCompositeOperation = 'destination-in';
    fillContext.drawImage(name, 0, 0);
    context.drawImage(fill, nameX, nameY);

    // ESCAPE FROM: mint, edged, and a pixel of depth.
    const overlineX = Math.round((width - overline.width) / 2);
    stampMask(context, overline, NAME_EDGE, overlineX, overlineY, 1, 1);
    context.drawImage(tintedMask(overline, OVERLINE_FILL), overlineX, overlineY);

    const base = context.getImageData(0, 0, width, height);
    const nameMask = name.getContext('2d')!.getImageData(0, 0, name.width, name.height).data;
    const fillPixels = new Uint8Array(width * height);
    for (let y = 0; y < name.height; y += 1) {
      for (let x = 0; x < name.width; x += 1) {
        if (nameMask[(y * name.width + x) * 4 + 3] === 255) {
          fillPixels[(nameY + y) * width + nameX + x] = 1;
        }
      }
    }
    return this.hangLogo(canvas, base, fillPixels, { x: nameX, y: nameY, width: name.width, height: name.height });
  }

  /** Re-lights the name for a shine whose foot is on `column`, or puts it back. */
  private shine(column: number | null): void {
    const logo = this.logo;
    if (!logo || column === this.shineAt) {
      return;
    }
    this.shineAt = column;
    const context = logo.canvas.getContext('2d')!;
    if (column === null) {
      context.putImageData(logo.base, 0, 0);
    } else {
      const lit = new ImageData(new Uint8ClampedArray(logo.base.data), logo.base.width, logo.base.height);
      const { x: nameX, y: nameY, height } = logo.name;
      for (let index = 0; index < logo.fill.length; index += 1) {
        if (!logo.fill[index]) {
          continue;
        }
        const x = (index % logo.base.width) - nameX;
        const y = Math.floor(index / logo.base.width) - nameY;
        const strength = shineStrength(column, x, y, height);
        if (strength > 0) {
          const at = index * 4;
          lit.data[at] += Math.round((SHINE.r - lit.data[at]) * strength);
          lit.data[at + 1] += Math.round((SHINE.g - lit.data[at + 1]) * strength);
          lit.data[at + 2] += Math.round((SHINE.b - lit.data[at + 2]) * strength);
        }
      }
      context.putImageData(lit, 0, 0);
    }
    (this.textures.get(logo.key) as Phaser.Textures.CanvasTexture).refresh();
  }

  /** The words the canvas text draws, edged a pixel all round so they read over the town. */
  private edgedWords(
    x: number,
    y: number,
    text: string,
    color: string,
    fontSize: string,
    depth: number,
    keep: <T extends Phaser.GameObjects.GameObject>(object: T) => T,
  ): Phaser.GameObjects.Text[] {
    const style = { fontFamily: GAME_FONT, fontSize, color: '#0a1428' };
    const words: Phaser.GameObjects.Text[] = [];
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]] as const) {
      words.push(keep(this.add.text(x + dx, y + dy, text, style).setOrigin(0.5, 0).setDepth(depth)));
    }
    words.push(keep(this.add.text(x, y, text, { ...style, color }).setOrigin(0.5, 0).setDepth(depth)));
    return words;
  }

  /** The logo and the tagline under it. Returns the bottom of both. */
  private createTitle(width: number, height: number): number {
    const logo = this.logo!;
    const { x: left, y: top } = logoAt(width, height, logo.canvas.width);
    this.trackFace(this.add.image(left, top, logo.key).setOrigin(0, 0).setDepth(10));
    this.logoAt = { x: left, y: top };
    const logoBottom = top + logo.canvas.height;

    const centre = Math.floor(width / 2);
    const taglineY = logoBottom + 2;
    this.edgedWords(centre, taglineY, TAGLINE_TEXT, TAGLINE, CHIP_FONT_SIZE, 10, (object) => this.trackFace(object));

    return taglineY + 10;
  }

  // -- every frame -------------------------------------------------------------

  private animate(since: number): void {
    const drift = townDrift(since, this.townSpan, this.townStart);
    for (const layer of this.townLayers) {
      layer.setX(-drift);
    }
    this.overcast?.update(since);
    this.orbit?.update(since);
    this.drawSky(since);
    this.placeChase(since);
    if (this.logo) {
      const { name } = this.logo;
      this.shine(this.still ? null : shineColumn(since, name.width, name.height));
      // The glint sits on the last letter's top-right shoulder.
      this.glint.clear();
      const size = this.still ? 0 : logoGlint(since, name.width, name.height);
      const glintX = this.logoAt.x + name.x + name.width - 2;
      const glintY = this.logoAt.y + name.y + 1;
      for (const [dx, dy] of sparklePixels(size)) {
        this.glint.fillStyle(dx === 0 && dy === 0 ? 0xffffff : SPARKLE_INK, 1);
        this.glint.fillRect(glintX + dx, glintY + dy, 1, 1);
      }
    }
    if (this.cursor) {
      this.cursor.graphics.setX(this.still ? 0 : cursorNudge(since));
    }
  }

  /** Sparkles, each one somewhere new every time it comes back. */
  private drawSky(since: number): void {
    const sky = this.sky;
    sky.clear();
    if (this.still) {
      return;
    }
    const width = this.scale.width;
    const height = this.scale.height;
    for (let index = 0; index < SPARKLE_COUNT; index += 1) {
      const period = 2_600 + Math.floor(hash01(index, 7) * 2_400);
      const phase = Math.floor(hash01(index, 11) * period);
      const sparkle = sparkleAt(since, period, phase);
      if (sparkle.size === 0) {
        continue;
      }
      // Anywhere but the very edges; the windows are drawn over them anyway.
      const x = 6 + Math.floor(hash01(index, sparkle.cycle, 1) * (width - 12));
      const y = 6 + Math.floor(hash01(index, sparkle.cycle, 2) * (height - 12));
      for (const [dx, dy] of sparklePixels(sparkle.size)) {
        // White at the heart, warm towards the tips.
        sky.fillStyle(dx === 0 && dy === 0 ? 0xffffff : SPARKLE_INK, 1);
        sky.fillRect(x + dx, y + dy, 1, 1);
      }
    }
  }

  // -- the menu ------------------------------------------------------------------

  /**
   * The choices, on the game's cream window, with the drawn menu cursor beside
   * the one the keys are on. What each says and where it sits is
   * `ui/titleMenu.ts`; this only paints it. A choice that would do nothing is
   * drawn dim and gives the cursor nothing to land on, so a first-time player
   * sees CONTINUE is not there rather than being offered it. Every window
   * casts a shadow on the town under it, and the chosen one stands a pixel
   * proud of it.
   */
  private createMenu(width: number, height: number, titleBottom: number): void {
    // The chase has the foot of the screen; the menu stands clear of it.
    const layout = layoutTitleMenu(this.menu, width, height - CHASE_LANE, titleBottom);
    const keep = <T extends Phaser.GameObjects.GameObject>(object: T): T => this.trackMenu(object);
    this.cursor = null;
    this.plates.clear();
    const heading = this.menu.question ?? this.menu.notice;
    if (heading && layout.question) {
      // Set high in its band, so its edge stands three pixels clear of the
      // first choice's plate rather than one (visual hunt, 5 Dec 2026).
      this.edgedWords(layout.question.x, layout.question.y - 9, heading, TITLE_MAIN, DIALOG_FONT_SIZE, 11, keep);
    }
    for (const row of layout.rows) {
      const choice = this.menu.choices.find((candidate) => candidate.id === row.id)!;
      const selected = row.id === this.choice && choice.enabled;
      const lift = selected ? 1 : 0;
      const shadow = this.add.graphics().setDepth(9);
      shadow.fillStyle(PLATE_INK, SHADOW_ALPHA);
      shadow.fillRect(row.x + 1, row.y + 2, row.width, row.height);
      this.trackMenu(shadow);
      const bar = this.add.graphics().setDepth(10);
      const raised: TitleRow = { ...row, y: row.y - lift };
      // The pop-ups' framed window: lit paper under the cursor, sunk paper for
      // a choice that would do nothing. The chosen one was mint and the dim one
      // khaki, two colours no other window in the game used (critic sweep,
      // 25 Nov 2026).
      drawFramedWindow(bar, raised, !choice.enabled ? UI.paperSunk.value : selected ? UI.paperLit.value : UI.paper.value);
      this.trackMenu(bar);
      if (selected) {
        const cursor = this.add.graphics().setDepth(11);
        const cursorY = raised.y + (choice.detail ? DETAIL_LABEL_Y : Math.round(raised.height / 2)) - 2;
        drawMenuCursor(cursor, raised.x + 6, cursorY, UI.cursor.value);
        this.cursor = { graphics: this.trackMenu(cursor), x: raised.x + 6, y: cursorY };
      }
      const ink = choice.enabled ? WINDOW_INK : UI.inkSoft.css;
      const labelY = raised.y + (choice.detail ? DETAIL_LABEL_Y : Math.round(raised.height / 2));
      const plate: { y: number }[] = [bar, ...(selected && this.cursor ? [this.cursor.graphics] : [])];
      this.plates.set(row.id, { things: plate, lift });
      plate.push(this.trackMenu(
        this.add
          .text(raised.x + Math.round(raised.width / 2), labelY, choice.label, {
            align: 'center',
            color: ink,
            fontFamily: GAME_FONT,
            fontSize: DIALOG_FONT_SIZE,
          })
          .setOrigin(0.5)
          .setDepth(11),
      ));
      if (choice.detail) {
        plate.push(this.trackMenu(
          this.add
            .text(raised.x + Math.round(raised.width / 2), raised.y + DETAIL_LINE_Y, choice.detail, {
              align: 'center',
              color: ink,
              fontFamily: GAME_FONT,
              fontSize: CHIP_FONT_SIZE,
            })
            .setOrigin(0.5)
            .setDepth(11),
        ));
      }
      if (choice.enabled) {
        const hit = this.add
          .zone(row.x, row.y - 1, row.width, row.height + 1)
          .setOrigin(0, 0)
          .setDepth(12)
          .setInteractive({ useHandCursor: true });
        // A finger's press comes before its over (`aimedThere`): a press that
        // asked a second question must not be followed by an over that points
        // back at the row that asked it, under a question that has no such row.
        hit.on(Phaser.Input.Events.POINTER_OVER, (pointer: Phaser.Input.Pointer) => {
          if (aimedThere(pointer)) {
            this.pointTo(row.id);
          }
        });
        hit.on(Phaser.Input.Events.POINTER_DOWN, () => {
          if (this.platePressed) {
            return;
          }
          this.choice = row.id;
          this.chooseSelected();
        });
        this.trackMenu(hit);
      }
    }
    this.promptPlate = keep(this.add.graphics().setDepth(11));
    this.prompt = null;
    this.promptAt = { x: layout.hint.x, y: layout.hint.y - 6 };
    this.setPrompt(titleHint(this.menu, this.choice));
    this.menuShown(!this.naming);
  }

  /**
   * The title's buttons and hint, hidden while YOUR NAME? is up over them: a
   * strip of NEW GAME showed under its panel, and the hint named keys that
   * panel had taken (the cynic's row 23).
   */
  private menuShown(shown: boolean): void {
    for (const object of this.menuBuilt) {
      (object as unknown as Partial<Phaser.GameObjects.Components.Visible>).setVisible?.(shown);
    }
  }

  /** The hint's band, as wide as its words and a little more. */
  private drawPromptPlate(): void {
    const line = this.prompt;
    if (!this.promptPlate || !line) {
      return;
    }
    // A line's measured width ends with the gap after its last letter, which
    // left the band a few pixels wider on the right than on the left; a line
    // ending on a keycap ends on the cap's own edge.
    const left = Math.round(line.container.x) - Math.round(line.width / 2);
    const inked = line.width - (/\]\s*$/.test(this.promptText) ? 0 : letterGap(Number.parseInt(CHIP_FONT_SIZE, 10)));
    this.promptPlate
      .clear()
      .fillStyle(PLATE_INK, PROMPT_PLATE_ALPHA)
      .fillRect(left - PROMPT_PLATE_PAD_X, Math.round(line.container.y) - PROMPT_PLATE_PAD_Y, inked + PROMPT_PLATE_PAD_X * 2, line.height + PROMPT_PLATE_PAD_Y * 2);
  }

  private pointTo(choice: TitleChoiceId): void {
    if (this.hasStarted || this.choice === choice) {
      return;
    }
    this.choice = choice;
    this.redraw();
  }

  /**
   * Draws the menu again on the next tick. It is asked for from a pointer
   * handler, and a redraw destroys the very zone that raised the event - so it
   * waits for the handler to finish rather than pulling the object out from
   * under it.
   */
  private redraw(): void {
    // A plate just pressed in is seen in before the next menu is drawn over it.
    if (this.redrawPending || this.platePressed) {
      return;
    }
    this.redrawPending = true;
    this.time.delayedCall(0, () => {
      this.redrawPending = false;
      if (!this.platePressed) {
        this.rebuildMenu();
      }
    });
  }

  /**
   * The plate pressed goes into the page, over its own shadow, and comes back:
   * what was pressed has already been done, and a menu that asks something new
   * is drawn as it comes up.
   */
  private pressPlate(): void {
    const plate = this.plates.get(this.choice);
    if (!plate || this.platePressed || !canvasDips()) {
      return;
    }
    this.platePressed = true;
    // To a pixel under where it would lie flat, from however proud it stood.
    dipCanvas(this.time, plate.things, () => {
      this.platePressed = false;
      if (!this.hasStarted) {
        this.rebuildMenu();
      }
    }, 1 + plate.lift);
  }

  private moveCursor(step: -1 | 1): void {
    if (this.hasStarted || this.keepingName) {
      return;
    }
    const next = moveTitleChoice(this.menu, this.choice, step);
    if (next !== this.choice) {
      this.choice = next;
      void audioManager.playWaking('select');
      this.redraw();
    }
  }

  /** Left and Right: only ever to the choice beside this one. */
  private moveAcross(step: -1 | 1): void {
    if (this.hasStarted || this.keepingName) {
      return;
    }
    const next = moveTitleChoiceAcross(this.menu, this.choice, step);
    if (next !== this.choice) {
      this.choice = next;
      void audioManager.playWaking('select');
      this.redraw();
    }
  }

  /** The menu as the save stands now: a raid still out can be given up, unless another tab is playing it, which is said instead. */
  private menuNow(): TitleMenu {
    const raid = this.summary.kind === 'game' ? this.summary.raidOut : undefined;
    return titleMenu(this.summary, this.restarted, raid === undefined ? null : raidHeartbeat.liveElsewhere(raid) ? 'elsewhere' : 'out');
  }

  /**
   * A tab closed a moment ago still reads as one playing its raid, by its last
   * pulse: the browser is asked whether it is really there, and the raid is
   * offered to be given up once it says not. While it is there it is asked
   * again, so the title does not go on saying so (`saidSo`) once that raid is over.
   */
  private askWhetherTheRaidIsLeft(saidSo = false): void {
    const raid = this.summary.kind === 'game' ? this.summary.raidOut : undefined;
    if (raid === undefined || !raidHeartbeat.liveElsewhere(raid)) {
      if (saidSo) {
        this.lookAtTheSaveAgain();
      }
      return;
    }
    const sitting = this.sitting;
    void raidHeartbeat.stillLiveElsewhere(raid).then((live) => {
      if (sitting !== this.sitting || this.hasStarted) {
        return;
      }
      if (live) {
        this.time.delayedCall(ASK_THE_OTHER_TAB_MS, () => {
          if (sitting === this.sitting && !this.hasStarted) {
            this.askWhetherTheRaidIsLeft(true);
          }
        });
      } else {
        this.lookAtTheSaveAgain();
      }
    });
  }

  /** The menu drawn again off the save as it is now, the cursor where it was; a question being asked is left alone. */
  private lookAtTheSaveAgain(): void {
    if (this.menu.question) {
      return;
    }
    this.summary = this.saveManager.describe();
    this.showMenu(this.menuNow(), this.choice);
  }

  /** Escape on a second question is the answer that changes nothing. */
  private backOut(): void {
    if (this.hasStarted || this.keepingName || !this.menu.question) {
      return;
    }
    const asking = this.menu.choices[0]?.id;
    // Each question backs out to the row that asked it.
    this.showMenu(this.menuNow(), asking === 'keep' ? 'new' : asking === 'keep-raid' ? 'give-up-raid' : 'playtest');
  }

  private showMenu(menu: TitleMenu, choice: TitleChoiceId): void {
    this.menu = menu;
    this.choice = choice;
    this.redraw();
  }

  private chooseSelected(): void {
    if (this.hasStarted || this.keepingName) {
      return;
    }
    // Asked before the plate goes down: a press on a menu that has gone stale
    // is not taken, and must not look as if it was.
    if (this.menuWentStale()) {
      return;
    }
    this.pressPlate();
    if (this.choice === 'continue') {
      this.startGame('continue');
    } else if (this.choice === 'new') {
      if (needsEraseConfirmation(this.summary)) {
        // The key that opened the game is still held down, so the question
        // starts on the answer that changes nothing.
        void audioManager.playWaking('confirm');
        const menu = eraseMenu();
        this.showMenu(menu, menu.initial);
      } else {
        this.startGame('new');
      }
    } else if (this.choice === 'maker') {
      this.startMapMaker();
    } else if (this.choice === 'playtest') {
      if (this.playtestSummary.kind === 'game') {
        void audioManager.playWaking('confirm');
        const menu = playtestMenu();
        this.showMenu(menu, menu.initial);
      } else {
        void audioManager.playWaking('confirm');
        const menu = sandboxMenu();
        this.showMenu(menu, menu.initial);
      }
    } else if (this.choice === 'give-up-raid') {
      void audioManager.playWaking('confirm');
      const menu = giveUpMenu();
      this.showMenu(menu, menu.initial);
    } else if (this.choice === 'give-up') {
      this.startGame('give-up');
    } else if (this.choice === 'keep' || this.choice === 'keep-raid' || this.choice === 'back') {
      this.backOut();
    } else if (this.choice === 'resume-playtest' || this.choice === 'fresh-playtest') {
      this.startGame(this.choice);
    } else {
      this.startGame('new');
    }
  }

  /**
   * Whether a save has come or gone since this menu was drawn, and if so draws
   * it again instead of doing what was pressed. A title can sit open in a tab
   * for as long as it likes while a game is played in another, and NEW GAME on
   * a menu drawn before there was a game erased that game without asking.
   */
  private menuWentStale(): boolean {
    const summary = this.saveManager.describe();
    const playtestSummary = this.playtestSaveManager.describe();
    const raidOf = (each: SaveSummary): string | undefined => (each.kind === 'game' ? each.raidOut : undefined);
    const stale =
      summary.kind !== this.summary.kind || playtestSummary.kind !== this.playtestSummary.kind || raidOf(summary) !== raidOf(this.summary);
    this.summary = summary;
    this.playtestSummary = playtestSummary;
    if (stale) {
      const menu = this.menuNow();
      this.showMenu(menu, menu.initial);
    }
    return stale;
  }

  /**
   * Into the map maker. It touches neither save - drafts are kept under a key
   * of their own (`maker/drafts.ts`) - so the slot is set back to the ordinary
   * game, as every way out of the title that is not the explorer run does.
   */
  private startMapMaker(): void {
    if (this.hasStarted) {
      return;
    }
    this.hasStarted = true;
    setActiveSaveSlot('normal');
    void this.playStartAudio();
    this.cameras.main.fadeOut(180, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.start('mapmaker');
    });
  }

  private startGame(mode: 'continue' | 'give-up' | 'new' | 'resume-playtest' | 'fresh-playtest'): void {
    if (this.hasStarted || this.naming || this.keepingName) {
      return;
    }
    // A name is one each in Pallet Town (`names/`), and a new game is not asked
    // for one on its way in: the hall asks as a raid comes home, and CONTINUE
    // asks anybody who still has none, unless they have said LATER lately
    // (`names/nameDue.ts`). THE BOLTHOLE never asks; it carries the
    // name once there is one (`home/houseName.ts`). Where there is nothing to
    // check names against - a test that did not ask for one - nobody is asked
    // here.
    const service = nameService();
    if (service && (mode === 'continue' || mode === 'give-up' || mode === 'new')) {
      const name = loadPlayerName();
      if (name !== null) {
        this.keepName(service, name, mode);
        return;
      }
      const progress = mode === 'continue' ? this.saveManager.load()?.raidProgress : undefined;
      if (progress && nameMayBeAsked(progress)) {
        this.askName(service, 'continue');
        return;
      }
    }
    this.beginGame(mode);
  }

  /**
   * A device with a name goes on the knock list before it walks anywhere: its
   * house is made sure of here, signing in if it has to (`NameService.keep`),
   * because this is a calm moment - the harbour itself only ever watches, as a
   * bot check that has to ask holds every key and once held a player mid-walk
   * for two minutes (the harbour bug hunt of 10 Nov 2026). A name somebody else
   * has is given up and asked again here, on CONTINUE; a new game, or a raid
   * given up, goes on nameless, to be asked as its raid comes home. No answer is no harm: the
   * game starts, the harbour watches, and the next CONTINUE asks again.
   */
  private keepName(service: NameService, name: string, mode: 'continue' | 'give-up' | 'new'): void {
    this.keepingName = true;
    const sitting = this.sitting;
    const hint = this.promptText;
    this.setPrompt('Asking Pallet Town...');
    service.keep(name).then(
      (claim) => {
        if (sitting !== this.sitting) {
          return;
        }
        this.keepingName = false;
        this.setPrompt(hint);
        if (claim === 'taken' || claim === 'refused') {
          giveUpPlayerName(name);
          if (mode === 'continue') {
            this.askName(service, mode, name);
            return;
          }
        }
        this.beginGame(mode);
      },
      () => {
        if (sitting === this.sitting) {
          this.keepingName = false;
          this.beginGame(mode);
        }
      },
    );
  }

  /** YOUR NAME? over the title (`ui/PlayerNameOverlay.ts`), then the game, named or put off till later. */
  private askName(
    service: NameService,
    mode: 'continue' | 'new',
    takenName: string | null = givenUpPlayerName(),
  ): void {
    void audioManager.playWaking('confirm');
    this.naming = openNameScreen(this, { where: 'continue', service, takenName }, (end) => {
      this.naming = null;
      const progress = end === 'later' ? this.saveManager.load()?.raidProgress : undefined;
      if (progress) {
        this.saveManager.nameAskedLater(missionsDone(progress));
      }
      this.menuShown(true);
      // The screen kept every key to itself, so a key the title saw go down
      // before it opened never came back up here.
      this.input.keyboard?.resetKeys();
      this.beginGame(mode);
    });
    this.menuShown(false);
  }

  private beginGame(mode: 'continue' | 'give-up' | 'new' | 'resume-playtest' | 'fresh-playtest'): void {
    if (this.hasStarted) {
      return;
    }

    this.hasStarted = true;
    void this.playStartAudio();
    this.setPrompt('READY!');
    if (mode === 'new') {
      // A new game opens no doors, so a grid of the vale for the save's is no use to it.
      forgetPrebuiltExcept((opened) => opened.length === 0);
      if (filmsAreShown()) {
        // TEAM PLANET robs the town the player is looking at, from the very
        // picture on the screen (`film/robbery.ts`), and any key goes on. The
        // pit's floor is being painted meanwhile, so less of it is waited for after.
        const stored = this.saveManager.stamp();
        const opening: FilmSceneData<'robbery'> = {
          film: 'robbery',
          told: { titleMs: this.still ? 0 : this.time.now - this.bornAt },
          then: (film) => {
            // Another tab began a game while it played: that one is kept, and offered.
            if (this.saveManager.stamp() !== stored) {
              film.scene.start('title');
              return;
            }
            this.goOn(film, mode);
          },
        };
        this.scene.start('film', opening);
        return;
      }
    }
    this.goOn(this, mode);
  }

  /**
   * Into the game through the portal's cloud, which drifts on while the next
   * scene is built (`ui/cloudPass.ts`); a stepped test game, or a page that
   * cannot animate the cloud, fades to black. `from` is what is on the screen:
   * this title, or the film a new game opens on.
   */
  private goOn(from: Phaser.Scene, mode: 'continue' | 'give-up' | 'new' | 'resume-playtest' | 'fresh-playtest'): void {
    const throughCloud = requestedTestMode() === 'off' && passThroughCloud(from.game, windowLight(new Date()), this.still);
    if (!throughCloud) {
      from.cameras.main.fadeOut(180, 0, 0, 0);
    }
    from.time.delayedCall(180, () => {
      if (mode === 'resume-playtest' || mode === 'fresh-playtest') {
        this.startPlaytestRun(mode === 'fresh-playtest');
        return;
      }
      // Greystone Vale is being composed off the page while the title is up,
      // and the save's board dealt or a new game's pit floor painted
      // (`world/prebuiltCompositions.ts`): the game starts once what it needs
      // is here, the cloud drifting on meanwhile, rather than doing it again
      // on a page that cannot draw until it has. At once when nothing is coming.
      whenPrebuiltSettle(() => {
        if (mode === 'new') {
          // Only reached once the erase question has been answered, or when there
          // was nothing to erase.
          this.saveManager.clear();
          from.scene.start('starter');
          return;
        }
        const savedGame = this.loadOrCreateGame();
        // The harbour works out where a game is picked up: a game that has
        // never jumped, at THE RAID ARENA's rail (`base/continueAtTheRail.ts`).
        from.scene.start(savedGame ? 'base' : 'starter', savedGame ? { savedGame, continued: true, ...(mode === 'give-up' ? { givesUpRaid: true } : {}) } : undefined);
      }, mode === 'new' ? 'floor' : 'board');
    });
  }

  /**
   * Into the explorer run. Everything after this reads and writes the playtest
   * slot, because `SaveManager` resolves its key through the active slot - and
   * the ordinary save is never opened on this path, so nothing about it can be
   * changed by anything the player does in here.
   */
  private startPlaytestRun(fresh: boolean): void {
    setActiveSaveSlot('playtest');
    if (fresh) {
      this.playtestSaveManager.clear();
    }
    let savedGame = this.playtestSaveManager.load();
    if (savedGame) {
      const current = withPlaytestCurrent(savedGame);
      if (current !== savedGame) {
        savedGame = current;
        this.playtestSaveManager.save(savedGame);
      }
    }
    if (!savedGame) {
      this.playtestSaveManager.save(createPlaytestGame());
      savedGame = this.playtestSaveManager.load();
    }
    if (!savedGame) {
      // Storage is unavailable or full. The run is still playable; it simply
      // will not be there next time, which is better than refusing to start.
      this.scene.start('base', { savedGame: createPlaytestGame() });
      return;
    }
    this.scene.start('base', { savedGame });
  }

  private loadOrCreateGame() {
    const savedGame = this.saveManager.load();
    if (savedGame) {
      if (savedGame.stash.ensurePlayable(
        savedGame.starterSpeciesId ? getStarterSpecies(savedGame.starterSpeciesId) : undefined,
      )) {
        this.saveManager.save(savedGame);
      }
      return savedGame;
    }
    return null;
  }

  private async playStartAudio(): Promise<void> {
    await audioManager.activate();
    audioManager.play('confirm');
  }
}
