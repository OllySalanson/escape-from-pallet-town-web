import type { Game } from '../core/game';
/** One line of the count at the end of a game that was won, as far as it has got. */
export interface TallyRow {
    readonly label: string;
    /** How many of them have been counted, and what each pays. Drops are counted in points, and have neither. */
    readonly count: number | null;
    readonly each: number | null;
    readonly points: number;
}
export interface Tally {
    /** The lines begun so far, from the top. */
    readonly rows: readonly TallyRow[];
    readonly total: number;
    /** How many times the count has moved on, for a sound to follow. */
    readonly ticks: number;
    readonly done: boolean;
}
/**
 * The count at the end of a game that was won, `elapsedMs` into it: singles,
 * then doubles, triples and fours, each at what it pays on this level, and the
 * drops last. It ends on the game's score.
 */
export declare function tallyAt(game: Pick<Game, 'rules' | 'clears' | 'dropPoints' | 'level' | 'score'>, elapsedMs: number): Tally;
