/** What a finger on the screen asks for. */
export type Gesture = 
/** The finger has slid one more square across. */
{
    readonly type: 'step';
    readonly by: -1 | 1;
} | {
    readonly type: 'tap';
    readonly x: number;
    readonly y: number;
}
/** Flicked down. */
 | {
    readonly type: 'drop';
}
/** Sliding down, or no longer. */
 | {
    readonly type: 'faster';
    readonly on: boolean;
}
/** Swiped up. */
 | {
    readonly type: 'hold';
};
/** A finger that has gone no further than this has not moved. */
export declare const TAP_SLOP_PX = 12;
/** A finger resting longer than this was not tapping. */
export declare const TAP_MS = 350;
/** A flick goes at least this far, up or down, and no longer than this. */
export declare const FLICK_PX = 32;
export declare const FLICK_MS = 260;
/** How far a finger slides for each square, when a square on the screen is `squarePx` wide. */
export declare function slideFor(squarePx: number): number;
/**
 * Reads one finger the way the official games on phones do: slide it across and
 * the piece goes with it, a square at a time; tap to turn; flick down to drop;
 * slide down to bring the piece down faster; swipe up to hold.
 *
 * Places are in the page's own pixels and times in milliseconds. A flick or a
 * swipe up may follow a slide without the finger being lifted.
 */
export declare class Swipes {
    private readonly emit;
    /** How far the finger slides for each square the piece moves. */
    stepPx: number;
    private down;
    private moved;
    private held;
    private faster;
    /** Where the next square across is counted from. */
    private fromX;
    /** Where, and when, the finger last began to go up or down. */
    private fromY;
    private turnedAt;
    private lastY;
    private heading;
    constructor(stepPx: number, emit: (gesture: Gesture) => void);
    start(x: number, y: number, at: number): void;
    move(x: number, y: number, at: number): void;
    end(x: number, y: number, at: number): void;
    /** The finger is gone, and means nothing by it. */
    cancel(): void;
    private acrossTo;
    private upOrDownTo;
    private startUpOrDown;
    /** Whether the finger is going quickly and mostly up or down. */
    private isFlick;
    private isUpright;
    private setFaster;
}
