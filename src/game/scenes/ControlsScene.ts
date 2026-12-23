import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { SettingsThing } from '../base/settingsRoomArt';
import { fullScreenOffered, isFullScreen, onFullScreenChange, toggleFullScreen } from '../display/fullScreen';
import { rumbleOffered, rumbleWith } from '../feel/rumble';
import { mapTooltipsOn, setMapTooltips } from '../settings/mapTooltips';
import { LOUDEST_MUSIC } from '../settings/musicVolume';
import { rumbleOn, setRumble } from '../settings/rumbleSetting';
import type { TouchShortcut } from '../input/touchShortcuts';
import { menuOverTheGame } from '../ui/controlsBar';
import { keysHere } from '../ui/helpRoom';
import { HelpRoomPage } from '../ui/HelpRoomPage';
import type { RoomPlace, StoodIn } from '../ui/roomFigures';
import type { SettingsState } from '../ui/settingsRoom';
import { SettingsRoomPage } from '../ui/SettingsRoomPage';
import { shortcutsFrom } from '../ui/touchPad';

/** Which of the controls bar's two screens is open. */
export type ControlsView = 'help' | 'settings';

export interface ControlsSceneData {
  readonly view: ControlsView;
  /** Opens the FEEDBACK panel, from SETTINGS. */
  readonly openFeedback?: () => void;
  /** Puts back what the screen paused. */
  readonly onClose?: () => void;
  /** Where the player is stood, to be stood there too. */
  readonly place?: RoomPlace;
  /** The keys the screen under it answers, for HELP. */
  readonly keys?: readonly TouchShortcut[];
}

/**
 * The controls bar's two screens (`ui/controlsBar.ts`), both of them places:
 * HELP is a keyboard on the ground (`ui/HelpRoomPage.ts`), and SETTINGS has a
 * radio in it (`ui/SettingsRoomPage.ts`). Opened over the game, which is paused under it
 * as it is under FEEDBACK (`openControlsScreen`), and closed with the X or ESC.
 */
export class ControlsScene extends Phaser.Scene {
  private help: HelpRoomPage | undefined;
  private settings: SettingsRoomPage | undefined;
  private data_: ControlsSceneData = { view: 'help' };

  public constructor() {
    super('controls');
  }

  public create(data: ControlsSceneData): void {
    this.data_ = data;
    const forget: (() => void)[] = [];
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      forget.forEach((each) => each());
      this.help?.destroy();
      this.help = undefined;
      this.settings?.destroy();
      this.settings = undefined;
    });
    if (data.view === 'help') {
      this.help = new HelpRoomPage(this, data.place ?? {}, keysHere(data.keys ?? [], fullScreenOffered(document)), () => this.close());
      return;
    }
    const page = new SettingsRoomPage(this, data.place ?? {}, { read: howItIsSet, change: (thing) => this.change(thing), close: () => this.close() });
    this.settings = page;
    // ALT ENTER works under it, and so do a phone's own two buttons.
    forget.push(audioManager.onMuteChange(() => page.refresh()), onFullScreenChange(document, () => page.refresh()));
  }

  /** One press on one of the things in SETTINGS. */
  private change(thing: SettingsThing): void {
    if (thing === 'feedback') {
      const open = this.data_.openFeedback;
      this.close();
      open?.();
      return;
    }
    if (thing === 'sound') {
      audioManager.toggleMute();
    } else if (thing === 'screen') {
      void toggleFullScreen(document);
    } else if (thing === 'names') {
      setMapTooltips(!mapTooltipsOn());
    } else if (thing === 'rumble') {
      setRumble(!rumbleOn());
      // Turned on, it says so in the hand.
      rumbleWith('landClean');
    } else {
      // A press has only one way to go, so past the loudest it comes round to OFF.
      audioManager.setMusicVolume(audioManager.musicVolume === LOUDEST_MUSIC ? 0 : audioManager.musicVolume + 1);
    }
    audioManager.play('select');
    this.settings?.refresh();
  }

  private close(): void {
    audioManager.play('menuClose');
    const onClose = this.data_.onClose;
    this.scene.stop();
    onClose?.();
  }
}

/** How everything in SETTINGS is set now. */
function howItIsSet(): SettingsState {
  return {
    soundOn: !audioManager.isMuted,
    fullScreen: isFullScreen(document),
    fullScreenOffered: fullScreenOffered(document),
    mapTooltips: mapTooltipsOn(),
    ...(audioManager.musicOffered ? { music: audioManager.musicVolume } : {}),
    rumble: rumbleOn(),
    rumbleOffered: rumbleOffered(),
  };
}

/** What opening a controls screen needs from the game: its scene manager. */
export interface ControlsGame {
  readonly scene: Phaser.Scenes.SceneManager;
}

/** The ground the player is on and who is there with them, from whichever scene they are stood in, or nothing where they are not. */
function whereYouAre(scenes: Phaser.Scenes.SceneManager): RoomPlace {
  const stood = scenes
    .getScenes(false)
    .find((scene): scene is Phaser.Scene & StoodIn => (scene.sys.isActive() || scene.sys.isPaused()) && typeof (scene as Partial<StoodIn>).hereWithYou === 'function');
  return stood?.hereWithYou() ?? {};
}

/**
 * Opens HELP or SETTINGS over whatever is running, pausing it - the raid clock
 * with the raid - and putting back exactly what it paused when it closes, as
 * FEEDBACK does (`feedback/feedbackDesk.ts`).
 */
export function openControlsScreen(game: ControlsGame, view: ControlsView, openFeedback?: () => void): void {
  const scenes = game.scene;
  if (scenes.isActive('controls') || scenes.isActive('boot') || scenes.isActive('feedback') || !scenes.getScene('controls')) {
    return;
  }
  const cursor = document.activeElement;
  // Asked before it is stopped: a scene that is paused has no keys.
  const running = scenes.getScenes(true);
  const keys = menuOverTheGame(running) ? [] : shortcutsFrom(running);
  const paused = scenes
    .getScenes(true)
    .map((scene) => scene.sys.settings.key)
    .filter((key) => key !== 'controls');
  for (const key of paused) {
    scenes.pause(key);
  }
  audioManager.play('menuOpen');
  const data: ControlsSceneData = {
    view,
    openFeedback,
    keys,
    place: whereYouAre(scenes),
    onClose: () => {
      for (const key of paused) {
        if (scenes.isPaused(key)) {
          scenes.resume(key);
        }
      }
      if (cursor instanceof HTMLElement && cursor.isConnected) {
        cursor.focus();
      }
    },
  };
  scenes.run('controls', data);
}
