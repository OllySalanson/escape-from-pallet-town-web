/**
 * Whether the game is being played by touch, and so whether the touch pad
 * (`ui/touchPad.ts`) is on screen and the window is laid out round it
 * (`display/touchLayout.ts`).
 *
 * There is no way to ask a browser whether a keyboard is attached. What a page
 * can see is a primary pointer that is a finger (`(pointer: coarse)`), which
 * is where touch play starts, and what the player actually does: a finger on
 * the screen turns it on, and a key pressed on a real keyboard turns it off -
 * a tablet with a keyboard docked gets the whole window back the moment it is
 * typed on, and the pad back the moment it is touched. Nothing is stored, so a
 * wrong guess costs one press.
 *
 * A key the pad itself pressed is not a keyboard (`syntheticKeys.ts` events
 * are never trusted), and nor is a key typed into a field - a phone's own
 * on-screen keyboard sends real key events, and naming a Pokemon must not take
 * the pad away - nor the `Unidentified`/`Process` keys an on-screen keyboard
 * sends while composing a word, nor a button on the phone's own side: a browser
 * that sends the volume's as a key would have every hint on the screen name
 * ARROWS and ESC to a thumb.
 */

/** The keys on a phone's own side, or a headset's: none is a keyboard. */
const DEVICE_KEY = /^(?:Audio|Media|Browser|Brightness|Launch|Power|WakeUp|GoBack|GoHome|HeadsetHook|Camera)/;

let playing = false;
const listeners = new Set<(playing: boolean) => void>();

export function touchPlay(): boolean {
  return playing;
}

export function setTouchPlay(on: boolean): void {
  if (on === playing) {
    return;
  }
  playing = on;
  for (const listener of [...listeners]) {
    listener(on);
  }
}

/** Called with the new answer whenever touch play starts or stops. Returns the unsubscribe. */
export function onTouchPlayChange(listener: (playing: boolean) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The pointer the browser calls primary is a finger. */
export function primaryPointerIsCoarse(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;
}

/**
 * Whether the touch pad is drawn: while the game is played by touch, and on a
 * device whose primary pointer is a finger whatever was pressed last. A keyboard
 * press turns touch play off, which is right for the words - a hint names the
 * key just used - but it used to take the pad away too, so the next tap where
 * OK had been landed on nothing and only brought the pad back: the first OK
 * after a keyboard press was swallowed (the navigation audit, 25 Nov 2026).
 */
export function padWanted(coarsePointer = primaryPointerIsCoarse()): boolean {
  return playing || coarsePointer;
}

/** The key events that are a keyboard being used, rather than the pad, a phone's own keyboard or a field. */
export function isPhysicalKeyPress(event: Pick<KeyboardEvent, 'key' | 'isTrusted' | 'target'>): boolean {
  if (event.isTrusted === false) {
    return false;
  }
  if (event.key === 'Unidentified' || event.key === 'Process' || event.key === 'Dead' || DEVICE_KEY.test(event.key)) {
    return false;
  }
  return !isTextField(event.target);
}

/** Whether `target` is somewhere words are typed: a field, a box or editable text. */
function isTextField(target: unknown): boolean {
  if (!target || typeof target !== 'object') {
    return false;
  }
  const field = target as { tagName?: unknown; isContentEditable?: unknown };
  if (field.isContentEditable === true) {
    return true;
  }
  const tag = typeof field.tagName === 'string' ? field.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
}

/**
 * Whether the browser's own menu may answer a long press or a right-click.
 * Played by touch, a long press on a menu's picture - the partner on YOUR
 * TEAM, a thing in THE CHEST - is a press, as it is on the pad
 * (`ui/touchPad.ts`), never Android's menu for an image (Download image, Share
 * image) over the game (the phone hunt, 7 Dec 2026). A mouse's right-click
 * keeps its menu, and a field keeps the long press that pastes into it. An
 * event that does not say what pressed it is a finger's while touch play is on.
 *
 * iOS raises no event for a long press: its callout is turned off by the
 * stylesheet, on `body.touch-play` (`-webkit-touch-callout`).
 */
export function browserMenuWanted(
  event: { readonly pointerType?: string; readonly target: unknown },
  playing = touchPlay(),
): boolean {
  if (isTextField(event.target) || event.pointerType === 'mouse') {
    return true;
  }
  if (event.pointerType === 'touch' || event.pointerType === 'pen') {
    return false;
  }
  return !playing;
}

/** The part of `window` the long-press guard needs, so a test can supply its own. */
export interface BrowserMenuHost {
  addEventListener(type: 'contextmenu', listener: (event: Event) => void, capture: boolean): void;
  removeEventListener(type: 'contextmenu', listener: (event: Event) => void, capture: boolean): void;
}

/**
 * Keeps the browser's menu off a long press anywhere on the page
 * (`browserMenuWanted`). Listens in the capture phase and only cancels the
 * menu, so every screen's own answer to a right-click still runs. Returns the
 * teardown.
 */
export function withholdBrowserMenu(host: BrowserMenuHost): () => void {
  const onMenu = (event: Event) => {
    if (!browserMenuWanted(event)) {
      event.preventDefault();
    }
  };
  host.addEventListener('contextmenu', onMenu, true);
  return () => host.removeEventListener('contextmenu', onMenu, true);
}

/** The part of `window` this needs, so a test can supply its own. */
export interface TouchPlayHost {
  addEventListener(type: 'pointerdown' | 'keydown', listener: (event: Event) => void, capture: boolean): void;
  removeEventListener(type: 'pointerdown' | 'keydown', listener: (event: Event) => void, capture: boolean): void;
}

/**
 * Starts touch play now if the pointer is a finger, then follows the player:
 * on at a touch, off at a keyboard. Listens in the capture phase and changes
 * nothing about either event. Returns the teardown.
 */
export function watchTouchPlay(host: TouchPlayHost, coarsePointer = primaryPointerIsCoarse()): () => void {
  setTouchPlay(coarsePointer);
  const onPointer = (event: Event) => {
    if ((event as PointerEvent).pointerType === 'touch') {
      setTouchPlay(true);
    }
  };
  const onKey = (event: Event) => {
    if (isPhysicalKeyPress(event as KeyboardEvent)) {
      setTouchPlay(false);
    }
  };
  host.addEventListener('pointerdown', onPointer, true);
  host.addEventListener('keydown', onKey, true);
  return () => {
    host.removeEventListener('pointerdown', onPointer, true);
    host.removeEventListener('keydown', onKey, true);
  };
}

/** For tests: back to a page that has seen nothing. */
export function resetTouchPlay(): void {
  playing = false;
  listeners.clear();
}
