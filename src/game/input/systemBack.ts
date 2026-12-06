/**
 * A phone's own Back - Android's back gesture or button - is the touch pad's
 * BACK while the game is played by touch.
 *
 * It is how a phone player goes back, and the page used to let the browser
 * have it: in a menu it left the game altogether, and in a raid it brought up
 * the browser's own "Leave site?" box (the phone hunt, 6 Dec 2026; firstmate's
 * pick A). A page cannot hear that Back; it can only stand one entry of its
 * own on the browser's history, so Back steps off that entry onto the page's
 * first one, which is a `popstate` this answers by pressing BACK and standing
 * the entry again.
 *
 * Only one entry, and only while touch play is on and the game is not on its
 * title (`holds`): on the title Back leaves as it always did, and with a
 * keyboard - touch play off - Back and a reload are what they were. The
 * entry is stood on a press (a tap, or touch play starting), because Chrome
 * skips on Back an entry a page stood with nobody touching it; reaching the
 * title takes it down again (`settle`, asked every frame).
 *
 * Phaser-free, so the rule is tested on a stand-in window.
 */

/** What the entry carries, so a reload standing on it is known to hold one. */
export const BACK_ENTRY = Object.freeze({ escapeFromPalletTownBack: true });

export interface BackHistory {
  readonly state: unknown;
  pushState(data: unknown, unused: string): void;
  back(): void;
}

export interface BackWindow {
  readonly history: BackHistory;
  addEventListener(type: 'popstate', listener: () => void): void;
  removeEventListener(type: 'popstate', listener: () => void): void;
}

export interface SystemBackHost {
  /** Whether Back should be the game's: touch play on, and the title not showing. */
  holds(): boolean;
  /** Presses the touch pad's BACK. */
  pressBack(): void;
}

export interface SystemBack {
  /** Stands the entry if Back should be the game's and it is not stood yet. Call on a press. */
  stand(): void;
  /** Takes the entry down if Back should no longer be the game's. Cheap enough for every frame. */
  settle(): void;
  stop(): void;
}

export function isBackEntry(state: unknown): boolean {
  return typeof state === 'object' && state !== null && (state as Record<string, unknown>).escapeFromPalletTownBack === true;
}

export function installSystemBack(target: BackWindow, host: SystemBackHost): SystemBack {
  // A reload keeps the history it was on: standing on the entry, it holds one.
  let held = isBackEntry(target.history.state);
  // The `popstate` of taking the entry down ourselves, which is not a Back.
  let takingDown = false;

  const stand = (): void => {
    if (held || takingDown || !host.holds()) {
      return;
    }
    target.history.pushState(BACK_ENTRY, '');
    held = true;
  };
  const settle = (): void => {
    if (!held || takingDown || host.holds()) {
      return;
    }
    held = false;
    takingDown = true;
    target.history.back();
  };
  const popped = (): void => {
    if (takingDown) {
      takingDown = false;
      return;
    }
    if (!held) {
      return;
    }
    held = false;
    if (!host.holds()) {
      // Touch play went off, or the title came up, with the entry still
      // stood: this Back was meant for the browser, so it goes on there.
      target.history.back();
      return;
    }
    host.pressBack();
    stand();
  };
  target.addEventListener('popstate', popped);
  return {
    stand,
    settle,
    stop: () => target.removeEventListener('popstate', popped),
  };
}
