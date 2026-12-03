/**
 * Full screen: the whole display for the game, with the browser's own bars
 * gone (the captain, 26 Nov 2026: "keep the pixels crisp, add a proper
 * full-screen button with the bottom buttons").
 *
 * Nothing about the game changes in full screen. The page is the same page in
 * a bigger window, so `stageScaler.ts` refits the canvas in whole pixels on the
 * resize as it does for any window, and what is left over round it is the
 * frame's (`stageFrame.ts`).
 *
 * The browser's Fullscreen API, on the whole page (`documentElement`) rather
 * than the canvas, so the menus, the controls bar and the frame come with it.
 * Safari before 16.4 has it only as `webkit`-prefixed names, which are asked
 * too; an iPhone has neither, so there it is not offered at all - the bar has
 * no FULL SCREEN tile and SETTINGS no row - and a home-screen copy of the game
 * opens without the browser's bars anyway (`manifest.webmanifest`).
 *
 * The browser owns the way out: ESC leaves full screen in every browser, and
 * the tile and ALT ENTER toggle it either way.
 *
 * On a phone (the captain, 3 Dec 2026: "the web version needs like a full
 * screen tap so that it makes the URL bar go away") the first touch of a page
 * puts it full screen (`fullScreenOnFirstTouch`), and the touch pad has its
 * own FULL SCREEN button in the top corner (`phoneFullScreen`): on an iPhone,
 * which has no full screen, it shows how to put the game on the home screen
 * instead, which does the same thing.
 */

/** The parts of a document full screen needs, standard and Safari's prefixed. */
export interface FullScreenDocument {
  readonly fullscreenEnabled?: boolean;
  readonly fullscreenElement?: Element | null;
  readonly webkitFullscreenEnabled?: boolean;
  readonly webkitFullscreenElement?: Element | null;
  readonly documentElement: FullScreenElement;
  exitFullscreen?: () => Promise<void>;
  webkitExitFullscreen?: () => void;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

interface FullScreenElement {
  requestFullscreen?: (options?: FullscreenOptions) => Promise<void>;
  webkitRequestFullscreen?: () => void;
}

const CHANGE_EVENTS = ['fullscreenchange', 'webkitfullscreenchange'] as const;

/** Whether this browser lets the page go full screen: false on an iPhone, and in a frame that may not. */
export function fullScreenOffered(document: FullScreenDocument): boolean {
  const element = document.documentElement;
  if (typeof element.requestFullscreen === 'function') {
    return document.fullscreenEnabled !== false;
  }
  if (typeof element.webkitRequestFullscreen === 'function') {
    return document.webkitFullscreenEnabled !== false;
  }
  return false;
}

/** Whether the page is full screen now. */
export function isFullScreen(document: FullScreenDocument): boolean {
  return Boolean(document.fullscreenElement ?? document.webkitFullscreenElement);
}

/**
 * Goes full screen, or comes back to the window. Resolves either way: a
 * browser that refuses (no click behind the call, or a frame that may not)
 * leaves the game where it was, which is all a player would see.
 */
export async function toggleFullScreen(document: FullScreenDocument): Promise<void> {
  try {
    if (isFullScreen(document)) {
      if (typeof document.exitFullscreen === 'function') {
        await document.exitFullscreen();
      } else {
        document.webkitExitFullscreen?.();
      }
      return;
    }
    const element = document.documentElement;
    if (typeof element.requestFullscreen === 'function') {
      // The phone's own navigation bar goes too, where the browser has one.
      await element.requestFullscreen({ navigationUI: 'hide' });
    } else {
      element.webkitRequestFullscreen?.();
    }
  } catch {
    // Refused: the game stays in its window.
  }
}

/** Calls `listener` whenever the page goes into or out of full screen; returns the unsubscribe. */
export function onFullScreenChange(document: FullScreenDocument, listener: () => void): () => void {
  for (const type of CHANGE_EVENTS) {
    document.addEventListener(type, listener);
  }
  return () => {
    for (const type of CHANGE_EVENTS) {
      document.removeEventListener(type, listener);
    }
  };
}

/**
 * The key that toggles it: ALT ENTER, as on a PC game. Not F11, which the
 * browsers keep for their own full screen - some hand it to the page first and
 * some do not, so the same key would do two different things - and whose mode
 * is left only by F11 again and cannot be told apart from a big window.
 */
export const FULL_SCREEN_KEYS = 'ALT ENTER';

/** Whether a key press is the full-screen key: ALT and ENTER, nothing else held. */
export function isFullScreenKey(event: Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'repeat'>): boolean {
  return event.key === 'Enter' && event.altKey && !event.repeat && !event.ctrlKey && !event.metaKey && !event.shiftKey;
}

/**
 * ALT ENTER toggles full screen on every screen. Listened for in the capture
 * phase on the window, before any menu or scene, so ENTER held with ALT is
 * never also the game's ENTER. Where full screen is not offered it is left
 * alone.
 */
export function watchFullScreenKey(window: Window, document: FullScreenDocument): () => void {
  const onKeyDown = (event: KeyboardEvent): void => {
    if (!isFullScreenKey(event) || !fullScreenOffered(document)) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    void toggleFullScreen(document);
  };
  window.addEventListener('keydown', onKeyDown, true);
  return () => window.removeEventListener('keydown', onKeyDown, true);
}

/**
 * What the touch pad's FULL SCREEN button is: full screen off or on, a card
 * showing how to put the game on the home screen (an iPhone's Safari, the one
 * browser with neither), or nothing - a browser that has neither, and the
 * game already opened from the home screen, which has no browser bars to hide.
 */
export type PhoneFullScreen = 'off' | 'on' | 'home-screen' | 'none';

/** The parts of `window` the phone's full screen asks. */
export interface PhoneWindow {
  /** Safari's on Apple's phones and tablets has `standalone`, and no other browser's has. */
  readonly navigator?: object;
  matchMedia?(query: string): { readonly matches: boolean };
}

/** Safari's own answer: true when the game was opened from the home screen, absent in every other browser. */
function standalone(window: PhoneWindow): boolean | undefined {
  const navigator = window.navigator as { readonly standalone?: unknown } | undefined;
  return typeof navigator?.standalone === 'boolean' ? navigator.standalone : undefined;
}

/** The game opened from the home screen (`manifest.webmanifest`), with no browser round it. */
export function openedAsApp(window: PhoneWindow): boolean {
  return standalone(window) === true || window.matchMedia?.('(display-mode: fullscreen), (display-mode: standalone)').matches === true;
}

export function phoneFullScreen(document: FullScreenDocument, window: PhoneWindow): PhoneFullScreen {
  // Asked first: a page put full screen also matches `display-mode: fullscreen`.
  if (isFullScreen(document)) {
    return 'on';
  }
  if (openedAsApp(window)) {
    return 'none';
  }
  if (fullScreenOffered(document)) {
    return 'off';
  }
  // Only Safari on Apple's phones and tablets has `navigator.standalone`, and
  // a tablet has full screen, asked above.
  return standalone(window) === false ? 'home-screen' : 'none';
}

/** The part of `localStorage` the player's choice is kept in. */
export interface ChoiceStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/**
 * The player's last press of the pad's FULL SCREEN button: `window` once they
 * have chosen to come out of it, so the first touch of a page stops putting
 * them back; gone once they choose it again.
 */
export const FULL_SCREEN_CHOICE_KEY = 'escape-from-pallet-town.full-screen';

function readChoice(storage: ChoiceStorage | undefined): string | null {
  try {
    return storage?.getItem(FULL_SCREEN_CHOICE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** The pad's FULL SCREEN button: toggles, and remembers which way the player chose. */
export function choosePhoneFullScreen(document: FullScreenDocument, storage: ChoiceStorage | undefined): Promise<void> {
  try {
    storage?.setItem(FULL_SCREEN_CHOICE_KEY, isFullScreen(document) ? 'window' : 'full');
  } catch {
    // Storage refused: the choice lasts this page only.
  }
  return toggleFullScreen(document);
}

/** The part of `window` the first touch is heard on. */
export interface FirstTouchWindow {
  addEventListener(type: 'pointerup', listener: (event: PointerEvent) => void, capture: boolean): void;
  removeEventListener(type: 'pointerup', listener: (event: PointerEvent) => void, capture: boolean): void;
}

/**
 * The first touch of a page puts it full screen, as a phone game's "tap to
 * start" does: the browser's bars go before the first thing is played. Once a
 * page, so a player who comes out of it is never put back while they play, and
 * never once they have come out by the pad's own button (`choosePhoneFullScreen`).
 * Heard on the lift, never the press: a browser lets a page go full screen only
 * from the end of a touch. A touch on the FULL SCREEN button itself is left to
 * the button. Returns the teardown.
 */
export function fullScreenOnFirstTouch(
  window: FirstTouchWindow,
  document: FullScreenDocument,
  /** Whether the page is being played by touch, with the pad up (`input/touchPlay.ts`). */
  playedByTouch: () => boolean,
  storage: ChoiceStorage | undefined,
  phone: PhoneWindow,
): () => void {
  const onLift = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch') {
      return;
    }
    stop();
    const onButton = (event.target as { closest?: (selector: string) => unknown } | null)?.closest?.('[data-action="full-screen"]');
    if (onButton || !playedByTouch() || readChoice(storage) === 'window' || phoneFullScreen(document, phone) !== 'off') {
      return;
    }
    void toggleFullScreen(document);
  };
  const stop = () => window.removeEventListener('pointerup', onLift, true);
  window.addEventListener('pointerup', onLift, true);
  return stop;
}
