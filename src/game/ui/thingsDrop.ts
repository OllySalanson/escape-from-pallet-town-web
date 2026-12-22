import { footprintOf, pieceAt, type GridPacking } from '../items';
import type { ForeignDrop } from './gridArranging';
import { itemIcon } from './icons';

/**
 * Where a thing dragged into the bag lands, square by square (the captain, 12
 * Dec 2026: "I'm dropping it into a specific square"). Pure, so the rule is
 * asked without a screen; `ThingsScene` hands it the bag as it would stand and
 * `GridArranging` draws the answer.
 *
 * The bag keeps a block a stack (`stackSizeOf`, one Poké Ball a square), so a
 * thing from the chest stands on free squares of its own, and on another block
 * - of any kind - it is refused, as a block moved inside the bag is. The chest
 * asks nothing: every kind has its own place in it, and goes back there
 * wherever it is let go (`ThingsScene.dropAt`).
 */

/** The squares a thing of this kind covers, turned or not, with its top-left kept inside the container. */
export function seatWithin(
  size: { readonly width: number; readonly height: number },
  itemId: string,
  x: number,
  y: number,
  rotated: boolean,
): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  const footprint = footprintOf(itemId);
  const width = rotated ? footprint.height : footprint.width;
  const height = rotated ? footprint.width : footprint.height;
  return {
    x: Math.max(0, Math.min(x, size.width - width)),
    y: Math.max(0, Math.min(y, size.height - height)),
    width,
    height,
  };
}

/** What the ghost holds: the thing, and how many the square will hold once it lands. */
export function ghostBody(itemId: string, count: number): string {
  return `${itemIcon(itemId)}${count > 1 ? `<b>${count}</b>` : ''}`;
}

/** How a block of this shape draws its thing, so the ghost draws it the same: big at two squares each way, lying down when turned. */
export function shapeClass(width: number, height: number, rotated: boolean): string | undefined {
  return [Math.min(width, height) >= 2 ? 'is-big' : '', rotated ? 'is-turned' : ''].filter(Boolean).join(' ') || undefined;
}

/**
 * A thing let go on the bag as a block of its own: it takes
 * free squares, and anything already on one of them refuses it.
 */
export function dropAsNewBlock(
  layout: GridPacking,
  itemId: string,
  count: number,
  at: { readonly x: number; readonly y: number; readonly rotated: boolean },
): ForeignDrop {
  const seat = seatWithin(layout.size, itemId, at.x, at.y, at.rotated);
  let valid = true;
  for (let dy = 0; valid && dy < seat.height; dy += 1) {
    for (let dx = 0; valid && dx < seat.width; dx += 1) {
      valid = pieceAt(layout, seat.x + dx, seat.y + dy) === null;
    }
  }
  const className = shapeClass(seat.width, seat.height, at.rotated);
  return { ...seat, valid, body: ghostBody(itemId, valid ? count : 1), ...(className ? { className } : {}) };
}

/** The same squares, refused: a thing the container will not take at all, wherever it is let go. */
export function refusedDrop(
  size: { readonly width: number; readonly height: number },
  itemId: string,
  at: { readonly x: number; readonly y: number; readonly rotated: boolean },
): ForeignDrop {
  const seat = seatWithin(size, itemId, at.x, at.y, at.rotated);
  const className = shapeClass(seat.width, seat.height, at.rotated);
  return { ...seat, valid: false, body: ghostBody(itemId, 1), ...(className ? { className } : {}) };
}
