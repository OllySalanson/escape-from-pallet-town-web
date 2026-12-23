import type { Rules } from '../core/rules';
/** What a rocket at the end of a game takes, by its size: 1989's three scores, at 1989's points. */
export declare const ROCKET_SCORES: readonly [100000, 150000, 200000];
export type RocketSize = 1 | 2 | 3;
/** The rocket a game that has just been lost has earned, or null. The bigger the score, the bigger the rocket. */
export declare function rocketFor(rules: Pick<Rules, 'rockets'>, score: number): RocketSize | null;
/** It stands on its pad, smokes, lights its engine and goes. These are when each begins. */
export declare const SMOKE_MS = 900;
export declare const ENGINE_MS = 2500;
export declare const LIFT_OFF_MS = 3900;
/** By now it is long out of sight. */
export declare const ROCKET_MS = 9500;
/** How high it has climbed, in pixels, `elapsedMs` into the show: slowly at first, and then faster and faster. */
export declare function climbAt(elapsedMs: number): number;
/** What begins between one moment of the show and the next, for its sounds and its tune. */
export declare function rocketCues(fromMs: number, toMs: number): ('smoke' | 'engine' | 'liftOff')[];
