import { PLAYER_NAME_MAX_LENGTH } from '../console/playerName';
import { bakedGlyph } from '../ui/bakedGlyphs';
import { GAME_FONT } from '../ui/gameFont';

/**
 * The plate over the player's own front door (22 Dec 2026): bare wood from the
 * day the town gets its house back, and their name once they have put it up,
 * letter by letter (`feel/nameGoesUp.ts`). It hangs under THE BOLTHOLE's eaves
 * in the wood of its window boxes, and is wide enough for the longest name
 * there is.
 *
 * Phaser-free: `namePlate.ts` hangs it in the harbour.
 */

export type Ink = readonly [number, number, number];
export type Put = (x: number, y: number, ink: Ink) => void;

/** On the house's own piece, from its left and top edge: over the door, under the eaves. */
export const PLATE = { x: 2, y: 36, width: 76, height: 14 } as const;
/** The letters: the size a sign's are said in. */
const LETTERS = 12;
const FONT = `${LETTERS}px ${GAME_FONT}`;
/** Where their feet are, down the plate; and how much of its width is wood to write on. */
export const FEET = 11;
const ACROSS = PLATE.width - 6;
/** A capital's height, which is the height of the mark that says where the next one goes. */
export const CAPITAL = 8;

const OUTLINE: Ink = [72, 56, 40];
const RIM: Ink = [232, 168, 64];
const RIM_DARK: Ink = [144, 112, 64];
const WOOD: Ink = [240, 240, 200];
const WOOD_LIT: Ink = [252, 252, 232];
const GRAIN: Ink = [224, 216, 168];
const SHADE: Ink = [200, 188, 140];
const NAIL: Ink = [120, 120, 136];
export const LETTER_INK: Ink = [64, 64, 96];

/** One letter of a name, and where its left edge is on the plate. */
export interface PlateLetter {
  readonly char: string;
  readonly x: number;
  readonly width: number;
}

/** A name in the middle of the plate, letter by letter. A space is as wide as it is anywhere. */
export function plateLetters(name: string): readonly PlateLetter[] {
  const cut = [...name].slice(0, PLAYER_NAME_MAX_LENGTH).map((char) => ({
    char,
    width: bakedGlyph(FONT, char, 'fill', 0)?.advance ?? LETTERS / 3,
  }));
  const apart = cut.reduce((sum, { width }) => sum + width, 0) - 1;
  // Ten Ms close up, with nothing between them, rather than run off the wood.
  const closer = apart > ACROSS ? 1 : 0;
  let x = Math.round((PLATE.width - (apart - closer * (cut.length - 1))) / 2);
  return cut.map(({ char, width: wide }) => {
    const width = wide - closer;
    const letter = { char, x, width };
    x += width;
    return letter;
  });
}

/** The bare board: its rim lit from the top left, a grain in the wood, and a nail at each end. */
export function paintBoard(put: Put): void {
  const { width, height } = PLATE;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [across, down] = [Math.min(x, width - 1 - x), Math.min(y, height - 1 - y)];
      if (across === 0 && down === 0) {
        continue;
      }
      if (across === 0 || down === 0) {
        put(x, y, OUTLINE);
      } else if (across === 1 || down === 1) {
        put(x, y, y === height - 2 || x === width - 2 ? RIM_DARK : RIM);
      } else if (y === 2) {
        put(x, y, SHADE);
      } else {
        const grain = (y === 5 && (x * 7) % 41 > 17) || (y === 9 && (x * 5 + 9) % 37 > 15);
        put(x, y, y === 3 ? WOOD_LIT : grain ? GRAIN : WOOD);
      }
    }
  }
  for (const x of [3, width - 4]) {
    put(x, 6, NAIL);
  }
}

/** One letter with its left edge at `x`, its feet `up` pixels off where they stand. */
export function paintLetter(put: Put, char: string, x: number, up = 0, ink: Ink = LETTER_INK): void {
  const glyph = bakedGlyph(FONT, char, 'fill', 0);
  if (!glyph) {
    return;
  }
  for (let row = 0; row < glyph.height; row += 1) {
    for (let column = 0; column < glyph.width; column += 1) {
      if (glyph.mask[row * glyph.width + column]) {
        put(x + column, FEET - glyph.top + row - up, ink);
      }
    }
  }
}
