import type { HunterRivalId } from '../world/hunters';
import { agathaEntrance } from './agathaShadow';
import { blueEntrance } from './blueScan';
import { brunoEntrance } from './brunoCracks';
import type { CameraMoment } from './cameraMoments';
import type { Entrance, EntranceKit } from './entrance';
import { lanceEntrance } from './lanceWings';
import { loreleiEntrance } from './loreleiIce';

/**
 * Who hunts you: the first time ever that a hunter sees you, the look through their
 * eyes (`hunterEyes.ts`) is theirs and nobody else's. Something of theirs comes along
 * the ground from them to you, and as it gets there the picture jumps and their name
 * is up, big, with their face, for a beat. A hunter with no way in of their own here has
 * the look everybody had.
 *
 * It is played once for each of them and is as long as the look always was. After
 * that they never stop you for it again: what is left is the smallest part of it, over
 * the raid as you play, and mostly before you have seen them (`world/hunterSigns.ts`).
 *
 * New players asked who LORELEI was in three rounds running (22 Dec 2026), and the
 * game never said: the back of a head, and then a fight.
 */

/** The hunters with a way in of their own, each counted under their own name in what a save has seen (`cameraMoments.ts`). */
export type OwnEntrance = Extract<HunterRivalId, CameraMoment>;
export const HUNTER_ENTRANCES: Readonly<Record<OwnEntrance, (kit: EntranceKit) => Entrance>> = { lorelei: loreleiEntrance, bruno: brunoEntrance, agatha: agathaEntrance, blue: blueEntrance, lance: lanceEntrance };
