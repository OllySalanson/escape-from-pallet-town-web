/**
 * The last step of a raid that gets out. The step onto the ride was a step like
 * any other, and the raid was over in the frame it ended.
 *
 * Now the whole world goes slow under it: the step sets off at full speed, then
 * everything - the player, the hunter behind, the clock itself - runs at a
 * fraction of it until the foot comes down, and full speed comes back with the
 * flash, the ride away and the Raid Arena's crowd.
 *
 * It is the world's time that is slowed, all of it alike, so the raid is
 * charged for one step and nobody gains on anybody. A press ends it at once.
 *
 * `LAST_STEP` false is a last step like any other.
 */
export const LAST_STEP = true;

/** How long the last step takes to watch, all told. */
export const LAST_STEP_WATCHED_MS = 520;
/** How much of the step goes by at full speed first. */
const SET_OFF_MS = 45;

export class LastStep {
  private watchedMs = 0;
  private readonly stepMs: number;
  private readonly watchedForMs: number;

  constructor(stepMs: number, watchedForMs: number = LAST_STEP_WATCHED_MS) {
    this.stepMs = stepMs;
    this.watchedForMs = watchedForMs;
  }

  /** The world's own time for `deltaMs` of the player's. */
  advance(deltaMs: number): number {
    const before = this.worldMs(this.watchedMs);
    this.watchedMs += deltaMs;
    return this.worldMs(this.watchedMs) - before;
  }

  /** How fast the world is going now, 0 to 1: what an animation is slowed to. */
  get pace(): number {
    return this.watchedMs < SET_OFF_MS || this.watchedMs >= this.watchedForMs ? 1 : this.slowPace;
  }

  get over(): boolean {
    return this.watchedMs >= this.watchedForMs;
  }

  private get slowPace(): number {
    return Math.min(1, Math.max(0, this.stepMs - SET_OFF_MS) / (this.watchedForMs - SET_OFF_MS));
  }

  private worldMs(watchedMs: number): number {
    if (watchedMs <= SET_OFF_MS) {
      return watchedMs;
    }
    const slow = Math.min(watchedMs, this.watchedForMs) - SET_OFF_MS;
    return SET_OFF_MS + slow * this.slowPace + Math.max(0, watchedMs - this.watchedForMs);
  }
}
