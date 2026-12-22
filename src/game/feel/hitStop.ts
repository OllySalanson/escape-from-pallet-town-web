import type { BattleEvent } from '../pokemon/battle/battleEngine';

/**
 * Hit-stop: on a big blow the whole picture stands still for a blink at the
 * moment it lands - the attacker at full stretch, the target solid white - and
 * only then does the screen shake, the target jolt back and the bar drain.
 * Every blow used to land alike: a critical and a scratch had the same tick of
 * a shake, and what made one big was a line of text a press later.
 *
 * It is the stillness that says how hard it was, so an ordinary blow never has
 * it. A press during it ends it at once and counts as the press it was, and a
 * fight costs the raid's clock nothing, so it can hold nobody up.
 *
 * Pure: `HitStop` counts the time it is handed, and `BattleScene` holds its own
 * clocks while it says to. `HIT_STOP` false is every blow as it was.
 */
export const HIT_STOP = true;

/** How long the picture stands still. */
export const HIT_STOP_MS = 110;

/** The shake after it, against an ordinary blow's. */
export const BIG_HIT_SHAKE = { ms: 170, strength: 0.008 } as const;

/** How far a big blow knocks its target back from the attacker, in game pixels, and how long it takes to come home. */
export const BIG_HIT_KNOCK_PX = 10;
export const BIG_HIT_KNOCK_MS = 190;

/** A blow that takes this much of the target's whole bar is big whatever else it is. */
const BIG_SHARE = 0.4;

export interface Blow {
  readonly target: 'player' | 'enemy';
  readonly targetSlot: number;
  readonly damage: number;
  readonly targetMaxHp: number;
}

/**
 * Whether a blow is a big one, from itself and the lines still to be read after
 * it: a critical, a super effective one, one that knocks its target out, or one
 * that takes two fifths of the bar. The lines end at the next blow's own.
 */
export function isBigHit(blow: Blow, after: readonly (BattleEvent | undefined)[]): boolean {
  if (blow.damage <= 0) {
    return false;
  }
  if (blow.damage >= blow.targetMaxHp * BIG_SHARE) {
    return true;
  }
  for (const event of after) {
    if (event?.type === 'used-move' || event?.type === 'spread-damage') {
      return false;
    }
    if (event?.type === 'critical-hit' || (event?.type === 'effectiveness' && event.multiplier > 1)) {
      return true;
    }
    if (event?.type === 'fainted' && event.user === blow.target && (event.slot ?? 0) === blow.targetSlot) {
      return true;
    }
  }
  return false;
}

/** The picture held still, and what happens as it lets go. */
export class HitStop {
  private leftMs = 0;
  private after: (() => void) | null = null;

  public get holding(): boolean {
    return this.after !== null;
  }

  public hold(ms: number, after: () => void): void {
    this.release();
    this.leftMs = ms;
    this.after = after;
  }

  /** Time passing. True while the picture is still held at the end of it. */
  public advance(deltaMs: number): boolean {
    if (!this.after) {
      return false;
    }
    this.leftMs -= deltaMs;
    if (this.leftMs <= 0) {
      this.release();
    }
    return this.holding;
  }

  /** Lets go now, and does what was waiting: a press, or the time being up. */
  public release(): void {
    const after = this.after;
    this.after = null;
    this.leftMs = 0;
    after?.();
  }

  /** Lets go and does nothing: the fight it was in is over. */
  public forget(): void {
    this.after = null;
    this.leftMs = 0;
  }
}
