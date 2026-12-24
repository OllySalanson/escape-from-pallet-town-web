import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { activeSaveSlot } from '../dev/playtestMode';
import { SaveManager } from '../save/SaveManager';
import type { FeedbackSceneData } from '../scenes/FeedbackScene';
import { isTypingTarget, overlayKeeps } from '../ui/overlayKeyboard';
import { FEEDBACK_KEY } from '../input/keyBindings';
import { CONSOLE_GAME_CLASS } from '../console/consoleGames';
import { actionLog, buttonWords, errorLine, recordAction } from './actionLog';
import { createCourier, type FeedbackCourier } from './courier';
import {
  buildFeedbackContext,
  providesFeedbackContext,
  screenName,
  type FeedbackDetail,
} from './feedbackContext';
import { FEEDBACK_TAB_LABEL } from './feedbackWords';
import { sendToTheLab } from './feedbackSender';
import { browserOutbox } from './outbox';
import { installFlightRecorder, type FlightRecorder } from './flightRecorder';
import { writeRaidNow } from '../run/raidResume';
import { menuLayer } from '../display/menuStage';
import { LATER_SCENES_ARRIVED, isStandIn } from '../scenes/standIn';
import type { SessionTape } from './sessionTape';

/**
 * The FEEDBACK tab, the F key, and what happens between pressing either and
 * the panel being up.
 *
 * The tab is its own element on the page - not in the canvas box, not in the
 * menu layer - so it is on every screen there is, including the ones that are
 * not the game's (a menu a scene has not drawn yet, the moment a raid ends).
 * It stands half way down the right edge of the window, where the game itself
 * puts nothing: the raid's chips are in the corners and its talk box along the
 * bottom. On a window the game does not fill it sits in the empty margin; on
 * one it does, it covers a strip of map edge and never the clock, the chips,
 * the box or the player - and the world's captions are seated clear of it
 * (`feedbackTabCover.ts`).
 *
 * Pressing it, in this order: the picture is asked for (it is taken a frame
 * later, so what the player saw is what is attached - the panel is drawn in the
 * page, never in the canvas, so it is never in the picture); where they are is
 * written down; every running scene is paused, which stops the raid clock with
 * the raid; and the panel opens. Closing resumes exactly the scenes it paused
 * and nothing else, so a raid paused under the pack stays paused under the pack.
 */
export interface FeedbackDesk {
  open(): void;
  /** The last two minutes of play (`flightRecorder.ts`), which a message carries when the player leaves it in. */
  readonly recorder: FlightRecorder;
  destroy(): void;
}

/** How long to wait for the picture before sending without one. */
const PICTURE_WAIT_MS = 1500;

export function installFeedbackDesk(
  game: Phaser.Game,
  courier: FeedbackCourier = defaultCourier(),
  tape: SessionTape | null = null,
): FeedbackDesk {
  const tab = document.createElement('button');
  tab.type = 'button';
  tab.className = 'feedback-tab';
  tab.textContent = FEEDBACK_TAB_LABEL;
  tab.title = 'Tell us what happened (F)';
  tab.setAttribute('aria-label', 'Send feedback (F)');
  // Out of the page's tab order, and never focused by a click: a focused button
  // takes Enter and Space, which in this game are the A button, so a player who
  // had once clicked the tab would open it again with every line of dialogue.
  tab.tabIndex = -1;
  tab.addEventListener('mousedown', (event) => event.preventDefault());
  tab.addEventListener('click', () => desk.open());
  document.body.append(tab);

  let paused: string[] = [];
  const open = (): void => {
    if (game.scene.isActive('feedback') || game.scene.isActive('boot') || !game.scene.getScene('feedback')) {
      return;
    }
    // Put back on close, or a menu came back with no cursor on it at all.
    const cursor = document.activeElement;
    // A menu screen is drawn in the page, over the canvas, so a picture of the
    // canvas is the game behind it - usually black. None is better than one
    // that shows nothing; the screen is named under SEE IT ALL either way.
    const onAMenu = document.querySelector('#screens > .menu-overlay:not(.side-panel)') !== null;
    const picture = onAMenu ? Promise.resolve(null) : takePicture(game);
    const present = game.scene
      .getScenes(false)
      .filter((scene) => scene.sys.isActive() || scene.sys.isPaused())
      .map((scene) => scene.sys.settings.key);
    const details: FeedbackDetail[] = [];
    for (const key of present) {
      const scene = game.scene.getScene(key);
      if (providesFeedbackContext(scene)) {
        try {
          details.push(...scene.feedbackContext());
        } catch (error) {
          recordAction(errorLine(error));
        }
      }
    }
    recordAction('Opened FEEDBACK');
    // Where this message sits in the whole session being recorded, so the
    // session can be played up to it (`sessionTape.ts`).
    if (tape) {
      details.push({ label: 'Session', value: tape.id });
    }
    // The last two minutes, taken as they stand, and nothing more until the
    // panel closes: what is typed into it is never in a recording.
    const recording = flight.recorder.take();
    flight.recorder.pause();
    const context = buildFeedbackContext({
      scenes: present,
      details,
      viewport: { width: window.innerWidth, height: window.innerHeight, pixelRatio: window.devicePixelRatio || 1 },
      stage: { width: game.scale.width, height: game.scale.height, zoom: game.scale.zoom },
      browser: navigator.userAgent,
      mode: activeSaveSlot(),
      now: new Date(),
    });
    paused = game.scene
      .getScenes(true)
      .map((scene) => scene.sys.settings.key)
      .filter((key) => key !== 'feedback');
    for (const key of paused) {
      game.scene.pause(key);
    }
    tab.hidden = true;
    audioManager.play('menuOpen');
    const data: FeedbackSceneData = {
      context,
      actions: actionLog.recent(),
      picture,
      pictureSkipped: onAMenu,
      save: readSave(),
      recording,
      courier,
      onClose: () => {
        flight.recorder.resume();
        for (const key of paused) {
          if (game.scene.isPaused(key)) {
            game.scene.resume(key);
          }
        }
        paused = [];
        tab.hidden = false;
        if (cursor instanceof HTMLElement && cursor.isConnected) {
          cursor.focus();
        }
      },
    };
    game.scene.run('feedback', data);
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (!isFeedbackKey(event, game.scene)) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    open();
  };
  // Capture, on the window, and before any overlay has claimed the keyboard:
  // `overlayKeyboard.ts` adds its own capture listener when the first menu
  // opens, after this one, so F reaches here first on every screen there is.
  window.addEventListener('keydown', onKeyDown, true);
  // The flight recorder listens next, so the F that opens the panel is never in
  // a recording - and before any screen of the game can claim a key, so every
  // other key the game hears, it hears.
  const flight = installFlightRecorder(game, {
    isTyping: (target) => isTypingTarget(target),
    menus: menuScreens(),
    beforeKeyframe: writeRaidNow,
    listen: (listener) => actionLog.listen(listener),
    ...(tape ? { session: () => tape.id, onPiece: (piece) => tape.take(piece) } : {}),
  });

  const stopLogging = logWhatHappens(game);
  // A message kept in the pack - no internet then, or the lab not switched on
  // yet - goes the next time the game is opened, or the moment the browser is
  // back online. Nothing is loaded for this unless something is waiting.
  const flush = (): void => {
    void courier.flush(new Date()).then((sent) => {
      if (sent > 0) {
        recordAction(`Sent ${sent} kept message${sent === 1 ? '' : 's'}`);
      }
    });
  };
  const firstFlush = window.setTimeout(flush, FLUSH_DELAY_MS);
  window.addEventListener('online', flush);
  const desk: FeedbackDesk = {
    open,
    recorder: flight.recorder,
    destroy: () => {
      flight.destroy();
      window.clearTimeout(firstFlush);
      window.removeEventListener('online', flush);
      window.removeEventListener('keydown', onKeyDown, true);
      stopLogging();
      tab.remove();
    },
  };
  return desk;
}

/**
 * The menu screens drawn over the game, as a short line for the flight
 * recorder: each screen's own class, top last. Read again only when the menu
 * layer changes, so a frame pays for nothing but a string compared.
 */
function menuScreens(): () => string {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
    return () => '';
  }
  const layer = menuLayer();
  const generic = new Set(['menu-overlay', 'pixel-ui', 'wood-floor', 'side-panel', 'is-open', 'is-arriving', 'is-leaving']);
  let line = '';
  const read = (): void => {
    line = [...layer.children]
      .filter((child) => !(child as HTMLElement).hidden)
      .map((child) => [...child.classList].find((name) => !generic.has(name)) ?? child.tagName.toLowerCase())
      .join(' ');
  };
  read();
  new MutationObserver(read).observe(layer, { childList: true });
  return () => line;
}

function defaultCourier(): FeedbackCourier {
  return createCourier({ outbox: browserOutbox(), storage: safeLocalStorage(), send: sendToTheLab });
}

/** How long after the game starts it looks in the pack, so a boot is never slowed by it. */
const FLUSH_DELAY_MS = 5000;

function safeLocalStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function readSave(): string | null {
  try {
    return new SaveManager().stamp();
  } catch {
    return null;
  }
}

/**
 * The canvas as it is drawn, at the game's own pixels: a 400x256 picture is a
 * few tens of kilobytes as a PNG and every pixel of it is the game's. Resolves
 * null rather than waiting for ever - a stopped render loop never answers.
 */
function takePicture(game: Phaser.Game): Promise<Blob | null> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(null), PICTURE_WAIT_MS);
    try {
      game.renderer.snapshot((image) => {
        window.clearTimeout(timer);
        if (!(image instanceof HTMLImageElement)) {
          resolve(null);
          return;
        }
        fetch(image.src)
          .then((response) => response.blob())
          .then(resolve, () => resolve(null));
      }, 'image/png');
    } catch {
      window.clearTimeout(timer);
      resolve(null);
    }
  });
}

/**
 * What goes in the log on its own: every screen that starts, every menu button
 * pressed (by the words on it), and every error the page throws. Scenes add
 * what only they know - the place walked into, the fight that started.
 */
function logWhatHappens(game: Phaser.Game): () => void {
  const onClick = (event: MouseEvent): void => {
    const button = (event.target as Element | null)?.closest?.('button');
    if (!button || !button.closest('#screens') || button.closest('.feedback-panel')) {
      return;
    }
    const words = buttonWords(button);
    if (words) {
      recordAction(`Pressed ${words}`);
    }
  };
  const onError = (event: ErrorEvent): void => {
    recordAction(errorLine(event.error ?? event.message, { file: event.filename, line: event.lineno }));
  };
  const onRejection = (event: PromiseRejectionEvent): void => {
    recordAction(errorLine(event.reason));
  };
  document.addEventListener('click', onClick, true);
  window.addEventListener('error', onError);
  window.addEventListener('unhandledrejection', onRejection);

  const watchScenes = (scenes: readonly Phaser.Scene[]): void => {
    for (const scene of scenes) {
      const key = scene.sys.settings.key;
      // A stand-in's opening is its real scene's, said when that one starts.
      if (key === 'feedback' || key === 'boot' || isStandIn(scene)) {
        continue;
      }
      scene.sys.events.on(Phaser.Scenes.Events.START, () => recordAction(`Opened ${screenName([key])}`));
    }
  };
  const watchAll = (): void => watchScenes(game.scene.getScenes(false));
  if (game.isBooted) {
    watchAll();
  } else {
    game.events.once(Phaser.Core.Events.READY, watchAll);
  }
  // The scenes past the title arrive after the title (`laterScenes.ts`).
  game.events.on(LATER_SCENES_ARRIVED, watchScenes);
  return () => {
    game.events.off(LATER_SCENES_ARRIVED, watchScenes);
    document.removeEventListener('click', onClick, true);
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}

/**
 * Whether a key pressed on the page is the FEEDBACK key. F in a text field is a
 * letter, with the panel up it is the panel's to read, in a console game it is
 * the game's, in the map maker it is FILL - a tool key its own screen names
 * ("Keys pick a tool: B R F I V X"), which the panel used to take - and on a
 * screen that keeps it (`MenuOverlay.ownKeys`) it is that screen's: a letter of
 * a friend's room. The tab still opens the panel from them all.
 */
export function isFeedbackKey(
  event: Pick<KeyboardEvent, 'key' | 'repeat' | 'ctrlKey' | 'metaKey' | 'altKey' | 'target'>,
  scenes: { isActive(key: string): boolean },
): boolean {
  if (event.key.toLowerCase() !== FEEDBACK_KEY.toLowerCase() || event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
    return false;
  }
  return !(
    isTypingTarget(event.target) ||
    inConsoleGame(event.target) ||
    scenes.isActive('feedback') ||
    scenes.isActive('mapmaker') ||
    overlayKeeps(event.key)
  );
}

/** Whether a key was pressed inside a game playing on the house console. */
function inConsoleGame(target: EventTarget | null): boolean {
  const element = target as { closest?: (selector: string) => unknown } | null;
  return typeof element?.closest === 'function' && element.closest(`.${CONSOLE_GAME_CLASS}`) !== null;
}
