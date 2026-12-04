/**
 * How far a point stands from the cloud, with the cloud's corners rounded off:
 * the one shape both the harbour's cloud (`harbourCloudPaint.ts`) and the pit's
 * cloud over the unwalked vale (`arenaPit.ts`) draw their edges from.
 *
 * The captain, 4 Dec 2026, of the harbour's cloud: he likes it as it is, but
 * its edge "changes direction at right angles, which is not how fog behaves".
 * A shut place is a run of whole tiles, so the distance from it turns square
 * corners wherever its tiles do, and an edge drawn a wandering distance out
 * from it turns them too. This is that distance smoothed: the signed distance
 * to the cloud's cells - out over open ground, negative inside - blurred. A
 * straight run of edge is where it was, since the distance there is a ramp and
 * a blur leaves a ramp alone; a corner the cloud wraps round fills in with a
 * curve, and a corner it pokes out at is drawn back into one.
 */
export interface CloudEdgeField {
  /** The field's size, in its own cells. */
  readonly columns: number;
  readonly rows: number;
  /** How many pixels a cell is across. */
  readonly cell: number;
  /** The smoothed signed distance at each cell's middle, in pixels: out over open ground, negative in the cloud. */
  readonly away: Float32Array;
}

/**
 * The field over `width` by `height` pixels, in cells `cell` pixels across:
 * `isCloud` is asked of each cell's middle. `softness` is how far the blur
 * reaches, in pixels: a corner is rounded to a curve about that wide.
 */
export function cloudEdgeField(
  width: number,
  height: number,
  cell: number,
  isCloud: (x: number, y: number) => boolean,
  softness: number,
): CloudEdgeField {
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(height / cell);
  const cloud = new Uint8Array(columns * rows);
  const open = new Uint8Array(columns * rows);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const inCloud = isCloud((column + 0.5) * cell, (row + 0.5) * cell);
      cloud[row * columns + column] = inCloud ? 1 : 0;
      open[row * columns + column] = inCloud ? 0 : 1;
    }
  }
  const toCloud = squaredDistances(cloud, columns, rows);
  const toOpen = squaredDistances(open, columns, rows);
  let away: Float32Array = new Float32Array(columns * rows);
  // From the line between the cells, which lies half a cell from either middle;
  // with no cloud at all, or no open ground, as far as the field goes.
  const span = columns + rows;
  for (let at = 0; at < away.length; at += 1) {
    away[at] = cloud[at] ? -(Math.min(span, Math.sqrt(toOpen[at])) - 0.5) * cell : (Math.min(span, Math.sqrt(toCloud[at])) - 0.5) * cell;
  }
  // Three box blurs each way are a Gaussian of the softness, near enough.
  const radius = Math.max(0, Math.round((Math.sqrt(4 * (softness / cell) ** 2 + 1) - 1) / 2));
  for (let pass = 0; pass < 3 && radius > 0; pass += 1) {
    away = boxBlur(away, columns, rows, radius, true);
    away = boxBlur(away, columns, rows, radius, false);
  }
  return { columns, rows, cell, away };
}

/** The field at a point, in pixels, read between the cells' middles. Past its edge, its edge. */
export function cloudEdgeAway(field: CloudEdgeField, x: number, y: number): number {
  const { columns, rows, cell, away } = field;
  const gx = Math.min(columns - 1, Math.max(0, x / cell - 0.5));
  const gy = Math.min(rows - 1, Math.max(0, y / cell - 0.5));
  const x0 = Math.min(columns - 2, Math.floor(gx));
  const y0 = Math.min(rows - 2, Math.floor(gy));
  const fx = Math.max(0, gx - x0);
  const fy = Math.max(0, gy - y0);
  const top = away[y0 * columns + x0] + (away[y0 * columns + x0 + 1] - away[y0 * columns + x0]) * fx;
  const bottom = away[(y0 + 1) * columns + x0] + (away[(y0 + 1) * columns + x0 + 1] - away[(y0 + 1) * columns + x0]) * fx;
  return top + (bottom - top) * fy;
}

/**
 * Each cell's squared distance, in cells, to the nearest cell marked in
 * `seeds`: Felzenszwalb and Huttenlocher's exact transform, a column at a
 * time and then a row at a time. Infinity where there is no seed at all.
 */
function squaredDistances(seeds: Uint8Array, columns: number, rows: number): Float64Array {
  const out = new Float64Array(columns * rows);
  const longest = Math.max(columns, rows);
  const line = new Float64Array(longest);
  const done = new Float64Array(longest);
  const hull = new Int32Array(longest);
  const bounds = new Float64Array(longest + 1);
  for (let column = 0; column < columns; column += 1) {
    for (let row = 0; row < rows; row += 1) line[row] = seeds[row * columns + column] ? 0 : Infinity;
    lowerEnvelope(line, rows, done, hull, bounds);
    for (let row = 0; row < rows; row += 1) out[row * columns + column] = done[row];
  }
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) line[column] = out[row * columns + column];
    lowerEnvelope(line, columns, done, hull, bounds);
    for (let column = 0; column < columns; column += 1) out[row * columns + column] = done[column];
  }
  return out;
}

/** One line of the transform: the lower envelope of the parabolas rooted at each finite value. */
function lowerEnvelope(values: Float64Array, length: number, out: Float64Array, hull: Int32Array, bounds: Float64Array): void {
  let top = -1;
  for (let at = 0; at < length; at += 1) {
    if (values[at] === Infinity) continue;
    let from = -Infinity;
    while (top >= 0) {
      const root = hull[top];
      from = (values[at] + at * at - (values[root] + root * root)) / (2 * (at - root));
      if (from > bounds[top]) break;
      top -= 1;
    }
    top += 1;
    hull[top] = at;
    bounds[top] = top === 0 ? -Infinity : from;
    bounds[top + 1] = Infinity;
  }
  if (top < 0) {
    out.fill(Infinity, 0, length);
    return;
  }
  let piece = 0;
  for (let at = 0; at < length; at += 1) {
    while (bounds[piece + 1] < at) piece += 1;
    const root = hull[piece];
    out[at] = (at - root) * (at - root) + values[root];
  }
}

/** One pass of a box blur along rows or down columns, its ends held at the edge's value. */
function boxBlur(source: Float32Array, columns: number, rows: number, radius: number, alongRows: boolean): Float32Array {
  const out = new Float32Array(source.length);
  const lines = alongRows ? rows : columns;
  const length = alongRows ? columns : rows;
  const span = 2 * radius + 1;
  const index = (line: number, along: number): number => {
    const clamped = Math.min(length - 1, Math.max(0, along));
    return alongRows ? line * columns + clamped : clamped * columns + line;
  };
  for (let line = 0; line < lines; line += 1) {
    let sum = 0;
    for (let along = -radius; along <= radius; along += 1) sum += source[index(line, along)];
    for (let along = 0; along < length; along += 1) {
      out[index(line, along)] = sum / span;
      sum += source[index(line, along + radius + 1)] - source[index(line, along - radius)];
    }
  }
  return out;
}
