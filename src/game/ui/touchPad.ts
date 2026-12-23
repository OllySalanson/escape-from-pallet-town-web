import type { PhoneFullScreen } from '../display/fullScreen';
import { BACK_DIAMETER_SHARE, OK_DIAMETER_SHARE, TRAY_ROWS, type TouchLayout, type Rect } from '../display/touchLayout';
import { okAndBackKept, wholePhoneTaken } from '../display/wholePhone';
import { sendKey, type KeyTarget } from '../input/syntheticKeys';
import { asExtra, dimsTouchTray, givesUpTouchTray, hasTouchShortcuts, sameShortcuts, withMoment, type TouchShortcut } from '../input/touchShortcuts';
import { tickKey } from '../feel/rumble';
import { helpLineKeys } from '../input/touchWords';
import { screenKeyLines } from './menuWords';
import { hasRinger, ringerFaceMarkup, ringerFaceUnit } from './ringerFace';
import { arrowRuns, bottomEdgeRuns, crossRuns, discRuns, iconRuns, outlineRuns, runsPath, topEdgeRuns, type PadIcon, type PixelRun } from './touchPadArt';

/**
 * The touch pad: the game played with thumbs, on a phone or a tablet.
 *
 * Everything on it is a key the game already answers, pressed the way a
 * keyboard presses it (`input/syntheticKeys.ts`), so no scene or screen has a
 * touch path of its own and nothing a keyboard can do is out of a finger's
 * reach. The d-pad is the arrows, OK is SPACE - talk, read, choose, press the
 * button the cursor is on - and BACK is ESC; the row above them is the screen's
 * own keys by name (`input/touchShortcuts.ts`): PACK, TEAM, OAK, LOOK on a raid,
 * DECORATE in the house, a phrase while the list is open. SOUND, SETTINGS,
 * FEEDBACK and FULL SCREEN are the page's, on every screen.
 *
 * - The whole of the d-pad's square answers, by the angle from its middle, and
 *   a thumb slid round it changes direction without lifting, as a real d-pad
 *   rocks. A held direction repeats as a held key does, so a list walks.
 * - Two thumbs at once are two pointers: walking while pressing OK works.
 * - A press never takes focus from the screen under it, so OK presses the
 *   button the menu's cursor is on rather than the pad's own.
 * - A press buzzes once, briefly, where the phone can.
 *
 * Placement is `display/touchLayout.ts`'s; this only draws into the boxes it
 * is handed, and shows itself only while there are boxes to draw in.
 */

/** Everything the pad needs from the page and the game, so a test can supply its own. */
export interface TouchPadHost {
  readonly document: Document;
  /** The scenes to ask for keys, top of the stack last, as Phaser lists them. */
  scenes(): readonly unknown[];
  openFeedback(): void;
  /** SETTINGS, as the controls bar opens it (`scenes/ControlsScene.ts`). */
  openSettings(): void;
  toggleSound(): boolean;
  soundMuted(): boolean;
  /** Called each time the sound is turned off or on, by this button or by anything else. Returns the unsubscribe. */
  onSoundChange(listener: () => void): () => void;
  /** Unlocks audio on the page's first touch: a browser keeps it asleep until a press. */
  wakeSound(): void;
  /** What the FULL SCREEN button is now (`display/fullScreen.ts`); 'none' stands no button. */
  fullScreen(): PhoneFullScreen;
  /** FULL SCREEN pressed where the browser has it: in, or back out. */
  toggleFullScreen(): void;
}

export interface TouchPad {
  /** Draws the pad into a layout, or takes it away (null). */
  place(layout: TouchLayout | null): void;
  /** The rows of keys the screen up names, for the tray across an upright phone (`computeTouchLayout`'s `trayRows`). */
  trayRows(): number;
  /** Called when that changes, so the window is laid out again round the tray. Returns the unsubscribe. */
  onTrayRowsChange(listener: () => void): () => void;
  /** Whether there is a FULL SCREEN button to lay out (`computeTouchLayout`'s `fullScreenButton`). */
  fullScreenButton(): boolean;
  /** Draws the FULL SCREEN button again, for the page having gone in or out of full screen. */
  refreshFullScreen(): void;
  destroy(): void;
}

type Direction = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

/** How long a held direction waits before repeating, and then how often, as a keyboard's does. */
export const REPEAT_DELAY_MS = 380;
export const REPEAT_EVERY_MS = 85;

/** How long a tray key pressed over a screen waits for that screen to go before it gives up (`switchScreenTo`). */
const SWITCH_WAIT_MS = 1500;

/** The most BACKs a tray key sends to put a screen away: enough for the deepest screen's levels. */
export const SWITCH_MAX_BACKS = 4;

/** What `typedLineForm` reads of the element that has the focus. */
export interface FocusedField {
  readonly tagName?: string;
  readonly type?: string;
  readonly form?: { requestSubmit(): void } | null;
}

/** The kinds of one-line field whose words ENTER gives. */
const ONE_LINE_FIELDS: ReadonlySet<string> = new Set(['text', 'search']);

/**
 * The form a line being typed in hands its words to on ENTER, or null: a
 * one-line field in a form - a nickname, the player's name, a room's code, a
 * high-score name. A box of several lines (FEEDBACK's) keeps ENTER for a new
 * line, so nothing is given from it.
 */
export function typedLineForm(focused: FocusedField | null): { requestSubmit(): void } | null {
  if (focused?.tagName?.toUpperCase() !== 'INPUT' || !focused.form) {
    return null;
  }
  return ONE_LINE_FIELDS.has((focused.type ?? 'text').toLowerCase()) ? focused.form : null;
}

/**
 * What a tray key pressed over a screen does next, while it waits for that
 * screen to go: open its own screen once nothing is up, BACK again when the
 * screen is still up but has changed since the last BACK - it went back a
 * level rather than away - and otherwise wait, until it gives up. THE BATTLE
 * ARENA's counter goes back from choosing who to bring to the bouts to the
 * cups before it shuts, and THINGS sent one BACK and waited: each tap took the
 * counter back one level and never opened the bag (the newcomer hunt, 6 Dec
 * 2026). A screen that is not changed by BACK (a question waiting on an
 * answer) still keeps the key from ever arriving.
 */
export function switchStep(state: {
  readonly screenUp: boolean;
  readonly changedSinceBack: boolean;
  readonly backs: number;
  readonly waitedMs: number;
}): 'open' | 'back' | 'wait' | 'give-up' {
  if (!state.screenUp) return 'open';
  if (state.waitedMs >= SWITCH_WAIT_MS) return 'give-up';
  if (state.changedSinceBack && state.backs < SWITCH_MAX_BACKS) return 'back';
  return 'wait';
}

/** The middle of the d-pad that is no direction, as a share of its width. */
export const DPAD_DEAD_ZONE = 0.14;

/**
 * Which way a thumb at (`x`, `y`) on a d-pad of `size` points: the axis it is
 * further along, or none within the dead zone in the middle.
 */
export function dpadDirection(x: number, y: number, size: number): Direction | null {
  const dx = x - size / 2;
  const dy = y - size / 2;
  if (Math.hypot(dx, dy) < size * DPAD_DEAD_ZONE) {
    return null;
  }
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx > 0 ? 'ArrowRight' : 'ArrowLeft';
  }
  return dy > 0 ? 'ArrowDown' : 'ArrowUp';
}

/**
 * The keys the pad should offer now: the topmost running or paused scene that
 * has any. A scene that dims the tray (a battle) leaves `before` - the keys
 * last offered - where they stood, every one dead and out of sight
 * (`TouchShortcut.away`), so the pad keeps its shape and a thumb finds
 * nothing new under it; drawn dimmed, they were five grey keys under every
 * fight that looked live and did nothing. Such a scene may still offer keys
 * of its own, after those, apart: a harbour minigame's WHO PLAYS, over the
 * yard's LOOK, THINGS and TEAM, which stood lit there and did nothing (the
 * phone hunt, 5 Dec 2026).
 */
export function shortcutsFrom(scenes: readonly unknown[], before: readonly TouchShortcut[] = []): readonly TouchShortcut[] {
  for (const scene of [...scenes].reverse()) {
    if (dimsTouchTray(scene)) {
      const own = hasTouchShortcuts(scene) ? asExtra(scene.touchShortcuts()) : [];
      return [...before.filter((key) => !key.extra).map((key) => ({ ...key, inert: true, away: true })), ...own];
    }
    if (hasTouchShortcuts(scene)) {
      const list = scene.touchShortcuts();
      if (list.length > 0) {
        return list;
      }
    }
  }
  return [];
}

/**
 * Every key the tray offers now: the scenes' (`shortcutsFrom`), then the
 * letter keys a screen's keys line teaches (`helpLineKeys`). The raid's SPACE,
 * named for what it works on - MEOWTH'S HOARD - is among them, a key that
 * presses OK: OK alone never said what it would work on, so a phone's raid
 * had no hint line at all (the phone hunt, 6 Dec 2026). An arrow never is, as
 * the d-pad is one: BROCK's build was put down beside two keys that both said
 * PLACE.
 */
export function padKeys(scenes: readonly unknown[], before: readonly TouchShortcut[], help: string): TouchShortcut[] {
  return withMoment(shortcutsFrom(scenes, before), helpLineKeys(help)).filter(({ code }) => !code.startsWith('Arrow'));
}

/**
 * One pixel of a SOUND, SETTINGS or FEEDBACK icon in CSS pixels: the pad's own
 * pixel, but never more than a 22nd of the icon's square (`systemSize`, at most
 * 44), so its 11 pixels across and its border fill half the square as they do
 * on a phone. The square stops growing at 44 and the pad's pixel does not: on a
 * wide window played by touch, three times zoomed, an icon 66 across in a square
 * of 44 spilled over the screen beside it and covered THE CHEST's name (the
 * chest card hunt, 2 Dec 2026). A whole number of device pixels, as `padPixel`.
 */
export function padIconPixel(padUnit: number, systemSize: number, devicePixelRatio: number): number {
  const ratio = devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.min(padUnit, Math.max(1, Math.floor((systemSize * ratio) / 22)) / ratio);
}

/** One game pixel of pad art in CSS pixels: a whole number of device pixels near `cssTarget`. */
export function padPixel(cssTarget: number, devicePixelRatio: number): number {
  const ratio = devicePixelRatio > 0 ? devicePixelRatio : 1;
  return Math.max(1, Math.round(cssTarget * ratio)) / ratio;
}

/** The most of its disc OK's or BACK's word may span before it is drawn a stem thinner. */
const BUTTON_WORD_SHARE = 0.85;

/**
 * The pad's words in Orange Kid at a size whose stem - a twelfth and a half of
 * the size - is a whole number of device pixels, near 18 CSS pixels: as large
 * as a phone held at arm's length asks, and as crisp as the game's own text.
 */
export function padTextSize(devicePixelRatio: number, stems = 1): number {
  const ratio = devicePixelRatio > 0 ? devicePixelRatio : 1;
  const stem = Math.max(2, Math.round(1.44 * ratio * stems));
  return (12.5 * stem) / ratio;
}

/**
 * The pad's words one stem thinner than `padTextSize`, still on whole device
 * pixels: for a key whose word fits neither one line nor two (a key drawn
 * short on a phone on its side), rather than cut off.
 */
export function padSmallTextSize(devicePixelRatio: number): number {
  const ratio = devicePixelRatio > 0 ? devicePixelRatio : 1;
  const stem = Math.max(1, Math.round((padTextSize(ratio) * ratio) / 12.5) - 1);
  return (12.5 * stem) / ratio;
}

/**
 * A key's word as the parts it may break between onto a second line: at its
 * spaces, and after a slash ("SHELVES/BAR"), where a word joined by one has
 * no space to break at.
 */
export function chipWordParts(label: string): string[] {
  return label.split(/(?<=\/)/);
}

/**
 * How a key's word is fitted into its key: on one line as designed, on two
 * where one line would run past the key's edges (FULL REPORT on a 375-wide
 * phone), and a stem thinner where two lines are taller than the key.
 */
export function chipFit(overflows: (fit: 'line' | 'wrap' | 'small') => boolean): 'line' | 'wrap' | 'small' {
  if (!overflows('line')) {
    return 'line';
  }
  return overflows('wrap') ? 'small' : 'wrap';
}

/**
 * The one size a tray's keys are drawn at, in px: the size they are designed
 * at, or where a word does not fit its key (`room` against its one-line
 * `width`), the largest whole size at which every such word does - never
 * under `small`.
 */
export function trayFontSize(normal: number, small: number, needs: readonly { readonly room: number; readonly width: number }[]): number {
  const scale = Math.min(1, ...needs.map(({ room, width }) => (width > 0 ? room / width : 1)));
  return scale >= 1 ? normal : Math.max(small, Math.floor(normal * scale));
}

/**
 * How far a key's word, drawn on one line, must shrink to fit its key
 * (`trayFontSize`'s `needs`): across, and down too - a phone on its side with a
 * screen naming eight keys draws them 18px tall, and a word 19px tall had only
 * its top half showing (THE CHEST's DEX, MAP and LOCK; the phone hunt, 6 Dec
 * 2026).
 */
export function chipNeeds(chip: {
  readonly clientWidth: number;
  readonly scrollWidth: number;
  readonly clientHeight: number;
  readonly scrollHeight: number;
}): { readonly room: number; readonly width: number }[] {
  return [
    { room: chip.clientWidth, width: chip.scrollWidth },
    { room: chip.clientHeight, width: chip.scrollHeight },
  ];
}

/** The rows `count` keys take in a tray `columns` wide: never fewer than the tray is laid out for. */
export function rowsFor(count: number, columns: number): number {
  return Math.max(TRAY_ROWS, Math.ceil(count / Math.max(1, columns)));
}

/**
 * The rows the screen up wants of an upright phone's tray: `rowsFor` its keys,
 * or for a fight (`givesUpTouchTray`) only the rows it has a key to put in,
 * which is none until the party or the bag is up over it.
 */
export function rowsWanted(scenes: readonly unknown[], keys: readonly TouchShortcut[], columns: number): number {
  return scenes.some(givesUpTouchTray) ? Math.ceil(inSight(keys).length / Math.max(1, columns)) : rowsFor(keys.length, columns);
}

/**
 * Whether the tray can be left as it is: the same keys, every one of them drawn, and
 * room for as many rows as are wanted. A page that comes back into a fight has no keys
 * and had none, so it is the rows alone that say the game may have the tray's room.
 */
export function trayStands(
  was: { readonly keys: readonly TouchShortcut[]; readonly drawn: number; readonly rows: number },
  now: { readonly keys: readonly TouchShortcut[]; readonly placed: number; readonly rows: number },
): boolean {
  return was.rows === now.rows && was.drawn === now.placed && sameShortcuts(now.keys, was.keys);
}

/** The keys that are drawn: one that is `away` only keeps its place. */
const inSight = (keys: readonly TouchShortcut[]): readonly TouchShortcut[] => keys.filter((key) => !key.away);

/**
 * How tall a key is drawn in a tray: as designed, or smaller where the keys
 * need more rows than the tray has room for (a short phone, or one on its
 * side, with a screen naming many keys) - smaller rather than spilling under
 * the d-pad, where a key could not be pressed and the d-pad could not either.
 */
export function chipHeightIn(trayHeight: number, count: number, columns: number, designed: number, gap = 8): number {
  const rows = Math.max(1, Math.ceil(count / Math.max(1, columns)));
  return Math.max(1, Math.min(designed, Math.floor((trayHeight - gap * (rows - 1)) / rows)));
}

/**
 * The order a tray draws its keys in, top row first, `null` an empty place.
 * Keys past the two rows a tray is laid out for go in rows *over* them,
 * because the tray grew upward: drawn after them, the first two rows would
 * each have moved up one, and a standing key never moves under a thumb that
 * has learned where it is. A tray given no more rows keeps its keys in order.
 */
export function trayOrder<T>(keys: readonly T[], columns: number, rowsGiven: number): (T | null)[] {
  const held = TRAY_ROWS * columns;
  if (rowsGiven <= TRAY_ROWS || keys.length <= held) {
    return [...keys];
  }
  const over = keys.slice(held);
  const spare = (columns - (over.length % columns)) % columns;
  return [...over, ...Array.from({ length: spare }, () => null), ...keys.slice(0, held)];
}

/**
 * The keys shared between the trays, each kept where it stands: the standing
 * keys in their own places - the first half over the left thumb on a phone on
 * its side, the rest over the right - and the keys a moment or a screen adds
 * after them, never between, so a key once learned by where it is stays there.
 * The added keys go over the right thumb as far as the rows both trays need
 * hold them, and the first of them over the left, so neither tray is drawn
 * deeper than it must be and they still read in order across the screen.
 */
export function shareKeys<T extends { readonly code: string; readonly extra?: boolean }>(keys: readonly T[], trays: number, columns = 2): T[][] {
  const standing = keys.filter((key) => !key.extra);
  const extra = keys.filter((key) => key.extra);
  if (trays <= 1) {
    return [[...standing, ...extra]];
  }
  const first = Math.ceil(standing.length / 2);
  const left = standing.slice(0, first);
  const right = standing.slice(first);
  // The keys a screen adds go over the right thumb while that tray has room
  // in the rows both trays need, and the first of them over the left, so
  // they read in their order across the screen (OUT and LOCK, then < TAB,
  // TAB > and POKéMON): every one of them on the right drew THE CHEST's eight
  // keys four rows deep beside a left tray of three (the phone hunt, 6 Dec 2026).
  const across = Math.max(1, columns);
  const rows = Math.max(Math.ceil(left.length / across), Math.ceil(right.length / across), Math.ceil(keys.length / (across * 2)));
  const onTheLeft = extra.length - Math.max(0, Math.min(extra.length, rows * across - right.length));
  return [[...left, ...extra.slice(0, onTheLeft)], [...right, ...extra.slice(onTheLeft)]];
}

const SVG = 'http://www.w3.org/2000/svg';

function svg(document: Document, width: number, height: number): SVGSVGElement {
  const element = document.createElementNS(SVG, 'svg');
  element.setAttribute('viewBox', `0 0 ${width} ${height}`);
  element.setAttribute('shape-rendering', 'crispEdges');
  element.setAttribute('aria-hidden', 'true');
  return element;
}

function path(document: Document, runs: readonly PixelRun[], className: string, dx = 0, dy = 0): SVGPathElement {
  const element = document.createElementNS(SVG, 'path');
  element.setAttribute('d', runsPath(runs, dx, dy));
  element.setAttribute('class', className);
  return element;
}

/** Puts an element on a box, every edge on a whole device pixel so the pixel art lands on the screen's own grid. */
function place(element: HTMLElement, box: Rect, ratio: number): void {
  const snap = (value: number) => Math.round(value * ratio) / ratio;
  const left = snap(box.x);
  const top = snap(box.y);
  element.style.left = `${left}px`;
  element.style.top = `${top}px`;
  element.style.width = `${snap(box.x + box.width) - left}px`;
  element.style.height = `${snap(box.y + box.height) - top}px`;
}

export function installTouchPad(host: TouchPadHost): TouchPad {
  const { document } = host;
  const keys: KeyTarget = document;
  const root = document.createElement('div');
  root.className = 'touch-pad';
  root.hidden = true;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Touch controls');

  const dpad = document.createElement('div');
  dpad.className = 'tp-dpad';
  const buttons = document.createElement('div');
  buttons.className = 'tp-buttons';
  const ok = document.createElement('div');
  ok.className = 'tp-button tp-ok';
  ok.dataset.key = 'Space';
  const back = document.createElement('div');
  back.className = 'tp-button tp-back';
  back.dataset.key = 'Escape';
  buttons.append(back, ok);
  const trays = document.createElement('div');
  trays.className = 'tp-trays';
  const system = document.createElement('div');
  system.className = 'tp-system';
  const sound = document.createElement('div');
  sound.className = 'tp-icon';
  sound.dataset.action = 'sound';
  const settings = document.createElement('div');
  settings.className = 'tp-icon';
  settings.dataset.action = 'settings';
  settings.setAttribute('aria-label', 'Settings');
  const feedback = document.createElement('div');
  feedback.className = 'tp-icon';
  feedback.dataset.action = 'feedback';
  feedback.setAttribute('aria-label', 'Feedback');
  system.append(sound, settings, feedback);
  // FULL SCREEN, in the other top corner; on an iPhone it shows a card of the
  // two presses that put the game on the home screen, which has no browser bars.
  const corner = document.createElement('div');
  corner.className = 'tp-corner';
  const fullScreen = document.createElement('div');
  fullScreen.className = 'tp-icon';
  fullScreen.dataset.action = 'full-screen';
  const card = document.createElement('div');
  card.className = 'tp-card';
  card.hidden = true;
  card.setAttribute('role', 'note');
  card.setAttribute('aria-label', 'Press Share, then Add to Home Screen');
  corner.append(fullScreen, card);
  root.append(system, corner, trays, dpad, buttons);
  document.body.append(root);

  let layout: TouchLayout | null = null;
  let unit = 2;
  /** One pixel of an icon's art and border (`padIconPixel`). */
  let iconUnit = 2;
  let shown: readonly TouchShortcut[] = [];
  let woken = false;
  /** The key a finger last pressed on a tray, lit while the screen it opened is up. */
  let openedBy: string | null = null;
  let openedAt = 0;
  let sawScreen = false;
  /** The rows the keys up now want across an upright phone, and who to tell when that changes. */
  let wantedRows = TRAY_ROWS;
  const rowListeners = new Set<() => void>();

  const buzz = () => void tickKey();
  const iconArt = (icon: PadIcon) => {
    const art = svg(document, 11, 9);
    art.append(path(document, iconRuns(icon), 'tp-icon-ink'));
    art.style.width = `${11 * iconUnit}px`;
    art.style.height = `${9 * iconUnit}px`;
    return art;
  };
  const drawIcon = (element: HTMLElement, icon: PadIcon) => {
    element.replaceChildren(iconArt(icon));
  };
  const showFullScreen = () => {
    const state = layout?.fullScreen ? host.fullScreen() : 'none';
    corner.hidden = state === 'none';
    if (state !== 'home-screen') {
      card.hidden = true;
    }
    drawIcon(fullScreen, state === 'on' ? 'leaveFullScreen' : 'fullScreen');
    fullScreen.classList.toggle('is-on', state === 'on');
    fullScreen.setAttribute(
      'aria-label',
      state === 'on' ? 'Leave full screen' : state === 'home-screen' ? 'Full screen: add the game to your home screen' : 'Full screen',
    );
  };
  const drawCard = () => {
    const words = document.createElement('span');
    words.className = 'tp-card-words';
    words.textContent = 'ADD TO HOME SCREEN';
    card.replaceChildren(iconArt('share'), iconArt('then'), iconArt('addToHomeScreen'), words);
  };
  const showSound = () => {
    const muted = host.soundMuted();
    drawIcon(sound, muted ? 'soundOff' : 'soundOn');
    sound.setAttribute('aria-label', muted ? 'Sound is off' : 'Sound is on');
    sound.classList.toggle('is-off', muted);
  };
  const stopFollowingSound = host.onSoundChange(showSound);

  // --- The d-pad -----------------------------------------------------------

  let held: Direction | null = null;
  let dpadPointer: number | null = null;
  let repeatTimer: ReturnType<typeof setTimeout> | undefined;
  const stopRepeat = () => {
    if (repeatTimer !== undefined) {
      clearTimeout(repeatTimer);
      repeatTimer = undefined;
    }
  };
  const hold = (direction: Direction | null) => {
    if (direction === held) {
      return;
    }
    stopRepeat();
    if (held) {
      sendKey(keys, held, 'keyup');
      dpad.classList.remove(`is-${held}`);
    }
    held = direction;
    if (!direction) {
      return;
    }
    dpad.classList.add(`is-${direction}`);
    buzz();
    sendKey(keys, direction, 'keydown');
    const repeat = () => {
      if (held !== direction) {
        return;
      }
      sendKey(keys, direction, 'keydown', true);
      repeatTimer = setTimeout(repeat, REPEAT_EVERY_MS);
    };
    repeatTimer = setTimeout(repeat, REPEAT_DELAY_MS);
  };
  const aim = (event: PointerEvent) => {
    const box = dpad.getBoundingClientRect();
    hold(dpadDirection(event.clientX - box.left, event.clientY - box.top, box.width));
  };
  dpad.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    if (dpadPointer !== null) {
      return;
    }
    dpadPointer = event.pointerId;
    dpad.setPointerCapture?.(event.pointerId);
    aim(event);
  });
  dpad.addEventListener('pointermove', (event) => {
    if (event.pointerId === dpadPointer) {
      aim(event);
    }
  });
  const letGoOfDpad = (event: PointerEvent) => {
    if (event.pointerId !== dpadPointer) {
      return;
    }
    dpadPointer = null;
    hold(null);
  };
  dpad.addEventListener('pointerup', letGoOfDpad);
  dpad.addEventListener('pointercancel', letGoOfDpad);
  dpad.addEventListener('lostpointercapture', letGoOfDpad);

  // --- OK, BACK and the screen's keys --------------------------------------

  /**
   * The button a finger came down on. The touch that turns touch play back on
   * after a keyboard press lays the pad out again in the same moment, before
   * the press reaches here, and the label it landed on is drawn afresh
   * (`drawButton`): the element it hit is no longer in the pad, so the button
   * is found again where the finger is. Asked of the hit element alone, the
   * first OK after a keyboard press was swallowed (the navigation audit, 25 Nov
   * 2026).
   */
  const buttonUnder = (event: PointerEvent): HTMLElement | null => {
    const selector = '[data-key],[data-action]';
    const hit = (event.target as Element | null)?.closest<HTMLElement>(selector);
    if (hit && root.contains(hit)) {
      return hit;
    }
    const here = document.elementFromPoint?.(event.clientX, event.clientY)?.closest<HTMLElement>(selector);
    return here && root.contains(here) ? here : null;
  };

  /** Whether a press on `element` is a tab to another screen: a standing tray key, not the open screen's own, while a screen is up. */
  const switchesScreens = (element: HTMLElement, code: string): boolean =>
    code !== ''
    && element.classList.contains('tp-chip')
    && !element.classList.contains('is-extra')
    && !element.classList.contains('is-open')
    && code !== openedBy
    && document.querySelector('#screens > .menu-overlay') !== null;
  /**
   * Puts the screen up away with BACK, as a thumb would, and once it has
   * gone - and the scene under it is running again to hear a key - presses
   * `code` to open the next. A screen BACK takes back a level is given BACK
   * again until it goes (`switchStep`).
   */
  const switchScreenTo = (code: string) => {
    const screen = () => document.querySelector<HTMLElement>('#screens > .menu-overlay');
    // What the screen showed when BACK was last pressed: a level back is a change.
    const shown = () => {
      const up = screen();
      return up ? { element: up, words: up.textContent ?? '' } : null;
    };
    let atBack = shown();
    let backs = 0;
    const back = () => {
      atBack = shown();
      backs += 1;
      sendKey(keys, 'Escape', 'keydown');
      sendKey(keys, 'Escape', 'keyup');
    };
    back();
    const asked = Date.now();
    const whenGone = () => {
      const now = shown();
      const step = switchStep({
        screenUp: now !== null,
        changedSinceBack: now !== null && (now.element !== atBack?.element || now.words !== atBack.words),
        backs,
        waitedMs: Date.now() - asked,
      });
      if (step === 'back') back();
      if (step === 'back' || step === 'wait') requestAnimationFrame(whenGone);
      if (step !== 'open') {
        return;
      }
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          openedBy = code;
          openedAt = Date.now();
          sawScreen = false;
          sendKey(keys, code, 'keydown');
          requestAnimationFrame(() => sendKey(keys, code, 'keyup'));
        }),
      );
    };
    requestAnimationFrame(whenGone);
  };

  /** Which key each finger on a button is holding down. */
  const pressed = new Map<number, { readonly code: string; readonly element: HTMLElement }>();
  const press = (event: PointerEvent) => {
    const element = buttonUnder(event);
    if (!element) {
      return;
    }
    event.preventDefault();
    element.setPointerCapture?.(event.pointerId);
    element.classList.add('is-pressed');
    buzz();
    const action = element.dataset.action;
    if (action === 'sound') {
      host.toggleSound();
      pressed.set(event.pointerId, { code: '', element });
      return;
    }
    if (action === 'feedback' || action === 'settings' || action === 'full-screen') {
      pressed.set(event.pointerId, { code: '', element });
      return;
    }
    // OK on a line being typed in is the keyboard's ENTER: it gives what was
    // typed. The line owns its keys (`overlayKeyboard.ts`), and the Space OK
    // sends typed nothing and pressed nothing there, so a first catch's
    // nickname could be given only by the screen's own small OK or the phone
    // keyboard's (the phone hunt, 7 Dec 2026).
    const line = element.classList.contains('tp-ok') ? typedLineForm(document.activeElement) : null;
    if (line) {
      pressed.set(event.pointerId, { code: '', element });
      line.requestSubmit();
      return;
    }
    const code = element.dataset.key ?? '';
    // A standing key - MAP, DEX, FAVOURS - pressed while another key's screen
    // is up is a tab: that screen is put away and this one's opened. It was a
    // bright key that did nothing, because the screen up holds the keyboard
    // and the scene under it is paused (the fresh-phone hunt, finding 15).
    if (switchesScreens(element, code)) {
      pressed.set(event.pointerId, { code: '', element });
      switchScreenTo(code);
      return;
    }
    pressed.set(event.pointerId, { code, element });
    // Only a key pressed over the world opens a screen; one pressed on a
    // screen (DROP on the pack) works that screen and lights nothing.
    if (element.classList.contains('tp-chip') && document.querySelector('#screens > .menu-overlay') === null) {
      openedBy = code;
      openedAt = Date.now();
      sawScreen = false;
    }
    sendKey(keys, code, 'keydown');
  };
  const release = (event: PointerEvent) => {
    const press = pressed.get(event.pointerId);
    if (!press) {
      return;
    }
    pressed.delete(event.pointerId);
    press.element.classList.remove('is-pressed');
    if (press.code) {
      sendKey(keys, press.code, 'keyup');
    }
    // FEEDBACK opens on the lift, so the finger that asked is off the glass
    // before a panel appears where it was.
    if (press.element.dataset.action === 'feedback' && event.type === 'pointerup') {
      host.openFeedback();
    }
    if (press.element.dataset.action === 'settings' && event.type === 'pointerup') {
      host.openSettings();
    }
    // Full screen too, and it must: a browser lets a page go full screen only
    // from the end of a touch.
    if (press.element.dataset.action === 'full-screen' && event.type === 'pointerup') {
      if (host.fullScreen() === 'home-screen') {
        card.hidden = !card.hidden;
      } else {
        host.toggleFullScreen();
        showFullScreen();
      }
    }
  };
  for (const zone of [buttons, trays, system, corner]) {
    zone.addEventListener('pointerdown', press);
    zone.addEventListener('pointerup', release);
    zone.addEventListener('pointercancel', release);
    zone.addEventListener('lostpointercapture', release);
  }
  // Audio wakes on a lift, never a press: a browser counts only the end of a
  // touch as the gesture that may start sound.
  const wake = () => {
    if (!woken) {
      woken = true;
      host.wakeSound();
    }
  };
  root.addEventListener('pointerup', wake);
  // The home-screen card goes at the next touch anywhere else.
  const putCardAway = (event: Event) => {
    if (!card.hidden && !corner.contains(event.target as Node | null)) {
      card.hidden = true;
    }
  };
  document.addEventListener('pointerdown', putCardAway, true);
  // A long press is a press, never the browser's menu for the thing pressed.
  root.addEventListener('contextmenu', (event) => event.preventDefault());

  // --- Drawing -------------------------------------------------------------

  const drawDpad = (box: Rect) => {
    const size = Math.max(9, Math.floor(box.width / unit));
    // Nearly the whole square, which is all live to a thumb.
    const cross = Math.round(size * 0.94);
    const arm = Math.round(cross / 3);
    const art = svg(document, size, size + 2);
    const at = Math.floor((size - cross) / 2);
    const shape = crossRuns(cross, arm);
    art.append(
      path(document, outlineRuns(shape), 'tp-shadow', at, at + 2),
      path(document, outlineRuns(shape), 'tp-outline', at, at),
      path(document, shape, 'tp-body', at, at),
      path(document, topEdgeRuns(shape), 'tp-shine', at, at),
      path(document, bottomEdgeRuns(shape), 'tp-shade', at, at),
    );
    // Each arm's pressed shade and arrow, kept apart so one can light alone.
    const start = at + Math.floor((cross - arm) / 2);
    const arrow = Math.max(2, Math.round(arm / 3.5));
    const span = arrow * 2 - 1;
    const middle = start + Math.floor((arm - span) / 2);
    const reach = Math.round((cross - arm) / 2);
    const near = (from: number) => from + Math.round((reach - arrow) / 2);
    const far = (to: number) => to - reach + Math.round((reach - arrow) / 2);
    const arms: readonly [Direction, number, number, number, number, number, number][] = [
      ['ArrowUp', start, at, arm, reach, middle, near(at)],
      ['ArrowDown', start, at + cross - reach, arm, reach, middle, far(at + cross)],
      ['ArrowLeft', at, start, reach, arm, near(at), middle],
      ['ArrowRight', at + cross - reach, start, reach, arm, far(at + cross), middle],
    ];
    for (const [direction, x, y, width, height, arrowX, arrowY] of arms) {
      const group = document.createElementNS(SVG, 'g');
      group.setAttribute('class', `tp-arm tp-arm-${direction}`);
      const shade: PixelRun[] = [];
      for (let row = 0; row < height; row += 1) {
        shade.push({ x: 0, y: row, width });
      }
      const heading = direction.slice('Arrow'.length).toLowerCase() as 'up' | 'down' | 'left' | 'right';
      group.append(
        path(document, shade, 'tp-arm-shade', x, y),
        path(document, arrowRuns(heading, arrow), 'tp-arrow-shadow', arrowX, arrowY + 1),
        path(document, arrowRuns(heading, arrow), 'tp-arrow', arrowX, arrowY),
      );
      art.append(group);
    }
    // The dimple in the middle, where a thumb rests between directions.
    const dimple = Math.max(3, Math.round(arm * 0.5));
    art.append(path(document, discRuns(dimple), 'tp-dimple', at + Math.floor((cross - dimple) / 2), at + Math.floor((cross - dimple) / 2)));
    art.style.width = `${size * unit}px`;
    art.style.height = `${(size + 2) * unit}px`;
    dpad.replaceChildren(art);
  };

  const drawButton = (button: HTMLElement, diameter: number, label: string) => {
    const size = Math.max(5, Math.round(diameter / unit));
    const disc = discRuns(size);
    const art = svg(document, size + 2, size + 4);
    art.append(
      path(document, outlineRuns(disc), 'tp-shadow', 1, 3),
      path(document, outlineRuns(disc), 'tp-outline', 1, 1),
      path(document, disc, 'tp-body', 1, 1),
      // A lit crescent along the top, as a moulded button catches the light.
      path(document, disc.filter((run) => run.y <= Math.max(1, Math.round(size * 0.12))).map((run) => ({ ...run, x: run.x + 1, width: Math.max(0, run.width - 2) })), 'tp-shine', 1, 2),
    );
    art.style.width = `${(size + 2) * unit}px`;
    art.style.height = `${(size + 4) * unit}px`;
    const word = document.createElement('span');
    word.className = 'tp-label';
    word.textContent = label;
    button.replaceChildren(art, word);
    button.style.width = `${(size + 2) * unit}px`;
    button.style.height = `${(size + 4) * unit}px`;
    // A disc drawn small - the pad shrunk on a 320-wide phone on its side -
    // takes its word a stem thinner rather than wear it over its rim: BACK ran
    // past both edges of its disc at 568x320 (the phone hunt, 6 Dec 2026).
    // Clear of the rim: a word as wide as the disc stands on its outline.
    word.style.fontSize = word.offsetWidth > size * unit * BUTTON_WORD_SHARE ? 'var(--tp-text-small)' : '';
  };

  const drawShortcuts = () => {
    // The key whose screen is up is lit, until that screen is put away.
    const screenUp = document.querySelector('#screens > .menu-overlay') !== null;
    // A screen's own letter keys join the tray while it is up: the pack's
    // DROP, the team's LEAD - read off its keys line, as it teaches them.
    const layer = document.querySelector('#screens');
    const help = screenUp && layer ? screenKeyLines(layer).join(' · ') : '';
    const list = padKeys(host.scenes(), shown, help);
    if (screenUp) {
      sawScreen = true;
    } else if (openedBy && (sawScreen || Date.now() - openedAt > 1500)) {
      openedBy = null;
    }
    for (const chip of trays.querySelectorAll<HTMLElement>('.tp-chip')) {
      chip.classList.toggle('is-open', screenUp && chip.dataset.key === openedBy);
    }
    if (!layout) {
      return;
    }
    // A tray short of its two rows keeps no places: only a key in sight stands in it.
    const placed = layout.orientation === 'portrait' && layout.trayRows < TRAY_ROWS ? inSight(list) : list;
    const rows = layout.orientation === 'portrait' ? rowsWanted(host.scenes(), list, layout.trayColumns) : TRAY_ROWS;
    const drawn = trays.querySelectorAll('.tp-chip:not(.is-spare)').length;
    if (trayStands({ keys: shown, drawn, rows: wantedRows }, { keys: list, placed: placed.length, rows })) {
      return;
    }
    shown = list;
    // Upright, a screen naming more keys than two rows hold asks for the room
    // for another row (BAG: OUT, LOCK and its pockets); the window is
    // laid out again round it and this drawn again into the new tray.
    if (rows !== wantedRows) {
      wantedRows = rows;
      for (const listener of [...rowListeners]) {
        listener();
      }
      if (shown !== list) {
        return;
      }
    }
    const shared = shareKeys(placed, layout.trays.length, layout.trayColumns);
    const designedChip = Math.round(48 * Math.min(1, layout.padScale));
    [...trays.children].forEach((tray, index) => {
      const keys = shared[index] ?? [];
      const box = layout!.trays[index];
      const columns = layout!.trayColumns;
      const gap = 8;
      (tray as HTMLElement).style.setProperty('--tp-chip-width', `${Math.floor((box.width - gap * (columns - 1)) / columns)}px`);
      (tray as HTMLElement).style.setProperty('--tp-chip-height', `${chipHeightIn(box.height, keys.length, columns, designedChip, gap)}px`);
      const rowsGiven = layout!.orientation === 'portrait' ? layout!.trayRows : TRAY_ROWS;
      tray.replaceChildren(
        ...trayOrder(keys, columns, rowsGiven).map((shortcut) => {
          const chip = document.createElement('div');
          if (!shortcut) {
            chip.className = 'tp-chip is-spare';
            chip.setAttribute('aria-hidden', 'true');
            return chip;
          }
          chip.className = [
            'tp-chip',
            shortcut.extra ? 'is-extra' : '',
            shortcut.inert ? 'is-inert' : '',
            shortcut.away ? 'is-away' : '',
            // Ringing: lit, and shaking for the second it rings (`TouchShortcut.ringing`).
            shortcut.ringing ? 'is-ringing' : '',
            shortcut.ringing === 'ring' ? 'is-ring-now' : '',
          ]
            .filter(Boolean)
            .join(' ');
          if (shortcut.away) {
            chip.setAttribute('aria-hidden', 'true');
          }
          // A dead key presses nothing: it has no key to press.
          if (!shortcut.inert) {
            chip.dataset.key = shortcut.code;
          }
          chip.classList.toggle('is-open', screenUp && shortcut.code === openedBy);
          // Oak's, while he rings, wears his face beside its word.
          const face = shortcut.ringing && hasRinger(shortcut.label) ? document.createElement('span') : null;
          if (face) {
            const chipSize = {
              width: Math.floor((box.width - gap * (columns - 1)) / columns),
              height: chipHeightIn(box.height, keys.length, columns, designedChip, gap),
            };
            face.className = 'tp-ringer';
            face.style.setProperty('--face-u', `${ringerFaceUnit(chipSize, globalThis.devicePixelRatio || 1)}px`);
            face.innerHTML = ringerFaceMarkup();
          }
          // A word joined by a slash breaks after it, which a <wbr> allows
          // and the key's text (what a driver reads) does not show.
          chip.replaceChildren(
            ...(face ? [face] : []),
            ...chipWordParts(shortcut.label).flatMap((part, index) => (index === 0 ? [part] : [document.createElement('wbr'), part])),
          );
          return chip;
        }),
      );
    });
    fitChipWords();
  };
  /**
   * Every key's word fitted to its key (`chipFit`): measured, because the
   * font's widths are its own. A tray's keys are one size: FAVOURS, a pixel
   * or two too wide for its key, was drawn at half the size of LOOK beside it
   * (the fresh-phone hunt, 2 Dec 2026, finding 16). So where one key's word
   * would not fit, every key in its tray is drawn at the largest size at which
   * all of them do (`trayFontSize`), and no smaller than the small size.
   */
  const fitChipWords = () => {
    const overflows = (chip: HTMLElement) => chip.scrollWidth > chip.clientWidth || chip.scrollHeight > chip.clientHeight;
    for (const tray of trays.children) {
      const chips = [...tray.querySelectorAll<HTMLElement>('.tp-chip:not(.is-spare)')];
      for (const chip of chips) {
        chip.style.fontSize = '';
        chip.classList.remove('is-wrapped', 'is-small');
      }
      const fits = chips.map((chip) =>
        chipFit((tried) => {
          chip.classList.toggle('is-wrapped', tried !== 'line');
          chip.classList.toggle('is-small', tried === 'small');
          return overflows(chip);
        }),
      );
      // How far each word that would not fit must shrink, measured on one line.
      const needs = chips.flatMap((chip, index) => {
        if (fits[index] !== 'small') {
          return [];
        }
        chip.classList.remove('is-wrapped', 'is-small');
        return chipNeeds(chip);
      });
      const normal = chips[0] ? Number.parseFloat(getComputedStyle(chips[0]).fontSize) : 0;
      const small = chips[0] ? Number.parseFloat(getComputedStyle(chips[0]).getPropertyValue('--tp-text-small')) || normal / 2 : 0;
      const size = trayFontSize(normal, small, needs);
      chips.forEach((chip, index) => {
        chip.classList.remove('is-wrapped', 'is-small');
        chip.style.fontSize = size === normal ? '' : `${size}px`;
        chip.classList.toggle('is-wrapped', fits[index] !== 'line' && overflows(chip));
      });
    }
  };
  const watchShortcuts = setInterval(() => {
    if (layout) {
      drawShortcuts();
    }
  }, 200);
  // A key's word is fitted by measuring it, and measured in the stand-in face
  // before Orange Kid has loaded it is measured in the wrong widths: fitted
  // again once the face is in.
  const refitChipWords = () => fitChipWords();
  document.fonts?.addEventListener?.('loadingdone', refitChipWords);
  void document.fonts?.ready?.then(refitChipWords);

  return {
    trayRows: () => wantedRows,
    onTrayRowsChange(listener) {
      rowListeners.add(listener);
      return () => rowListeners.delete(listener);
    },
    fullScreenButton: () => host.fullScreen() !== 'none',
    refreshFullScreen: () => showFullScreen(),
    place(next) {
      layout = next;
      if (!next) {
        root.hidden = true;
        hold(null);
        document.body.classList.remove('touch-play');
        return;
      }
      document.body.classList.add('touch-play');
      root.hidden = false;
      // A screen worked with a finger on its own things has the phone to itself.
      const away = wholePhoneTaken();
      root.classList.toggle('is-put-away', away);
      root.classList.toggle('keeps-keys', okAndBackKept());
      if (away) {
        hold(null);
      }
      root.dataset.orientation = next.orientation;
      const ratio = globalThis.devicePixelRatio || 1;
      // The pad's art is drawn in pixels twice the game's own, as chunky as
      // the art it plays.
      unit = padPixel(2 * next.stage.zoom * next.padScale, ratio);
      root.style.setProperty('--tp-unit', `${unit}px`);
      root.style.setProperty('--tp-text', `${padTextSize(ratio)}px`);
      root.style.setProperty('--tp-text-big', `${padTextSize(ratio, 1.5)}px`);
      root.style.setProperty('--tp-text-small', `${padSmallTextSize(ratio)}px`);
      root.style.setProperty('--tp-chip-height', `${Math.round(48 * Math.min(1, next.padScale))}px`);
      place(dpad, next.dpad, ratio);
      place(buttons, next.buttons, ratio);
      place(system, next.system, ratio);
      if (next.fullScreen) {
        place(corner, next.fullScreen, ratio);
      }
      root.style.setProperty('--tp-system-size', `${next.system.height}px`);
      iconUnit = padIconPixel(unit, next.system.height, ratio);
      root.style.setProperty('--tp-icon-unit', `${iconUnit}px`);
      place(trays, { x: 0, y: 0, width: 0, height: 0 }, ratio);
      trays.replaceChildren(
        ...next.trays.map((box) => {
          const tray = document.createElement('div');
          tray.className = 'tp-tray';
          place(tray, box, ratio);
          return tray;
        }),
      );
      drawDpad(next.dpad);
      drawButton(ok, next.buttons.height * OK_DIAMETER_SHARE, 'OK');
      drawButton(back, next.buttons.height * BACK_DIAMETER_SHARE, 'BACK');
      showSound();
      drawIcon(settings, 'settings');
      drawIcon(feedback, 'feedback');
      showFullScreen();
      drawCard();
      shown = [];
      drawShortcuts();
    },
    destroy() {
      stopFollowingSound();
      clearInterval(watchShortcuts);
      document.fonts?.removeEventListener?.('loadingdone', refitChipWords);
      hold(null);
      document.removeEventListener('pointerdown', putCardAway, true);
      root.remove();
      document.body.classList.remove('touch-play');
    },
  };
}
