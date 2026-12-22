import { RELEASE_ARMING_MS } from '../ui/spatialFocus';

/**
 * A quick run of taps is one thing being done: somebody tapping their way
 * through what is being said.
 *
 * They cannot know which box is the last, so the run goes on a tap past the
 * end, and that tap came down on open ground: Jess tapped twice to be rid of a
 * box and walked off across the harbour (the new-phone testers, 22 Dec 2026).
 * On the person who had just spoken it was worse, and asked them to say it all
 * again. So a tap that comes at once after one the words took, on the same
 * spot, is more of the same run and asks for nothing - and so is the one after
 * it. A tap anywhere else, or a moment later, is a walk as it always was:
 * somebody who has seen the box go and picked a place to be.
 *
 * It is `SpentPresses` for a finger, which has no key to be still holding.
 */
export const TAP_RUN_MS = RELEASE_ARMING_MS;

/** How far apart two taps of one run land, in the game's own pixels: two tiles, a thumb that never meant to move. */
export const TAP_RUN_REACH = 32;

/** A tap, where the screen has it and when. */
export interface Tap {
  readonly x: number;
  readonly y: number;
  readonly atMs: number;
}

export class TapRun {
  private last: Tap | null = null;

  /** This tap was the words': it moved a box on, finished a line or answered a question. */
  public spend(tap: Tap): void {
    this.last = tap;
  }

  /** Whether this tap is only the rest of a run the words had, and so asks for nothing. */
  public goesOn(tap: Tap): boolean {
    const { last } = this;
    if (
      last === null ||
      tap.atMs - last.atMs >= TAP_RUN_MS ||
      Math.abs(tap.x - last.x) > TAP_RUN_REACH ||
      Math.abs(tap.y - last.y) > TAP_RUN_REACH
    ) {
      this.last = null;
      return false;
    }
    this.last = tap;
    return true;
  }
}
