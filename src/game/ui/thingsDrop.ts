import { canSeat, footprintOf, pieceAt, placementOf, type GridPacking } from '../items';
import type { ForeignDrop } from './gridArranging';
import { itemIcon } from './icons';

/**
 * Where a thing carried across YOUR THINGS lands, square by square (the
 * captain, 12 Dec 2026: "the yellow squares within the raid pack become yellow
 * squares within the chest and vice versa without a big yellow square ... I'm
 * dropping it into a specific square in the chest, and vice versa"). Pure, so
 * the rules are asked without a screen; `ThingsScene` hands it the containers
 * as they would stand and `GridArranging` draws the answer.
 *
 * The two containers stack differently, and each keeps its own rule:
 *
 * - **The chest keeps one pile of each kind**, as many as there are, on one
 *   square (`stashLayout`): a warehouse has no size, so a pile has no limit.
 *   A Poké Ball let go on the chest's Poké Balls joins them where they stand,
 *   and the ghost shows the pile's new count. Let go on a free square while the
 *   pile is elsewhere, the pile comes to that square with it - the ghost shows
 *   the new count there and the old pile fades as a carried piece does - so the
 *   thing is always on the square it was dropped on, and the chest never holds
 *   two piles of one kind to find.
 * - **The pack keeps a block a stack** (`stackSizeOf`, one Poké Ball a square),
 *   so a thing from the chest stands on free squares of its own, and on
 *   another block - of any kind - it is refused, as a block moved inside the
 *   pack is.
 *
 * Anywhere else it would land on something, or off the edge, is red: the
 * refusal both containers already use.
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

/** What the ghost holds: the thing, and how many the square will hold once it lands, as the chest writes a pile. */
export function ghostBody(itemId: string, count: number): string {
  return `${itemIcon(itemId)}${count > 1 ? `<b><span class="things-times">×</span>${count}</b>` : ''}`;
}

/** How a block of this shape draws its thing, so the ghost draws it the same: big at two squares each way, lying down when turned. */
export function shapeClass(width: number, height: number, rotated: boolean): string | undefined {
  return [Math.min(width, height) >= 2 ? 'is-big' : '', rotated ? 'is-turned' : ''].filter(Boolean).join(' ') || undefined;
}

/**
 * A thing let go on the chest. `chest` is the chest as it would stand with the
 * thing already in it (its pile laid in somewhere if it had none), `count` the
 * pile it would make, and `hadPile` whether the chest held that kind before.
 */
export function dropIntoChest(
  chest: GridPacking,
  itemId: string,
  hadPile: boolean,
  count: number,
  at: { readonly x: number; readonly y: number; readonly rotated: boolean },
): ForeignDrop {
  const ref = { kind: 'cargo', cargoId: itemId } as const;
  const seat = seatWithin(chest.size, itemId, at.x, at.y, at.rotated);
  const pile = placementOf(chest, ref);
  const body = ghostBody(itemId, count);
  if (hadPile && pile && overlaps(seat, pile)) {
    // On its own pile: it joins it, where it stands.
    const className = shapeClass(pile.width, pile.height, pile.rotated);
    return { x: pile.x, y: pile.y, width: pile.width, height: pile.height, valid: true, body, ...(className ? { className } : {}) };
  }
  const valid = canSeat(chest, ref, seat.x, seat.y, at.rotated);
  const className = shapeClass(seat.width, seat.height, at.rotated);
  // Refused, it is the thing alone: there is no pile it would make there.
  return {
    ...seat,
    valid,
    body: valid ? body : ghostBody(itemId, 1),
    ...(className ? { className } : {}),
    ...(hadPile && valid ? { leaving: ref } : {}),
  };
}

/**
 * A thing let go on the pack (or the locker) as a block of its own: it takes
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

function overlaps(
  a: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
  b: { readonly x: number; readonly y: number; readonly width: number; readonly height: number },
): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}
