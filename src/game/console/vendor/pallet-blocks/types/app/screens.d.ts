import { type MusicType } from '../audio/tunes';
import { type GameType } from '../core/rules';
import { type Winner } from '../core/versus';
import type { MenuKey } from './keys';
import type { RocketSize } from './rocket';
/** The games whose level is chosen on a grid of its own, after PLAY. */
export type GridGame = Exclude<GameType, 'MARATHON' | '2 PLAYER'>;
/** What there is to choose for a game for two, in order: a height for each, and how fast BLUE is. */
export declare const TWO_PLAYER_CHOICES: readonly ["you", "blue", "pace"];
export type TwoPlayerChoice = (typeof TWO_PLAYER_CHOICES)[number];
/** Where the game is: which screen is up, and that screen's own state. */
export type Screen = {
    readonly kind: 'title';
    readonly cursor: number;
}
/** A-TYPE's and B-TYPE's levels to choose from, B-TYPE's heights, and the three best scores of what is chosen. */
 | {
    readonly kind: 'levels';
    readonly type: GridGame;
    readonly level: number;
    /** Which height is chosen, or null for a game that has none. */
    readonly height: number | null;
    /** Which of the two grids the keys are moving on. */
    readonly on: 'level' | 'height';
}
/** The game for two: what is chosen for each of `TWO_PLAYER_CHOICES`, and which the keys are on. */
 | {
    readonly kind: 'twoPlayer';
    readonly chosen: Chosen;
    readonly on: TwoPlayerChoice;
} | {
    readonly kind: 'ready';
    readonly elapsedMs: number;
} | {
    readonly kind: 'playing';
} | {
    readonly kind: 'paused';
    readonly cursor: number;
    /** How far into READY and GO! the pause came, or null if play had begun. */
    readonly readyElapsedMs: number | null;
} | {
    readonly kind: 'toppingOut';
    readonly elapsedMs: number;
}
/** A rocket goes up for a great score, before the name is asked for. */
 | {
    readonly kind: 'rocket';
    readonly size: RocketSize;
    readonly elapsedMs: number;
}
/** A game won: its rows are counted up, one kind at a time. */
 | {
    readonly kind: 'tally';
    readonly elapsedMs: number;
} | {
    readonly kind: 'nameEntry';
    readonly name: string;
    /** The game was ended by RESTART, so a new one starts once this is done with. */
    readonly again?: boolean;
} | {
    readonly kind: 'results';
    readonly cursor: number;
    readonly rank: number;
}
/** A round for two is over. After the last there is a menu, with its cursor. */
 | {
    readonly kind: 'round';
    readonly winner: Winner;
    readonly wins: {
        readonly you: number;
        readonly blue: number;
    };
    readonly cursor: number | null;
    readonly elapsedMs: number;
};
export type Chosen = Readonly<Record<TwoPlayerChoice, number>>;
/** What the game is being played with: a keyboard, a host's touch pad, or fingers on the screen itself. */
export type PlayedWith = 'keys' | 'pad' | 'fingers';
/** How long READY and then GO! are up before a game starts. */
export declare const READY_MS = 700;
export declare const GO_MS = 500;
/** The grey curtain rises one row this often, then holds before the results. */
export declare const CURTAIN_ROW_MS = 40;
export declare const CURTAIN_HOLD_MS = 600;
export type TitleItem = 'play' | 'game' | 'level' | 'music' | 'sound' | 'exit';
export declare const PAUSE_ITEMS: readonly ["RESUME", "RESTART", "QUIT"];
export declare const RESULT_ITEMS: readonly ["PLAY AGAIN", "TITLE"];
export declare const MAX_START_LEVEL = 15;
/** The levels stand in two rows of five, 0 to 9, and the heights in two of three, 0 to 5. */
export declare const GRID_COLUMNS = 5;
export declare const GRID_LEVELS = 10;
export declare const HEIGHT_COLUMNS = 3;
export declare const GRID_HEIGHTS = 6;
/** What the title offers. A-TYPE's and B-TYPE's levels are chosen after PLAY, on a screen of their own. */
export declare function titleItemsFor(type: GameType, canExit: boolean): TitleItem[];
/** The game the title opens on: the one this browser last picked, else the first. */
export declare function initialGameType(saved: string | null): GameType;
/** Steps the choice of game, stopping at both ends of the list as the level does. */
export declare function stepGameType(type: GameType, by: number): GameType;
/** The next game in the list, and the first again after the last: what confirming on GAME does. */
export declare function nextGameType(type: GameType): GameType;
/** Moves about a grid of numbers from 0: along them, from one row into the next, and between the rows. */
export declare function moveOnGrid(at: number, key: MenuKey, columns?: number, count?: number): number;
/** Moves about the grid the keys are on: one of the two of heights, or the speeds, `paceColumns` across. */
export declare function moveTwoPlayer(chosen: Chosen, on: TwoPlayerChoice, key: MenuKey, paceColumns: number): Chosen;
/** Where a grid opens: on the number this browser last picked, else 0. */
export declare function initialOnGrid(saved: string | null, count?: number): number;
/** The pause menu over a live screen, remembering a countdown it interrupted. */
export declare function pauseOver(screen: Screen): Screen;
/**
 * Where RESUME goes: back into the countdown where the pause cut it short, or,
 * from play, through READY and GO! again. The pause hid the board, so the
 * player gets a moment to read the stack before the piece moves.
 */
export declare function resumeFrom(paused: Extract<Screen, {
    kind: 'paused';
}>): Screen;
/**
 * Whether QUIT and RESTART end the game as losing does, with its score kept
 * and reported. One left before anything was scored has nothing to keep.
 */
export declare function hasScoreToKeep(score: number): boolean;
/**
 * The clock that callouts, banners and drop effects keep time by: it stands
 * still while the game is paused, so a callout raised just before a pause is
 * still up, with its time left, when play resumes.
 */
export declare function stepEffectsClock(effectsMs: number, screen: Screen, dtMs: number): number;
/** Moves a menu cursor, wrapping at both ends. */
export declare function moveCursor(cursor: number, by: number, count: number): number;
/** Steps the start level, clamped to what is offered. */
export declare function stepLevel(level: number, by: number): number;
/**
 * The level the LEVEL option shows when the game opens: the host's choice if it
 * made one, else the one this browser last picked, else 1. A saved value that
 * is not a whole level in range is ignored or clamped.
 */
export declare function initialStartLevel(option: number | undefined, saved: string | null): number;
/** The tune a game opens with: the one this browser last picked, else the first. */
export declare function initialMusicType(saved: string | null): MusicType;
/** Steps the choice of tune, stopping at both ends of the list as the level does. */
export declare function stepMusicType(type: MusicType, by: number): MusicType;
/** The next tune in the list, and the first again after OFF: what confirming on MUSIC does. */
export declare function nextMusicType(type: MusicType): MusicType;
