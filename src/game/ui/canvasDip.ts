import { DIP_MS } from './pressDip';
import { screensMove } from './menuMotion';
import { prefersReducedMotion } from './reducedMotion';

/**
 * The canvas half of `pressDip.ts`: a menu drawn in the game itself - the
 * title's plates, a YES/NO box, the battle's panel, the harbour's phrases -
 * goes a game pixel down as it is pressed and comes back up.
 *
 * What was pressed has usually been answered by the time a frame is drawn, and
 * its menu taken down, so a menu that goes with its answer is left standing,
 * dipped and dead to a press, for the one beat (`then` takes it away). Nothing
 * waits for that beat but the picture: the answer is already given.
 */

/** Whether a canvas menu dips on this page: as screens move, and never in a program that has no page. */
export function canvasDips(): boolean {
  return typeof window !== 'undefined' && screensMove() && !prefersReducedMotion();
}

/** Anything drawn at a height. */
interface Seated {
  y: number;
}

/**
 * Puts `things` a pixel down now and back where they were a beat later, then
 * does `then`. Moved by a pixel rather than to a place, so a panel seated
 * somewhere else in between (a phone turned mid-press) keeps its new seat.
 */
export function dipCanvas(
  clock: { delayedCall(delayMs: number, callback: () => void): unknown },
  things: readonly Seated[],
  then?: () => void,
  depth = 1,
): void {
  for (const thing of things) {
    thing.y += depth;
  }
  clock.delayedCall(DIP_MS, () => {
    for (const thing of things) {
      thing.y -= depth;
    }
    then?.();
  });
}
