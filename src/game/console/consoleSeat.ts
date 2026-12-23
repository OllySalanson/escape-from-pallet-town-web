/**
 * Where a console game is played.
 *
 * With a keyboard it is full-window over everything (`.console-game`). Played
 * by touch it sits on the stage instead - the game's own canvas, which the
 * touch pad stands round - and covers it whole, so the pad's keys, which press
 * at the focused element, reach the game.
 * Full-window it covered the pad: a phone sat at PALLET BLOCKS' title with no
 * way to choose PLAY and no way back to the house (the phone hunt, 6 Dec 2026).
 *
 * A game that a finger plays on its own picture (`ConsoleGame.byFinger`) needs
 * no pad, and a phone held upright gives half its screen to one. There it has
 * the whole window, pad and all. Sideways the pad stands at the stage's ends
 * and takes nothing from it, so it stays.
 */

/** What a seat reads and listens to: the page, or a test's stand-in. */
export interface SeatPage {
  /** The stage's box on the page now, or nothing when there is none. */
  stage(): { readonly left: number; readonly top: number; readonly width: number; readonly height: number } | undefined;
  /** The window's own size. */
  size(): { readonly width: number; readonly height: number };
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

/** How a game is played as somebody sits down to it. */
export interface Sitting {
  /** By touch, not a keyboard. */
  readonly touch: boolean;
  /** A finger plays the game on its own picture (`ConsoleGame.byFinger`). */
  readonly byFinger: boolean;
  /** The phone was turned: whether the game is on the stage now, with the pad round it. */
  readonly moved?: (onStage: boolean) => void;
}

/** Whether a game sits on the stage with the touch pad round it, in a window of this size. */
export function sitsOnStage({ touch, byFinger }: Sitting, { width, height }: { readonly width: number; readonly height: number }): boolean {
  return touch && !(byFinger && height > width);
}

/**
 * Seats `host`: on the stage where `sitsOnStage` says so, and kept there as
 * the window changes, until the host leaves the page. Returns what stops it
 * early.
 */
export function seatConsoleGame(host: SeatHost, sitting: Sitting, page: SeatPage): () => void {
  let onStage = sitsOnStage(sitting, page.size());
  let { width } = page.size();
  host.classList.toggle(ON_STAGE_CLASS, onStage);
  if (!sitting.touch) {
    return () => undefined;
  }
  const fit = (): void => {
    if (!host.isConnected) {
      stop();
      return;
    }
    // Turning a phone changes how wide it is. Its keyboard coming up only
    // makes it shorter, and must not move the game a name is being typed in.
    const size = page.size();
    if (size.width !== width) {
      width = size.width;
      const now = sitsOnStage(sitting, size);
      if (now !== onStage) {
        onStage = now;
        host.classList.toggle(ON_STAGE_CLASS, onStage);
        sitting.moved?.(onStage);
      }
    }
    const box = onStage ? page.stage() : undefined;
    if (onStage && !box) {
      return;
    }
    for (const side of ['left', 'top', 'width', 'height'] as const) {
      host.style.setProperty(side, box ? `${box[side]}px` : '');
    }
  };
  const stop = (): void => page.removeEventListener('resize', fit);
  page.addEventListener('resize', fit);
  fit();
  return stop;
}
