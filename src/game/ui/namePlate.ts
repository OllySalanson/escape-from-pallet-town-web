/**
 * The gold name plate: a line of 12px lettering (`CHIP_FONT_SIZE`) on the dark
 * fill in a one-pixel gold frame. The hall's ways in and marks, the portal's
 * way in, the player's banner and a raid's landing streak all wear it.
 */

/** How tall a name plate is: one line of the lettering and its frame. */
export const NAME_PLATE_HEIGHT = 13;

/**
 * Where a plate's words stand in it: four in from its left, and level with its
 * top. The 12px lettering inks rows 3 to 10 of its 14-pixel line, so set a
 * pixel lower the words stood on the plate's bottom edge, MILL SQUARE's feet
 * on the gold and three rows of plate over its head (missions first-hour
 * playtest on a phone, 6 Dec 2026). Level with the top they have two rows
 * above and one below, as the vale overview's title does.
 */
export const NAME_PLATE_WORDS = { x: 4, y: 0 } as const;
