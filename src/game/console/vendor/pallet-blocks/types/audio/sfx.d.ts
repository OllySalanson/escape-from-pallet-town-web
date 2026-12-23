import type { Speaker } from './speaker';
/**
 * Sound effects, synthesised in the browser with Web Audio: square and
 * triangle voices and a little noise, the palette of a handheld's sound chip.
 * There are no audio files. While the speaker is locked, muted or missing,
 * every call is a silent no-op.
 */
export type SoundName = 'move' | 'rotate' | 'softDrop' | 'hardDrop' | 'lock' | 'hold' | 'holdRefused' | 'clear1' | 'clear2' | 'clear3' | 'clear4' | 'comeDown' | 'smoke' | 'engine' | 'spin' | 'allClear' | 'levelUp' | 'gameOver' | 'pushedUp' | 'roundWon' | 'roundLost' | 'menuMove' | 'menuSelect' | 'pause' | 'ready' | 'go' | 'type';
/** One picture in every four of 1989's sixty a second: the beat its four rows flashed to. */
export declare const FOUR_ROWS_BEAT_S: number;
export declare class Sfx {
    private readonly speaker;
    /** The roars still sounding. */
    private roars;
    constructor(speaker: Speaker);
    /** Plays a sound now, or `delaySeconds` from now. */
    play(name: SoundName, delaySeconds?: number): void;
    /** Cuts a roar short: nobody is watching the rocket any more. */
    endRoar(): void;
    private tone;
    private noise;
}
