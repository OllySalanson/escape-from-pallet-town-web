import Phaser from 'phaser';
import { audioManager } from '../audio/AudioManager';
import { FULL_SCREEN_KEYS, fullScreenOffered, isFullScreen, toggleFullScreen } from '../display/fullScreen';
import { rumbleOffered, rumbleWith } from '../feel/rumble';
import { mapTooltipsOn, setMapTooltips } from '../settings/mapTooltips';
import { LOUDEST_MUSIC } from '../settings/musicVolume';
import { rumbleOn, setRumble } from '../settings/rumbleSetting';
import { KEY_GUIDE, type KeyGuideGroup } from '../input/keyGuide';
import { MenuOverlay } from '../ui/MenuOverlay';
import { escapeAttribute, pixelScreen, pixelWindow } from '../ui/pixelUi';
import { focusDirectionForKey } from '../ui/spatialFocus';

/** Which of the controls bar's two screens is open. */
export type ControlsView = 'help' | 'settings';

export interface ControlsSceneData {
  readonly view: ControlsView;
  /** Opens the FEEDBACK panel, from SETTINGS. */
  readonly openFeedback?: () => void;
  /** Puts back what the screen paused. */
  readonly onClose?: () => void;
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

export interface SettingsState {
  readonly soundOn: boolean;
  readonly fullScreen: boolean;
  /** Whether the browser lets the page go full screen at all. */
  readonly fullScreenOffered: boolean;
  /** Whether the harbour's place labels say themselves as the player walks up (`settings/mapTooltips.ts`). */
  readonly mapTooltips: boolean;
  /** How loud the music is, 0 for off (`settings/musicVolume.ts`), or left out where there is no music to turn up. */
  readonly music?: number;
  /** Whether what is in the player's hands buzzes (`settings/rumbleSetting.ts`), and whether there is anything here that can. */
  readonly rumble?: boolean;
  readonly rumbleOffered?: boolean;
}

/** A level as blocks to count rather than a number to read, and OFF as every other switch says it. */
function level(now: number, most: number): string {
  if (now === 0) {
    return 'OFF';
  }
  const blocks = Array.from({ length: most }, (_, index) => `<i${index < now ? ' class="is-lit"' : ''}></i>`).join('');
  return `<span class="cs-level" role="img" aria-label="${now} of ${most}">${blocks}</span>`;
}

/** The narrowest a setting may be, in game pixels: MAP TOOLTIPS and its switch. Two stand abreast where the board is given the room. */
const SETTING_WIDTH = 130;

/**
 * SETTINGS: what can be changed, each a row that says what it is set to now.
 * Every row has a column for its keys, blank where it has none, so the names
 * stand in one line: a row without a key started fifty pixels left of one
 * with (the cynic's row 19).
 */
export function settingsBody(state: SettingsState): string {
  const row = (attribute: string, keys: string, name: string, now: string, on: boolean, help: string): string =>
    `<button class="px-row cs-setting" ${attribute} data-help="${escapeAttribute(help)}">`
    + `<span class="cs-setting-name"><span class="cs-setting-keys">${keys ? keycaps(keys) : ''}</span>${name}</span>`
    + `<span class="cs-switch ${on ? 'is-on' : 'is-off'}">${now}</span></button>`;
  const rows = [
    row('data-sound', 'N', 'Sound', state.soundOn ? 'ON' : 'OFF', state.soundOn, state.soundOn ? 'Turn the sound off.' : 'Turn the sound on.'),
    state.music === undefined
      ? ''
      : row('data-music', '', 'Music', level(state.music, LOUDEST_MUSIC), state.music > 0, 'Only the music. The other sounds stay as they are.'),
    state.rumbleOffered
      ? row('data-rumble', '', 'Rumble', state.rumble ? 'ON' : 'OFF', state.rumble === true, state.rumble ? 'Stop the buzzing.' : 'Feel the hits and the landings.')
      : '',
    row(
      'data-map-tooltips',
      '',
      'Map tooltips',
      state.mapTooltips ? 'ON' : 'OFF',
      state.mapTooltips,
      // LOOK by its name, its letter in the aside a phone drops (`touchWords`):
      // "while L is held" asked a thumb for a key the pad has none of, and
      // its tray's LOOK is what holds (the phone hunt, 9 Dec 2026).
      state.mapTooltips ? 'Names over the places as you walk up. LOOK (L) shows them whenever.' : 'Names only while LOOK (L) is held.',
    ),
    state.fullScreenOffered
      ? row('data-full-screen', FULL_SCREEN_KEYS, 'Full screen', state.fullScreen ? 'ON' : 'OFF', state.fullScreen, state.fullScreen ? 'Back to the window.' : 'Fill the whole screen.')
      : '',
    // One name for it, FEEDBACK, as its tab and its panel say. EVERY KEY is
    // HELP, a button of its own beside this one, and is not repeated here.
    row('data-feedback', 'F', 'Feedback', 'OPEN', true, 'Write to the lab, with a picture of this moment.'),
  ];
  return `<main class="px-body cs-settings">${pixelWindow(`<div class="px-list" data-columns="${SETTING_WIDTH}" data-columns-max="2">${rows.join('')}</div>`)}</main>`;
}

/**
 * The controls bar's two screens (`ui/controlsBar.ts`): HELP, every key the
 * game answers, and SETTINGS. Opened over the game, which is paused under it
 * as it is under FEEDBACK (`openControlsScreen`), and closed with the X or ESC.
 */
export class ControlsScene extends Phaser.Scene {
  private overlay: MenuOverlay | undefined;
  private view: ControlsView = 'help';
  private data_: ControlsSceneData = { view: 'help' };

  public constructor() {
    super('controls');
  }

  public create(data: ControlsSceneData): void {
    this.data_ = data;
    this.view = data.view;
    const overlay = new MenuOverlay(this, 'controls-menu pixel-ui', (event) => this.handleKey(event));
    overlay.root.addEventListener('click', (event) => this.handleClick(event));
    this.overlay = overlay;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.overlay?.destroy();
      this.overlay = undefined;
    });
    this.render();
  }

  private settings(): SettingsState {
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

  private render(prefer: string = ''): void {
    const overlay = this.overlay;
    if (!overlay) {
      return;
    }
    const help = this.view === 'help';
    overlay.root.setAttribute('aria-label', help ? 'Help' : 'Settings');
    // SETTINGS and HELP are drawn in the one menu pixel: SETTINGS used to be in
    // the world's, twice the size of HELP one click before (the cynic, row 3).
    // Both stand on the wood floor: HELP a pane of cards, SETTINGS one board.
    overlay.root.classList.add('wood-floor');
    overlay.root.innerHTML = pixelScreen({
      title: help ? 'Help' : 'Settings',
      aside: help ? 'Every key' : '',
      close: { attribute: 'data-close' },
      body: help ? helpBody() : settingsBody(this.settings()),
      hints: help ? 'ARROWS read · ESC back' : 'ARROWS move · ENTER change it · ESC back',
    });
    // HELP has nothing to choose, and a screen never starts its cursor on the
    // way out, so it starts with none: ESC and the X still close it.
    if (!help) {
      overlay.focus(...(prefer ? [prefer] : []), '.cs-setting');
    } else {
      // Measured now, with no cursor to wait for: a pane taller than the window
      // gets its MORE strip and becomes the stop the arrows read on from.
      overlay.layout();
    }
  }

  private handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
      return;
    }
    // Left and Right turn a level down and up, as FireRed's own options do.
    const direction = focusDirectionForKey(event.key);
    if ((direction === 'left' || direction === 'right') && document.activeElement?.hasAttribute('data-music')) {
      event.preventDefault();
      this.setMusic(audioManager.musicVolume + (direction === 'right' ? 1 : -1));
      return;
    }
    if (this.overlay?.moveCursor(event.key)) {
      event.preventDefault();
    }
  }

  private handleClick(event: MouseEvent): void {
    const target = (event.target as Element | null)?.closest<HTMLElement>('button');
    if (!target) {
      return;
    }
    if (target.hasAttribute('data-close')) {
      this.close();
    } else if (target.hasAttribute('data-sound')) {
      audioManager.toggleMute();
      this.render('[data-sound]');
    } else if (target.hasAttribute('data-music')) {
      // A press has only one way to go, so past the loudest it comes round to OFF.
      this.setMusic(audioManager.musicVolume === LOUDEST_MUSIC ? 0 : audioManager.musicVolume + 1);
    } else if (target.hasAttribute('data-rumble')) {
      setRumble(!rumbleOn());
      audioManager.play('select');
      // Turned on, it says so in the hand.
      rumbleWith('landClean');
      this.render('[data-rumble]');
    } else if (target.hasAttribute('data-map-tooltips')) {
      setMapTooltips(!mapTooltipsOn());
      audioManager.play('select');
      this.render('[data-map-tooltips]');
    } else if (target.hasAttribute('data-full-screen')) {
      void toggleFullScreen(document).then(() => this.render('[data-full-screen]'));
    } else if (target.hasAttribute('data-feedback')) {
      const open = this.data_.openFeedback;
      this.close();
      open?.();
    }
  }

  private setMusic(volume: number): void {
    audioManager.setMusicVolume(volume);
    audioManager.play('select');
    this.render('[data-music]');
  }

  private close(): void {
    audioManager.play('menuClose');
    const onClose = this.data_.onClose;
    this.scene.stop();
    onClose?.();
  }
}

/** What opening a controls screen needs from the game: its scene manager. */
export interface ControlsGame {
  readonly scene: Phaser.Scenes.SceneManager;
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
