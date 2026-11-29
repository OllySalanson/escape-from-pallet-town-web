/**
 * How tall YOUR TEAM's IN THE CHEST list is: a whole number of rows of tiles,
 * with room under them for the MORE strip when the list goes on below.
 *
 * Its height was a fixed 62 game pixels, against a tile 58 tall and a strip 13
 * tall, so the strip ran through every tile of the one row it showed - the
 * level line under each name cut in half, with "23 MORE" painted over it (the
 * cynic's menu teardown, 28 Nov 2026, row 4). The list is now worked out once
 * the screen is measured, from the room the screen leaves it: as many whole
 * rows as fit, and the strip under them on a band of its own.
 */

/** A chest tile's height, in game pixels (`.px-mon-tile.team-box-tile`). */
export const CHEST_TILE_HEIGHT = 58;
/** The MORE strip's height, in game pixels (`MORE_STRIP_UNITS` in `MenuOverlay.ts`). */
export const CHEST_MORE_STRIP = 13;
/**
 * The least the team's stage keeps when the list is under it
 * (`.team-layout`'s first row): the team is what the screen is for.
 */
export const TEAM_STAGE_LEAST = 132;
/** The most rows the list takes from the stage above it; beside the team (a small window) it takes what it is given. */
export const CHEST_ROWS_UNDER_STAGE = 2;

export interface ChestListPlan {
  /** How many whole rows of tiles are in view at once. */
  readonly rows: number;
  /** Whether the list goes on below them, so the strip needs a band of its own. */
  readonly overflows: boolean;
  /** The list's height, in game pixels. */
  readonly height: number;
}

/**
 * The list's rows for the room it has (game pixels) and the rows it holds.
 * Never fewer than one row, so a list in a window with no room still shows a
 * tile whole rather than a strip over nothing.
 */
export function planChestList(room: number, needed: number, mostRows = Number.POSITIVE_INFINITY): ChestListPlan {
  const all = Math.max(1, needed);
  if (all <= mostRows && all * CHEST_TILE_HEIGHT <= room) {
    return { rows: all, overflows: false, height: all * CHEST_TILE_HEIGHT };
  }
  const rows = Math.max(1, Math.min(mostRows, all - 1, Math.floor((room - CHEST_MORE_STRIP) / CHEST_TILE_HEIGHT)));
  return { rows, overflows: true, height: rows * CHEST_TILE_HEIGHT + CHEST_MORE_STRIP };
}

/**
 * How many rows the list is planned for, and how many its shown tiles fill:
 * planned for whoever could be in the chest (`roomFor`), never fewer than are
 * shown, so the list is one height whoever is going.
 */
export function chestListRows(shown: number, roomFor: number, columns: number): { readonly needed: number; readonly filled: number } {
  const across = Math.max(1, columns);
  return { needed: Math.ceil(Math.max(shown, roomFor) / across), filled: Math.ceil(shown / across) };
}

/**
 * Measures the room YOUR TEAM's screen leaves its chest list and sizes the list
 * to whole rows (`planChestList`). Under the stage the list may take the stage
 * down to `TEAM_STAGE_LEAST` and no more than `CHEST_ROWS_UNDER_STAGE` rows;
 * beside the team, in a small window, it has its own column's height. Asked
 * on every measure, before the stage is laid out in what is left.
 *
 * The rows are planned for everybody who could be in the chest
 * (`data-room-for`: all but the one who must go), not for who is in it now,
 * so the list is one height whoever is going: it was planned from its tiles,
 * and with all six going it shrank to a line of words and the stage grew over
 * it, so a player could not see where to drag one back (the captain, 29 Nov
 * 2026). What is not filled is the chest's empty room.
 */
export function fitChestList(root: HTMLElement, unit: number): void {
  const layout = root.querySelector<HTMLElement>('.team-layout');
  const boxes = layout?.querySelector<HTMLElement>('.team-boxes');
  const pane = boxes?.querySelector<HTMLElement>('.px-mon-tiles');
  if (!layout || !boxes || !pane || unit <= 0) {
    return;
  }
  pane.style.removeProperty('height');
  pane.style.removeProperty('max-height');
  pane.removeAttribute('data-overflows');
  const tiles = [...pane.querySelectorAll<HTMLElement>('.px-mon-tile')].filter((tile) => !tile.hidden);
  const columns = getComputedStyle(pane).gridTemplateColumns.split(' ').filter(Boolean).length;
  const { needed, filled } = chestListRows(tiles.length, Number(pane.dataset.roomFor) || 0, columns);
  const beside = root.matches("[data-room='tight'], [data-short]");
  let room: number;
  if (beside) {
    room = pane.clientHeight / unit;
  } else {
    const style = getComputedStyle(boxes);
    const chrome = boxes.offsetHeight - pane.offsetHeight + Number.parseFloat(style.marginTop) + Number.parseFloat(style.marginBottom);
    room = (layout.clientHeight - chrome) / unit - TEAM_STAGE_LEAST;
  }
  const plan = planChestList(room, needed, beside ? Number.POSITIVE_INFINITY : CHEST_ROWS_UNDER_STAGE);
  pane.style.height = `${plan.height * unit}px`;
  pane.toggleAttribute('data-overflows', filled > plan.rows);
}
