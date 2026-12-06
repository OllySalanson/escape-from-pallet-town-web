/**
 * Where a console game is played.
 *
 * With a keyboard it is full-window over everything (`.console-game`). Played
 * by touch it sits on the stage instead - the game's own canvas, which the
 * touch pad stands round - and covers it whole, so the pad's keys, which press
 * at the focused element, reach the game.
 * Full-window it covered the pad: a phone sat at PALLET BLOCKS' title with no
 * way to choose PLAY and no way back to the house (the phone hunt, 6 Dec 2026).
 */

/** What a seat reads and listens to: the page, or a test's stand-in. */
export interface SeatPage {
  /** The stage's box on the page now, or nothing when there is none. */
  stage(): { readonly left: number; readonly top: number; readonly width: number; readonly height: number } | undefined;
  addEventListener(type: 'resize', listener: () => void): void;
  removeEventListener(type: 'resize', listener: () => void): void;
}

/** The game's element, as far as a seat touches it. */
export interface SeatHost {
  readonly isConnected: boolean;
  readonly classList: { toggle(name: string, on: boolean): unknown };
  readonly style: { setProperty(name: string, value: string): void };
}

export const ON_STAGE_CLASS = 'is-on-stage';

/**
 * Seats `host`: on the stage while `onStage`, and kept on it as the window
 * changes, until the host leaves the page. Returns what stops it early.
 */
export function seatConsoleGame(host: SeatHost, onStage: boolean, page: SeatPage): () => void {
  host.classList.toggle(ON_STAGE_CLASS, onStage);
  if (!onStage) {
    return () => undefined;
  }
  const fit = (): void => {
    if (!host.isConnected) {
      stop();
      return;
    }
    const box = page.stage();
    if (!box) {
      return;
    }
    host.style.setProperty('left', `${box.left}px`);
    host.style.setProperty('top', `${box.top}px`);
    host.style.setProperty('width', `${box.width}px`);
    host.style.setProperty('height', `${box.height}px`);
  };
  const stop = (): void => page.removeEventListener('resize', fit);
  page.addEventListener('resize', fit);
  fit();
  return stop;
}
