/**
 * The pictures of four rows going that are white all over behind the pieces,
 * counted from the one the rows went on. The 1989 living-room game turned one
 * picture in every four white, five times in a third of a second. These are its
 * first and third and no more: three flashes in a second can set off a seizure.
 */
export declare const WHITE_PICTURES: readonly number[];
/** Says which drawn pictures are white while four rows go. */
export declare class FourRowsFlash {
    /** How many of this clear's flashes have been drawn. */
    private drawn;
    /**
     * Whether the picture about to be drawn is white, `elapsedMs` into `rows`
     * rows going (0 rows while none are). A flash whose moment fell between two
     * pictures is drawn on the later one, so a slow machine misses none.
     */
    isWhite(rows: number, elapsedMs: number): boolean;
}
