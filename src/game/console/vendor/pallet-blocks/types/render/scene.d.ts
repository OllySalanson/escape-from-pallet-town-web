import { type Game } from '../core/game';
import { type PieceKind } from '../core/pieces';
import type { Banner } from '../app/callouts';
import { type ScoreEntry } from '../app/highScores';
import { type PlayedWith, type Screen } from '../app/screens';
import { type Layout, type Rect } from './layout';
import { type Target } from './targets';
import type { PixelFont } from './pixelFont';
/** How far below the top of the field a board row is drawn, or null for a buffer row out of sight. */
export declare function rowOffset(boardY: number): number | null;
/**
 * The top board row drawn on a screen. The results window covers the top of
 * the well but not the strip above it, so there the buffer row is left out
 * rather than poke out above the window as a stub.
 */
export declare function topRowShown(screen: Screen): number;
/**
 * Whether the pieces are on show: the stack, the falling piece, HOLD and the
 * NEXT queue. They are all hidden while paused, so a pause is not a free look
 * at the board or a free moment to plan the queue.
 */
export declare function piecesShown(screen: Screen): boolean;
/** The windows of the levels and, for a game that has them, the heights: centred on the screen together. */
export declare function gridBoxes(layout: Layout, withHeights: boolean): {
    levels: Rect;
    heights: Rect | null;
};
/** Where a number stands in a grid of `columns` in a window. Neighbours share the line between them. */
export declare function gridCell(box: Rect, columns: number, at: number, cellWidth: number): Rect;
/** The smoke about a rocket's pad: how far each puff is from its middle, how big it is, and which of three shades. */
export declare function smokePuffs(elapsedMs: number): readonly {
    readonly x: number;
    readonly y: number;
    readonly radius: number;
    readonly tone: number;
}[];
/** What the results say of a game. One with an end to reach says how high it began, and how it went. */
export declare function resultStats(game: Pick<Game, 'rules' | 'won' | 'score' | 'level' | 'height' | 'linesShown'>): readonly (readonly [string, string])[];
/** How A-TYPE's and B-TYPE's full rows look `elapsedMs` into the stop: solid and back, three times over, and then gone. */
export declare function flashingRows(elapsedMs: number): 'blocks' | 'solid' | 'gone';
/** How long a callout stays up. */
export declare const CALLOUT_MS = 1800;
/**
 * How much of the well's dark is laid over a piece `progress` (0 to 1) through
 * its lock delay: none while it has time, more as the lock comes, so a player
 * sliding a piece along the stack can see how long is left.
 */
export declare function lockShade(progress: number): number;
/** How far the held piece is pushed sideways `elapsedMs` after a refused hold. */
export declare function holdShakeOffset(elapsedMs: number): number;
export interface Callout {
    readonly lines: readonly string[];
    readonly points: number;
    readonly atMs: number;
}
/** A banner, and when it went up. */
export interface ShownBanner extends Banner {
    readonly atMs: number;
}
export interface DropTrail {
    readonly columns: readonly {
        readonly x: number;
        readonly fromY: number;
        readonly toY: number;
    }[];
    readonly kind: PieceKind;
    readonly atMs: number;
}
export interface LockFlash {
    readonly cells: readonly (readonly [number, number])[];
    readonly atMs: number;
}
/** A line of a menu, and its setting if it has one. */
export interface MenuItem {
    readonly label: string;
    readonly value?: string;
}
export interface RoundWins {
    readonly you: number;
    readonly blue: number;
}
/** Everything the renderer needs to draw one frame. */
export interface SceneState {
    readonly screen: Screen;
    readonly game: Game | null;
    /** The other player, in a game for two: how high he is, and the rounds each has won. */
    readonly against: {
        readonly height: number;
        readonly wins: RoundWins;
    } | null;
    readonly nowMs: number;
    /** The clock callouts, banners, flashes and trails are timed by; it stands still while paused. */
    readonly effectsMs: number;
    readonly muted: boolean;
    /** Whether the game has keyboard focus. Without it, keys go to the host page. */
    readonly focused: boolean;
    /** The help bar names what there is to press. A pad's d-pad spells a name, and fingers have buttons drawn for them. */
    readonly playedWith: PlayedWith;
    /** Whether everything behind the pieces and the windows is white: four rows flash (`FourRowsFlash`). */
    readonly white: boolean;
    readonly playerName: string | null;
    readonly titleItems: readonly MenuItem[];
    readonly best: number;
    readonly table: readonly ScoreEntry[];
    /** The game chosen is the one for two, which keeps no scores: the title has the two of them instead. */
    readonly forTwo: boolean;
    readonly tableTitle: string;
    /** Row of `table` to pick out, or -1. */
    readonly highlight: number;
    readonly callout: Callout | null;
    readonly banner: ShownBanner | null;
    readonly trail: DropTrail | null;
    readonly flash: LockFlash | null;
    /** When hold was last pressed for a piece that had already used it, or null. */
    readonly holdRefusedAtMs: number | null;
}
export declare class SceneRenderer {
    private readonly ctx;
    private readonly font;
    /** Where everything goes. The canvas is to be this size. */
    layout: Layout;
    /** What there is to tap in the picture last drawn. */
    private targets;
    constructor(ctx: CanvasRenderingContext2D, font: PixelFont);
    /** What a tap at a place on the screen, in its own pixels, is on. */
    targetAt(x: number, y: number): Target | null;
    /** Where a thing to tap was last drawn. */
    placeOf(kind: Target['kind']): Rect | null;
    draw(state: SceneState): void;
    private backdrop;
    private titleBar;
    private helpBar;
    private playfield;
    /** HOLD's window or NEXT's. One too narrow for its name has it over the top. */
    private sideWindow;
    /**
     * Along the top, where there is no room at the sides: the lines, the score
     * and the level, and under the score the best one, or what the last rows
     * were worth.
     */
    private numbers;
    /** The rounds each has won, where the best score is in a game for one. */
    private rounds;
    /** Beside the well, a mark for each row the other player's stack is high. */
    private marks;
    /** While a new level is announced its number flashes: the speed has just gone up. */
    private levelLit;
    private stats;
    private callout;
    private well;
    /** A big moment across the middle of the well: lettering only, so the stack shows through around it. */
    private banner;
    private curtainRows;
    /** A cleared row wipes out from the middle, flashing as it goes. */
    private clearingCell;
    private dropTrail;
    /** One block, 8x8 in the well: lit top-left edge, shaded bottom-right edge, a glint in the corner. */
    private block;
    /** Where the piece will land: its outline, in its own colour. */
    private ghost;
    /** A piece centred in a slot of a side window, `down` from its first, as it looks when it spawns. */
    private previewPiece;
    private pauseMenu;
    private nameEntry;
    /** A solid arrow five pixels by three, its point at (`x`, `tipY`), facing up (`-1`) or down (`1`). */
    private spellArrow;
    /** A great score's rocket: it smokes on its pad under the stars, lights its engine and goes. */
    private rocketShow;
    /** The tower beside a rocket: two posts and the cross-pieces between them. */
    private launchTower;
    private disc;
    /** A game won: what it cleared is counted up, one kind at a time, and the drops last. */
    private tally;
    private results;
    /** PLAY AGAIN and TITLE, along the foot of a window. */
    private resultItems;
    private titleScreen;
    /** The levels, in two rows of five, and the heights in two of three, over the best scores of what is chosen. */
    private levelsScreen;
    /** A height for each of the two, and how fast BLUE is. */
    private twoPlayerScreen;
    /** A round for two is over: the winner jumps for joy and the loser hangs his head, over the rounds each has. */
    private roundOver;
    /** The two of them, where a game for one has its scores. */
    private pair;
    /** A picture made of letters, a pixel to each. */
    private picture;
    /** What there is to choose from in a window, numbers from 0 unless `label` says what. The one chosen blinks while the keys are on this grid. */
    private grid;
    /** Pieces drifting down behind the title, in the backdrop's own blues. */
    private fallingDecor;
    private menu;
    /** The menu cursor: a solid right-pointing triangle, three pixels by five, drawn rather than typed. */
    private cursor;
    /** A window: a one-pixel frame with its corner pixels left clear, over a cream fill. */
    private window;
    private heading;
    private divider;
    /** Darkens everything drawn so far, for a window that sits over the game. */
    private shade;
    private fitted;
    private text;
}
/** Scores with thin separators, as the handheld games print money. */
export declare function formatScore(score: number): string;
export declare const FOCUS_HINT = "CLICK HERE TO PLAY";
export declare const TOUCH_FOCUS_HINT = "TAP HERE TO PLAY";
/** The name entry box: room for the widest name (ten Ws, 79px) and its caret, with space either side. */
export declare const NAME_FIELD_WIDTH = 98;
/**
 * Where a name being typed and its caret go. The two are centred together, so
 * a long name keeps as much room after the caret as before its first letter.
 */
export declare function nameLine(centre: number, textWidth: number): {
    textX: number;
    caretX: number;
};
/**
 * Where a name being spelt with the d-pad goes, and the letter UP and DOWN
 * turn: its last, or the place for its first when it has none. The name is
 * centred on its own, as a name with no caret is.
 */
export declare function spellLine(centre: number, textWidth: number, lastLetterWidth: number): {
    textX: number;
    letterX: number;
    letterWidth: number;
};
/** A name cut short, with a dot to say so, when it would run into its score. */
export declare function fitName(name: string, maxWidth: number, measure: (text: string) => number): string;
/** How many rows of the table the title screen shows. */
export declare const TITLE_ROWS = 6;
/**
 * Where a title table row's rank, name and score go: the rank right-aligned
 * in a narrow column, the name after it, and the score right-aligned, with the
 * name given only the room left before the score.
 */
export declare function titleRowColumns(box: {
    readonly x: number;
    readonly width: number;
}, scoreWidth: number): {
    rankRight: number;
    nameX: number;
    nameWidth: number;
    scoreRight: number;
};
/** How many rows of the table the GAME OVER window has room for. */
export declare const RESULT_ROWS = 6;
export interface TableRow {
    readonly entry: ScoreEntry;
    /** The place in the table, from 1. */
    readonly rank: number;
    readonly mine: boolean;
}
/**
 * The rows of a table to show: the top ones, but when the player's own entry
 * (`highlight`, -1 for none) ranks below them, it takes the last row, so a
 * player who has just made the table always sees where.
 */
export declare function tableRows(table: readonly ScoreEntry[], highlight: number, count: number): TableRow[];
/**
 * The BEST box. While a game is on, its score counts as soon as it passes the
 * best. Once the results are up, the score has been saved or skipped, so the
 * box shows the top of the table the player can see, not a score Esc threw away.
 * Nor does it give a score away that is still being counted.
 */
export declare function bestShown(screen: Screen, best: number, score: number): number;
/** Minutes and seconds. */
export declare function formatTime(ms: number): string;
/**
 * What the help bar says. Without focus no key reaches the game, so it says how
 * to get it back. Played with a pad it names the pad's buttons, and with fingers
 * what they do, never a key the player does not have.
 */
export declare function helpFor(screen: Screen, nowMs: number, focused: boolean, playedWith?: PlayedWith): string;
/** The help, or as much of it at a time as fits, a part or more to a page, each page in its turn. */
export declare function hintShown(hint: string, nowMs: number, fits: (text: string) => boolean): string;
/** The button in the title bar for a player with only fingers, who has no key to pause or go back with. */
export declare function barButton(screen: Screen): string | null;
