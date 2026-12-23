import type { Game, GameAction } from './game';
import { type Rotation } from './pieces';
/** How a player minds the height of the stack. */
export interface Style {
    /** Above this it is worth clearing fewer than four rows at once. */
    readonly trouble: number;
    /** Above this every row costs. */
    readonly low: number;
    /** In trouble, what each row cleared is worth, and whether the open column still matters. */
    readonly dig: number;
    readonly keepOpen: boolean;
}
/** Lets it grow for the sake of four rows at once. */
export declare const BOLD: Style;
/** Has another player's rows to fear. */
export declare const CAREFUL: Style;
interface Move {
    readonly hold: boolean;
    readonly rotation: Rotation;
    readonly x: number;
}
/**
 * The best place for this piece or the held one, with the piece after it in
 * mind: a neat stack with one column open, and four rows at once down it.
 * Until the stack has `reached` the height it is after, it only builds.
 */
export declare function bestMove(game: Game, reached?: boolean, style?: Style): Move;
/** Makes a move as a player would, hold, turns, slides and the drop, and gives back what was pressed. */
export declare function playMove(game: Game, move: Move): GameAction[];
export {};
