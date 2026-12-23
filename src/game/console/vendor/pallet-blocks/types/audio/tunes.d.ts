/**
 * The tunes that play while you play. The old handheld games set pieces that
 * everybody half knows and nobody owns, and so does this one: each is worked
 * from its composer's own score and set here for a handheld's four voices (two
 * pulse waves, a bass and a noise drum).
 *
 * - A-TYPE: Tchaikovsky, Dance of the Sugar Plum Fairy (The Nutcracker, 1892).
 *   The first tune of the 1989 living-room game.
 * - B-TYPE: Tchaikovsky, Trepak (The Nutcracker, 1892). In the American home
 *   computer version of 1988, and the winning tune of the 1989 handheld.
 * - C-TYPE: Bach, the Menuet of the French Suite No. 3 (BWV 814, about 1722).
 *   The third tune of the 1989 handheld.
 * - When a rocket goes up: Bizet, the Toreador Song (Carmen, 1875). In the
 *   endings of the 1989 living-room game.
 *
 * A voice is written as notes and rests with bars between them: `f#5:2` is F
 * sharp in octave 5 for two steps, `-` is a rest, and a length of one step is
 * left off. Drums are `k` (kick), `s` (snare) and `h` (hat).
 */
export type VoiceName = 'lead' | 'harmony' | 'bass' | 'drums';
export type DrumName = 'k' | 's' | 'h';
export type WaveName = 'pulse12' | 'pulse25' | 'pulse50' | 'bass';
/** How a pitched voice sounds. */
export interface Instrument {
    readonly wave: WaveName;
    readonly volume: number;
    /** What a note dies away to, as a share of its volume, and how many seconds that takes. */
    readonly sustain: number;
    readonly decay: number;
    /** How much of its length a note sounds for: less than 1 leaves a gap before the next. */
    readonly gate: number;
}
export interface Tune {
    /** Steps in a bar. */
    readonly barSteps: number;
    readonly stepMs: number;
    /** How many times as fast it plays once the stack is high. */
    readonly dangerRate: number;
    readonly instruments: Readonly<Record<Exclude<VoiceName, 'drums'>, Instrument>>;
    readonly voices: Readonly<Record<VoiceName, string>>;
}
export declare const MUSIC_TYPES: readonly ["A-TYPE", "B-TYPE", "C-TYPE", "OFF"];
export type MusicType = (typeof MUSIC_TYPES)[number];
export declare const TUNES: Readonly<Record<Exclude<MusicType, 'OFF'>, Tune>>;
/** What plays, once through, when a game of 25 rows is won: the 1989 handheld's own choice. */
export declare const WINNING_TUNE: Tune;
/** What plays as a rocket goes up: Bizet, the Toreador Song (Carmen, 1875), as in the 1989 living-room game's endings. */
export declare const ROCKET_TUNE: Tune;
/** One note or drum, as it is played. */
export interface PlayedNote {
    readonly voice: VoiceName;
    /** A MIDI note number, or which drum. */
    readonly sound: number | DrumName;
    /** How long it is held, in steps. */
    readonly steps: number;
}
/** One written note, drum or rest (`null`), and its length in steps. */
export declare function readNote(token: string): {
    sound: number | DrumName | null;
    steps: number;
};
/** A tune laid out for playing: what starts on each step, from the first bar to the last. */
export declare function layOut(tune: Tune): readonly (readonly PlayedNote[])[];
