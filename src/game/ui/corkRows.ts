import type { GridPosition } from '../movement/gridMovement';
import type { Minimap } from '../world/minimap';

/**
 * The arithmetic of Oak's cork board up close (`CorkBoardOverlay.ts`), kept
 * apart from the screen so it can be asked without one: where a pin falls on a
 * slip's map, and how a cork that shows whole rows only scrolls.
 */

/** Where a tile of the map falls on its picture, in the picture's own pixels, kept inside it. */
export function pinOnPicture(picture: Pick<Minimap, 'width' | 'height' | 'tilesPerPixel'>, tile: GridPosition): GridPosition {
  const on = (value: number, size: number): number => Math.max(1, Math.min(size - 2, Math.floor(value / picture.tilesPerPixel)));
  return { x: on(tile.x, picture.width), y: on(tile.y, picture.height) };
}

/** A row of the cork: where it starts and ends down the pane, and how many slips are in it. */
export interface CorkRow {
  readonly top: number;
  readonly bottom: number;
  readonly slips: number;
}

/**
 * Where a cork that shows whole rows only rests so that a row shows: where it
 * is if the row is whole already; with the row at the top, going up; and going
 * down, at the first row from which this one fits whole. `head` is the room
 * over the first row and `room` the height of the pane. Always a row's start,
 * so the row above is never cut.
 */
export function corkRestFor(rows: readonly CorkRow[], at: number, scrollTop: number, room: number, head: number): number {
  const row = rows[at];
  if (!row) {
    return scrollTop;
  }
  if (row.top - head < scrollTop) {
    return row.top - head;
  }
  if (row.bottom <= scrollTop + room) {
    return scrollTop;
  }
  const from = rows.find((each) => each.top - head + room >= row.bottom) ?? row;
  return from.top - head;
}

/**
 * What a cork resting at `scrollTop` leaves out of sight: how many slips are
 * above its top and how many do not show whole, and where the first row that
 * does not fit starts down the pane - the line its foot is drawn up to.
 */
export function corkOutOfSight(
  rows: readonly CorkRow[],
  scrollTop: number,
  room: number,
): { readonly above: number; readonly below: number; readonly fold: number | undefined } {
  const count = (some: readonly CorkRow[]): number => some.reduce((sum, row) => sum + row.slips, 0);
  const under = rows.filter((row) => row.bottom > scrollTop + room + 0.5);
  const cut = under.find((row) => row.top < scrollTop + room);
  return {
    above: count(rows.filter((row) => row.bottom <= scrollTop + 0.5)),
    below: count(under),
    fold: cut ? cut.top - scrollTop : undefined,
  };
}

/** How many slips are above and below what shows, written on the cork's foot: `3 ABOVE · 9 MORE`. */
export function outOfSightLabel(above: number, below: number): string {
  return [above > 0 ? `${above} ABOVE` : '', below > 0 ? `${below} MORE` : ''].filter(Boolean).join(' · ');
}
