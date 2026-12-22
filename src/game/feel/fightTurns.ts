/**
 * When a fight turns. Every press of FIGHT gets the same answer - a lunge, a bar,
 * a line - so a minute of it is a minute of one button (the judge of the first ten
 * minutes, 22 Dec 2026). Three blows in a fight are not like the others, and this
 * is which: the one that puts the player `ahead`, the one that `nearly` does it,
 * and the `last`. And two the other way: the one that leaves them `behind`, and
 * the one that brings it back `level`, so it can be turned round again.
 *
 * It is told what the bars on the screen say and never what the engine knows,
 * because a turn is worked out whole before a line of it is read. It is for
 * whoever is watching the fight (`blueWatches.ts`): nothing in a fight waits for
 * it, and none of it is ever told in words. Pure.
 */
export type FightTurn = 'ahead' | 'nearly' | 'last' | 'behind' | 'level';

/** What each of a side's Pokemon has left, as a share of its health: only the ones who could fight when it began. */
export interface TeamsLeft {
  readonly yours: readonly number[];
  readonly theirs: readonly number[];
}

/** So far in front, of a whole team, is ahead: more than one scratch, and less than a good hit on a lone Pokemon. */
const CLEARLY = 0.2;
/** Their last one with this much of its bar left, or less, is nearly done. */
export const NEARLY = 0.34;

const total = (shares: readonly number[]): number => shares.reduce((sum, share) => sum + Math.max(0, share), 0);
const lead = ({ yours, theirs }: TeamsLeft): number => total(yours) / Math.max(1, yours.length) - total(theirs) / Math.max(1, theirs.length);

export class FightTurns {
  /** How it stands: what somebody who took up the fight half way through would see. */
  public stands: 'ahead' | 'level' | 'behind';
  /** Whether it was nearly done already when it was taken up: it is never said, and somebody who saw it has not forgotten. */
  public readonly wasNearly: boolean;
  private nearlySaid: boolean;
  private over = false;

  constructor(teams: TeamsLeft) {
    const by = lead(teams);
    this.stands = by >= CLEARLY ? 'ahead' : by <= -CLEARLY ? 'behind' : 'level';
    this.wasNearly = this.isNearly(teams);
    this.nearlySaid = this.wasNearly;
  }

  /** What has just happened to a bar has done this to the fight, or nothing that has not been said. */
  public now(teams: TeamsLeft): FightTurn | null {
    if (this.over) {
      return null;
    }
    if (total(teams.theirs) <= 0) {
      this.over = true;
      return 'last';
    }
    const was = this.stands;
    const by = lead(teams);
    if (by >= CLEARLY) {
      this.stands = 'ahead';
    } else if (by <= -CLEARLY) {
      this.stands = 'behind';
    } else if ((was === 'ahead' && by <= 0) || (was === 'behind' && by >= 0)) {
      this.stands = 'level';
    }
    if (!this.nearlySaid && this.isNearly(teams)) {
      this.nearlySaid = true;
      return 'nearly';
    }
    return this.stands === was ? null : this.stands;
  }

  private isNearly({ theirs }: TeamsLeft): boolean {
    const standing = theirs.filter((share) => share > 0);
    return standing.length === 1 && standing[0] <= NEARLY;
  }
}
