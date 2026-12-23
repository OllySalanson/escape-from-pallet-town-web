import { Board } from './board';
import type { Random } from './random';
/**
 * A board with `rows` rows of junk at the bottom of it: every cell is as likely
 * to be a block as not, and one in each row is always left empty, so that no
 * row starts out full.
 */
export declare function junkBoard(rows: number, random: Random): Board;
