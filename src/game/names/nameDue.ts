/**
 * Whether a player with no name yet may be asked for one without their asking.
 *
 * Once. LATER used to put it off for one raid, then for three missions, and
 * somebody who only wanted to play was shown a form eight times in ten minutes,
 * over the crowd's cheer and their partner's heart (the judge of the first ten
 * minutes, 22 Dec 2026). Now it is asked as they are given their own house, on
 * the bare plate over its door (`feel/nameGoesUp.ts`), and LATER leaves the
 * plate bare: pressing it is how they are asked again. The board for raiding
 * with a friend still asks whoever walks up to it, because there too the player
 * did the asking.
 *
 * Phaser-free.
 */
import type { RaidProgress } from '../save/SaveManager';

/** Whether this save has never been asked: `nameLaterAt` is written down at the first LATER. */
export const nameMayBeAsked = (progress: Pick<RaidProgress, 'nameLaterAt'>): boolean => progress.nameLaterAt === undefined;
