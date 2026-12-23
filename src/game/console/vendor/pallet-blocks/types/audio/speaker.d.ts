/**
 * The game's one loudspeaker, which the sound effects and the music share, so
 * one sound setting covers both.
 *
 * Browsers only let a page make sound after the player has done something, so
 * the audio context is created on the first key press (`unlock`). Until then,
 * and whenever Web Audio is missing, there is nothing to play through.
 */
export declare class Speaker {
    private isMuted;
    private context;
    private master;
    private noiseBuffer;
    constructor(muted?: boolean);
    get muted(): boolean;
    /** Muting also cuts what is still sounding or due, such as the end of a jingle. */
    set muted(muted: boolean);
    /** The audio clock's own context, running, or null. It runs on while muted. */
    get running(): AudioContext | null;
    /** What to connect a voice to, or null when nothing should be heard. */
    get output(): GainNode | null;
    /** Creates (or resumes) the audio context. Call from a user gesture. */
    unlock(): void;
    /** Two seconds of white noise, for thuds, drums and a rocket's engine. */
    noise(ctx: AudioContext): AudioBuffer;
    close(): void;
    /** Every sound goes through the master volume, so dropping it silences them all. */
    private createMaster;
}
