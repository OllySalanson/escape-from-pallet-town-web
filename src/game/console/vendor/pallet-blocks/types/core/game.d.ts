import { type Board } from './board';
import { type PieceKind, type Rotation } from './pieces';
import type { Random } from './random';
import { type Rules } from './rules';
import { type SpinKind } from './scoring';
/** What the player can ask for. The keyboard layer maps keys onto these. */
export type GameAction = 'left' | 'right' | 'softDrop' | 'hardDrop' | 'rotateCW' | 'rotateCCW' | 'hold';
export interface ActivePiece {
    readonly kind: PieceKind;
    readonly rotation: Rotation;
    /** The top-left of the piece's box, in board cells. */
    readonly x: number;
    readonly y: number;
}
export interface LockResult {
    readonly kind: PieceKind;
    /** Where the piece locked, in board cells. */
    readonly cells: readonly (readonly [number, number])[];
    readonly lines: number;
    /** The board rows that were cleared, top to bottom, before they collapse. */
    readonly rows: readonly number[];
    readonly spin: SpinKind;
    /** 0 for the first clear in a row, 1 for the second, ...; -1 when nothing cleared. */
    readonly combo: number;
    readonly backToBack: boolean;
    readonly perfectClear: boolean;
    readonly points: number;
}
/** Things that happened during an update, for sound and effects to react to. */
export type GameEvent = {
    readonly type: 'spawn';
    readonly kind: PieceKind;
} | {
    readonly type: 'move';
} | {
    readonly type: 'rotate';
    readonly spin: SpinKind;
} | {
    readonly type: 'hold';
    readonly kind: PieceKind;
}
/** Hold was pressed, but this piece has already used it. */
 | {
    readonly type: 'holdRefused';
} | {
    readonly type: 'softDrop';
} | {
    readonly type: 'hardDrop';
    readonly distance: number;
} | ({
    readonly type: 'lock';
} & LockResult)
/** Part way through a stop, the rows above came down where the full ones were. */
 | {
    readonly type: 'comeDown';
} | {
    readonly type: 'levelUp';
    readonly level: number;
}
/** Rows the other player sent came up from below. */
 | {
    readonly type: 'pushedUp';
    readonly rows: number;
}
/** The rows a game is won by have gone. It is over. */
 | {
    readonly type: 'won';
} | {
    readonly type: 'gameOver';
};
export type GamePhase = 'falling' | 'clearing' | 'over';
export interface GameOptions {
    /** Which game this is. Default `MARATHON`. */
    readonly rules?: Rules;
    readonly startLevel?: number;
    /** How much junk to start over, for a game that has it. Default 0. */
    readonly height?: number;
    readonly random?: Random;
    /** Pieces dealt before the bag takes over. For tests and scripted scenarios. */
    readonly sequence?: readonly PieceKind[];
    /** A board to start on. For tests. */
    readonly board?: Board;
    /** How long a piece may rest on the stack before it locks. */
    readonly lockDelayMs?: number;
    /** How many moves or turns on the stack may restart the lock delay. */
    readonly maxLockResets?: number;
    /** How long cleared lines hold the game up before the stack falls, however many go. For tests. */
    readonly clearDelayMs?: number;
    /** Delayed auto-shift: how long a direction is held before it repeats. */
    readonly dasMs?: number;
    /** Auto-repeat rate: the time between repeated moves once DAS has charged. 0 is instant. */
    readonly arrMs?: number;
    /** How many times faster than gravity soft drop falls. */
    readonly softDropFactor?: number;
}
export declare const DEFAULT_LOCK_DELAY_MS = 500;
export declare const DEFAULT_MAX_LOCK_RESETS = 15;
export declare const DEFAULT_DAS_MS = 167;
export declare const DEFAULT_ARR_MS = 33;
export declare const DEFAULT_SOFT_DROP_FACTOR = 20;
export declare const PREVIEW_COUNT = 5;
/**
 * The rules of the game, with no knowledge of keys, pixels or sound.
 *
 * Drive it with `press`/`release` and `update(dtMs)`; read its state to draw
 * it; and `drainEvents()` once a frame to hear what happened.
 */
export declare class Game {
    readonly rules: Rules;
    readonly board: Board;
    readonly startLevel: number;
    readonly height: number;
    phase: GamePhase;
    piece: ActivePiece | null;
    held: PieceKind | null;
    canHold: boolean;
    /** Whether the game was won. If so it is over. */
    won: boolean;
    score: number;
    /** How much of the score came from drops. */
    dropPoints: number;
    /** How many times one, two, three and four rows have gone at once. */
    readonly clears: number[];
    lines: number;
    level: number;
    /** -1 when the last piece cleared nothing. */
    combo: number;
    /** Whether the last line clear was a difficult one, so the next can be back-to-back. */
    backToBackReady: boolean;
    piecesPlaced: number;
    elapsedMs: number;
    /** The most recent lock that cleared lines, for the HUD to name. */
    lastClear: LockResult | null;
    /** The rows being cleared while `phase` is `clearing`, until those above come down. */
    clearingRows: readonly number[];
    clearTimerMs: number;
    private readonly bag;
    private readonly sequence;
    private readonly lockDelayMs;
    private readonly maxLockResets;
    /** How long the present clear lasts in all. */
    clearDelayMs: number;
    private readonly fixedClearDelayMs;
    private readonly dasMs;
    private readonly arrMs;
    private readonly softDropFactor;
    private gravityProgress;
    private lockTimerMs;
    private lockResets;
    private lowestY;
    private lastMoveWasRotation;
    private lastKickIndex;
    private readonly heldKeys;
    private shiftDirection;
    /** Turns and a hold pressed while lines clear (or before play starts), for when a piece can take them. */
    private bufferedTurns;
    private bufferedHold;
    private dasTimerMs;
    private arrTimerMs;
    private rowsToCome;
    private gap;
    private events;
    constructor(options?: GameOptions);
    /** The next pieces to come, nearest first. */
    get preview(): readonly PieceKind[];
    get isOver(): boolean;
    /** What LINES shows: the rows gone, or for a game won by a number of them, how many are left. */
    get linesShown(): number;
    /** Whether there is a score to show or keep. A game with an end to reach has one only once it is reached. */
    get scoreCounts(): boolean;
    /** Whether the stack is high enough for the music to hurry. The falling piece does not count. */
    get inDanger(): boolean;
    /**
     * How far a piece resting on the stack is through its lock delay, from 0 just
     * after it touched down or was moved to 1 as it locks. 0 while it falls.
     */
    get lockProgress(): number;
    /** Where the current piece would land if hard dropped. */
    ghostY(): number | null;
    drainEvents(): GameEvent[];
    press(action: GameAction): void;
    /**
     * Keeps a hold or turn for `applyPressedLater`, for presses made before the
     * game can take them (during READY, say). Other actions are ignored: a hard
     * drop kept for later would drop a piece the player has not looked at.
     */
    pressLater(action: GameAction): void;
    /** Applies what `pressLater` kept to the falling piece; during a clear it waits for the next one. */
    applyPressedLater(): void;
    release(action: GameAction): void;
    /** Lets go of everything, for when the game loses focus. */
    releaseAll(): void;
    /**
     * Another player's rows, each with its gap in this column. They come up from
     * below when a piece next sets and fills no row.
     */
    sendRows(rows: number, gap: number): void;
    update(dtMs: number): void;
    private startShift;
    private updateAutoShift;
    private shift;
    private rotate;
    /** A successful move or turn on the stack buys more time, up to a limit. */
    private afterManipulation;
    /** Reaching a row lower than ever before gives the piece a fresh set of resets. */
    private trackLowest;
    private isGrounded;
    private stepDown;
    private updateGravity;
    private updateLock;
    private hardDrop;
    private addDropPoints;
    private addPoints;
    private hold;
    /** The three-corner rule, with the two front corners deciding full or mini. */
    private detectSpin;
    private lockPiece;
    /** The rows above the full ones come down. Any stop there is left is waited out. */
    private comeDown;
    private finishClear;
    /** What was pressed early acts on the piece: a hold first, then the turns. */
    private applyBufferedInput;
    private lockedEntirelyAbove;
    private isPerfectClearAfter;
    private deal;
    private spawn;
    private endGame;
}
/** A piece's cells, in board coordinates. */
export declare function pieceCells(piece: ActivePiece): [number, number][];
