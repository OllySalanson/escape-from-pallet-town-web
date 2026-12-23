import type { Speaker } from './speaker';
/**
 * Sound effects, synthesised in the browser with Web Audio: square and
 * triangle voices and a little noise, the palette of a handheld's sound chip.
 * There are no audio files. While the speaker is locked, muted or missing,
 * every call is a silent no-op.
 */
export type SoundName = 'move' | 'rotate' | 'softDrop' | 'hardDrop' | 'lock' | 'hold' | 'holdRefused' | 'clear1' | 'clear2' | 'clear3' | 'clear4' | 'spin' | 'allClear' | 'levelUp' | 'gameOver' | 'menuMove' | 'menuSelect' | 'pause' | 'ready' | 'go' | 'type';
export declare class Sfx {
    private readonly speaker;
    constructor(speaker: Speaker);
    /** Plays a sound now, or `delaySeconds` from now. */
    play(name: SoundName, delaySeconds?: number): void;
    private tone;
    private noise;
}
