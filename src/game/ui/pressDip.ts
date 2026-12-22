import { focusKeyOf } from './menuFocus';
import { MENU_DRAGGING } from './menuDrag';
import { playRefusal, screensMove } from './menuMotion';

/**
 * Every menu button answers a press: it dips a game pixel into its ledge and
 * pops back, for a mouse, a key and a thumb alike (the captain, 22 Dec 2026:
 * "when you click on something, there's a little rumble").
 *
 * One listener on the page does it for every button there is, so no screen
 * wires its own and a new one gets it free. The look is two classes in
 * `style.css` (`is-dipped`, `is-popping`); this is only when they are worn.
 *
 * - **A pointer holds it down.** The button goes in as the finger lands and
 *   comes out as it lifts, so a press held stays pressed, and a list being
 *   scrolled by touch is let go the moment the browser takes the drag.
 * - **A key is a click with no pointer.** ENTER, SPACE and the pad's OK all
 *   reach a button as one (`overlayKeyboard.ts`), so those play the whole dip.
 * - **The dip outlives the button.** A screen answers a press by replacing its
 *   markup, inside the press itself, and the button that was pressed is gone
 *   before a frame is drawn: the control in its place, found as the cursor
 *   finds it again (`focusKeyOf`), carries on from where the dip had got to.
 *
 * Nothing waits for it: the press has already done what it does. A button that
 * refuses shakes no instead, as a piece that will not fit does (`playRefusal`).
 */

/** How long a button stays down at the least, so a tap that is down and up in a frame is still seen. */
export const DIP_MS = 70;
/** How long it stands a pixel proud on its way back up. */
export const POP_MS = 50;

export const DIPPED_CLASS = 'is-dipped';
export const POPPING_CLASS = 'is-popping';

/** Where a pressed button is: down in its ledge, popping back up, or at rest. */
export type DipPhase = 'down' | 'up' | 'rest';

/**
 * Where a button pressed at `pressedAt` is at `now`. `releasedAt` is null while
 * a pointer still holds it, and a release earlier than `DIP_MS` waits for it.
 */
export function dipPhase(now: number, pressedAt: number, releasedAt: number | null): DipPhase {
  if (releasedAt === null) {
    return 'down';
  }
  const up = Math.max(releasedAt, pressedAt + DIP_MS);
  return now < up ? 'down' : now < up + POP_MS ? 'up' : 'rest';
}

/**
 * What a press lands on: any button but a piece on a grid of squares, which is
 * a thing to pick up and answers in the hand (`gridArranging.ts`).
 */
const PRESSED = 'button:not([data-grid-piece])';
/** A button that says no to a press: greyed, or a card that cannot be had. */
const REFUSES = '.px-button[aria-disabled="true"], .bold-go[aria-disabled="true"], [data-refused]';
/** The panes a finger drags to scroll, where a touch is not a press until it lifts. */
const SCROLLS = '.px-scroll';

interface Dip {
  element: HTMLElement;
  /** The screen it is on, which outlives its markup; null off the menus, where buttons are not redrawn. */
  readonly screen: HTMLElement | null;
  readonly key: string | null;
  readonly pressedAt: number;
  releasedAt: number | null;
  readonly pointer: number | null;
}

/** The parts of a page the dip needs, so a test can hand it a page of its own. */
export interface PressDipHost {
  readonly document: Pick<Document, 'addEventListener' | 'removeEventListener'>;
  now(): number;
  nextFrame(callback: () => void): void;
  /** Whether screens move on this page at all (`screensMove`). */
  moves(): boolean;
  /** Shakes a button that said no. */
  refuse(button: HTMLElement | null): void;
}

const pageHost = (): PressDipHost => ({
  document,
  now: () => performance.now(),
  nextFrame: (callback) => void requestAnimationFrame(callback),
  moves: () => screensMove(),
  refuse: playRefusal,
});

/** Has every button on the page answer a press. Returns the way to take it off again. */
export function installPressDip(host: PressDipHost = pageHost()): () => void {
  let dip: Dip | null = null;
  let following = false;

  const wear = (element: HTMLElement, phase: DipPhase): void => {
    element.classList.toggle(DIPPED_CLASS, phase === 'down');
    element.classList.toggle(POPPING_CLASS, phase === 'up');
  };

  const pressed = (event: Event): HTMLElement | null => {
    const button = (event.target as Element | null)?.closest?.<HTMLElement>(PRESSED) ?? null;
    return button && !(button as HTMLButtonElement).disabled ? button : null;
  };

  /** The control now standing where a pressed one was, if a redraw has replaced it. */
  const heir = (from: Dip): HTMLElement | null =>
    from.key === null || !from.screen?.isConnected
      ? null
      : ([...from.screen.querySelectorAll<HTMLElement>(PRESSED)].find((button) => focusKeyOf(button) === from.key) ?? null);

  const follow = (): void => {
    following = false;
    if (!dip) {
      return;
    }
    if (!dip.element.isConnected) {
      const next = heir(dip);
      if (next) {
        dip.element = next;
      }
    }
    // A thing picked up is in the hand now, not under the finger.
    const phase = dip.screen?.classList.contains(MENU_DRAGGING) ? 'rest' : dipPhase(host.now(), dip.pressedAt, dip.releasedAt);
    wear(dip.element, phase);
    if (phase === 'rest') {
      dip = null;
      return;
    }
    following = true;
    host.nextFrame(follow);
  };

  const press = (element: HTMLElement, pointer: number | null): void => {
    if (dip) {
      wear(dip.element, 'rest');
    }
    const now = host.now();
    dip = {
      element,
      screen: element.closest<HTMLElement>('.menu-overlay'),
      key: focusKeyOf(element),
      pressedAt: now,
      releasedAt: pointer === null ? now : null,
      pointer,
    };
    wear(element, 'down');
    if (!following) {
      following = true;
      host.nextFrame(follow);
    }
  };

  const onDown = (event: PointerEvent): void => {
    const button = pressed(event);
    if (!button || !host.moves() || button.matches(REFUSES) || (event.pointerType === 'mouse' && event.button !== 0)) {
      return;
    }
    if (event.pointerType === 'touch' && button.closest(SCROLLS)) {
      return;
    }
    press(button, event.pointerId);
  };

  const onUp = (event: PointerEvent): void => {
    if (dip?.releasedAt === null && dip.pointer === event.pointerId) {
      dip.releasedAt = host.now();
    }
  };

  const onClick = (event: MouseEvent): void => {
    const button = pressed(event);
    if (!button || !host.moves()) {
      return;
    }
    if (button.matches(REFUSES)) {
      refuse(button);
      return;
    }
    // The click a pointer ends on is the press already played.
    if (event.detail > 0 && dip?.element === button) {
      return;
    }
    press(button, null);
  };

  /** A refusal is redrawn too - the money line, the help bar - so the shake waits for the markup to settle. */
  const refuse = (button: HTMLElement): void => {
    const screen = button.closest<HTMLElement>('.menu-overlay');
    const from: Dip = { element: button, screen, key: focusKeyOf(button), pressedAt: 0, releasedAt: 0, pointer: null };
    host.nextFrame(() => host.refuse(button.isConnected ? button : heir(from)));
  };

  // Capture, so a handler that stops the event or replaces the button is after this one.
  host.document.addEventListener('pointerdown', onDown, true);
  host.document.addEventListener('pointerup', onUp, true);
  host.document.addEventListener('pointercancel', onUp, true);
  host.document.addEventListener('click', onClick, true);
  return () => {
    host.document.removeEventListener('pointerdown', onDown, true);
    host.document.removeEventListener('pointerup', onUp, true);
    host.document.removeEventListener('pointercancel', onUp, true);
    host.document.removeEventListener('click', onClick, true);
    if (dip) {
      wear(dip.element, 'rest');
      dip = null;
    }
  };
}
