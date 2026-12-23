import { type LockScoreInput } from './scoring';
/** The games on the title: today's long game, and the 1989 handheld's three: the long one, the one of 25 rows, and the one for two. */
export declare const GAME_TYPES: readonly ["MARATHON", "A-TYPE", "B-TYPE", "2 PLAYER"];
export type GameType = (typeof GAME_TYPES)[number];
/** Everything the games on the title do differently. How a piece handles is the same in all of them. */
export interface Rules {
    readonly type: GameType;
    /** The slowest level there is, and the first a game may start on. */
    readonly firstLevel: number;
    /** How long a piece takes to fall one row. */
    msPerRow(level: number): number;
    /** The level after clearing `lines`, having started on `startLevel`. */
    levelAfter(startLevel: number, lines: number): number;
    /** The line count the next level comes at, or null on the last level. */
    nextLevelAt(startLevel: number, lines: number): number | null;
    /** The stop when rows go, for one, two, three and four rows. */
    readonly clearMs: readonly number[];
    /** What full rows do in it: wipe away from the middle, or flash and go. */
    readonly clearLook: 'wipe' | 'flash';
    /** How far into the stop the rows above come down, or null when they come down as it ends. */
    readonly comeDownAtMs: number | null;
    /** Whether spins, clears in a row and an emptied well are told of, and paid. */
    readonly extras: boolean;
    /** What a piece setting is paid, all told. */
    points(input: LockScoreInput): number;
    /** What a drop is paid for each row it falls. */
    readonly softDropPoints: number;
    readonly hardDropPoints: number;
    readonly mostPoints: number;
    /** How many rows win the game, or null when it goes on until it is lost. */
    readonly goalLines: number | null;
    /** The most HEIGHT there is to choose, and how many rows of junk each one of it starts with. */
    readonly mostHeight: number;
    readonly junkRowsPerHeight: number;
    /** A stack this many rows high is in danger, and the tune hurries. */
    readonly dangerRows: number;
    /** Whether a rocket goes up for a great score when the game is lost. */
    readonly rockets: boolean;
}
/** The game as it is played today. */
export declare const MARATHON: Rules;
/** Some pictures of the 1989 handheld game's, in milliseconds. It drew 59.73 a second. */
export declare const handheldPictures: (pictures: number) => number;
/** The long game as the 1989 handheld had it: its levels, speeds, points and long proud stop. */
export declare const A_TYPE: Rules;
/**
 * The 1989 handheld's other game: 25 rows to clear, on a level that never goes
 * up, over as many rows of junk as the player asks for. Its points are the same,
 * but they are counted up only when it is won.
 */
export declare const B_TYPE: Rules;
/**
 * The 1989 handheld's game for two: 30 rows win a round, if the other player
 * has not reached the top by then. It has no score. Each picks a height to
 * start from, as in B-TYPE.
 */
export declare const TWO_PLAYER: Rules;
export declare const RULES: Readonly<Record<GameType, Rules>>;
