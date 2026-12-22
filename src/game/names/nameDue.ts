/**
 * When a player with no name yet may be asked for one.
 *
 * LATER used to put it off for one raid, so somebody who only wanted to play
 * was shown the form eight times in ten minutes, over the crowd's cheer and
 * their partner's heart (the judge of the first ten minutes, 22 Dec 2026).
 * LATER means later: it is good for three missions, wherever it was said. The
 * sign by their own house and the board for raiding with a friend still ask
 * whoever walks up to them, because there the player did the asking.
 *
 * Phaser-free.
 */
import { missionsDone } from '../base/wantedPosters';
import type { RaidProgress } from '../save/SaveManager';

/** How many more missions come home before LATER has run out. */
export const LATER_LASTS_MISSIONS = 3;

/** Whether this save may be asked: it never has been, or its LATER has run out. */
export const nameMayBeAsked = (progress: Pick<RaidProgress, 'errands' | 'nameLaterAt'>): boolean =>
  progress.nameLaterAt === undefined || missionsDone(progress) >= progress.nameLaterAt + LATER_LASTS_MISSIONS;
