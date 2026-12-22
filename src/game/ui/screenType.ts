/**
 * The type scale the raid screen is drawn at.
 *
 * The map captions and the HUD chips are read side by side in the same corner
 * of the same picture, so they are one typographic system rather than two: the
 * same face, and only three sizes. Captions used to be 7px of whatever
 * monospace the browser happened to carry, which was both a size smaller than
 * anything else on screen and a different design on every machine.
 *
 * Sizes are strings because that is what Phaser's text style takes.
 */

/**
 * Sizes are in Orange Kid, whose capitals are shorter for a given point size
 * than the browser monospace these replace. They are picked to hold the letter
 * height the raid HUD was designed at - 8 pixels for the clock, 7 for a chip -
 * rather than the number that used to be typed, so the overlays are the same
 * size on screen as before and simply narrower, which is room given back to the
 * map. Measured against the fallback: 12px here matches 10px monospace, and
 * 11px matches 8px, to the pixel.
 */

/**
 * They are also sizes the face survives at as hard-edged pixels. `pixelText.ts`
 * sets every glyph as a one-bit bitmap, and below 12px Orange Kid's strokes are
 * too thin to come through that whole: at 11px a `W` read as a `V` and `whom` as
 * `vhcm`. Nothing on a canvas is set smaller than `CHIP_FONT_SIZE`.
 */

/** The raid clock: the one number that has to be readable at a glance. */
export const CLOCK_FONT_SIZE = '14px';

/** Screen furniture - the objective and hunter chips. */
export const CHIP_FONT_SIZE = '12px';

/** World annotation. The same size as a chip, because it is read the same way. */
export const CAPTION_FONT_SIZE = CHIP_FONT_SIZE;

/**
 * Dialogue, and the battle's main commands: the size a sentence is read at.
 *
 * It was 16px, which is between the sizes the face's own pixel grid lands on.
 * There a stem is a pixel and a quarter wide, so some letters in a word came
 * out one pixel thick and their neighbours two - `kit is` with a bold `i` - and
 * 17px does the same to `!` and `k`. 14px is the largest size at which every
 * letter of a specimen holds one weight. Check a new size on a specimen of
 * lowercase and punctuation before using it.
 */
export const DIALOG_FONT_SIZE = '14px';

/** The one big thing on a screen: 3 2 1, GO!, what is at stake over the pit - and, on a phone, anybody talking (`speechBox.ts`). */
export const BIG_FONT_SIZE = '25px';

/** The game's own name, a film's words and the count before a race: nothing is set bigger. */
export const TITLE_FONT_SIZE = '50px';
