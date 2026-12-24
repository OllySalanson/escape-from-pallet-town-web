import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { CONSOLE_GAME_CLASS, CONSOLE_GAMES, consoleGame, type ConsoleGame } from '../console/consoleGames';
import { seatConsoleGame, sitsOnStage, type SeatPage, type Sitting } from '../console/consoleSeat';
import { ConsoleSession } from '../console/consoleSession';
import { scoreLine, unnamedScoreLine, waitingLine } from '../console/gamesMenu';
import { DeviceBoard, Leaderboards, WaitingScores, type Board } from '../console/leaderboard';
import {
  checkPlayerName,
  loadPlayerName,
  playerNameProblemLine,
  savePlayerName,
  typedPlayerName,
} from '../console/playerName';
import { palletTownBoards } from '../console/remoteScores';
import { nameClaimLine } from '../names/nameScreen';
import { nameService } from '../names/nameService';
import { recordAction } from '../feedback/actionLog';
import type { FeedbackDetail, ProvidesFeedbackContext } from '../feedback/feedbackContext';
import { musicGainAt } from '../settings/musicVolume';
import { ConsoleRoomPage, type ConsolePlace } from '../ui/ConsoleRoomPage';
import { isOverlayDismissKey } from '../ui/overlayKeyboard';
import { onTouchPlayChange, touchPlay } from '../input/touchPlay';
import type { TouchShortcut } from '../input/touchShortcuts';

export interface ConsoleSceneData {
  /** Only resume the house when this screen paused it. */
  readonly pausedBase: boolean;
  /** The room it is in, with whoever is with the player there. */
  readonly place?: ConsolePlace;
}

/** The page a console game is seated on. */
const SEAT_PAGE: SeatPage = {
  stage: () => document.querySelector('#app > canvas')?.getBoundingClientRect(),
  size: () => ({ width: window.innerWidth, height: window.innerHeight }),
  addEventListener: (type, listener) => window.addEventListener(type, listener),
  removeEventListener: (type, listener) => window.removeEventListener(type, listener),
};

const sittingAt = (game: ConsoleGame): Sitting => ({ touch: touchPlay(), byFinger: game.byFinger !== undefined });

/** Whether the touch pad is what `game` is played with now, rather than a keyboard or a finger on its own picture. */
const byThePad = (game: ConsoleGame): boolean => sitsOnStage(sittingAt(game), SEAT_PAGE.size());

function deviceStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

/** The game the telly has in it. */
const [ON_THE_TELLY] = CONSOLE_GAMES;

/**
 * The console in the player's room: their own room with the telly on
 * (`ui/ConsoleRoomPage.ts`), and the game it starts.
 *
 * The room is a pixel-ui screen over the paused house, the way the pack is
 * over a paused raid (`BagScene`). Pressing the telly takes it down
 * - and with it its claim on the keyboard (`ui/overlayKeyboard.ts`),
 * which stops every key at the window before it reaches anything else - and
 * plays the game full-window over everything, in an element of its own that the
 * game listens on and keeps its keys inside. Leaving the game (EXIT, or Esc on
 * its title screen) goes back to the house, as the room's own Esc does.
 *
 * What is said and drawn is `console/gamesMenu.ts`; which games there are is
 * `console/consoleGames.ts`; the handoff to a game is `console/consoleSession.ts`;
 * the boards are `console/leaderboard.ts`.
 */
export class ConsoleScene extends Phaser.Scene implements ProvidesFeedbackContext {
  private page: ConsoleRoomPage | undefined;
  private place: ConsolePlace = {};
  private pausedBase = false;
  private boards = new Map<string, Board>();
  private playerName: string | null = null;
  private naming: { value: string } | null = null;
  /**
   * The game a phone chose with no name kept: asked for a name first, and
   * played once the name is kept or the box put down. A game asks a nameless
   * top score to TYPE YOUR NAME at its end, and on a phone no keys reach it
   * there, so the score went on no board (the phone hunt, 6 Dec 2026).
   */
  private playAfterNaming: string | undefined;
  /** What is said on the slip a name is being written on. */
  private status: string | undefined;
  /** On the way in through the telly's glass: a second press is not another. */
  private goingIn = false;
  private session!: ConsoleSession;
  private leaderboards!: Leaderboards;

  public constructor() {
    super('console');
  }

  /**
   * While a game is played, the harbour's keys on the touch pad's tray step
   * aside - under a game they open screens nobody can see - and the game's
   * own stand there instead (`ConsoleGame.touchKeys`): PALLET BLOCKS' HOLD.
   */
  public get dimsTouchTray(): boolean {
    return this.session.playing !== undefined;
  }

  public touchShortcuts(): readonly TouchShortcut[] {
    return this.session.playing?.touchKeys ?? [];
  }

  public init(data: ConsoleSceneData): void {
    // Phaser keeps one instance of a scene for every visit, and the last
    // visit's menu was destroyed with it: a menu kept from then is a menu
    // drawn nowhere.
    this.page = undefined;
    this.place = data.place ?? {};
    this.goingIn = false;
    this.pausedBase = data.pausedBase;
    this.boards = new Map();
    this.playerName = loadPlayerName();
    this.naming = null;
    this.playAfterNaming = undefined;
    this.status = undefined;
    const storage = deviceStorage();
    this.leaderboards = new Leaderboards(palletTownBoards, new DeviceBoard(storage), Date.now, new WaitingScores(storage));
    this.session = new ConsoleSession({
      leaderboards: this.leaderboards,
      hideMenu: () => this.putAway(),
      showMenu: (status) => {
        this.showMenu();
        showConsoleNote(status);
      },
      makeHost: (game) => {
        const host = document.createElement('div');
        host.className = CONSOLE_GAME_CLASS;
        host.setAttribute('aria-label', game.name);
        document.body.append(host);
        seatConsoleGame(host, { ...sittingAt(game), moved: (onStage) => session.setTouch(onStage && touchPlay()) }, SEAT_PAGE);
        return host;
      },
      boardRead: (game, board) => this.showBoard(game, board),
      leave: () => this.close(),
      later: (run) => window.setTimeout(run, 0),
      record: recordAction,
      touch: byThePad,
      sound: {
        lend: () => {
          audioManager.lendTheRoom();
          return {
            muted: audioManager.isMuted,
            musicVolume: musicGainAt(audioManager.musicVolume),
            onMutedChange: (muted) => {
              if (muted !== audioManager.isMuted) {
                audioManager.toggleMute();
              }
            },
          };
        },
        takeBack: () => audioManager.takeTheRoomBack(),
      },
      claimName: (typed) => this.claimTypedName(typed),
      scoreUnnamed: (_game, score, typed, kept) => {
        showConsoleNote(unnamedScoreLine(score, typed, kept));
      },
      scoreWent: (_game, score, posted) => {
        const line = scoreLine(posted, score);
        if (line) {
          showConsoleNote(line);
        }
      },
    });
    const session = this.session;
    // A game names the keys being used: the pad's buttons, or the keyboard's once one is picked up.
    // One with the whole of an upright phone has no pad to name.
    const stopFollowingTouch = onTouchPlayChange(() => session.setTouch(session.playing !== undefined && byThePad(session.playing)));
    const stopFollowingSound = audioManager.onMuteChange((muted) => session.setMuted(muted));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      stopFollowingTouch();
      stopFollowingSound();
      session.takeDown();
      this.putAway();
      takeDownConsoleNote();
    });
    this.showMenu();
    this.readBoards();
    void this.sendWaiting();
  }

  /**
   * Scores kept on this console last time - a bot check that did not pass, no
   * answer - go up now, the moment somebody sits down again.
   */
  private async sendWaiting(): Promise<void> {
    const leaderboards = this.leaderboards;
    if (leaderboards.waitingCount() === 0) {
      return;
    }
    const result = await leaderboards.sendWaiting();
    if (leaderboards !== this.leaderboards) {
      return;
    }
    if (result.sent > 0) {
      this.readBoards();
    }
    const line = waitingLine(result);
    if (line) {
      showConsoleNote(line);
    }
  }

  public create(): void {
    // The room is up from init, before the first frame after the house pauses.
  }

  public feedbackContext(): readonly FeedbackDetail[] {
    const playing = this.session.playing;
    return [playing ? { label: 'Playing', value: playing.name } : { label: 'Screen', value: 'THE CONSOLE' }];
  }

  private showMenu(): void {
    this.goingIn = false;
    this.page ??= new ConsoleRoomPage(this, this.place, {
      read: () => ({
        game: ON_THE_TELLY,
        board: this.boards.get(ON_THE_TELLY.id),
        playerName: this.playerName,
        naming: this.naming && { ...this.naming, ...(this.status ? { said: this.status } : {}) },
      }),
      key: (event) => this.onKey(event),
      play: () => this.play(ON_THE_TELLY.id),
      rename: () => this.openNaming(),
      typed: (value) => {
        const typed = typedPlayerName(value);
        if (this.naming) {
          this.naming.value = typed;
        }
        return typed;
      },
      submit: (value) => this.submitName(value),
      cancel: () => this.cancelNaming(),
      close: () => this.close(),
    });
  }

  private putAway(): void {
    this.page?.destroy();
    this.page = undefined;
  }

  /** `selectName`: the slip was just opened, on a name to be written over. */
  private render(selectName = false): void {
    this.page?.render(selectName);
  }

  private onKey(event: KeyboardEvent): void {
    // Escape puts the name form down before it leaves the console, wherever
    // the cursor is: Tab from the field lands on the form's own buttons, and
    // Escape there closed the whole menu with the name half typed.
    if (this.naming && event.key === 'Escape') {
      event.preventDefault();
      this.cancelNaming();
      return;
    }
    if (isOverlayDismissKey(event)) {
      event.preventDefault();
      this.close();
      return;
    }
    if (event.key.toLowerCase() === 'n' && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      this.openNaming();
      return;
    }
    if (this.page?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  private openNaming(status?: string): void {
    if (this.naming || this.goingIn || this.session.playing) {
      return;
    }
    this.naming = { value: this.playerName ?? '' };
    this.status = status;
    this.render(true);
  }

  private cancelNaming(): void {
    this.naming = null;
    this.status = undefined;
    this.render();
    this.playWhatWasChosen();
  }

  /** The game a name was asked for on the way to, if any: played now. */
  private playWhatWasChosen(): void {
    const chosen = this.playAfterNaming;
    this.playAfterNaming = undefined;
    if (chosen) {
      this.play(chosen, true);
    }
  }

  private submitName(raw: string): void {
    const check = checkPlayerName(raw);
    if (!check.ok) {
      audioManager.play('bump');
      this.status = playerNameProblemLine(check.problem);
      this.naming = { ...this.naming, value: typedPlayerName(raw) };
      this.render();
      return;
    }
    // A name is one each in Pallet Town (`names/`): a new one is the
    // player's only once the harbour has said nobody else has it.
    const service = nameService();
    if (service && check.name !== this.playerName) {
      this.status = 'Asking Pallet Town...';
      this.naming = { ...this.naming, value: check.name };
      this.render();
      void service.claim(check.name).then(
        (claim) => {
          if (claim === 'claimed') {
            this.keepName(check.name);
            return;
          }
          this.status = nameClaimLine(claim, 'console');
          this.render();
        },
        () => {
          this.status = nameClaimLine('offline', 'console');
          this.render();
        },
      );
      return;
    }
    this.keepName(check.name);
  }

  /**
   * A name typed into a game played with none: the player's, kept as one
   * typed here would be, once it passes the rule and Pallet Town's claim.
   */
  private async claimTypedName(typed: string): Promise<string | null> {
    const check = checkPlayerName(typed);
    if (!check.ok) {
      return null;
    }
    const service = nameService();
    if (service && (await service.claim(check.name).catch(() => 'offline' as const)) !== 'claimed') {
      return null;
    }
    this.playerName = check.name;
    savePlayerName(check.name);
    return check.name;
  }

  /** The name is the player's: kept on the device, and the game it was typed for played. */
  private keepName(name: string): void {
    this.playerName = name;
    savePlayerName(name);
    this.naming = null;
    this.status = undefined;
    this.render();
    // The device board marks its own rows by name, so it is read again.
    this.readBoards();
    this.playWhatWasChosen();
  }

  private readBoards(): void {
    for (const game of CONSOLE_GAMES) {
      void this.session.readBoard(game, this.playerName);
    }
  }

  private showBoard(game: ConsoleGame, board: Board): void {
    this.boards.set(game.id, board);
    this.page?.showBoard();
  }

  /** `nameAsked`: the name was already asked for on the way here, kept or not. */
  private play(id: string, nameAsked = false): void {
    const game = consoleGame(id);
    if (!game || this.goingIn || this.session.playing) {
      return;
    }
    if (!nameAsked && touchPlay() && this.playerName === null && !this.naming) {
      this.playAfterNaming = game.id;
      this.openNaming(PHONE_NAME_FIRST);
      return;
    }
    audioManager.play('menuOpen');
    this.goingIn = true;
    const { page } = this;
    const sitDown = (): void => {
      // Put away meanwhile, or put away and opened again.
      if (this.page === page && this.goingIn) {
        this.goingIn = false;
        void this.session.play(game, this.playerName);
      }
    };
    if (page) {
      page.goIn(sitDown);
    } else {
      sitDown();
    }
  }

  private close(): void {
    if (!this.scene.isActive('console')) {
      return;
    }
    const resumeBase = this.pausedBase && this.scene.isPaused('base');
    this.pausedBase = false;
    this.goingIn = false;
    this.session.takeDown();
    audioManager.play('menuClose');
    this.scene.stop();
    if (resumeBase) {
      this.scene.resume('base');
    }
  }
}

/** Said over the name box a phone is shown on its way into a game with no name kept. */
export const PHONE_NAME_FIRST = 'A name first, so a top score goes on the boards. Cancel plays without one.';

const CONSOLE_NOTE_CLASS = 'console-note';

/** How long a line over a console game stays up. */
const CONSOLE_NOTE_MS = 9_000;

/**
 * A line over a console game or the room it is played in, neither of which has
 * anywhere to say it: the score just finished did not reach Pallet Town, and
 * why, or one that was waiting has gone up. It stands there for a few seconds
 * and is gone.
 */
let consoleNote: HTMLElement | undefined;

function showConsoleNote(line: string): void {
  takeDownConsoleNote();
  const note = document.createElement('p');
  consoleNote = note;
  note.className = CONSOLE_NOTE_CLASS;
  note.setAttribute('role', 'status');
  note.textContent = line;
  document.body.append(note);
  window.setTimeout(() => note.remove(), CONSOLE_NOTE_MS);
}

function takeDownConsoleNote(): void {
  consoleNote?.remove();
  consoleNote = undefined;
}
