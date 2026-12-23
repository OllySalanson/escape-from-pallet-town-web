import { type Tune } from './tunes';
import type { Speaker } from './speaker';
/** The most a host may turn the tunes up: three times the level they are written at, short of clipping. */
export declare const LOUDEST = 3;
/** Notes are handed to the audio clock this far ahead, so a slow frame never leaves a hole in the tune. */
export declare const LOOKAHEAD_S = 0.25;
/**
 * Plays a tune round and round through the speaker. `update` is called every
 * frame and books the next quarter of a second of notes with the audio clock,
 * so the beat is the clock's and not the frame rate's.
 *
 * Muted, the tune goes on unheard, as it does with a handheld's volume turned
 * down, and comes back in where it has got to.
 */
export declare class Music {
    private readonly speaker;
    private readonly volume;
    private readonly waves;
    private tune;
    private steps;
    /** Played once through and not round again. */
    private once;
    private paused;
    private inDanger;
    /** The next step to book, and when it sounds; null until the clock is known. */
    private step;
    private stepAt;
    /** This tune's own volume, dropped to cut every note already booked. */
    private bus;
    /** `volume` is the host's music setting: 0 is no music, 1 the level the tunes are written at. */
    constructor(speaker: Speaker, volume?: number);
    /** The tune that is on, whether or not it is paused. */
    get playing(): Tune | null;
    /** Plays a tune from its beginning, at its own speed: round and round, or `once` through. */
    play(tune: Tune, once?: boolean): void;
    stop(): void;
    /** Holds the tune where it is. */
    pause(): void;
    resume(): void;
    /**
     * The stack is high, or no longer is: the tune starts again from its
     * beginning, faster or back at its own speed.
     */
    setDanger(danger: boolean): void;
    update(): void;
    private stepSeconds;
    private cut;
    /** Muting drops the speaker's output, and the tune's bus with it. */
    private output;
    private book;
    private tone;
    private drum;
    private wave;
}
