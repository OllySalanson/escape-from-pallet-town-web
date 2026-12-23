import type { RocketSize } from '../app/rocket';
/** What each letter of a rocket's picture is painted. A dot is left clear. */
export declare const ROCKET_COLOURS: Readonly<Record<string, string>>;
/** The three rockets, a letter to a pixel, nose first. */
export declare const ROCKETS: Readonly<Record<RocketSize, readonly string[]>>;
