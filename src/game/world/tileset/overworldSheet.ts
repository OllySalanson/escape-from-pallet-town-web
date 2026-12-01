import { tileReader } from './catalogue';

/**
 * ArMM1998's CC0 `Overworld.png` and where its tiles sit in the shared
 * numbering (`sheets.ts` lists it with the rest). Kept apart from `sheets.ts`
 * because the tile animations need it, and `sheets.ts` needs them.
 */
export const OVERWORLD = tileReader(
  { textureKey: 'overworld', imagePath: 'assets/Overworld.png', columns: 40, rows: 36 },
  1000,
);

/** The sheet's row of flags on poles. */
export const FLAG_ROW = 29;

/**
 * The column of each of the flag's four flapping frames, its pole in that
 * column and the flag flying into the next. The sheet packs them so close that
 * each flag's tail touches the next one's pole: cut a column off and it is the
 * tail of one flag beside the pole of the next (the captain's screenshot at
 * THE WRECK's signal station, 1 Dec 2026).
 */
export const FLAG_FRAMES = [3, 5, 7, 9] as const;

/**
 * The flag flies: each of its four cells steps through the four frames
 * (`world/tileAnimation.ts`), at FireRed's own pace for every tile it animates
 * (sixteen frames of its sixty a second), so it keeps time with the sea and
 * the flowers.
 */
export const FLAG_ANIMATIONS: readonly { readonly still: number; readonly frames: readonly number[]; readonly frameMs: number }[] = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
].map(([x, y]) => ({
  still: OVERWORLD.at(FLAG_FRAMES[0] + x, FLAG_ROW + y),
  frames: FLAG_FRAMES.map((column) => OVERWORLD.at(column + x, FLAG_ROW + y)),
  frameMs: 267,
}));
