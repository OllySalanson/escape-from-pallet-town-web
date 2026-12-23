import Phaser from 'phaser';
import './style.css';
import { createGameConfig } from './game/gameConfig';
import { isTestLabRequested } from './game/dev/testLabAccess';
import { installTestModeControls, requestedTestMode } from './game/dev/testMode';
import { installTestReadouts } from './game/dev/testReadouts';
import { mountGame, unmountGame } from './game/gameLifecycle';
import { watchViewport } from './game/display/stageScaler';
import { installFeedbackDesk } from './game/feedback/feedbackDesk';
import { followTesterLink, installPlayCounter, isAutomatedBrowser, shouldCount, storedVisitorId, type CountingWorld } from './game/analytics/playCounter';
import { createSessionTape } from './game/feedback/sessionTape';
import { loadPlayerName } from './game/console/playerName';
import { installPixelText } from './game/ui/pixelText';
import { installUnchangedColourSkip } from './game/ui/textColour';
import { onTouchPlayChange, padWanted, touchPlay, watchTouchPlay, withholdBrowserMenu } from './game/input/touchPlay';
import { installTouchWording, rewordTexts } from './game/input/touchWords';
import { watchMenuWords } from './game/ui/menuWords';
import { menuLayer } from './game/display/menuStage';
import { installTouchPad } from './game/ui/touchPad';
import { installSystemBack } from './game/input/systemBack';
import { installPressDip } from './game/ui/pressDip';
import { sendKey } from './game/input/syntheticKeys';
import { installControlsBar, ringingKey } from './game/ui/controlsBar';
import {
  choosePhoneFullScreen,
  fullScreenOffered,
  fullScreenOnFirstTouch,
  isFullScreen,
  onFullScreenChange,
  phoneFullScreen,
  toggleFullScreen,
  watchFullScreenKey,
} from './game/display/fullScreen';
import { frameLayout, installStageFrame } from './game/display/stageFrame';
import { openControlsScreen } from './game/scenes/ControlsScene';
import { audioManager } from './game/audio/AudioManager';
import { rumbleWith } from './game/feel/rumble';
import { pausesForWindow, watchWindowFocus } from './game/world/windowPause';
import { keepSavesSafe } from './game/save/keepSavesSafe';
import { resetBetaSaves } from './game/save/betaReset';
import { SaveManager } from './game/save/SaveManager';
import { friendLink } from './game/raidRoom/friendLinkPage';
import { startPrebuilding } from './game/world/prebuiltCompositions';
import { guardLeavingDuringRaid } from './game/run/leaveGuard';
import { boutHeartbeat, raidHeartbeat } from './game/run/raidInFlight';

const developmentScenes = import.meta.env.DEV && isTestLabRequested()
  ? [(await import('./game/scenes/TestLabScene')).TestLabScene]
  : [];

// The phone or the controller in the player's hands buzzes with the sound of the same moment.
audioManager.onAsked = (name, { taken }) => void rumbleWith(name, taken);

if (import.meta.env.DEV || requestedTestMode() !== 'off') {
  // What has sounded, readable from the console (`__audio.recentlyPlayed`), so
  // "did that play twice?" is a question with an answer on a development build,
  // and what a film of the game was heard as (`tools/playtest/feel/clip.mjs`).
  (window as unknown as { __audio: typeof audioManager }).__audio = audioManager;
}

// From the first moment: a finger for a pointer starts the game on the touch
// pad, and a key or a touch while it boots already counts (`input/touchPlay.ts`).
const stopWatchingTouch = watchTouchPlay(window);
// ...and a long press there is a press, never the browser's menu for what was pressed.
const stopWithholdingMenu = withholdBrowserMenu(window);

// Every button on the page dips as it is pressed and pops back (`ui/pressDip.ts`).
const stopPressDip = installPressDip();

// Before the first scene exists, so no text is ever painted the soft way.
installPixelText(Phaser.GameObjects.Text);
// ...and says its keys the touch pad's way while it is played on one (`input/touchWords.ts`).
installTouchWording(Phaser.GameObjects.Text);
// ...and is not painted again for a colour it already has (`ui/textColour.ts`).
installUnchangedColourSkip(Phaser.GameObjects.TextStyle);

const testMode = requestedTestMode();
const countingWorld: CountingWorld = {
  production: import.meta.env.PROD,
  testMode: testMode !== 'off',
  hostname: window.location.hostname,
  pathname: window.location.pathname,
  automated: isAutomatedBrowser(navigator),
};
function safeLocalStorage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}
// Asks the browser to keep the save rather than clear it after a week away
// (Safari) or when the disk is short: now if there is a game, or on the first
// save this page writes. Never in test mode, whose drivers seed and throw away
// saves by the hundred.
if (testMode === 'off') {
  // Once, before anything reads the save: the beta's games start again from
  // the very beginning (`save/betaReset.ts`). Never in test mode, whose drivers
  // clear storage and seed a save before the page that reads it opens. A game
  // it takes leaves a note, and the title says the game started over until
  // there is a new one (`owesResetNotice`).
  resetBetaSaves(safeLocalStorage());
  void keepSavesSafe(navigator.storage, new SaveManager().describe().kind !== 'none');
}
// A game opened from a friend's link keeps it (`raidRoom/friendLink.ts`). Null, and nothing
// read, wherever links are switched off, which is everywhere a player plays.
friendLink();
// Greystone Vale composed in a worker while the title is up, for a new game's
// doors and the save's, so NEW GAME and CONTINUE do not compose it on the page
// (`world/prebuiltCompositions.ts`). After the reset, because it reads the save.
startPrebuilding(
  new SaveManager().stamp(),
  () => new Worker(new URL('./game/world/valeWorker.ts', import.meta.url), { type: 'module' }),
);
const game = mountGame(() => {
  const created = new Phaser.Game(createGameConfig(developmentScenes, testMode));
  // The handle a driver already reaches for gains `pauseLoop`, `stepFrames` and
  // `resumeLoop`, and `describe()`, `eventLog()` and `pressMenu()` for a program
  // that plays it (`dev/testReadouts.ts`) - and only in test mode, so nothing
  // else can stop or read the game.
  return testMode === 'off' ? created : installTestReadouts(installTestModeControls(created));
});
// The FEEDBACK tab and the F key, on every screen. See `feedback/feedbackDesk.ts`.
// Every session of the published game, sent a piece at a time
// (`game/feedback/sessionTape.ts`); none from a test build, a local server or
// a browser a program drives.
const sessionTape = shouldCount(countingWorld) ? createSessionTape({
  visitorId: () => storedVisitorId(safeLocalStorage(), () => crypto.randomUUID()),
  playerName: () => loadPlayerName(),
}) : null;
if (sessionTape) {
  const heard = (event: Event): void => {
    if (event.isTrusted) {
      sessionTape.heardFrom();
    }
  };
  window.addEventListener('keydown', heard, { capture: true, passive: true });
  window.addEventListener('pointerdown', heard, { capture: true, passive: true });
}
const feedbackDesk = installFeedbackDesk(game, undefined, sessionTape);
if (testMode !== 'off') {
  // A replay (`tools/playtest/replay.mjs`) reads what the page it plays in
  // recorded, to set beside the recording it played - test mode only.
  Object.defineProperty(game, 'flightRecorder', { value: feedbackDesk.recorder });
}
// The game played with thumbs, laid out round the window with the game by
// `watchViewport` (`ui/touchPad.ts`, `display/touchLayout.ts`).
const touchPad = installTouchPad({
  document,
  scenes: () => game.scene.getScenes(false).filter((scene) => scene.sys.isActive() || scene.sys.isPaused()),
  openFeedback: () => feedbackDesk.open(),
  openSettings: () => openControlsScreen(game, 'settings', () => feedbackDesk.open()),
  toggleSound: () => audioManager.toggleMute(),
  soundMuted: () => audioManager.isMuted,
  onSoundChange: (listener) => audioManager.onMuteChange(listener),
  wakeSound: () => void audioManager.activate(),
  fullScreen: () => phoneFullScreen(document, window),
  toggleFullScreen: () => void choosePhoneFullScreen(document, safeLocalStorage()),
});
// A phone's own Back is the pad's BACK while the game is played by touch,
// and leaves from the title as it always did (`input/systemBack.ts`).
const systemBack = installSystemBack(window, {
  holds: () => touchPlay() && !game.scene.isActive('title'),
  pressBack: () => {
    sendKey(document, 'Escape', 'keydown');
    requestAnimationFrame(() => sendKey(document, 'Escape', 'keyup'));
  },
});
const standBackEntry = (): void => systemBack.stand();
window.addEventListener('pointerdown', standBackEntry, { capture: true, passive: true });
const stopStandingOnTouchPlay = onTouchPlayChange(standBackEntry);
const settleBackEntry = (): void => systemBack.settle();
game.events.on(Phaser.Core.Events.POST_STEP, settleBackEntry);
// A phone's first touch puts the page full screen, the browser's bars and all
// (`display/fullScreen.ts`). Not in test mode, whose drivers tap a phone page
// and photograph it as it was laid out.
const stopFullScreenOnTouch = testMode === 'off'
  ? fullScreenOnFirstTouch(window, document, () => padWanted(), safeLocalStorage(), window)
  : () => undefined;
// ...and so do the menu screens (`ui/menuWords.ts`).
const menuWords = watchMenuWords(menuLayer(), touchPlay);
const stopRewording = onTouchPlayChange(() => {
  rewordTexts(game.scene.scenes);
  menuWords.reword();
});
// The keys as buttons, the team and SETTINGS and HELP, under or beside the game
// where the window has room for them (`ui/controlsBar.ts`).
const controlsBar = installControlsBar({
  document,
  scenes: () => game.scene.getScenes(false).filter((scene) => scene.sys.isActive() || scene.sys.isPaused()),
  openScreen: (view) => openControlsScreen(game, view, () => feedbackDesk.open()),
  fullScreen: () => (!fullScreenOffered(document) ? 'unavailable' : isFullScreen(document) ? 'on' : 'off'),
  toggleFullScreen: () => void toggleFullScreen(document),
});
// What the whole-pixel game leaves of the window is a frame in the game's own
// pixel, and where the controls bar has no room it holds the FULL SCREEN
// button (`display/stageFrame.ts`, `display/fullScreen.ts`). ALT ENTER toggles
// full screen on any screen.
const stageFrame = installStageFrame({
  document,
  fullScreen: () => isFullScreen(document),
  toggleFullScreen: () => void toggleFullScreen(document),
  openScreen: (view) => openControlsScreen(game, view, () => feedbackDesk.open()),
  ringing: () => ringingKey(game.scene.getScenes(false).filter((scene) => scene.sys.isActive() || scene.sys.isPaused())),
  pressKey: (code) => {
    sendKey(document, code, 'keydown');
    sendKey(document, code, 'keyup');
  },
});
const stopWatchingFullScreenKey = watchFullScreenKey(window, document);
const stopWatchingFullScreen = onFullScreenChange(document, () => {
  stageFrame.refresh();
  touchPad.refreshFullScreen();
});
const stopWatchingViewport = watchViewport(
  game,
  {
    playing: () => padWanted(),
    // Laid out again when touch play starts or stops, and when the screen up
    // names more keys than the tray's rows hold.
    onChange: (listener) => {
      const stopPlay = onTouchPlayChange(listener);
      const stopRows = touchPad.onTrayRowsChange(listener);
      return () => {
        stopPlay();
        stopRows();
      };
    },
    place: (layout) => touchPad.place(layout),
    trayRows: () => touchPad.trayRows(),
    fullScreenButton: () => touchPad.fullScreenButton(),
  },
  'app',
  controlsBar,
  {
    place: (fit) =>
      stageFrame.draw(
        frameLayout({
          ...fit,
          fullScreenButton: fit.barSide === null && !fit.touch && fullScreenOffered(document),
          controlsButtons: fit.barSide === null && !fit.touch,
          ornaments: !fit.touch,
        }),
      ),
  },
);
// Counts play for the owner's STATS page, only on the published game, never for
// a browser a program drives, and a tester's
// (`?tester` once, or the STATS page's switch) apart. See `game/analytics/playCounter.ts`.
followTesterLink();
const stopCountingPlay = installPlayCounter(countingWorld);
// A raid stops while the window is not in use, and waits for a click or a key.
// Never in test mode, whose drivers step a stopped loop and open second tabs.
// See `game/world/windowPause.ts`.
const stopWatchingFocus =
  testMode === 'off'
    ? watchWindowFocus(
        window,
        () => {
          const world = game.scene.getScene('world');
          return pausesForWindow(world) ? world : null;
        },
        {
          page: document,
          ignores: (event) =>
            game.scene.isActive('feedback') ||
            (event.target instanceof Element && event.target.closest('.feedback-panel, .feedback-tab') !== null),
        },
      )
    : () => undefined;
// Leaving the page mid-raid costs the pack, and mid-bout the bout, so the
// browser asks first - only while this page is playing the raid or the bout the
// save holds, and never in test mode, whose drivers reload mid-raid on purpose.
// See `game/run/leaveGuard.ts`.
const stopGuardingLeave =
  testMode === 'off'
    ? guardLeavingDuringRaid(window, () => {
        const saves = new SaveManager();
        const raid = raidHeartbeat.playing();
        // A bout left half way counts as lost, and a rental's lost bout is the
        // day's paying run gone (break-it test, 23 Nov 2026), so it is asked too.
        const bout = boutHeartbeat.playing();
        return (raid !== null && saves.raidInFlightId() === raid) || (bout !== null && saves.boutUnderWayId() === bout);
      })
    : () => undefined;
if (import.meta.env.DEV) {
  (window as unknown as { __game: Phaser.Game }).__game = game;
}

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    stopWatchingViewport();
    stopWatchingTouch();
    stopWithholdingMenu();
    stopPressDip();
    stopRewording();
    menuWords.stop();
    touchPad.destroy();
    window.removeEventListener('pointerdown', standBackEntry, { capture: true });
    stopStandingOnTouchPlay();
    game.events.off(Phaser.Core.Events.POST_STEP, settleBackEntry);
    systemBack.stop();
    controlsBar.destroy();
    stageFrame.destroy();
    stopWatchingFullScreenKey();
    stopWatchingFullScreen();
    stopFullScreenOnTouch();
    feedbackDesk.destroy();
    stopWatchingFocus();
    stopGuardingLeave();
    stopCountingPlay();
    unmountGame();
  });
}
