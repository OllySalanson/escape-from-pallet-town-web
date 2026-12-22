/**
 * Words just put away do not come straight back.
 *
 * OK puts a box away and OK opens one, so somebody tapping through what a person
 * says was asking them again with the very next tap: on JOY's mat she said hello
 * fourteen times in seventy seconds, and with nothing in front of them the
 * partner went on for twenty boxes (two new players, 22 Dec 2026). From the same
 * place, facing the same way, the next press is for nobody.
 *
 * It is a wait and never a lock. It ends after `AGAIN_MS`, for somebody who does
 * want to hear it again and presses once more, and for somebody still tapping it
 * ends when they stop (`STILL_TAPPING_MS`). A step or a turn ends it at once,
 * because then they are asking for something else.
 */

/** How long the same words stay put away, for somebody who presses again in a moment. */
export const AGAIN_MS = 2_500;
/** Two presses nearer together than this are one lot of tapping. */
export const STILL_TAPPING_MS = 700;

export class PressedAgain {
  /** Where they stood and faced when a press was last answered with words. */
  private spot: string | null = null;
  /** When words were last on the screen. */
  private upAtMs = -Infinity;
  /** The last press that was for nobody. */
  private spentAtMs = -Infinity;

  /** A press at `spot` was answered with words. */
  public answered(spot: string): void {
    this.spot = spot;
  }

  /** Words are on the screen, this frame. */
  public stillUp(nowMs: number): void {
    this.upAtMs = nowMs;
  }

  /** Whatever was said is not what the next press would open: another room, another raid. */
  public forget(): void {
    this.spot = null;
  }

  /** Whether a press at `spot` would only bring back what was just put away. Asked once a press. */
  public isFor(spot: string, nowMs: number): boolean {
    if (spot !== this.spot) {
      return false;
    }
    // A clock that has gone back is another page's or another scene's: nothing to wait for.
    const tapping = nowMs - this.spentAtMs < STILL_TAPPING_MS && nowMs >= this.spentAtMs;
    const justRead = nowMs - this.upAtMs < AGAIN_MS && nowMs >= this.upAtMs;
    if (!justRead && !tapping) {
      return false;
    }
    this.spentAtMs = nowMs;
    return true;
  }
}
