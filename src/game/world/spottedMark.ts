/** FireRed's "!" over the head of whoever has seen you, a box at a time: drawn over the map (`WorldScene`) and through the eyes of whoever it is (`moments/hunterEyes.ts`). */
const INK = 0x171717;
const CREAM = 0xfdf6e3;
const MARK = 0xdc2626;

export const SPOTTED_WIDE = 11;
export const SPOTTED_TALL = 15;

const box = (colour: number, x: number, y: number, width: number, height: number) => ({ colour, x, y, width, height });

export const SPOTTED_BOXES: readonly ReturnType<typeof box>[] = [
  box(INK, 0, 0, 11, 13),
  box(CREAM, 1, 1, 9, 11),
  box(INK, 4, 13, 3, 1),
  box(CREAM, 5, 13, 1, 1),
  box(INK, 5, 14, 1, 1),
  box(MARK, 4, 2, 3, 5),
  box(MARK, 4, 8, 3, 2),
];
