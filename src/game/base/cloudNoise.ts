import { scatter } from './arenaHall';

/**
 * The pit's cloud as a field of numbers, on its own so that what only needs the
 * numbers - THE MAP's fog, painted in a worker (`world/chartPainting.ts`) -
 * does not bring the whole pit with it.
 */

/** A smooth repeatable field over the plane, in [0, 1], at a scale in pixels. */
export function cloudField(x: number, y: number, scale: number, seed: number): number {
  const cellX = Math.floor(x / scale);
  const cellY = Math.floor(y / scale);
  const u = x / scale - cellX;
  const v = y / scale - cellY;
  const ease = (t: number): number => t * t * (3 - 2 * t);
  const a = scatter(cellX + seed, cellY);
  const b = scatter(cellX + 1 + seed, cellY);
  const c = scatter(cellX + seed, cellY + 1);
  const d = scatter(cellX + 1 + seed, cellY + 1);
  const top = a + (b - a) * ease(u);
  const bottom = c + (d - c) * ease(u);
  return top + (bottom - top) * ease(v);
}

/** How much cloud stands at a point: lumps of three sizes, summed. */
export function cloudAt(x: number, y: number): number {
  return (
    cloudField(x, y, 48, 11) * 0.5 +
    cloudField(x, y, 22, 37) * 0.32 +
    cloudField(x, y, 9, 71) * 0.18
  );
}
