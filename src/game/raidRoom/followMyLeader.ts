/**
 * Something to do with your hands while you wait for a friend (Olly, 23 Dec
 * 2026: SAM sat looking at "Nobody else is in yet."): whoever is at your heel
 * hops along the starting blocks and looks round at you. Hop where they hopped
 * and you have caught them up, and they set off again, one hop further. Go
 * wrong and they come back to you and go a shorter way. Nobody says what it is:
 * the first is a single hop to the next block, and a look.
 *
 * Every hop is to the block next door, so the arrows alone can follow it.
 * Phaser-free and clockless: `tick` is told the time.
 */

/** From one hop of theirs to the next, slow enough to be learnt. */
export const LEAD_MS = 420;
/** Beside you again, before they set off. */
export const REST_MS = 900;
/** As long as they wait to be followed before they come back and show you again. */
export const WAIT_MS = 6000;
/** As far as they ever go: seven is as much as a head holds, and one more. */
export const LONGEST = 8;

/** What whoever leads does now: a hop to a block, a look at you once they have been, or coming back to your side. */
export type LeaderDoes = { readonly does: 'hop' | 'back'; readonly to: number } | { readonly does: 'look' };
/** What a hop of yours was to them: the way they went, the end of it, not the way, or nothing to do with them. */
export type Followed = 'right' | 'caught-up' | 'lost' | 'nothing';

export class FollowMyLeader {
  private readonly blocks: number;
  private readonly roll: () => number;
  private doing: 'resting' | 'leading' | 'waiting' = 'resting';
  private path: readonly number[] = [];
  private shown = 0;
  private followed = 0;
  private long = 1;
  private nextAt: number | undefined;
  private leaderAt: number;
  private youAt: number;

  /** They start at your side, on the block you are on. */
  public constructor(blocks: number, you: number, roll: () => number) {
    this.blocks = blocks;
    this.roll = roll;
    this.leaderAt = you;
    this.youAt = you;
  }

  /** The block they are on. */
  public get leader(): number {
    return this.leaderAt;
  }

  /** How many hops they go next. */
  public get length(): number {
    return this.long;
  }

  public tick(nowMs: number): LeaderDoes | null {
    this.nextAt ??= nowMs + REST_MS;
    if (nowMs < this.nextAt) {
      return null;
    }
    if (this.doing === 'waiting' || (this.doing === 'resting' && this.leaderAt !== this.youAt)) {
      // Not followed, or you have wandered off: back to your side, and from the beginning.
      return this.comesBack(nowMs);
    }
    if (this.doing === 'resting') {
      this.path = this.wayFrom(this.youAt);
      this.shown = 0;
      this.followed = 0;
      this.doing = 'leading';
    }
    if (this.shown === this.path.length) {
      this.doing = 'waiting';
      this.nextAt = nowMs + WAIT_MS;
      return { does: 'look' };
    }
    this.leaderAt = this.path[this.shown];
    this.shown += 1;
    this.nextAt = nowMs + LEAD_MS;
    return { does: 'hop', to: this.leaderAt };
  }

  /** You hop on to a block: the one you are on is a hop on the spot, and is only that. */
  public youHop(to: number, nowMs: number): Followed {
    const from = this.youAt;
    this.youAt = to;
    if (this.doing === 'resting' || from === to) {
      return 'nothing';
    }
    // Close behind them is following too; ahead of them is not.
    if (this.followed < this.shown && this.path[this.followed] === to) {
      this.followed += 1;
      if (this.followed < this.path.length) {
        this.nextAt = this.doing === 'waiting' ? nowMs + WAIT_MS : this.nextAt;
        return 'right';
      }
      this.long = Math.min(LONGEST, this.long + 1);
      this.rests(nowMs);
      return 'caught-up';
    }
    this.long = Math.max(1, this.long - 1);
    this.doing = 'resting';
    this.nextAt = nowMs + LEAD_MS;
    return 'lost';
  }

  private comesBack(nowMs: number): LeaderDoes {
    this.leaderAt = this.youAt;
    this.rests(nowMs);
    return { does: 'back', to: this.youAt };
  }

  private rests(nowMs: number): void {
    this.doing = 'resting';
    this.nextAt = nowMs + REST_MS;
  }

  private wayFrom(block: number): readonly number[] {
    const way: number[] = [];
    for (let at = block; way.length < this.long; way.push(at)) {
      const next = [at - 1, at + 1].filter((each) => each >= 0 && each < this.blocks);
      at = next[Math.min(next.length - 1, Math.floor(this.roll() * next.length))];
    }
    return way;
  }
}
