import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import type { SettingsThing } from '../base/settingsRoomArt';
import { fullScreenOffered, isFullScreen, onFullScreenChange, toggleFullScreen } from '../display/fullScreen';
import { rumbleOffered, rumbleWith } from '../feel/rumble';
import { mapTooltipsOn, setMapTooltips } from '../settings/mapTooltips';
import { LOUDEST_MUSIC } from '../settings/musicVolume';
import { rumbleOn, setRumble } from '../settings/rumbleSetting';
import { KEY_GUIDE, type KeyGuideGroup } from '../input/keyGuide';
import { MenuOverlay } from '../ui/MenuOverlay';
import { escapeAttribute, pixelScreen, pixelWindow } from '../ui/pixelUi';
import type { RoomPlace, StoodIn } from '../ui/roomFigures';
import type { SettingsState } from '../ui/settingsRoom';
import { SettingsRoomPage } from '../ui/SettingsRoomPage';

/** Which of the controls bar's two screens is open. */
export type ControlsView = 'help' | 'settings';

export interface ControlsSceneData {
  readonly view: ControlsView;
  /** Opens the FEEDBACK panel, from SETTINGS. */
  readonly openFeedback?: () => void;
  /** Puts back what the screen paused. */
  readonly onClose?: () => void;
  /** Where the player is stood, for SETTINGS to be stood there too. */
  readonly place?: RoomPlace;
}

/** A keycap as HELP draws it: each key of `Q E` its own cap. */
function keycaps(keys: string): string {
  return keys
    .split(' ')
    .map((key) => `<span class="cs-cap">${escapeAttribute(key)}</span>`)
    .join('');
}

/** HELP: every key the game answers, a card for each place it works. */
export function helpBody(guide: readonly KeyGuideGroup[] = KEY_GUIDE): string {
  const cards = guide.map((group) =>
    pixelWindow(
      `<ul class="cs-keys">${group.keys
        .map((key) => `<li class="cs-key">${keycaps(key.keys)}<span class="cs-does">${escapeAttribute(key.does)}</span></li>`)
        .join('')}</ul>`,
      { heading: group.title, className: 'cs-group' },
    ),
  );
  // One pane that is read on with the arrows where it is taller than the
  // window (`data-reads`, `MenuOverlay`): in an 800x600 window the four cards
  // were cut through their rows, and the last keys of each could not be reached.
  return `<main class="px-body cs-help-layout"><div class="px-scroll cs-help" data-reads>${cards.join('')}</div></main>`;
}

/**
 * The controls bar's two screens (`ui/controlsBar.ts`): HELP, every key the
 * game answers, and SETTINGS, which is a place with a radio in it
 * (`ui/SettingsRoomPage.ts`). Opened over the game, which is paused under it
 * as it is under FEEDBACK (`openControlsScreen`), and closed with the X or ESC.
 */
export class ControlsScene extends Phaser.Scene {
  private overlay: MenuOverlay | undefined;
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
      this.overlay?.destroy();
      this.overlay = undefined;
      this.settings?.destroy();
      this.settings = undefined;
    });
    if (data.view === 'help') {
      this.openHelp();
      return;
    }
    const page = new SettingsRoomPage(this, data.place ?? {}, { read: howItIsSet, change: (thing) => this.change(thing), close: () => this.close() });
    this.settings = page;
    // N and ALT ENTER work under it, and so do a phone's own two buttons.
    forget.push(audioManager.onMuteChange(() => page.refresh()), onFullScreenChange(document, () => page.refresh()));
  }

  private openHelp(): void {
    const overlay = new MenuOverlay(this, 'controls-menu pixel-ui', (event) => this.handleKey(event));
    overlay.root.addEventListener('click', (event) => (event.target as Element | null)?.closest('[data-close]') && this.close());
    this.overlay = overlay;
    overlay.root.setAttribute('aria-label', 'Help');
    overlay.root.classList.add('wood-floor');
    overlay.root.innerHTML = pixelScreen({ title: 'Help', aside: 'Every key', close: { attribute: 'data-close' }, body: helpBody(), hints: 'ARROWS read · ESC back' });
    // HELP has nothing to choose, and a screen never starts its cursor on the
    // way out, so it starts with none: ESC and the X still close it. Measured
    // now, with no cursor to wait for: a pane taller than the window gets its
    // MORE strip and becomes the stop the arrows read on from.
    overlay.layout();
  }

  private handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    } else if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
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
    ...(view === 'settings' ? { place: whereYouAre(scenes) } : {}),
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
