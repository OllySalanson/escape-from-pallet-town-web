export interface Rect {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}
export declare const CELL = 8;
export declare const BAR_HEIGHT = 16;
/** Where everything stands on a screen of one size, in the game's own pixels. */
export interface Layout {
    readonly width: number;
    readonly height: number;
    /** Whether there is a bar along the bottom to say what to press. */
    readonly helpBar: boolean;
    /** The well: a cream window with a dark field inset a pixel or two inside its frame. */
    readonly well: Rect;
    readonly field: Rect;
    readonly hold: Rect;
    readonly next: Rect;
    /** How big the squares of the pieces in HOLD and NEXT are, how far apart the pieces, and how far down the first. */
    readonly preview: {
        readonly cell: number;
        readonly step: number;
        readonly top: number;
    };
    /** The windows at the well's sides, or null where the numbers go along the top instead, `numbersY` down. */
    readonly panels: {
        readonly stats: Rect;
        readonly callout: Rect;
        readonly best: Rect;
    } | null;
    readonly numbersY: number;
    /** Beside the well, the marks for how high the other player is. */
    readonly marks: {
        readonly x: number;
        readonly foot: number;
        readonly width: number;
        readonly step: number;
    };
    /** The title's lettering, one word under the other, and the room for its menu and table. */
    readonly title: {
        readonly y: number;
        readonly step: number;
    };
    readonly menu: Rect;
    readonly table: Rect;
    /** The two grids: the lettering over them, the top of their windows, and the size of a number's cell. */
    readonly grids: {
        readonly titleY: number;
        readonly y: number;
        readonly height: number;
        readonly gap: number;
    };
    readonly levels: {
        readonly width: number;
        readonly cell: number;
    };
    /** The same beside the heights. */
    readonly both: {
        readonly levels: number;
        readonly heights: number;
        readonly cell: number;
    };
    readonly top: Rect;
    /** What is chosen for a game for two: a grid of heights for each, and the speeds. */
    readonly twoPlayer: {
        readonly titleY: number;
        readonly you: Rect;
        readonly blue: Rect;
        /** How wide a height's cell is. */
        readonly cell: number;
        readonly pace: Rect & {
            readonly columns: number;
            readonly cell: number;
        };
    };
    /** Where the name is asked for: its height depends on how it is put in. */
    readonly name: {
        readonly x: number;
        readonly width: number;
        readonly y: number;
        readonly fingersY: number;
    };
    readonly results: Rect;
    readonly tally: Rect;
    /** Who has won a round for two. */
    readonly round: Rect;
    /** The ground a rocket stands on. */
    readonly groundY: number;
}
/** The handheld's own shape: the well in the middle and a column of windows on either side. */
export declare const WIDE: Layout;
/** The middle and the top of the name over a side window. */
export declare function sideNameAt(box: Rect): {
    readonly x: number;
    readonly y: number;
};
/** The least a tall screen can be. A bar along the bottom needs more. */
export declare const TALL_LEAST: {
    readonly width: 134;
    readonly height: 218;
};
/**
 * The title's menu and table with so many lines in the menu. Side by side, the
 * menu is centred on the table; one over the other, the table makes way for it.
 */
export declare function titleBoxes(layout: Layout, lines: number): {
    readonly menu: Rect;
    readonly table: Rect;
};
/**
 * A phone held upright, laid out as the official phone game is: the lines, the
 * score and the level along the top with the best score under it, and the well
 * as wide as it can be, with HOLD at its top left and NEXT at its top right.
 */
export declare function tallLayout(width: number, height: number): Layout;
/**
 * The layout for a space of so many device pixels, and how many of them each
 * game pixel gets: whichever is drawn bigger. A tall one is cut to the space,
 * so it fills a phone from edge to edge.
 */
export declare function chooseLayout(availableWidth: number, availableHeight: number): {
    readonly layout: Layout;
    readonly scale: number;
};
