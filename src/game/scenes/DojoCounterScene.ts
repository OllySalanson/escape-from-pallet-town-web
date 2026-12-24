import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { arenaTabs, cupPoster, rentalPoster, type ArenaFoe, type ArenaWay } from '../arena/arenaBoldView';
import { runPeriod, type DojoRun, type DojoRunMode } from '../arena/arenaRuns';
import { DOJO_TEAM_SIZE, dojoRefusal, flatLevelCopy } from '../arena/boutRules';
import { classBallPixels } from '../arena/classBall';
import { classBoardPoster } from '../arena/classBoard';
import { beltFoe, dojoClass, dojoFoe, headRefusal, regularFoe, STREAK_TO_CHALLENGE, streakOf, type DojoFoe } from '../arena/classes';
import { cupBoardPoster } from '../arena/cupBoard';
import { CUP_RUN_BOUTS, cupCopy, cupFoe, cupOfTheWeek, cupRefusal, cupSideProblem, cupWeek } from '../arena/cups';
import { dojoRegular, dojoRegularsToday } from '../arena/dojoCounter';
import { classOf } from '../arena/dojoRecord';
import { openingCupTeam, openingTeam } from '../arena/openingSide';
import { liveRentalRun, nextRunScored, pairToday, rentalFoe, rentalsToday, rentalTeamProblem, startsNewRun } from '../arena/rentals';
import { arenaMat, paintArenaMat, paintWhoGoes, whoGoesRoom, type ArenaMat, type WhoGoesRoom } from '../base/arenaMatArt';
import { DOJO_SHEET_SOURCE } from '../base/dojoSheet';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import { touchPlay } from '../input/touchPlay';
import { composeLook, PIECE_HEIGHT, PIECE_WIDTH } from '../look/composeLook';
import { sheetPixels, wearablesAtlas } from '../look/lookTexture';
import type { Rgb } from '../base/roomGround';
import type { Pokemon } from '../pokemon';
import { publicAssetUrl } from '../publicAssetUrl';
import { SaveManager, type RestoredGame } from '../save/SaveManager';
import { arenaMatFoot, arenaMatScreen, stockSheet, theirsMarkup, THREE_ARE_GOING, walkingSheet, whoGoesFoot, whoGoesScreen, type ArenaOne, type MatFoe, type MatLook } from '../ui/arenaMat';
import { flyAcross, type Flight } from '../ui/bagFlight';
import { pickerEntries, type PickerEntry } from '../ui/boxPicker';
import { fromMouse } from '../ui/gridArranging';
import { KitRoomStage, LOOK_MS } from '../ui/kitRoomStage';
import { pressesTheRail } from '../ui/kitRoomView';
import { MenuDrag, type DragRef, type DropAnswer } from '../ui/menuDrag';
import { playRefusal } from '../ui/menuMotion';
import { MenuOverlay } from '../ui/MenuOverlay';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { pixelPortrait, pixelScreen } from '../ui/pixelUi';
import { pictureOf } from '../ui/roomFigures';
import { comesHome, lawnPages, leavesLawn, standOnLawn, type Lawn } from '../ui/teamLawn';

/** What the counter hands back to the room: who to fight, and the vault's own Pokémon to copy for it. */
export interface DojoChoice {
  readonly opponent: string;
  readonly team: readonly Pokemon[];
  /** The cup or rental run the bout is part of (`arena/arenaRuns.ts`); absent is a class bout. */
  readonly run?: DojoRun;
}

/** Which of the three ways to fight is open: the mat itself, the cup of the week or today's balls on loan. */
type CounterMode = 'class' | DojoRunMode;

/** What the cursor is on, on the mat: somebody along the wall, a board on it, or yours. */
type Look = 'foe' | DojoRunMode | 'mine';

const FOES = '[data-opponent]';
const WAYS = '[data-mode]';
const MINE = '[data-pick-team]';
const ONES = '[data-mon]';
const MORE = '[data-lawn-page]';
const one = (id: string): string => `[data-mon="${CSS.escape(id)}"]`;
const foeOf = (id: string): string => `[data-opponent="${CSS.escape(id)}"]`;

/**
 * How long the mat is up before ENTER or SPACE has anybody fight: whoever
 * hurried the RECEPTIONIST through her words is still pressing when it comes.
 */
const SETTLED_MS = 450;
/** Theirs, out of three balls and on to the mat one after another, before a hand is on the next key. */
const THROWN: readonly Flight[] = [170, 210, 250].map((ms) => ({ ms, steps: 6, rise: 18 }));
/** Long enough to see the third of them land before the mat is back. */
const ALL_THREE_MS = 420;
/** Whoever fights without a look of their own to wear: the wardrobe is not down yet. */
const STOCK_FIGURE = stockSheet('youngster');
const BELT_FIGURE = stockSheet('black-belt');

export interface DojoCounterSceneData {
  /** Only resume the room when this screen paused it. */
  readonly pausedBase: boolean;
  /** Called once, as FIGHT is pressed, before the room is resumed to start the bout. */
  readonly fight: (choice: DojoChoice) => void;
  /** Open straight onto a run's page: the room does, as a run's bout comes back won. */
  readonly mode?: DojoRunMode;
}

/**
 * Who the player chose last, fought with or not, by stash id, for the page's
 * life: the counter opens on that team again, and nothing about it is ever
 * saved, because a bout keeps nothing but its result.
 */
let lastDojoTeam: readonly string[] = [];

/**
 * THE BATTLE ARENA's counter: the hall's own mat, with today's regulars along
 * the wall and yours across from whoever steps out (`ui/arenaMat.ts` says what
 * and why). One press there is a bout. T, or yours pressed, is the room where
 * who goes is chosen; the cup and the balls on loan hang on the wall, each with
 * its own page in Champion Red (`arena/arenaBoldView.ts`). It writes nothing:
 * FIGHT hands the choice back to the room, which starts the bout on flat-level
 * copies (`arena/boutRules.ts`).
 */
export class DojoCounterScene extends Phaser.Scene implements ProvidesFeedbackContext {
  private overlay: MenuOverlay | undefined;
  private pausedBase = false;
  private fight: ((choice: DojoChoice) => void) | undefined;
  private game_: RestoredGame | undefined;
  private now = new Date();
  private opponent: string | null = null;
  private team: string[] = [];
  /** Whoever was chosen for a side last, whether or not the way that is open would have them all. */
  private wanted: readonly string[] = [];
  private status: string | undefined;
  private mode: CounterMode = 'class';
  /** The three on loan, by kind, while the rental page is open. */
  private rentalTeam: string[] = [];
  /** One of the beaten team chosen to swap in, waiting for who of yours goes back. */
  private swapTake: string | null = null;
  /** START AGAIN pressed: the run going is set aside, and today's six are offered. */
  private freshRun = false;
  /** In the room where who goes is chosen, for a bout or for the cup. */
  private picking = false;
  private look: Look = 'foe';
  private openedAt = 0;
  private stage = new KitRoomStage();
  private mat: ArenaMat | undefined;
  private boards: WhoGoesRoom | undefined;
  /** What the room that is up was laid out for. */
  private laidOutFor = '';
  private lawn: Lawn = [];
  private lawnPage = 0;
  /** The one the cursor is on in the room where who goes is chosen. */
  private chosen: string | undefined;
  /** Where on the boards each of those in a ring came from. */
  private readonly cameFrom = new Map<string, number>();
  /** On their way through the air. */
  private readonly landing = new Set<string>();
  /** The third is in their ring, and the mat is coming back by itself. */
  private allChosen = false;
  /** Each regular's figure, drawn once a counter (`figureSheet`). */
  private readonly sheets = new Map<string, string>();
  private readonly saveManager = new SaveManager();

  public constructor() {
    super('dojo-counter');
  }

  public init(data: DojoCounterSceneData): void {
    this.overlay = undefined;
    this.pausedBase = data.pausedBase;
    this.fight = data.fight;
    this.status = undefined;
    this.opponent = null;
    this.now = new Date();
    this.game_ = this.saveManager.load() ?? undefined;
    this.wanted = lastDojoTeam.length > 0 ? lastDojoTeam : (this.game_?.raidProgress.lastBench ?? []);
    this.swapTake = null;
    this.freshRun = false;
    this.rentalTeam = [];
    this.stage = new KitRoomStage();
    this.laidOutFor = '';
    this.enterMode('class');
    if (data.mode) {
      this.enterMode(data.mode);
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.stage.takePhone(false);
      this.overlay?.destroy();
      this.overlay = undefined;
    });
    recordAction('Opened the Battle Arena counter');
  }

  /** The hall has its own sheet down already; a counter opened from anywhere else asks for it. */
  public preload(): void {
    const { textureKey, imagePath } = DOJO_SHEET_SOURCE.source;
    if (!this.textures.exists(textureKey)) {
      this.load.image(textureKey, publicAssetUrl(imagePath));
    }
  }

  public create(): void {
    this.overlay = new MenuOverlay(this, 'dojo-counter pixel-ui wood-floor', (event) => this.onKey(event));
    const { overlay } = this;
    const { root } = overlay;
    root.setAttribute('aria-label', 'Battle Arena counter');
    root.addEventListener('focusin', (event) => this.lookedAt(event.target));
    // In the two painted rooms a mouse looks by hovering, so its press never takes the cursor.
    root.addEventListener('pointerdown', (event) => {
      const target = event.target as Element | null;
      if (!this.bold && (target?.closest?.(`[data-hand-card], ${MORE}`) || (fromMouse(event) && target?.closest?.(`${ONES}, ${FOES}, ${WAYS}, ${MINE}`)))) {
        event.preventDefault();
      }
    });
    root.addEventListener('click', (event) => this.clicked(event.target instanceof Element ? event.target : null));
    overlay.onMeasure = () => {
      if (this.laidOutFor !== '' && !this.bold && this.asked() !== this.laidOutFor) {
        this.render();
      }
    };
    // The one mouse rule (Olly, 28 Nov 2026, `ui/menuDrag.ts`): a side is
    // chosen by dragging, a loan by dragging onto YOUR THREE, a swap by dragging
    // theirs onto yours; a click on any of them moves nobody.
    this.drag?.forget();
    this.drag = new MenuDrag({
      accepts: (source, target) => this.dropAnswer(source, target),
      drop: (source, target) => this.dropOn(source, target),
      refuse: (_source, _target, why) => {
        audioManager.play('denied');
        this.status = why;
        this.render();
      },
      miss: () => audioManager.play('denied'),
    });
    this.drag.attach(root);
    this.openedAt = this.time.now;
    this.render();
    if (!this.bold) {
      this.stage.arrive(root, this.mat?.unit ?? 2, '.arena-figure');
      overlay.layout();
    }
  }

  private drag: MenuDrag | undefined;

  /** What a side, YOUR THREE, the rail or one of yours says to a card dragged over it. */
  private dropAnswer(source: DragRef, target: DragRef): DropAnswer | null {
    if (source.kind === 'one' && target.kind === 'side') {
      const going = this.team.includes(source.id);
      if (going) {
        return target.id === 'boxes' ? { ok: true } : null;
      }
      if (target.id !== 'team') {
        return null;
      }
      const entry = this.entries().find((one) => one.id === source.id);
      const refusal = entry ? this.refusalFor(entry.pokemon) : null;
      return refusal ? { ok: false, why: refusal } : { ok: true };
    }
    if (source.kind === 'rental' && target.kind === 'three') {
      if (this.rentalTeam.includes(source.id)) {
        return null;
      }
      return this.rentalTeam.length >= 3 ? { ok: false, why: 'Three on loan at most. Send one back first.' } : { ok: true };
    }
    if (source.kind === 'slot' && target.kind === 'rail') {
      return this.liveRun() ? null : { ok: true };
    }
    if (source.kind === 'theirs' && target.kind === 'yours') {
      const live = this.liveRun();
      return !live || this.rentalTeam.some((one) => !live.team.includes(one))
        ? { ok: false, why: 'One swap a win: you have made it.' }
        : { ok: true };
    }
    return null;
  }

  /** Let go where it is taken: what ENTER does on the same cards, in the same order. */
  private dropOn(source: DragRef, target: DragRef): void {
    if (source.kind === 'one') {
      this.toggle(source.id);
    } else if (source.kind === 'rental' || source.kind === 'slot') {
      this.toggleRental(source.id);
    } else if (source.kind === 'theirs') {
      this.takeTheirs(source.id);
      this.giveBack(target.id);
    }
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    return [
      { label: 'Screen', value: 'Battle Arena counter' },
      { label: 'Opponent', value: this.opponent ?? 'not chosen' },
      { label: 'Team', value: this.chosenTeam().map((pokemon) => pokemon.name).join(', ') || 'nobody' },
    ];
  }

  /** For a playtest driver: which way is open, who has stepped out and who is on the side. */
  public get counterState(): {
    readonly mode: CounterMode;
    readonly opponent: string | null;
    readonly team: readonly string[];
    readonly picking: boolean;
    readonly rentalTeam: readonly string[];
  } {
    return { mode: this.mode, picking: this.picking, opponent: this.opponent, team: [...this.team], rentalTeam: [...this.rentalTeam] };
  }

  /** One of the two pages in Champion Red, rather than a painted room. */
  private get bold(): boolean {
    return this.mode !== 'class' && !this.picking;
  }

  /** Onto one of the three ways to fight, with whoever of those wanted may go. */
  private enterMode(mode: CounterMode): void {
    this.mode = mode;
    this.swapTake = null;
    this.freshRun = false;
    this.picking = false;
    this.look = 'foe';
    if (mode === 'rental') {
      this.rentalTeam = [...(liveRentalRun(this.game_?.raidProgress.dojo?.rental, this.now)?.team ?? [])];
      return;
    }
    const entries = this.entries();
    this.team = [...(mode === 'cup' ? openingCupTeam(entries, this.wanted, cupOfTheWeek(this.now)) : openingTeam(entries, this.wanted))];
    if (mode === 'class') {
      // He is keen, or the first who would make the run longer: one more win over somebody in it moves nothing.
      const record = this.game_?.raidProgress.dojo;
      const run = streakOf(record);
      const regulars = dojoRegularsToday(this.now).map(({ bot }) => bot.id);
      const belt = run.length >= STREAK_TO_CHALLENGE ? dojoClass(classOf(record)).head.id : undefined;
      this.opponent = belt ?? regulars.find((id) => !run.includes(id)) ?? regulars[0] ?? null;
    }
  }

  /** The run going, unless START AGAIN has set it aside. */
  private liveRun() {
    return this.freshRun ? undefined : liveRentalRun(this.game_?.raidProgress.dojo?.rental, this.now);
  }

  /** Which bout of the rental run the team as it stands would fight: what the page says, and what FIGHT hands on. */
  private rentalBout(): number {
    const live = this.liveRun();
    return live && !startsNewRun(this.rentalTeam, live) ? live.won + 1 : live && this.rentalTeam.length < 3 ? live.won + 1 : 1;
  }

  /** Who the next cup bout is against. */
  private cupOpponent() {
    const cup = cupOfTheWeek(this.now);
    const bout = cupWeek(this.game_?.raidProgress.dojo?.cup, this.now).run + 1;
    return { cup, bout, foe: cupFoe(cup, bout, this.now) };
  }

  private entries(): readonly PickerEntry[] {
    return this.game_ ? pickerEntries(this.game_.stash) : [];
  }

  private chosenTeam(): Pokemon[] {
    const byId = new Map(this.entries().map((entry) => [entry.id, entry.pokemon]));
    return this.team.flatMap((id) => {
      const pokemon = byId.get(id);
      return pokemon ? [pokemon] : [];
    });
  }

  private render(prefer: readonly string[] = []): void {
    const { overlay } = this;
    if (!overlay) {
      return;
    }
    const { bold } = this;
    overlay.root.classList.toggle('is-bold', bold);
    // A red page is its own thing, in the page's ink, white and gold. The wood
    // floor's ink is white and its paper brown, and turned every card inside out.
    overlay.root.classList.toggle('wood-floor', !bold);
    // A painted room answers whatever is pointed at or stood on; a red page has its own cards for that.
    overlay.stickyPreview = !bold;
    overlay.pointerRests = bold ? 0 : LOOK_MS;
    overlay.onPointed = bold
      ? undefined
      : (control) => {
          if (this.drag?.dragging || this.allChosen) {
            return false;
          }
          this.lookedAt(control);
          return true;
        };
    if (bold) {
      this.renderRed(overlay, prefer);
    } else if (this.picking) {
      this.renderWhoGoes(overlay, prefer);
    } else {
      this.renderMat(overlay, prefer);
    }
    this.drag?.refresh();
  }

  /** The cup's and the rentals' own pages, in Champion Red. */
  private renderRed(overlay: MenuOverlay, prefer: readonly string[]): void {
    const status = this.status;
    this.status = undefined;
    const record = this.game_?.raidProgress.dojo;
    const recordShown = this.freshRun && record ? { ...record, rental: { ...record.rental, run: undefined } } : record;
    this.stage.leave(overlay.root);
    overlay.keepCursorIn(null);
    overlay.redraw(
      pixelScreen({
        title: 'Battle Arena',
        // The left of the bar steps back to the mat; the X always puts the
        // counter away, wherever in it the player is.
        back: { label: 'Back', attribute: 'data-step-back' },
        close: { attribute: 'data-close' },
        body: this.mode === 'cup' ? this.cupPage() : this.rentalPage(recordShown),
        hints:
          this.mode === 'rental'
            ? `ARROWS move · ENTER take or swap · ${touchPlay() ? '' : 'SPACE fight · '}Q E ways to fight · ESC back`
            : 'ARROWS move · ENTER choose · Q E ways to fight · ESC back',
        ...(status ? { status } : {}),
      }),
    );
    overlay.refocus(...prefer, '[data-cursor-start]:not([hidden])', '[data-rental]', '[data-close]');
  }

  private cupPage(): string {
    const { cup, bout } = this.cupOpponent();
    const team = this.chosenTeam();
    return cupPoster({
      tabs: arenaTabs('cup', cup),
      cup,
      week: cupWeek(this.game_?.raidProgress.dojo?.cup, this.now),
      bout,
      team,
      problem: team.length === 0 ? 'Choose who goes first.' : cupSideProblem(team, cup),
      foes: Array.from({ length: CUP_RUN_BOUTS }, (_, index) => this.arenaFoe(cupFoe(cup, index + 1, this.now))),
    });
  }

  // -- the two painted rooms ---------------------------------------------------------------------------------

  /** Everything a room is laid out for: a different glass is a different room. */
  private asked(): string {
    const root = this.overlay?.root;
    return JSON.stringify([root?.clientWidth || 1200, root?.clientHeight || 720, globalThis.devicePixelRatio || 1, this.scale?.zoom || 3, touchPlay(), this.picking]);
  }

  private roomAsk() {
    const [width, height, ratio, world, touch] = JSON.parse(this.asked()) as [number, number, number, number, boolean];
    return { width, height, ratio, world, touch };
  }

  /** The hall's own sheet, a pixel at a time. */
  private get sheet() {
    return sheetPixels(this.textures, DOJO_SHEET_SOURCE.source.textureKey) ?? undefined;
  }

  /** Today's regulars along the wall, with the BLACK BELT of the player's class in the middle of them. */
  private alongTheWall(): readonly MatFoe[] {
    const record = this.game_?.raidProgress.dojo;
    const [classId, run] = [classOf(record), streakOf(record)];
    const regulars = dojoRegularsToday(this.now).map((regular): MatFoe => {
      const drawn = this.figureSheet(regular.bot.id);
      return { foe: regularFoe(regular, classId), sheet: drawn ? walkingSheet(drawn) : STOCK_FIGURE, beaten: run.includes(regular.bot.id), keen: false };
    });
    const belt: MatFoe = { foe: beltFoe(dojoClass(classId).head), sheet: BELT_FIGURE, beaten: false, keen: run.length >= STREAK_TO_CHALLENGE };
    const middle = Math.floor(regulars.length / 2);
    return [...regulars.slice(0, middle), belt, ...regulars.slice(middle)];
  }

  /** Somebody at home could go in for one of those who are going. */
  private get choice(): boolean {
    return this.entries().length > 1;
  }

  private renderMat(overlay: MenuOverlay, prefer: readonly string[]): void {
    const { root } = overlay;
    this.stage.takePhone(true);
    const foes = this.alongTheWall();
    const asked = this.asked();
    if (!this.mat || asked !== this.laidOutFor) {
      this.mat = arenaMat({ ...this.roomAsk(), regulars: foes.length });
      this.laidOutFor = asked;
    }
    const { mat } = this;
    const record = this.game_?.raidProgress.dojo;
    overlay.redraw(arenaMatScreen({ room: mat, touch: touchPlay(), foes, cup: cupOfTheWeek(this.now).name, mine: this.chosenTeam().map((pokemon) => flatLevelCopy(pokemon)), choice: this.choice }));
    this.stage.stand(root, mat, `${asked} ${this.now.toDateString()}`, (into, over) =>
      paintArenaMat(into, mat, over, {
        sheet: this.sheet,
        classBoard: classBoardPoster(record, { width: 3, height: 2 }),
        cupBoard: cupBoardPoster(record?.cup, { width: 3, height: 2 }, this.now),
      }),
    );
    overlay.keepCursorIn(`${FOES}, ${WAYS}, ${MINE}`);
    overlay.refocus(...prefer, ...(this.opponent ? [foeOf(this.opponent)] : []), FOES, '[data-close]');
    this.stepsOut(true);
  }

  /** Whoever is looked at, a step out from the wall, and theirs on the mat: thrown there, where they are somebody new. */
  private stepsOut(thrown: boolean): void {
    const { mat, overlay } = this;
    const foe = this.opponent ? this.foe(this.opponent) : undefined;
    const theirs = overlay?.root.querySelector<HTMLElement>('[data-theirs-stand]');
    if (!overlay || !mat || !theirs || !foe) {
      return;
    }
    const { root } = overlay;
    this.marks();
    this.showMatFoot();
    if (!thrown) {
      return;
    }
    theirs.innerHTML = theirsMarkup(mat, foe.team, this.team.length);
    const { air } = this.stage;
    const from = root.querySelector(foeOf(foe.id))?.getBoundingClientRect();
    if (!air || !from) {
      return;
    }
    air.querySelectorAll('.kit-flying').forEach((each) => each.remove());
    // Drawn from the last to the first, so the first stands in front of the other two.
    [...theirs.children].reverse().forEach((stood, at) => {
      const to = stood.querySelector('.px-portrait')?.getBoundingClientRect();
      if (!to) {
        return;
      }
      stood.classList.add('is-landing');
      flyAcross(air, `<i class="arena-ball" style="background-image:url('${ballPicture()}')"></i>`, from, to, mat.unit, () => {
        stood.classList.remove('is-landing');
        stood.classList.add('is-landed');
      }, THROWN[at]);
    });
  }

  /** Who has stepped out, and which board has the gold corners. */
  private marks(): void {
    const { root } = this.overlay!;
    root.querySelectorAll<HTMLElement>(FOES).forEach((each) => each.classList.toggle('is-looked-at', each.dataset.opponent === this.opponent));
    root.querySelectorAll<HTMLElement>(WAYS).forEach((each) => each.classList.toggle('is-looked-at', each.dataset.mode === this.look));
    root.querySelector(MINE)?.classList.toggle('is-looked-at', this.look === 'mine');
  }

  private showMatFoot(): void {
    const foot = this.overlay?.root.querySelector<HTMLElement>('[data-hand-card]');
    const look = this.matLook();
    if (!foot || !look) {
      return;
    }
    const said = this.status;
    this.status = undefined;
    foot.innerHTML = arenaMatFoot({ look, mine: this.chosenTeam(), choice: this.choice, touch: touchPlay(), ...(said ? { said } : {}) });
  }

  private matLook(): MatLook | undefined {
    const record = this.game_?.raidProgress.dojo;
    if (this.look === 'cup') {
      const { name, rule } = cupOfTheWeek(this.now);
      return { kind: 'cup', name, rule };
    }
    if (this.look === 'rental') {
      const live = this.liveRun();
      return { kind: 'rental', going: live ? `${live.won} of ${CUP_RUN_BOUTS} won so far.` : undefined };
    }
    if (this.look === 'mine') {
      return { kind: 'mine' };
    }
    const stood = this.alongTheWall().find(({ foe }) => foe.id === this.opponent);
    return stood && { kind: 'foe', one: stood, run: Math.min(STREAK_TO_CHALLENGE, streakOf(record).length), refusal: stood.foe.belt ? headRefusal(record) : null };
  }

  private renderWhoGoes(overlay: MenuOverlay, prefer: readonly string[]): void {
    const { root } = overlay;
    this.stage.takePhone(true);
    const asked = this.asked();
    if (!this.boards || asked !== this.laidOutFor) {
      this.boards = whoGoesRoom({ ...this.roomAsk(), home: this.entries().length });
      this.laidOutFor = asked;
      this.cameFrom.clear();
      const { columns, places, crowded } = this.boards;
      const stay = this.entries().filter(({ id }) => !this.team.includes(id));
      this.lawn = standOnLawn(stay, columns, crowded ? this.perPage : places.length);
      this.lawnPage = Math.max(0, Math.floor(this.lawn.indexOf(this.chosen ?? null) / this.perPage));
    }
    const { boards } = this;
    const pages = lawnPages(this.lawn, this.perPage);
    this.lawnPage = Math.min(this.lawnPage, pages - 1);
    const everybody = new Map(this.asTheyFight().map((each) => [each.id, each]));
    const home = this.lawn.slice(this.lawnPage * this.perPage, (this.lawnPage + 1) * this.perPage);
    overlay.redraw(
      whoGoesScreen({
        room: boards,
        touch: touchPlay(),
        title: this.mode === 'cup' ? cupOfTheWeek(this.now).name : 'Who goes',
        going: this.team.flatMap((id) => everybody.get(id) ?? []),
        home: home.map((id) => (id === null ? null : (everybody.get(id) ?? null))),
        turnsPage: pages > 1,
      }),
    );
    this.stage.stand(root, boards, asked, (into, over) => paintWhoGoes(into, boards, over, { sheet: this.sheet }));
    this.landing.forEach((id) => root.querySelector(one(id))?.classList.add('is-landing'));
    overlay.keepCursorIn(`${ONES}, ${MORE}`);
    const shown = [...this.team, ...home.flatMap((id) => id ?? [])];
    if (this.chosen === undefined || !shown.includes(this.chosen)) {
      this.chosen = shown[0];
    }
    overlay.refocus(...prefer, ...(this.chosen === undefined ? [] : [one(this.chosen)]), ONES, '[data-close]');
    this.showChosen();
  }

  private get perPage(): number {
    return Math.max(1, (this.boards?.places.length ?? 1) - (this.boards?.crowded ? 1 : 0));
  }

  /** Everybody the player has as they would stand on the mat, whole and at its level, and why any of them may not. */
  private asTheyFight(): readonly ArenaOne[] {
    const cup = this.mode === 'cup' ? cupOfTheWeek(this.now) : null;
    const side = this.chosenTeam();
    return this.entries().map(({ id, pokemon }) => ({
      id,
      pokemon: cup ? cupCopy(pokemon, cup) : flatLevelCopy(pokemon),
      // With three in their rings nobody else may go, which is said when one is pressed: they are not all in the shade for it.
      refusal: this.team.includes(id) ? null : this.refusalBeside(pokemon, side.length >= DOJO_TEAM_SIZE ? [] : side),
    }));
  }

  /** The gold corners round the one looked at, and the foot. */
  private showChosen(): void {
    const { root } = this.overlay!;
    const chosen = this.asTheyFight().find(({ id }) => id === this.chosen);
    const said = this.status;
    this.status = undefined;
    const ring = chosen ? this.team.indexOf(chosen.id) : -1;
    const foot = root.querySelector<HTMLElement>('[data-hand-card]');
    if (foot) {
      foot.innerHTML = whoGoesFoot(chosen, ring < 0 ? null : ring, touchPlay(), said);
    }
    root.querySelectorAll('.is-looked-at').forEach((each) => each.classList.remove('is-looked-at'));
    const stood = chosen ? root.querySelector<HTMLElement>(one(chosen.id)) : null;
    stood?.classList.add('is-looked-at');
    const mark = root.querySelector<HTMLElement>('[data-mark]');
    if (mark) {
      mark.hidden = !stood;
      mark.style.cssText = stood?.style.cssText ?? '';
    }
  }

  private turnPage(): void {
    this.lawnPage = (this.lawnPage + 1) % lawnPages(this.lawn, this.perPage);
    this.chosen = this.lawn.slice(this.lawnPage * this.perPage).find((id) => id !== null) ?? undefined;
    audioManager.play('select');
    this.render([MORE]);
  }

  /** The cursor or the pointer has come to something in a painted room. */
  private lookedAt(target: EventTarget | null): void {
    const at = target instanceof Element ? target : null;
    if (!at || this.bold || this.allChosen) {
      return;
    }
    if (this.picking) {
      const id = at.closest<HTMLElement>(ONES)?.dataset.mon;
      if (id !== undefined && id !== this.chosen) {
        this.chosen = id;
        this.showChosen();
      }
      return;
    }
    const foe = at.closest<HTMLElement>(FOES)?.dataset.opponent;
    const way = at.closest<HTMLElement>(WAYS)?.dataset.mode as DojoRunMode | undefined;
    const look: Look | undefined = foe ? 'foe' : (way ?? (at.closest(MINE) ? 'mine' : undefined));
    if (!look || (look === this.look && (foe ?? this.opponent) === this.opponent)) {
      return;
    }
    const another = foe !== undefined && foe !== this.opponent;
    this.look = look;
    this.opponent = foe ?? this.opponent;
    this.stepsOut(another);
  }

  // -- the presses -------------------------------------------------------------------------------------------

  /** A press of a mouse, a finger or, on the red pages, ENTER on a button. */
  private clicked(at: Element | null): void {
    const pressed = at?.closest<HTMLElement>('button');
    if (!pressed) {
      return;
    }
    const { dataset } = pressed;
    if (dataset.close !== undefined) {
      if (this.picking) {
        this.back();
      } else {
        this.close(true);
      }
    } else if (dataset.stepBack !== undefined) {
      this.back();
    } else if (dataset.hand !== undefined) {
      this.does(dataset.hand);
    } else if (dataset.fight !== undefined) {
      this.startFight();
    } else if (dataset.pickTeam !== undefined) {
      this.whoGoes();
    } else if (dataset.mode !== undefined) {
      this.chooseMode(dataset.mode as CounterMode);
    } else if (dataset.opponent !== undefined || dataset.mon !== undefined) {
      audioManager.play('select');
      pressed.focus();
    } else if (dataset.lawnPage !== undefined) {
      this.turnPage();
    } else if (dataset.rental !== undefined) {
      this.toggleRental(dataset.rental);
    } else if (dataset.theirs !== undefined) {
      this.takeTheirs(dataset.theirs);
    } else if (dataset.yours !== undefined) {
      this.giveBack(dataset.yours);
    } else if (dataset.newRun !== undefined) {
      this.startAgain();
    }
  }

  /** The foot's presses, in either painted room. */
  private does(deed: string): void {
    if (deed === 'fight') {
      this.startFight();
    } else if (deed === 'who') {
      this.whoGoes();
    } else if (deed === 'look') {
      this.chooseMode(this.look as DojoRunMode);
    } else if (deed === 'first') {
      this.goesFirst();
    } else if (this.chosen !== undefined) {
      this.toggle(this.chosen);
    }
  }

  private onKey(event: KeyboardEvent): void {
    const letter = event.key.toLowerCase();
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.repeat;
    if (isOverlayDismissKey(event)) {
      event.preventDefault();
      this.back();
      return;
    }
    // Q and E step between the three ways to fight, as the tabs across the top of the red ones say.
    if (!this.picking && plain && (letter === 'q' || letter === 'e')) {
      event.preventDefault();
      const ways: readonly ArenaWay[] = ['class', 'cup', 'rental'];
      this.chooseMode(ways[(ways.indexOf(this.mode) + (letter === 'e' ? 1 : ways.length - 1)) % ways.length]);
      return;
    }
    // SPACE is the rentals' FIGHT. A thumb's OK is a SPACE too, and it is the
    // only press a thumb has, so there it presses what the cursor is on: it was
    // FIGHT on every card, and nobody could take a ball with it (24 Dec 2026).
    if (this.mode === 'rental' && event.key === ' ' && !event.repeat && !touchPlay()) {
      event.preventDefault();
      this.startFight();
      return;
    }
    if (!this.bold && this.pressedInARoom(event, letter, plain)) {
      event.preventDefault();
      return;
    }
    if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  /** A key in one of the painted rooms, if it is one of the room's own. */
  private pressedInARoom({ key }: KeyboardEvent, letter: string, plain: boolean): boolean {
    if (pressesTheRail(key)) {
      return false;
    }
    if (key === 'Enter' || key === ' ') {
      if (!plain) {
        return true;
      }
      const focused = typeof document === 'undefined' ? null : document.activeElement;
      if (this.picking) {
        if (focused?.matches(MORE)) {
          this.turnPage();
        } else if (this.chosen !== undefined) {
          this.toggle(this.chosen);
        }
      } else if (this.look === 'foe') {
        if (this.time.now - this.openedAt >= SETTLED_MS) {
          this.startFight();
        }
      } else {
        this.does(this.look === 'mine' ? 'who' : 'look');
      }
      return true;
    }
    if (letter === 't' && plain && !this.picking) {
      this.whoGoes();
      return true;
    }
    if (letter === 'l' && plain && this.picking) {
      this.goesFirst();
      return true;
    }
    return false;
  }

  /** Off to choose who goes, for a bout or for the cup. */
  private whoGoes(): void {
    if (this.entries().length === 0 || (this.mode === 'class' && !this.choice)) {
      audioManager.play('denied');
      return;
    }
    audioManager.play('select');
    this.picking = true;
    this.allChosen = false;
    this.landing.clear();
    this.chosen = this.team[0];
    this.render();
  }

  /** Back from choosing them, to whichever page it was for. */
  private doneChoosing(): void {
    this.picking = false;
    this.allChosen = false;
    this.look = 'foe';
    this.render(this.mode === 'cup' ? ['[data-fight]:not([aria-disabled])', MINE] : []);
  }

  /** The rentals' page as the run stands. */
  private rentalPage(record: RestoredGame['raidProgress']['dojo']): string {
    const live = this.liveRun();
    const bout = this.rentalBout();
    return rentalPoster({
      tabs: arenaTabs('rental', cupOfTheWeek(this.now)),
      six: rentalsToday(this.now).map((rental) => rental.species),
      live,
      team: this.rentalTeam,
      swapTake: this.swapTake,
      pair: pairToday(this.now),
      bout,
      foe: this.arenaFoe(rentalFoe(bout, this.now)),
      scored: live ? live.scored : nextRunScored(record?.rental, this.now),
    });
  }

  /** Somebody met in a run, with their figure as they walk the harbour. */
  private arenaFoe(foe: { readonly id: string; readonly name: string; readonly team: readonly string[] }): ArenaFoe {
    return { name: foe.name, team: foe.team, sheet: this.figureSheet(foe.id) };
  }

  /**
   * A regular's figure sheet, in the look they wear about the harbour
   * (`base/harbourBots.ts`), drawn once a counter. Empty where the wardrobe's
   * art is not loaded, so the card shows their name and team without it.
   */
  private figureSheet(id: string): string {
    const drawn = this.sheets.get(id);
    if (drawn !== undefined) return drawn;
    const look = dojoRegular(id)?.bot.look;
    const atlas = look ? wearablesAtlas(this.textures) : null;
    let url = '';
    if (look && atlas) {
      const canvas = document.createElement('canvas');
      canvas.width = PIECE_WIDTH;
      canvas.height = PIECE_HEIGHT;
      const context = canvas.getContext('2d');
      if (context) {
        const image = context.createImageData(PIECE_WIDTH, PIECE_HEIGHT);
        image.data.set(composeLook(atlas, look));
        context.putImageData(image, 0, 0);
        url = canvas.toDataURL();
      }
    }
    this.sheets.set(id, url);
    return url;
  }

  /** Somebody the counter can offer, as they fight a player in this save's class. */
  private foe(id: string): DojoFoe | undefined {
    return dojoFoe(id, classOf(this.game_?.raidProgress.dojo));
  }

  /** One press on somebody: into the next ring, or out of theirs and home. */
  private toggle(pokemonId: string): void {
    const entry = this.entries().find(({ id }) => id === pokemonId);
    if (!entry || this.allChosen) {
      return;
    }
    const from = this.overlay?.root.querySelector(`${one(pokemonId)} > .px-portrait`)?.getBoundingClientRect();
    const going = this.team.includes(pokemonId);
    if (!going) {
      const refusal = this.team.length >= DOJO_TEAM_SIZE ? THREE_ARE_GOING : this.refusalFor(entry.pokemon);
      if (refusal !== null) {
        this.refuseOne(pokemonId, refusal);
        return;
      }
      this.cameFrom.set(pokemonId, this.lawn.indexOf(pokemonId));
      this.lawn = leavesLawn(this.lawn, pokemonId);
      this.team = [...this.team, pokemonId];
    } else {
      const first = this.lawnPage * this.perPage;
      this.lawn = comesHome(this.lawn, pokemonId, this.cameFrom.get(pokemonId), first, first + this.perPage);
      this.team = this.team.filter((id) => id !== pokemonId);
    }
    this.remember();
    this.chosen = pokemonId;
    audioManager.play(going ? 'cancel' : 'select');
    if (from) {
      this.landing.add(pokemonId);
    }
    this.render([one(pokemonId)]);
    this.hop(entry.pokemon, pokemonId, from);
    // With nobody left who could join them there is nothing more to choose, and the next press is FIGHT.
    if (!going && (this.team.length >= DOJO_TEAM_SIZE || this.entries().every(({ id, pokemon }) => this.team.includes(id) || this.refusalFor(pokemon) !== null))) {
      this.allChosen = true;
      this.time.delayedCall(ALL_THREE_MS, () => this.allChosen && this.doneChoosing());
    }
  }

  /** Across the room from where they stood to where they stand now. */
  private hop(pokemon: Pokemon, id: string, from: DOMRect | undefined): void {
    const stood = this.overlay?.root.querySelector<HTMLElement>(one(id));
    const to = stood?.querySelector('.px-portrait')?.getBoundingClientRect();
    const land = (): void => {
      this.landing.delete(id);
      const there = this.overlay?.root.querySelector<HTMLElement>(one(id));
      there?.classList.remove('is-landing');
      there?.classList.add('is-landed');
    };
    if (from && to && this.stage.air) {
      flyAcross(this.stage.air, pixelPortrait(pokemon.base.dexId, pokemon.name, pokemon.shiny), from, to, this.boards?.unit ?? 2, land);
    } else {
      land();
    }
  }

  private refuseOne(id: string, why: string): void {
    audioManager.play('denied');
    this.chosen = id;
    this.status = why;
    this.showChosen();
    playRefusal(this.overlay?.root.querySelector<HTMLElement>(`${one(id)} > .px-portrait`));
  }

  /** These are who is wanted from now on, in a cup as in a bout, and when the counter opens again. */
  private remember(): void {
    this.wanted = [...this.team];
    lastDojoTeam = this.wanted;
  }

  /** One of the other two goes out first instead. */
  private goesFirst(): void {
    const id = this.chosen;
    if (id === undefined || this.team.indexOf(id) < 1 || this.allChosen) {
      return;
    }
    this.team = [id, ...this.team.filter((each) => each !== id)];
    this.remember();
    audioManager.play('select');
    this.render([one(id)]);
  }

  /** Why this Pokémon cannot stand beside these, by the rules of the way that is open; null when it can. */
  private refusalBeside(pokemon: Pokemon, side: readonly Pokemon[]): string | null {
    return this.mode === 'cup' ? cupRefusal(pokemon, side, cupOfTheWeek(this.now)) : dojoRefusal(pokemon, side);
  }

  private refusalFor(pokemon: Pokemon): string | null {
    return this.refusalBeside(pokemon, this.chosenTeam());
  }

  private startFight(): void {
    if (this.mode === 'cup' || this.mode === 'rental') {
      this.startRunBout(this.mode);
      return;
    }
    const foe = this.opponent ? this.foe(this.opponent) : undefined;
    const team = this.chosenTeam();
    // The head of the class fights only a run of three (`arena/classes.ts`).
    if (!foe || team.length === 0 || (foe.belt && headRefusal(this.game_?.raidProgress.dojo) !== null)) {
      audioManager.play('denied');
      playRefusal(this.overlay?.root.querySelector<HTMLElement>(`${FOES}.is-looked-at > .arena-figure`));
      return;
    }
    lastDojoTeam = [...this.team];
    recordAction(`Started a bout with ${team.map((pokemon) => pokemon.name).join(', ')}`);
    this.fight?.({ opponent: foe.id, team });
    this.fight = undefined;
    this.close(false);
  }

  /** ESC or the back button: from who goes to what it was for, from a red page to the mat, and from there out. */
  private back(): void {
    if (this.picking) {
      audioManager.play('cancel');
      this.doneChoosing();
      return;
    }
    if (this.swapTake) {
      audioManager.play('cancel');
      this.swapTake = null;
      this.render();
      return;
    }
    if (this.mode !== 'class') {
      audioManager.play('cancel');
      const was = this.mode;
      this.enterMode('class');
      this.look = was;
      this.render([`[data-mode="${was}"]`]);
      return;
    }
    this.close(true);
  }

  private chooseMode(mode: CounterMode): void {
    audioManager.play('select');
    this.enterMode(mode);
    recordAction(`Chose ${mode} at the Battle Arena counter`);
    if (mode === 'cup') {
      const { cup, bout, foe } = this.cupOpponent();
      this.status = `${cup.name}: ${cup.rule} Bout ${bout}: ${foe.name}.`;
    }
    if (mode === 'rental' && !this.liveRun()) {
      this.status = 'Take three of today’s six.';
    }
    this.render();
  }

  /** ENTER on one of today's six: onto the loan, or back on the table. */
  private toggleRental(species: string): void {
    if (this.rentalTeam.includes(species)) {
      this.rentalTeam = this.rentalTeam.filter((one) => one !== species);
      audioManager.play('cancel');
    } else if (this.rentalTeam.length >= 3) {
      audioManager.play('denied');
      this.status = 'Three on loan at most. Send one back first.';
    } else {
      this.rentalTeam = [...this.rentalTeam, species];
      audioManager.play('select');
    }
    this.render([`[data-rental="${species}"]`]);
    // The third one chosen by thumb, and its OK is on FIGHT. A redraw puts the
    // cursor back on the card it was on, where OK would only send that one home.
    if (touchPlay() && this.rentalTeam.length === 3) {
      this.overlay?.focus('[data-fight]:not([aria-disabled])', `[data-rental="${species}"]`);
    }
  }

  /** ENTER on one of the team just beaten: it is the one to swap in. */
  private takeTheirs(species: string): void {
    const live = this.liveRun();
    if (!live || this.rentalTeam.some((one) => !live.team.includes(one))) {
      audioManager.play('denied');
      this.status = 'One swap a win: you have made it.';
      this.render();
      return;
    }
    audioManager.play('select');
    this.swapTake = species;
    this.status = 'Who of yours goes back for it?';
    this.render(['[data-yours]']);
  }

  /** ENTER on one of yours while a swap is waiting: it goes back, and theirs comes in its place. */
  private giveBack(species: string): void {
    if (!this.swapTake) {
      this.status = 'Choose one of theirs first, then who of yours it replaces.';
      this.render([`[data-yours="${species}"]`]);
      return;
    }
    const taking = this.swapTake;
    this.rentalTeam = this.rentalTeam.map((one) => (one === species ? taking : one));
    this.swapTake = null;
    audioManager.play('select');
    this.status = 'Swapped. One swap a win.';
    this.render(['[data-fight]:not([aria-disabled])']);
  }

  /** START AGAIN: the run going is set aside, and today's six are offered again. */
  private startAgain(): void {
    audioManager.play('cancel');
    this.freshRun = true;
    this.rentalTeam = [];
    this.swapTake = null;
    this.status = 'Take three of today’s six. This starts a new run.';
    this.render();
  }

  /**
   * FIGHT on a run's page: the bout, with the run it is part of and which bout
   * of it the page said it was (`arena/arenaRuns.ts`'s `RunStamp`).
   */
  private startRunBout(mode: DojoRunMode): void {
    // A page opened before midnight (or before Monday, for the cup) offers a day
    // that is over: FIGHT used to close it and start nothing, without a word.
    const now = new Date();
    if (runPeriod(mode, now) !== runPeriod(mode, this.now)) {
      audioManager.play('denied');
      this.now = now;
      this.game_ = this.saveManager.load() ?? this.game_;
      this.enterMode(mode);
      this.status = mode === 'cup' ? 'A new week has begun, and with it a new cup. Choose again.' : 'Midnight has passed: these are today’s six. Choose again.';
      this.render();
      return;
    }
    if (mode === 'cup') {
      const { cup, foe, bout } = this.cupOpponent();
      const team = this.chosenTeam();
      const problem = cupSideProblem(team, cup);
      if (problem) {
        audioManager.play('denied');
        this.status = problem;
        this.render();
        return;
      }
      lastDojoTeam = [...this.team];
      recordAction(`Started a ${cup.name} bout with ${team.map((pokemon) => pokemon.name).join(', ')}`);
      this.fight?.({ opponent: foe.id, team, run: { mode: 'cup', bout } });
    } else {
      const problem = rentalTeamProblem(this.rentalTeam, this.liveRun(), this.now);
      if (problem) {
        audioManager.play('denied');
        this.status = problem;
        this.render();
        return;
      }
      const bout = this.rentalBout();
      const foe = rentalFoe(bout, this.now);
      recordAction(`Started rental bout ${bout} with ${this.rentalTeam.join(', ')}`);
      this.fight?.({ opponent: foe.id, team: [], run: { mode: 'rental', team: [...this.rentalTeam], bout } });
    }
    this.fight = undefined;
    this.close(false);
  }

  private close(sound: boolean): void {
    this.allChosen = false;
    this.drag?.forget();
    if (sound) {
      audioManager.play('menuClose');
    }
    const resumeBase = this.pausedBase && this.scene.isPaused('base');
    this.pausedBase = false;
    this.scene.stop();
    if (resumeBase) {
      this.scene.resume('base');
    }
  }
}

/** A POKé BALL as one is shown beside a name. */
const ballPicture = (): string =>
  pictureOf('arena-ball', 7, 7, (put) => {
    for (const { x, y, ink } of classBallPixels('poke-ball')) {
      put(x, y, [1, 3, 5].map((at) => Number.parseInt(ink.slice(at, at + 2), 16)) as unknown as Rgb);
    }
  });
