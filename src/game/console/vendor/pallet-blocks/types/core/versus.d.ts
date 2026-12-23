import { Game } from './game';
import { type Random } from './random';
/** How many rows go up under the other player for one, two, three and four at once. */
export declare const ROWS_SENT: readonly [0, 1, 2, 4];
/** The first to win this many rounds wins. */
export declare const ROUNDS_TO_WIN = 4;
/** How long BLUE takes over each piece. At the last he sets one in every picture. */
export declare const PACES: readonly [{
    readonly name: "EASY";
    readonly ms: 1700;
}, {
    readonly name: "MEDIUM";
    readonly ms: 700;
}, {
    readonly name: "HARD";
    readonly ms: 250;
}, {
    readonly name: "V.HARD";
    readonly ms: 100;
}, {
    readonly name: "INSANE";
    readonly ms: 0;
}];
export type Winner = 'you' | 'blue' | 'draw';
export interface RoundOptions {
    readonly yourHeight: number;
    readonly blueHeight: number;
    /** Which of `PACES` BLUE plays at. */
    readonly pace: number;
    readonly random?: Random;
}
/**
 * One round for two, as down the 1989 handheld's cable: both are dealt the same
 * pieces and, from the same height, the same junk. The rows one clears go up
 * under the other, their gap in the same column all round. BLUE plays himself.
 */
export declare class Round {
    readonly you: Game;
    readonly blue: Game;
    private readonly paceMs;
    /** Which column the gap is in, in every row that comes up. */
    readonly gap: number;
    private thinkingMs;
    private readonly sent;
    constructor({ yourHeight, blueHeight, pace, random }: RoundOptions);
    get isOver(): boolean;
    /** Who has won, or null while they play. Both at once is a draw, and does not count. */
    get winner(): Winner | null;
    update(dtMs: number): void;
    private send;
}
/** The rounds each has won. */
export declare class Match {
    readonly wins: {
        you: number;
        blue: number;
    };
    record(winner: Winner): void;
    /** Who has won it, or null until one of them has four rounds. */
    get winner(): 'you' | 'blue' | null;
}
