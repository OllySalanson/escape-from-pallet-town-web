import { addKeyedLine, OVER_GAME_KEYS } from '../ui/keyedLine';
import Phaser from 'phaser';
import { getSpeciesById } from '../pokemon/species';
import type { MenuDrag } from '../ui/menuDrag';
import { pickerDrag } from '../ui/pickerDrag';
import { audioManager } from '../audio/AudioManager';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import { pokemonTextureKey } from '../pokemon/pokemonSprites';
import { BATTLE_PIC_COORDS } from '../pokemon/generated/battlePicCoords';
import { SaveManager, type RestoredGame } from '../save/SaveManager';
import { GAME_FONT } from '../ui/gameFont';
import { MenuOverlay } from '../ui/MenuOverlay';
import { takeDownPixelStatus } from '../ui/pixelUi';
import { pickerBasics, pickerEntries, pickerOrder, wirePickerFind } from '../ui/boxPicker';
import { HOUSE_JUMPER, loanBasics } from '../minigames/houseLoans';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { CHIP_FONT_SIZE, DIALOG_FONT_SIZE } from '../ui/screenType';
import { drawPixelWindow, WINDOW_PAPER, WINDOW_INK } from '../ui/pixelWindow';
import { RELEASE_ARMING_MS, RESULT_HOLD_MS } from '../ui/spatialFocus';
import { jumpTeamMarkup, prizeWindowMarkup, type JumpCandidate, type JumpTeamState } from '../minigames/gameCornerView';
import { advancePokemonJump, jumpTypeOf, MAX_JUMPERS, startPokemonJump, vineTurn, type PokemonJumpGame } from '../minigames/pokemonJump';
import { POKEMON_JUMP_PEAK } from '../minigames/generated/pokemonJump';
import { NO_GAME_CORNER, prizeById, prizeName, prizeRefusal, RUMOUR_BOUGHT_LINE, today, type GameCornerRecord, type PrizeSituation } from '../minigames/tickets';
import { jumpLineups, loanPlayer, playerOf, type Lineup } from '../minigames/whoPlays';
import {
  FIRST_PACE,
  jumpNowClears,
  learnt,
  paceAfter,
  paceScale,
  READY_MS,
  readyBeat,
  readyKey,
  tickReady,
  type Pace,
  type ReadyBeat,
} from '../minigames/readyBeat';
import { payLadder, wonLine, wonThings } from '../minigames/payLadder';
import { countBelowPlate, drawResultCard, minigameTouchShortcuts, ReadyPlate, takeDown } from './minigameCards';
import type { TouchShortcut } from '../input/touchShortcuts';
import { JUMP_LAYERS } from './pokemonJumpLayers';

export interface GameCornerSceneData {
  readonly mode: 'jump' | 'prizes';
  /** Only resume the harbour when this screen paused it. */
  readonly pausedBase: boolean;
}

/** How long a hit is shown before the result. */
const HIT_PAUSE_MS = 1100;
/** How long a word over the jumpers stays up: EXCELLENT, a bonus. */
const CALLOUT_MS = 700;
/** FireRed's jump is drawn half as high again here: a sprite is twice a FireRed icon. */
const JUMP_DRAW_SCALE = 1.5;
/** The jumpers' Pokédex numbers stand on this line, in from the foot of the screen. */
const GROUND_INSET = 26;
/**
 * How far below the ground line a jumper's feet are stood: a back picture is
 * cut flat across its bottom, as FireRed's stands on its text box, so the cut
 * sits behind the worn patch's front lip (playtest wave 3, finding 10).
 */
const JUMPER_SINK = 4;


/** The rows a back picture leaves empty under its art, which a jumper is stood down by. */
function backPictureEmptyRows(dexId: number): number {
  return BATTLE_PIC_COORDS[dexId]?.[1] ?? 0;
}

type Phase =
  | { readonly kind: 'menu' }
  | { readonly kind: 'ready' }
  | { readonly kind: 'playing' }
  | { readonly kind: 'hit'; readonly elapsed: number }
  | { readonly kind: 'result' }
  | { readonly kind: 'choosing' };

/**
 * THE GAME CORNER's two screens over the paused harbour, as the boutique is
 * (`BoutiqueScene`): the POKéMON JUMP cabinet - the game itself, from the
 * press that opens it - and the PRIZE WINDOW.
 *
 * SPACE at the cabinet starts the game (the harbour audit, 27 Nov 2026, fault
 * 3: a form of who jumps and what it pays stood in the way). The partner
 * leads the jumpers if it can jump, the house PIKACHU if nobody can
 * (`minigames/whoPlays.ts`); for a moment they stand ready under the vine,
 * a plate over them saying who they are (`minigames/readyBeat.ts`), and P
 * there or on the result card opens the list of who jumps, up to three from
 * every box (`minigames/gameCornerView.ts`). The first jump is the lesson: the vine
 * swings slowed, and a ghost of each jumper at the top of its jump shows
 * when SPACE would clear it, until one jump has; then it plays at full
 * speed. What the game paid, and the ladder of what it pays, are on the
 * result card after (`minigameCards.ts`).
 *
 * The rules are `minigames/pokemonJump.ts` and nothing here decides anything:
 * the scene hands the game each frame's milliseconds and whether the key was
 * pressed, and draws what comes back - a Venusaur at the top swinging its
 * vine, the jumpers from behind, their own back sprites. The list of who
 * jumps and the prize window are pixel-ui screens (`minigames/gameCornerView.ts`). What a game pays and what
 * a prize costs are written by `SaveManager.playJump` and `buyTicketPrize`,
 * one write each.
 */
export class GameCornerScene extends Phaser.Scene implements ProvidesFeedbackContext {
  /** When the last game ended: AGAIN takes no press for `RESULT_HOLD_MS` after. */
  private finishedAt = Number.NEGATIVE_INFINITY;
  private overlay: MenuOverlay | undefined;
  private pausedBase = false;
  private mode: GameCornerSceneData['mode'] = 'jump';
  private game_: RestoredGame | undefined;
  private status: string | undefined;
  private pickDrag: MenuDrag | undefined;
  /** THE RUMOUR MILL's slip just bought, said in the bar. */
  private rumour: string | undefined;
  /** Who may jump, best first (`whoPlays.ts`), and which stands ready. */
  private lineups: Lineup[] = [];
  private lineupAt = 0;
  private beat: ReadyBeat = readyBeat();
  /** Who the list of who jumps has chosen, by id (`house:pikachu` for the loan). */
  private chosen: string[] = [];
  /** What the list's find field held (`ui/boxPicker.ts`). */
  private find = '';
  /** What the last game paid, for the list's bar. */
  private last: JumpTeamState['last'];
  /** When the list opened, so the press that opened it cannot also play. */
  private pickerOpenedAt = Number.NEGATIVE_INFINITY;
  private pace: Pace = FIRST_PACE;
  private plate: ReadyPlate | undefined;
  private card: Phaser.GameObjects.GameObject[] = [];
  private phase: Phase = { kind: 'menu' };
  private jump: PokemonJumpGame | undefined;
  private pressed = false;
  private openedAt = 0;
  /** The prize asked about and not yet bought or kept (`PrizeWindowState.asking`). */
  private asking: string | undefined;
  /** When it was asked, so the second half of a double-click on the row cannot buy it. */
  private askedAt = Number.NEGATIVE_INFINITY;
  private stage: Phaser.GameObjects.Container | undefined;
  /** The score plate and the keys line, over the whole field (`JUMP_LAYERS.plate`). */
  private stageOver: Phaser.GameObjects.Container | undefined;
  /** The keys line under the jump, out of sight under the result card, which names its own keys (`OutdoorGameScene.playKeys`). */
  private playKeys: Phaser.GameObjects.Container | undefined;
  private vine: Phaser.GameObjects.Graphics | undefined;
  private vineFront: Phaser.GameObjects.Graphics | undefined;
  private jumperSprites: Phaser.GameObjects.Image[] = [];
  /** Each jumper at the top of its jump, faint: the ghost of the jump that would clear the vine now. */
  private ghostSprites: Phaser.GameObjects.Image[] = [];
  /** Where each jumper's picture stands on the ground, by its own empty rows. */
  private jumperFeet: number[] = [];
  private jumperLip: Phaser.GameObjects.Graphics | undefined;
  private scoreText: Phaser.GameObjects.Text | undefined;
  private callout: { text: Phaser.GameObjects.Text; until: number } | undefined;
  private bigText: Phaser.GameObjects.Text | undefined;
  private readonly saveManager = new SaveManager();

  public constructor() {
    super('game-corner');
  }

  public init(data: GameCornerSceneData): void {
    this.overlay = undefined;
    this.pausedBase = data.pausedBase;
    this.mode = data.mode;
    this.status = undefined;
    this.rumour = undefined;
    this.asking = undefined;
    this.askedAt = Number.NEGATIVE_INFINITY;
    this.finishedAt = Number.NEGATIVE_INFINITY;
    this.phase = { kind: 'menu' };
    this.jump = undefined;
    this.pressed = false;
    this.card = [];
    this.plate = undefined;
    this.pace = FIRST_PACE;
    this.game_ = this.saveManager.load() ?? undefined;
    this.lineups = this.game_ ? jumpLineups(this.game_.stash) : [];
    this.lineupAt = 0;
    this.chosen = [];
    this.last = undefined;
    this.pickerOpenedAt = Number.NEGATIVE_INFINITY;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.overlay?.destroy();
      this.overlay = undefined;
      this.tearDownStage();
    });
    recordAction(this.mode === 'jump' ? 'Opened POKéMON JUMP' : 'Opened the PRIZE WINDOW');
  }

  public create(): void {
    this.openedAt = this.time.now;
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => this.onGameKey(event));
    this.input.on('pointerdown', () => {
      if (this.phase.kind === 'playing') this.pressed = true;
      else if (this.phase.kind === 'ready') this.play();
      else if (this.phase.kind === 'result') this.again();
    });
    if (this.mode === 'jump' && this.lineups.length > 0) {
      this.standReady();
    } else {
      this.showMenu();
    }
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    return [
      { label: 'Screen', value: this.mode === 'jump' ? 'POKéMON JUMP' : 'PRIZE WINDOW' },
      { label: 'Phase', value: this.phase.kind },
      ...(this.mode === 'jump' ? [{ label: 'Jumping', value: this.lineup().map((player) => player.species).join(', ') }] : []),
      ...(this.jump ? [{ label: 'Score', value: String(this.jump.score) }] : []),
    ];
  }

  /** For a playtest driver: the game in progress, if there is one. */
  public get jumpGame(): PokemonJumpGame | undefined {
    return this.jump;
  }

  /** For a playtest driver: where the screen is - `ready`, `playing`, `hit`, `result`, `choosing` for the list of who jumps, or `menu` for the prize window. */
  public get phaseKind(): Phase['kind'] {
    return this.phase.kind;
  }

  /** The touch pad dims the harbour's keys under the game (`ui/touchPad.ts`). */
  public readonly dimsTouchTray = true as const;

  /** WHO PLAYS on the touch pad, while the plate or the card names TAB (`minigameTouchShortcuts`). */
  public touchShortcuts(): readonly TouchShortcut[] {
    return minigameTouchShortcuts((this.phase.kind === 'ready' || this.phase.kind === 'result') && this.lineups.length > 1);
  }

  /** For a playtest driver: who stands ready, or is jumping, by id. */
  public get jumping(): readonly string[] {
    return this.lineup().map((player) => player.id);
  }

  /** For a playtest driver: every lineup on offer, by ids. */
  public get lineupIds(): readonly (readonly string[])[] {
    return this.lineups.map((lineup) => lineup.map((player) => player.id));
  }

  /**
   * For a playtest driver: play now with the lineup holding exactly these ids
   * (by stored id, or `house:pikachu`), as the list of who jumps and SPACE would.
   * Whether there is such a lineup.
   */
  public playWith(ids: readonly string[]): boolean {
    const index = this.lineups.findIndex((lineup) => lineup.length === ids.length && lineup.every((player) => ids.includes(player.id)));
    if (index < 0 || this.mode !== 'jump') return false;
    this.takeDownCard();
    this.lineupAt = index;
    this.standReady();
    this.play();
    return true;
  }

  private record(): GameCornerRecord {
    return this.game_?.raidProgress.gameCorner ?? NO_GAME_CORNER;
  }

  private lineup(): Lineup {
    return this.lineups[this.lineupAt] ?? [];
  }

  // --- the prize window ------------------------------------------------------------

  private showMenu(focusOn?: string): void {
    if (!this.overlay) {
      this.overlay = new MenuOverlay(this, 'game-corner-screen pixel-ui', (event) => this.onMenuKey(event));
    }
    // The cabinet's screen stands on the wood floor; the prize window is drawn
    // as shelves of its own already, and the floor's colours are not its.
    this.overlay.root.classList.toggle('wood-floor', this.mode === 'jump');
    const record = this.record();
    this.overlay.redraw(
      prizeWindowMarkup({
        record,
        now: new Date(),
        situation: this.situation(),
        ...(this.rumour ? { rumour: this.rumour } : {}),
        ...(this.status ? { status: this.status } : {}),
        ...(this.asking ? { asking: this.asking } : {}),
      }),
    );
    const root = this.overlay.root;
    root.setAttribute('aria-label', 'PRIZE WINDOW');
    root.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((button) => {
      button.onclick = () => this.close();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-prize]').forEach((button) => {
      button.onclick = () => this.ask(button.dataset.prize ?? '');
    });
    root.querySelectorAll<HTMLButtonElement>('[data-prize-cancel]').forEach((button) => {
      button.onclick = () => this.keepTickets();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-prize-confirm]').forEach((button) => {
      button.onclick = () => this.buy(button.dataset.prizeConfirm ?? '');
    });
    this.overlay.refocus(focusOn ?? '[data-cursor-start]', '[data-close]');
  }

  /** What the window asks of the save: what it holds, and whether the mill has news. */
  private situation(): PrizeSituation {
    return this.game_ ? SaveManager.prizeSituation(this.game_) : { holding: () => 0, rumourToTell: false };
  }

  /**
   * A press on a prize asks before it spends: the row becomes the question,
   * with the cursor on NOT NOW, as Bill's barters do. A prize that cannot be
   * had says why at once, with nothing to answer.
   */
  private ask(id: string): void {
    // The click that opened the window must not be the one that asks.
    if (this.time.now - this.openedAt < RELEASE_ARMING_MS) return;
    const prize = prizeById(id);
    if (!prize) return;
    this.catchUp();
    const refusal = prizeRefusal(prize, this.record(), new Date(), this.situation());
    if (refusal) {
      audioManager.play('denied');
      this.asking = undefined;
      this.status = refusal;
      this.showMenu(`[data-prize="${id}"]`);
      return;
    }
    audioManager.play('select');
    this.asking = id;
    this.askedAt = this.time.now;
    this.status = undefined;
    this.showMenu('[data-prize-cancel]');
  }

  /**
   * Reads the save again. Two tabs share one save, and the window drew the
   * tickets it read when it opened: without this a tab the other had spent
   * from kept showing tickets it no longer had, and refused every prize with
   * no reason (the harbour bug hunt of 10 Nov 2026).
   */
  private catchUp(): void {
    this.game_ = this.saveManager.load() ?? this.game_;
  }

  private keepTickets(): void {
    const id = this.asking;
    this.asking = undefined;
    audioManager.play('cancel');
    this.showMenu(id ? `[data-prize="${id}"]` : undefined);
  }

  private buy(id: string): void {
    // The second half of the double-click that asked lands on BUY.
    if (id !== this.asking || this.time.now - this.askedAt < RELEASE_ARMING_MS) return;
    this.asking = undefined;
    const prize = prizeById(id);
    if (!prize) return;
    const refusal = prizeRefusal(prize, this.record(), new Date(), this.situation());
    if (refusal) {
      audioManager.play('denied');
      this.status = refusal;
      this.showMenu(`[data-prize="${id}"]`);
      return;
    }
    const bought = this.saveManager.buyTicketPrize(id);
    if (!bought) {
      audioManager.play('denied');
      // Refused by the save itself: most often another tab spent the tickets
      // since this window last read it, so it reads it again and says why.
      this.catchUp();
      this.status =
        prizeRefusal(prize, this.record(), new Date(), this.situation()) ??
        'The window could not take that. Nothing was spent.';
      this.showMenu(`[data-prize="${id}"]`);
      return;
    }
    audioManager.play('itemObtained');
    recordAction(`Bought ${prizeName(prize)} for tickets`);
    this.game_ = bought.game;
    this.rumour = bought.rumour?.line;
    this.status = bought.pokemon
      ? `${bought.pokemon.name.toUpperCase()} went to THE CHEST. Put it on the team with P.`
      : bought.rumour
        ? RUMOUR_BOUGHT_LINE
        : `${prizeName(prize)} - it is waiting at home.`;
    this.showMenu(`[data-prize="${id}"]`);
  }

  private onMenuKey(event: KeyboardEvent): void {
    if (isOverlayDismissKey(event)) {
      event.preventDefault();
      // Out of a question first, and only then out of the window.
      if (this.asking) {
        this.keepTickets();
        return;
      }
      this.close();
      return;
    }
    if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
      // What was said about the last prize goes as the cursor leaves it: it
      // stood under every row after, so TM18 read "You have one already"
      // (the harbour critic tour, 26 Nov 2026).
      if (this.status !== undefined && !this.asking) {
        this.status = undefined;
        if (this.overlay) takeDownPixelStatus(this.overlay.root);
      }
    }
  }

  // --- the game -------------------------------------------------------------------

  /**
   * The lineup standing ready under the vine: a game made for them and drawn,
   * the plate over them, and the count running down to the first swing.
   */
  private standReady(): void {
    const lineup = this.lineup();
    if (lineup.length === 0) return;
    this.jump = startPokemonJump(
      lineup.map((player) => player.species),
      (Math.random() * 2 ** 32) >>> 0,
    );
    this.pressed = false;
    this.pace = FIRST_PACE;
    this.phase = { kind: 'ready' };
    this.beat = readyBeat();
    this.buildStage();
    this.plate = new ReadyPlate(this, Math.round(this.scale.height * 0.28));
    this.plate.show({ lineup, canPick: this.lineups.length > 1 });
  }

  /** Play starts: the plate goes, and the vine begins its first swing, slowed. */
  private play(): void {
    if (this.phase.kind !== 'ready' || !this.jump) return;
    this.plate?.destroy();
    this.plate = undefined;
    this.bigText?.setText('').setY(Math.round(this.scale.height * 0.55));
    audioManager.play('confirm');
    recordAction(`Played POKéMON JUMP with ${this.lineup().map((player) => player.species).join(', ')}`);
    this.phase = { kind: 'playing' };
  }

  /** The result is read and SPACE is pressed: the same lineup stands ready again. */
  private again(): void {
    if (this.phase.kind !== 'result' || this.time.now - this.finishedAt < RESULT_HOLD_MS) return;
    this.takeDownCard();
    this.standReady();
  }

  private takeDownCard(): void {
    takeDown(this.card);
    this.card = [];
  }

  private onGameKey(event: KeyboardEvent): void {
    const phase = this.phase.kind;
    // The prize window and the list of who jumps have their own keys (`onMenuKey`, `onListKey`).
    if (phase === 'menu' || phase === 'choosing' || event.repeat) return;
    if (phase === 'ready' || phase === 'result') {
      const action = readyKey(event.key);
      if (!action) return;
      event.preventDefault();
      if (action.kind === 'leave') this.close();
      else if (action.kind === 'pick') {
        if (this.lineups.length > 1) this.openPicker();
      } else if (phase === 'ready') this.play();
      else this.again();
      return;
    }
    if (event.key === 'Escape') {
      if (phase === 'playing') this.finish();
      return;
    }
    if ([' ', 'Enter', 'ArrowUp', 'w', 'W', 'z', 'Z', 'x', 'X'].includes(event.key)) {
      event.preventDefault();
      this.pressed = true;
    }
  }

  public update(_time: number, delta: number): void {
    const phase = this.phase;
    if (phase.kind === 'menu' || phase.kind === 'result' || phase.kind === 'choosing' || !this.jump) return;
    if (phase.kind === 'ready') {
      const ticked = tickReady(this.beat, delta);
      this.beat = ticked.beat;
      this.bigText?.setText(String(Math.max(1, Math.ceil(this.beat.leftMs / (READY_MS / 3)))));
      if (this.plate && this.bigText) {
        this.bigText.setY(countBelowPlate(Math.round(this.scale.height * 0.55), this.plate.bottom, this.bigText.height));
      }
      this.plate?.tick(this.beat.leftMs / READY_MS, this.time.now);
      this.drawStage();
      if (ticked.go) this.play();
      return;
    }
    if (phase.kind === 'hit') {
      const elapsed = phase.elapsed + delta;
      this.phase = { kind: 'hit', elapsed };
      this.drawStage();
      if (elapsed >= HIT_PAUSE_MS) this.finish();
      return;
    }
    const press = this.pressed;
    this.pressed = false;
    // Slowed until the first jump clears the vine, then up to full speed:
    // the same FireRed frames either way (`readyBeat.ts`).
    this.jump = advancePokemonJump(this.jump, delta * paceScale(this.pace), press);
    this.pace = paceAfter(this.pace, delta);
    for (const event of this.jump.events) {
      if (event.kind === 'jump') audioManager.play('ledgeHop');
      if (event.kind === 'cleared') {
        audioManager.play('select');
        this.pace = learnt(this.pace);
      }
      if (event.kind === 'bonus') this.shout(`+${event.points}`, '#f8e070');
      if (event.kind === 'excellent') {
        audioManager.play('confirm');
        this.shout(event.inRow > 1 ? `EXCELLENT x${event.inRow}!` : 'EXCELLENT!', '#f860b0');
      }
      if (event.kind === 'hit') {
        audioManager.play('bump');
        this.shout('OUCH!', '#f05050');
        this.cameras.main.shake(180, 0.006);
      }
    }
    if (this.jump.over) {
      this.phase = { kind: 'hit', elapsed: 0 };
    }
    this.drawStage();
  }

  /** The game is over: its score written and paid, and the result card over the clearing. */
  private finish(): void {
    const jump = this.jump;
    if (!jump || (this.phase.kind !== 'playing' && this.phase.kind !== 'hit')) return;
    const score = jump.score;
    const written = this.saveManager.playJump(score);
    recordAction(`POKéMON JUMP scored ${score}`);
    this.phase = { kind: 'result' };
    this.finishedAt = this.time.now;
    this.bigText?.setText('');
    this.playKeys?.setVisible(false);
    for (const ghost of this.ghostSprites) ghost.setVisible(false);
    if (written) this.game_ = written.game;
    this.last = written ? { score, payout: written.payout, berries: written.berries } : undefined;
    const won = written ? wonThings(written.payout.tickets, written.berries) : [];
    if (won.length > 0) audioManager.play('itemObtained');
    const record = written?.payout.record ?? this.record();
    this.card = drawResultCard(this, {
      title: 'POKéMON JUMP',
      headline: `SCORE ${score.toLocaleString('en-GB')}`,
      won: written ? wonLine(written.payout, won) : 'The cabinet could not write that down. Nothing was paid.',
      good: won.length > 0,
      ladder: payLadder({ kind: 'pokemon-jump' }, today(record, new Date()).best['pokemon-jump']),
      tickets: record.tickets,
      paid: written?.payout.tickets ?? 0,
      canPick: this.lineups.length > 1,
    });
  }

  // --- the list of who jumps --------------------------------------------------------

  private candidates(): JumpCandidate[] {
    const stash = this.game_?.stash;
    if (!stash) return [];
    // Every box, the jumpers first (`ui/boxPicker.ts`).
    return [
      ...pickerOrder(pickerEntries(stash), (entry) => (jumpTypeOf(entry.pokemon.base.id) ? 1 : 0)).map((entry) => ({
        ...pickerBasics(entry),
        jumpType: jumpTypeOf(entry.pokemon.base.id),
      })),
      // The house's own, last: a jumper of your own comes first (`minigames/houseLoans.ts`).
      { ...loanBasics(HOUSE_JUMPER), jumpType: jumpTypeOf(HOUSE_JUMPER.species) },
    ];
  }

  /** P: the clearing taken down and the list of who jumps up, the lineup that stood ready chosen on it. */
  private openPicker(): void {
    if (this.phase.kind !== 'ready' && this.phase.kind !== 'result') return;
    this.takeDownCard();
    this.tearDownStage();
    this.jump = undefined;
    this.phase = { kind: 'choosing' };
    this.chosen = this.lineup().map((player) => player.id);
    this.status = undefined;
    this.pickerOpenedAt = this.time.now;
    audioManager.play('menuOpen');
    recordAction('Opened who jumps POKéMON JUMP');
    this.showJumpList();
  }

  private showJumpList(focusOn?: string): void {
    if (!this.overlay) {
      this.overlay = new MenuOverlay(this, 'game-corner-screen pixel-ui wood-floor', (event) => this.onListKey(event));
    }
    const record = this.record();
    this.overlay.redraw(
      jumpTeamMarkup({
        candidates: this.candidates(),
        chosen: this.chosen,
        tickets: record.tickets,
        best: record.best['pokemon-jump'] ?? 0,
        ...(this.status ? { status: this.status } : {}),
        ...(this.last ? { last: this.last } : {}),
      }),
    );
    const root = this.overlay.root;
    root.setAttribute('aria-label', 'POKéMON JUMP');
    root.querySelectorAll<HTMLButtonElement>('[data-close]').forEach((button) => {
      button.onclick = () => this.closePicker();
    });
    root.querySelectorAll<HTMLButtonElement>('[data-jumper]').forEach((button) => {
      button.onclick = () => this.toggle(button.dataset.jumper ?? '', button);
    });
    // A mouse drags a row onto the line-up instead (`ui/pickerDrag.ts`).
    (this.pickDrag ??= pickerDrag({ many: true })).attach(root);
    this.pickDrag.refresh();
    const play = root.querySelector<HTMLButtonElement>('[data-play]');
    if (play) {
      play.onclick = () => {
        if (play.getAttribute('aria-disabled') === 'true' || !this.takeLineup(this.chosen)) {
          audioManager.play('denied');
          return;
        }
        if (this.time.now - this.pickerOpenedAt < RELEASE_ARMING_MS) return;
        this.closePicker();
      };
    }
    // The find over the list narrows it in place, and is kept over a redraw.
    wirePickerFind(root, (key) => this.overlay?.moveCursor(key), this.find);
    root.querySelector<HTMLInputElement>('[data-picker-find]')?.addEventListener('input', (event) => {
      this.find = (event.target as HTMLInputElement).value;
    });
    this.overlay.refocus(focusOn ?? (this.chosen.length > 0 ? '[data-play]' : '[data-cursor-start]'), '[data-close]');
  }

  private toggle(id: string, button: HTMLButtonElement): void {
    if (this.chosen.includes(id)) {
      this.chosen = this.chosen.filter((other) => other !== id);
      audioManager.play('cancel');
    } else if (this.chosen.length < MAX_JUMPERS && button.getAttribute('aria-disabled') !== 'true') {
      this.chosen = [...this.chosen, id];
      audioManager.play('confirm');
    } else {
      audioManager.play('denied');
      return;
    }
    this.status = undefined;
    this.showJumpList(`[data-jumper="${id}"]`);
  }

  /** Makes exactly these ids the lineup standing ready, one of their own if none on offer is. Whether every one can jump. */
  private takeLineup(ids: readonly string[]): boolean {
    let index = this.lineups.findIndex((lineup) => lineup.length === ids.length && lineup.every((player) => ids.includes(player.id)));
    if (index < 0) {
      const stored = this.game_?.stash.listPokemon() ?? [];
      const lineup = ids.flatMap((id) => {
        if (id === HOUSE_JUMPER.id) return [loanPlayer(HOUSE_JUMPER)];
        const found = stored.find((each) => each.id === id);
        return found && jumpTypeOf(found.pokemon.base.id) ? [playerOf(found)] : [];
      });
      if (lineup.length === 0 || lineup.length !== ids.length) return false;
      this.lineups = [...this.lineups, lineup];
      index = this.lineups.length - 1;
    }
    this.lineupAt = index;
    return true;
  }

  private onListKey(event: KeyboardEvent): void {
    if (isOverlayDismissKey(event)) {
      event.preventDefault();
      this.closePicker();
      return;
    }
    if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  /** The list down, and the clearing back, whoever the list left chosen standing ready under the vine. */
  private closePicker(): void {
    if (this.phase.kind !== 'choosing') return;
    this.overlay?.destroy();
    this.overlay = undefined;
    this.status = undefined;
    audioManager.play('menuClose');
    this.standReady();
  }

  private shout(words: string, colour: string): void {
    this.callout?.text.destroy();
    const { width } = this.scale;
    const text = this.add
      .text(Math.round(width / 2), Math.round(this.groundY() - 112), words, {
        fontFamily: GAME_FONT,
        fontSize: DIALOG_FONT_SIZE,
        color: colour,
        stroke: '#202030',
        strokeThickness: 3,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(JUMP_LAYERS.callout);
    this.callout = { text, until: this.time.now + CALLOUT_MS };
  }

  private groundY(): number {
    return this.scale.height - GROUND_INSET;
  }

  // --- drawing -------------------------------------------------------------------

  private buildStage(): void {
    this.tearDownStage();
    const { width, height } = this.scale;
    const ground = this.groundY();
    const back = this.add.graphics();
    // Venusaur's clearing, drawn in FireRed's colours: a sky, a wood along the
    // back of the meadow, the meadow itself with flowers in it, and the patch
    // the vine has worn bare under the jumpers' feet.
    const horizon = Math.round(height * 0.36);
    back.fillStyle(0x88c8f8, 1).fillRect(0, 0, width, horizon);
    back.fillStyle(0xb8e0f8, 1).fillRect(0, Math.round(horizon * 0.55), width, Math.round(horizon * 0.2));
    for (let x = -8; x < width + 16; x += 22) {
      const lift = (x * 13) % 9;
      back.fillStyle(0x286828, 1).fillCircle(x, horizon - 4 - lift, 15);
      back.fillStyle(0x40a048, 1).fillCircle(x - 3, horizon - 8 - lift, 10);
      back.fillStyle(0x70c870, 1).fillCircle(x - 6, horizon - 12 - lift, 4);
    }
    back.fillStyle(0x58b058, 1).fillRect(0, horizon, width, height - horizon);
    back.fillStyle(0x70c870, 1).fillRect(0, horizon, width, 2);
    for (let i = 0; i < 46; i += 1) {
      const x = (i * 53) % width;
      const y = horizon + 8 + ((i * 37) % Math.max(8, height - horizon - 40));
      back.fillStyle(0x48a048, 1).fillRect(x, y, 2, 2);
      if (i % 4 === 0) back.fillStyle(i % 8 === 0 ? 0xf86060 : 0xf8e070, 1).fillRect(x + 4, y - 1, 2, 2);
    }
    // The mound Venusaur sits on.
    back.fillStyle(0x488838, 1).fillEllipse(Math.round(width / 2), 62, 92, 22);
    back.fillStyle(0x68b050, 1).fillEllipse(Math.round(width / 2), 60, 80, 16);
    back.fillStyle(0xb09060, 1).fillEllipse(Math.round(width / 2), ground + 2, width - 40, 18);
    back.fillStyle(0xd0b080, 1).fillEllipse(Math.round(width / 2), ground, width - 64, 10);
    const venusaur = this.add.image(Math.round(width / 2), 6, pokemonTextureKey('front', 3)).setOrigin(0.5, 0);
    this.vine = this.add.graphics().setDepth(JUMP_LAYERS.vine);
    const jumpers = this.jump?.jumpers ?? [];
    const spacing = Math.min(80, Math.floor((width - 40) / Math.max(1, jumpers.length)));
    const left = Math.round(width / 2 - (spacing * (jumpers.length - 1)) / 2);
    this.jumperFeet = [];
    this.jumperSprites = jumpers.map((jumper, index) => {
      // By its kind, not by a stored Pokémon: the house's lent PIKACHU is in no
      // box, and fell back to dex 1, a BULBASAUR (the re-critic, 26 Nov 2026).
      const dexId = getSpeciesById(jumper.species)?.dexId ?? 1;
      const feet = ground + backPictureEmptyRows(dexId) + JUMPER_SINK;
      this.jumperFeet.push(feet);
      return this.add.image(left + index * spacing, feet, pokemonTextureKey('back', dexId, this.lineup()[index]?.shiny === true)).setOrigin(0.5, 1).setDepth(JUMP_LAYERS.jumpers);
    });
    // The ghosts: each jumper again, faint, at the top of its jump - shown
    // while the first jump is slowed and a press now would clear the vine.
    this.ghostSprites = this.jumperSprites.map((sprite, index) =>
      this.add
        .image(sprite.x, (this.jumperFeet[index] ?? ground) + Math.round(POKEMON_JUMP_PEAK * JUMP_DRAW_SCALE), sprite.texture.key)
        .setOrigin(0.5, 1)
        .setAlpha(0)
        .setDepth(JUMP_LAYERS.ghosts),
    );
    // The worn patch's front half, over the jumpers' feet, so the flat cut of a
    // back picture is hidden behind the ground rather than hanging in the air.
    const lip = this.add.graphics().setDepth(JUMP_LAYERS.lip);
    const centre = Math.round(width / 2);
    const rim = (radiusX: number, radiusY: number, y: number): Phaser.Math.Vector2[] =>
      Array.from({ length: 33 }, (_point, step) => {
        const angle = (Math.PI * step) / 32;
        return new Phaser.Math.Vector2(centre + Math.cos(angle) * radiusX, y + Math.sin(angle) * radiusY);
      });
    lip.fillStyle(0xb09060, 1).fillPoints(rim((width - 40) / 2, 9, ground + 2), true);
    lip.fillStyle(0xd0b080, 1).fillPoints(rim((width - 64) / 2, 5, ground), true);
    this.jumperLip = lip;
    this.vineFront = this.add.graphics().setDepth(JUMP_LAYERS.vineFront);
    const panel = this.add.graphics();
    drawPixelWindow(panel, { x: 4, y: 4, width: 84, height: 32 }, { fill: WINDOW_PAPER });
    this.scoreText = this.add
      .text(9, 6, '', { fontFamily: GAME_FONT, fontSize: CHIP_FONT_SIZE, color: WINDOW_INK, lineSpacing: 0 })
      .setDepth(JUMP_LAYERS.plateWords);
    this.bigText = this.add
      .text(Math.round(width / 2), Math.round(height * 0.55), '', {
        fontFamily: GAME_FONT,
        fontSize: DIALOG_FONT_SIZE,
        color: '#f8f8f8',
        stroke: '#202030',
        strokeThickness: 4,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(JUMP_LAYERS.callout);
    const hint = addKeyedLine(this, Math.round(width / 2), height - 2, '[SPACE] jump · [ESC] stop', {
      fontFamily: GAME_FONT,
      fontSize: CHIP_FONT_SIZE,
      ...OVER_GAME_KEYS,
    }, [0.5, 1]).container;
    // Two containers, so each stands at its own layer: a child's depth sorts
    // only among its container's other children.
    this.stage = this.add.container(0, 0, [back, venusaur.setDepth(JUMP_LAYERS.venusaur)]).setDepth(JUMP_LAYERS.backdrop);
    this.stageOver = this.add.container(0, 0, [panel, hint]).setDepth(JUMP_LAYERS.plate);
    this.playKeys = hint;
    this.drawStage();
  }

  private tearDownStage(): void {
    this.stage?.destroy(true);
    this.stage = undefined;
    this.stageOver?.destroy(true);
    this.stageOver = undefined;
    this.playKeys = undefined;
    for (const sprite of [...this.jumperSprites, ...this.ghostSprites]) sprite.destroy();
    this.jumperSprites = [];
    this.ghostSprites = [];
    this.plate?.destroy();
    this.plate = undefined;
    this.takeDownCard();
    this.jumperFeet = [];
    this.jumperLip?.destroy();
    this.jumperLip = undefined;
    this.vine?.destroy();
    this.vine = undefined;
    this.vineFront?.destroy();
    this.vineFront = undefined;
    this.scoreText?.destroy();
    this.scoreText = undefined;
    this.bigText?.destroy();
    this.bigText = undefined;
    this.callout?.text.destroy();
    this.callout = undefined;
    this.cameras?.main?.resetFX();
  }

  /**
   * The vine round its swing, as a rope seen from in front: up over
   * Venusaur's head at its highest, down under the jumpers' feet at its
   * lowest - which is FireRed's hit position, `VINE_UPSWING_LOWER` - and in
   * front of them on the way down, behind them on the way back up.
   */
  private drawStage(): void {
    const jump = this.jump;
    if (!jump || !this.vine || !this.vineFront) return;
    const { width } = this.scale;
    const ground = this.groundY();
    const anchorY = 48;
    const theta = 2 * Math.PI * (vineTurn(jump) - 0.6) + Math.PI;
    const drop = -Math.cos(theta);
    const inFront = Math.sin(theta) > 0;
    const reach = Math.round(width / 2 - 10);
    const cx = Math.round(width / 2);
    this.vine.clear();
    this.vineFront.clear();
    const target = inFront ? this.vineFront : this.vine;
    const depthOf = (u: number): number =>
      drop >= 0 ? (1 - u * u) * drop * (ground + 2 - anchorY) : (1 - u * u) * drop * (anchorY - 4);
    let previous: { x: number; y: number } | null = null;
    for (let step = 0; step <= 64; step += 1) {
      const u = -1 + step / 32;
      const x = Math.round(cx + u * reach);
      const y = Math.round(anchorY + depthOf(u));
      if (previous) {
        target.lineStyle(5, 0x205820, 1).lineBetween(previous.x, previous.y, x, y);
        target.lineStyle(3, 0x58c040, 1).lineBetween(previous.x, previous.y, x, y);
      }
      previous = { x, y };
    }
    jump.jumpers.forEach((jumper, index) => {
      const sprite = this.jumperSprites[index];
      if (!sprite) return;
      sprite.y = (this.jumperFeet[index] ?? ground) + Math.round(jumper.offset * JUMP_DRAW_SCALE);
      if (jumper.hit) sprite.setTint(0xf06060);
    });
    // The ghost of the right jump, for the first one only: there the moment a
    // press would clear the vine, pulsing, and gone the moment it is made.
    const ghost = this.phase.kind === 'playing' && !this.pace.learnt && jumpNowClears(jump);
    const glow = 0.3 + 0.25 * Math.abs(Math.sin(this.time.now / 120));
    for (const sprite of this.ghostSprites) sprite.setAlpha(ghost ? glow : 0);
    this.scoreText?.setText([`SCORE ${jump.score.toLocaleString('en-GB')}`, `JUMPS ${jump.jumpsInRow}`]);
    if (this.callout && this.time.now > this.callout.until) {
      this.callout.text.destroy();
      this.callout = undefined;
    }
  }

  private close(): void {
    if (!this.scene.isActive('game-corner')) {
      return;
    }
    const resumeBase = this.pausedBase && this.scene.isPaused('base');
    this.pausedBase = false;
    audioManager.play('menuClose');
    this.scene.stop();
    if (resumeBase) {
      this.scene.resume('base');
    }
  }
}
