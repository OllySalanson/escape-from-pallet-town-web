/**
 * The name on the title, as what it is lettered with and where it stands: the
 * title draws it (`scenes/TitleScene.ts`), and the opening film takes it to
 * pieces (`film/titleShot.ts`), which only works if the two agree to the pixel.
 */

/** The name, set at four times Orange Kid's own grid so every stem is a whole four pixels. */
export const NAME_SIZE = 50;
/** "ESCAPE FROM", at twice the grid. */
export const OVERLINE_SIZE = 25;
/** The lettering's colours, top row to bottom: a gold that reads against dusk. */
export const NAME_FILL = ['#fffbe6', '#ffe58a', '#ffd04a', '#f4a933'] as const;
/** Where each of them starts down the letters, and where the last one ends. */
export const NAME_BANDS = [0, 0.22, 0.5, 0.78, 1] as const;
export const NAME_RIM = '#2c5aa0';
export const NAME_DEPTH = '#1c3768';
export const NAME_EDGE = '#0a1428';
export const OVERLINE_FILL = '#8ed4c2';
/** How far the name stands up off the town: the depth drawn under the letters. */
export const NAME_DEPTH_PX = 3;
/** Room round the two lines for the edge stamped round them. */
export const LOGO_PAD = 3;
/** Between the overline's foot and the name's head. */
export const LOGO_GAP = 6;

/** Where the logo's top left is on a stage this size. */
export function logoAt(width: number, height: number, logoWidth: number): { readonly x: number; readonly y: number } {
  return { x: Math.floor((width - logoWidth) / 2), y: Math.max(6, Math.round(height * 0.035)) };
}
