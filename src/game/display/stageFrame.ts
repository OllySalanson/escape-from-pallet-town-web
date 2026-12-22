import { reserveTopRightCorner } from './cornerReserve';
import { feedbackTabEdge, FEEDBACK_TAB_STRIP } from './menuStage';
import { BAR_REFRESH_MS, keycapOf, keyPicture, type RingingKey } from '../ui/controlsBar';
import { iconUrl } from '../ui/icons';
import { escapeAttribute } from '../ui/pixelUi';
import { hasRinger, ringerFaceMarkup } from '../ui/ringerFace';

/**
 * The frame round the game: what fills the window the whole-pixel stage leaves
 * over (the captain, 26 Nov 2026: keep the pixels crisp and "fill the leftover
 * edges with a frame in the game's own style so it looks deliberate rather
 * than stretched").
 *
 * The game is drawn at a whole-number zoom (`stage.ts`), so a window almost
 * never fits it exactly, and what is left used to be flat black. Now it is a
 * bezel, drawn in the game's own pixel - every line and stud is a whole number
 * of game pixels at the zoom the game is drawn at, so it sits on the game's
 * grid:
 *
 * - **the field**: ink, with a faint dot every `LATTICE_PITCH` game pixels,
 *   counted from the game's corner so the dots meet the ring without a cut row;
 * - **the ring**: ink, Poke Ball red, ink, a game pixel each, round the game
 *   *and* the controls bar under it, so the bar is part of the screen;
 * - **the studs**: a gold stud on each of the ring's corners where the window
 *   has room for one all round;
 * - **the belt**: on a margin wide enough, the Poke Ball's own belt through the
 *   field at the game's middle with the ball's button on it - the round-3 look
 *   is "a Poke Ball, opened", and the game is what it opened on.
 *
 * It is drawn once per resize - CSS backgrounds and shadows on two fixed
 * elements, nothing animated - and never over the game or its menus: the
 * field is behind the page, and everything else stands outside the screen.
 */

/** The dot lattice's pitch, in game pixels. */
export const LATTICE_PITCH = 4;
/** The ring's width, in game pixels: ink, red, ink. */
export const RING = 3;
/** A stud's size, in game pixels, ink outline included. */
export const STUD = 5;
/** The belt's button, in game pixels. */
export const BELT_BUTTON = 14;
/** The narrowest side margin, in game pixels, that is given the belt. */
export const BELT_MIN_SIDE = 24;
/** A button the frame holds (FULL SCREEN, SETTINGS, HELP), in game pixels. */
export const FRAME_BUTTON_MAX = 14;
/** The smallest one is ever drawn, in game pixels: any smaller is a target nobody hits. */
export const FRAME_BUTTON_MIN = 7;
/**
 * The smallest one is ever drawn, in CSS pixels: the web's own floor for a
 * target (WCAG 2.5.8), and what a 1280x720 window's margin holds at 3x. It is
 * only ever pointed at with a mouse - the touch pad has buttons of its own.
 */
export const FRAME_BUTTON_MIN_CSS = 24;
/**
 * The buttons' room Oak's key takes down the frame's column, and along its row
 * or over the game's corner: enough for his key, his picture and his word, as
 * the controls bar's tile has, stacked or side by side.
 */
export const OAK_KEY_DOWN = 2;
export const OAK_KEY_ALONG = 3;
/** How tall Oak's key's keycap, picture and word are stacked, in pixels of the picture's own (`style.css`). */
const OAK_STACK = 44;
/** The FEEDBACK tab's half height on the right edge, in CSS pixels (`.feedback-tab` in `style.css`). */
const FEEDBACK_TAB_HALF = 56;

/** The two screens the controls bar opens (`scenes/ControlsScene.ts`). */
export type ControlsView = 'settings' | 'help';

export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface FrameInput {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  /** The game's canvas on the page, in CSS pixels. */
  readonly canvas: Box;
  /** The controls bar under the game, when it stands there; the ring goes round both. */
  readonly bar: Box | null;
  /** The controls bar stood up in the left margin, when it stands there: the belt's left button keeps clear of it. */
  readonly column?: Box | null;
  /** One game pixel in CSS pixels. */
  readonly unit: number;
  /** Whether the frame offers the FULL SCREEN button: the bar has none to offer, and the browser can. */
  readonly fullScreenButton: boolean;
  /**
   * Whether the frame offers SETTINGS and HELP: there is no controls bar to
   * hold them, and no touch pad (whose top bar has its own). A window the bar
   * has no room in - 1280x720, 1366x768 - had no way to either screen.
   */
  readonly controlsButtons?: boolean;
  /**
   * Whether the studs and the belt may be drawn. Not round the touch pad,
   * whose buttons stand in the margins and are the ornament there.
   */
  readonly ornaments?: boolean;
}

export interface FrameLayout {
  /** One game pixel in CSS pixels. */
  readonly unit: number;
  /** What the ring goes round: the game, and the bar under it. */
  readonly screen: Box;
  /** Where the lattice is counted from: the game's corner. */
  readonly origin: { readonly x: number; readonly y: number };
  /** The four studs' top-left corners, or none. */
  readonly studs: readonly { readonly x: number; readonly y: number }[];
  /** The belt through each side margin at the game's middle, or null. */
  readonly belt: {
    readonly y: number;
    readonly height: number;
    readonly left: Box;
    readonly right: Box;
    /** The button on each half. */
    readonly buttons: readonly Box[];
  } | null;
  /** The FULL SCREEN button in the frame, when it has one. */
  readonly button: Box | null;
  /** SETTINGS and HELP in the frame, under FULL SCREEN, when it has them. */
  readonly controls: Readonly<Record<ControlsView, Box>> | null;
  /**
   * Where Oak's key stands while he rings, under HELP (left of SETTINGS over
   * the game's corner), whenever the frame holds SETTINGS and HELP: with no
   * controls bar and no touch pad, nothing else lights when he has news
   * (`objectives/oakRings.ts`). The place is kept whether or not he rings, so
   * nothing moves when he does; the button is drawn only while he rings.
   */
  readonly oak: Box | null;
  /**
   * Whether SETTINGS and HELP stand over the game's own top-right corner rather
   * than in the frame: a window with no margin for them (`controls`).
   */
  readonly controlsOver: boolean;
}

/** Lays the frame out round the game for a window. */
export function frameLayout(input: FrameInput): FrameLayout {
  const { viewportWidth, viewportHeight, canvas, bar, unit } = input;
  const width = Math.floor(viewportWidth);
  const height = Math.floor(viewportHeight);
  const bottom = bar ? Math.max(canvas.y + canvas.height, bar.y + bar.height) : canvas.y + canvas.height;
  const screen: Box = { x: canvas.x, y: canvas.y, width: canvas.width, height: bottom - canvas.y };
  const ring = RING * unit;
  // The room outside the ring on each side.
  const room = {
    left: screen.x - ring,
    right: width - (screen.x + screen.width) - ring,
    top: screen.y - ring,
    bottom: height - (screen.y + screen.height) - ring,
  };
  const tabOnRight = feedbackTabEdge(viewportWidth, viewportHeight) === 'right';
  const rightRoom = room.right - (tabOnRight ? FEEDBACK_TAB_STRIP : 0);

  const stud = STUD * unit;
  const ornaments = input.ornaments !== false;
  const studs = ornaments && Math.min(room.left, rightRoom, room.top, room.bottom) >= stud + unit
    ? [
        { x: screen.x - ring - stud + unit, y: screen.y - ring - stud + unit },
        { x: screen.x + screen.width + ring - unit, y: screen.y - ring - stud + unit },
        { x: screen.x - ring - stud + unit, y: screen.y + screen.height + ring - unit },
        { x: screen.x + screen.width + ring - unit, y: screen.y + screen.height + ring - unit },
      ]
    : [];

  // Beside a controls bar stood up on the left, the left half of the belt runs
  // under the bar and its button stands in what the bar leaves of the margin.
  const leftRoom = input.column ? Math.max(0, input.column.x - unit) : room.left;
  const side = Math.min(leftRoom, rightRoom) / unit;
  let belt: FrameLayout['belt'] = null;
  if (ornaments && side >= BELT_MIN_SIDE) {
    const beltHeight = 2 * unit;
    // On the game's own grid: a whole number of game pixels down from its corner.
    const y = canvas.y + Math.round(canvas.height / 2 / unit) * unit - unit;
    const left: Box = { x: 0, y, width: room.left, height: beltHeight };
    const right: Box = { x: screen.x + screen.width + ring, y, width: room.right, height: beltHeight };
    const button = BELT_BUTTON * unit;
    const buttonY = y + unit - button / 2;
    // Centred in what each margin has, in whole game pixels from the ring.
    const leftX = input.column
      ? Math.round((leftRoom - button) / 2 / unit) * unit
      : screen.x - ring - Math.round((room.left + button) / 2 / unit) * unit;
    const rightX = screen.x + screen.width + ring + Math.round((rightRoom - button) / 2 / unit) * unit;
    belt = {
      y,
      height: beltHeight,
      left,
      right,
      buttons: [
        { x: leftX, y: buttonY, width: button, height: button },
        { x: rightX, y: buttonY, width: button, height: button },
      ],
    };
  }

  // The frame's buttons: one column top right, outside the ring, a game pixel
  // clear of it and of the window's edge - FULL SCREEN, then SETTINGS and HELP
  // - and above the FEEDBACK tab, which stands at the middle of that edge.
  let button: Box | null = null;
  let controls: FrameLayout['controls'] = null;
  let oak: Box | null = null;
  let controlsOver = false;
  // SETTINGS, HELP and the place Oak's key rings in.
  const count = (input.fullScreenButton ? 1 : 0) + (input.controlsButtons ? 3 : 0);
  if (count > 0) {
    const floor = tabOnRight ? Math.floor(height / 2) - FEEDBACK_TAB_HALF : height;
    const across = Math.floor((room.right - 2 * unit) / unit);
    // The most a button may be is the web's floor for a target even where a
    // game pixel is one CSS pixel: at 915x412 the game stands at 1x with 250
    // pixels of margin each side, and FRAME_BUTTON_MAX's 14 pixels were under
    // the floor, so there was no way to SETTINGS or HELP (the visual hunt, 5 Dec 2026).
    const largest = Math.max(FRAME_BUTTON_MAX, Math.ceil(FRAME_BUTTON_MIN_CSS / unit));
    const fits = (size: number): boolean => size >= FRAME_BUTTON_MIN && size * unit >= FRAME_BUTTON_MIN_CSS;
    // Oak's key holds his word and its key as well as the picture, so it takes
    // more than one button's room - down the column, along the row - wherever
    // that is to be had, and one button's where it is not. A picture alone
    // was a gold warning sign nobody dared click (the usability test, 12 Dec 2026).
    const oakKey = input.controlsButtons;
    // `slots` buttons of `size` and the game pixel between each.
    const length = (slots: number, size: number): number => slots * size * unit + (slots - 1) * unit;
    const sizeFrom = (top: number, slots: number): number =>
      Math.min(largest, across, Math.floor((Math.min(floor, screen.y + screen.height + ring) - top - (slots - 1) * unit) / slots / unit));
    // Level with the game's top; from the window's own top where the game
    // stands so low that the column has no room above the FEEDBACK tab.
    const level = Math.max(screen.y, unit);
    const column = (slots: number): { top: number; size: number } => {
      const top = fits(sizeFrom(level, slots)) ? level : unit;
      return { top, size: sizeFrom(top, slots) };
    };
    // A window taller than the game is wide - a narrow browser window held
    // with a mouse - has no right margin but a deep one over the game: there
    // the buttons stand in a row above the ring's top-right corner, a game
    // pixel clear of it and of the window's edge (the visual hunt, 5 Dec 2026:
    // at 390x844 nothing led to SETTINGS or HELP).
    const rowSize = (slots: number): number => Math.min(
      largest,
      Math.floor((room.top - 2 * unit) / unit),
      Math.floor((width - 2 * unit - (slots - 1) * unit) / slots / unit),
    );
    // Each place in order, and Oak's key's room after them all.
    let at: ((index: number, wide: number) => Box) | null = null;
    let oakSlots = 1;
    const tall = column(count + OAK_KEY_DOWN - 1);
    const square = column(count);
    const wideRow = rowSize(count + OAK_KEY_ALONG - 1);
    if (oakKey && fits(tall.size)) {
      oakSlots = OAK_KEY_DOWN;
    }
    const { top, size } = oakSlots > 1 ? tall : square;
    if (fits(size)) {
      const px = size * unit;
      const x = screen.x + screen.width + ring + Math.round((room.right - px) / 2 / unit) * unit;
      at = (index, slots) => ({ x, y: top + index * (px + unit), width: px, height: length(slots, size) });
    } else {
      oakSlots = oakKey && fits(wideRow) ? OAK_KEY_ALONG : 1;
      const rowPx = oakSlots > 1 ? wideRow : rowSize(count);
      if (fits(rowPx)) {
        const px = rowPx * unit;
        const right = Math.min(screen.x + screen.width + ring, width - unit);
        const y = screen.y - ring - unit - px;
        const all = count + oakSlots - 1;
        at = (index, slots) => ({ x: right - (all - index) * px - (all - 1 - index) * unit, y, width: length(slots, rowPx), height: px });
      }
    }
    if (at) {
      if (input.fullScreenButton) {
        button = at(0, 1);
      }
      if (input.controlsButtons) {
        const first = input.fullScreenButton ? 1 : 0;
        controls = { settings: at(first, 1), help: at(first + 1, 1) };
        oak = at(first + 2, oakSlots);
      }
    } else if (input.controlsButtons) {
      // A window the game fills, or all but fills - 1024x768, 1280x960,
      // 1280x1024, 1600x1200 - has no margin anywhere, and nothing led to
      // SETTINGS or HELP (the visual hunt, 6 Dec 2026). There the two stand
      // over the game's own top-right corner, a game pixel in from the ring,
      // as small as a target may be, and under every menu (`style.css`):
      // the captain's choice, over a game drawn a zoom step smaller. FULL
      // SCREEN stays ALT ENTER there.
      const px = Math.max(FRAME_BUTTON_MIN, Math.ceil(FRAME_BUTTON_MIN_CSS / unit)) * unit;
      const right = canvas.x + canvas.width - unit;
      const y = canvas.y + unit;
      // Left to right: Oak's key while he rings, SETTINGS, HELP.
      const over = (index: number): Box => ({ x: right - (3 - index) * px - (2 - index) * unit, y, width: px, height: px });
      const wide = OAK_KEY_ALONG * px + (OAK_KEY_ALONG - 1) * unit;
      const first = over(0);
      oak = { ...first, x: first.x + first.width - wide, width: wide };
      controls = { settings: over(1), help: over(2) };
      controlsOver = true;
    }
  }

  return { unit, screen, origin: { x: canvas.x, y: canvas.y }, studs, belt, button, controls, oak, controlsOver };
}

/** How far down the game's top-right corner SETTINGS and HELP reach when they stand over it, in game pixels; zero when they do not. */
export function cornerTaken(layout: FrameLayout | null): number {
  if (!layout?.controlsOver || !layout.controls) {
    return 0;
  }
  const { help } = layout.controls;
  return Math.ceil((help.y + help.height - layout.origin.y) / layout.unit);
}

export interface StageFrame {
  /** Draws the frame for a layout, or takes it away (null). */
  draw(layout: FrameLayout | null): void;
  /** Says again whether the page is full screen, on the button. */
  refresh(): void;
  destroy(): void;
}

export interface StageFrameHost {
  readonly document: Document;
  /** Whether the page is full screen now, for the button's glyph. */
  fullScreen(): boolean;
  /** Goes full screen, or comes back. */
  toggleFullScreen(): void;
  /** Opens SETTINGS or HELP over the game, as the controls bar's tiles do. */
  openScreen(view: ControlsView): void;
  /**
   * The key that rings - Oak's while he has news, PACK while a hurt partner
   * wants what is in it - shaking (`'ring'`) or lit (`'lit'`), read off the
   * same keys the controls bar draws; null while none does, or while the bar
   * would show no keys (a fight, a menu over the game).
   */
  ringing?(): RingingKey | null;
  /** Presses a key as the controls bar's tiles do. */
  pressKey?(code: string): void;
}

const place = (element: HTMLElement, box: Box): void => {
  element.style.left = `${box.x}px`;
  element.style.top = `${box.y}px`;
  element.style.width = `${box.width}px`;
  element.style.height = `${box.height}px`;
};

/**
 * What the lit key in the frame holds: the keycap, then the word, as the house's
 * "H DECORATE" lays out a key, and after them what the bar's tile wears while it
 * is lit - Oak's face while he rings, or the pack while a hurt partner wants
 * what is in it. OAK above its key read as "OAK 0" to two of four laptop players (the
 * usability re-test, 15 Dec 2026). Where the frame has room for only a square,
 * the stylesheet shows the picture alone.
 */
export function litKeyMarkup({ code, label }: Pick<RingingKey, 'code' | 'label'>): string {
  return `<span class="oak-label"><span class="oak-cap">${escapeAttribute(keycapOf(code))}</span><span class="oak-word">${escapeAttribute(label)}</span></span>`
    + (hasRinger(label) ? ringerFaceMarkup() : `<img src="${iconUrl(keyPicture(label) ?? 'radio-mast')}" alt="" aria-hidden="true" />`);
}

/** The lit key's own name, for a reader and a pointer over it. */
const litKeyTitle = ({ code, label }: Pick<RingingKey, 'code' | 'label'>): string =>
  `${keycapOf(code)}: ${label === 'OAK' ? 'OAK has news' : `${label} has medicine for your Pokémon`}`;

/** One of the frame's buttons: never focused, since SPACE and ENTER are the game's. */
const frameButton = (document: Document, kind: string, glyph: string, act: () => void, inside = `<span class="cb-glyph ${glyph}"></span>`): HTMLButtonElement => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `stage-frame-button stage-frame-${kind}`;
  button.tabIndex = -1;
  button.hidden = true;
  button.innerHTML = inside;
  button.addEventListener('mousedown', (event) => event.preventDefault());
  button.addEventListener('click', act);
  return button;
};

/**
 * The frame's elements: the field behind the page (lattice, ring, studs,
 * belt; it takes no pointer), and the FULL SCREEN, SETTINGS and HELP buttons
 * over it, where the frame has them - and Oak's key under them while he rings.
 */
export function installStageFrame(host: StageFrameHost): StageFrame {
  const { document } = host;
  const field = document.createElement('div');
  field.className = 'stage-frame';
  field.setAttribute('aria-hidden', 'true');
  const ring = document.createElement('div');
  ring.className = 'stage-frame-ring';
  field.append(ring);
  const button = frameButton(document, 'full', '', () => host.toggleFullScreen());
  const settings = frameButton(document, 'settings', 'cb-gear', () => host.openScreen('settings'));
  settings.setAttribute('aria-label', 'Settings');
  settings.title = 'Settings';
  const help = frameButton(document, 'help', 'cb-ask', () => host.openScreen('help'));
  help.setAttribute('aria-label', 'Help: every key');
  help.title = 'Help: every key';
  // The lit key, Oak's or PACK, gold as the bar's tile for it is: its keycap,
  // the word, and his face or the pack; a click answers it as the key does.
  let lit: Pick<RingingKey, 'code' | 'label'> = { code: 'KeyO', label: 'OAK' };
  const oak = frameButton(document, 'oak', '', () => host.pressKey?.(lit.code), '');
  const dressLitKey = (): void => {
    oak.innerHTML = litKeyMarkup(lit);
    oak.setAttribute('aria-label', litKeyTitle(lit));
    oak.title = litKeyTitle(lit);
  };
  dressLitKey();
  document.body.prepend(field);
  document.body.append(button, settings, help, oak);

  let last: FrameLayout | null = null;
  const drawButton = (): void => {
    const box = last?.button ?? null;
    button.hidden = box === null;
    if (!box) {
      return;
    }
    place(button, box);
    const on = host.fullScreen();
    const label = on ? 'Leave full screen (ALT ENTER)' : 'Full screen (ALT ENTER)';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.setAttribute('aria-pressed', String(on));
    button.classList.toggle('is-on', on);
    const glyph = button.firstElementChild;
    glyph?.classList.toggle('cb-shrink', on);
    glyph?.classList.toggle('cb-expand', !on);
  };

  const drawControls = (): void => {
    const boxes = last?.controls ?? null;
    for (const [element, view] of [[settings, 'settings'], [help, 'help']] as const) {
      element.hidden = boxes === null;
      element.classList.toggle('is-over', last?.controlsOver === true);
      if (boxes) {
        place(element, boxes[view]);
        // A glyph seven of its own pixels tall, in whole CSS pixels, with room round it.
        element.style.setProperty('--gu', `${Math.max(1, Math.floor(boxes[view].height / 12))}px`);
      }
    }
  };

  let rang = '';
  const drawOak = (): void => {
    const box = last?.oak ?? null;
    const news = box ? host.ringing?.() ?? null : null;
    oak.hidden = news === null;
    const now = news ? `${news.code}:${news.ringing}:${box?.x},${box?.y},${box?.width}` : '';
    if (!box || !news || now === rang) {
      rang = now;
      return;
    }
    rang = now;
    if (lit.code !== news.code) {
      lit = news;
      dressLitKey();
    }
    place(oak, box);
    // Stacked down the column, side by side along a row; only the picture where there is room for no more.
    oak.classList.toggle('is-tall', box.height > box.width);
    oak.classList.toggle('is-wide', box.width > box.height);
    oak.classList.toggle('is-over', last?.controlsOver === true);
    oak.classList.toggle('is-ring-now', news.ringing === 'ring');
    // The picture in whole pixels of its own: 16 of them, as large as the button holds with room round it -
    // and, stacked, with the keycap and the word under it too.
    oak.style.setProperty('--tp-unit', `${last?.unit ?? 1}px`);
    const across = Math.min(box.width, box.height);
    const down = box.height > box.width ? Math.floor((box.height - 4) / OAK_STACK) : Number.POSITIVE_INFINITY;
    oak.style.setProperty('--gu', `${Math.max(1, Math.min(Math.floor((across - 4) / 16), down))}px`);
    // A word wider than the gold it stands on - PACK, down a laptop's narrow column - ran into the ink at
    // both ends, so it is left to its key and its picture.
    oak.classList.remove('is-wordless');
    oak.classList.toggle('is-wordless', (oak.querySelector<HTMLElement>('.oak-word')?.offsetWidth ?? 0) > box.width - 4);
  };
  const timer = host.ringing ? setInterval(drawOak, BAR_REFRESH_MS) : null;

  return {
    draw(layout) {
      last = layout;
      // The game keeps the corner under SETTINGS and HELP clear (`cornerReserve.ts`).
      reserveTopRightCorner(cornerTaken(layout));
      field.hidden = layout === null;
      drawButton();
      drawControls();
      rang = '';
      drawOak();
      if (!layout) {
        document.documentElement.style.removeProperty('--stage-fu');
        return;
      }
      const u = layout.unit;
      field.style.setProperty('--fu', `${u}px`);
      // The game's own frame (`#app` in style.css) keeps inside the ring's first line of ink.
      document.documentElement.style.setProperty('--stage-fu', `${u}px`);
      field.style.setProperty('--fx', `${layout.origin.x}px`);
      field.style.setProperty('--fy', `${layout.origin.y}px`);
      place(ring, layout.screen);
      // Studs and the belt are few and rebuilt only on a resize.
      for (const old of field.querySelectorAll('.stage-frame-stud, .stage-frame-belt, .stage-frame-knob')) {
        old.remove();
      }
      for (const stud of layout.studs) {
        const element = document.createElement('i');
        element.className = 'stage-frame-stud';
        place(element, { x: stud.x, y: stud.y, width: STUD * u, height: STUD * u });
        field.append(element);
      }
      if (layout.belt) {
        for (const half of [layout.belt.left, layout.belt.right]) {
          const element = document.createElement('i');
          element.className = 'stage-frame-belt';
          place(element, half);
          field.append(element);
        }
        for (const knob of layout.belt.buttons) {
          const element = document.createElement('i');
          element.className = 'stage-frame-knob';
          place(element, knob);
          field.append(element);
        }
      }
    },
    refresh: drawButton,
    destroy() {
      field.remove();
      button.remove();
      settings.remove();
      help.remove();
      oak.remove();
      if (timer !== null) {
        clearInterval(timer);
      }
    },
  };
}
