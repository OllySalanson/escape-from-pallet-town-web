/**
 * A composed map handed from the thread that composed it to the page
 * (`valeWorker.ts`, `prebuiltCompositions.ts`). Its grids go as typed arrays,
 * which are handed over rather than copied, and are made back into the rows
 * the game reads a few at a time (`CompositionUnpacker`), so a page that is
 * still showing the title never holds a frame to receive one. A structured
 * clone of Greystone Vale's composition was about 300 ms of one frame on a
 * laptop core, and four times that on a phone at a quarter of its speed.
 *
 * Nothing here composes anything or knows a map: it imports types alone, so
 * the worker and the game's first script part can both carry it.
 */
import type { CompositionSeed } from './mapAreas';

/** A grid of the composition by where it lies in it: `['layers', 'ground', 'tiles']`, `['terrain']`. */
type GridPath = readonly string[];

/** One grid as one array, a row after another. */
export interface PackedGrid {
  readonly path: GridPath;
  readonly kind: 'number' | 'boolean' | 'text';
  readonly data: Int32Array | Uint8Array | Uint16Array;
  /** For text: each value once, the data holding which. */
  readonly names?: readonly string[];
}

/** A composition seed as it travels: everything but its grids as it is, its grids packed. */
export interface PackedComposition {
  readonly mapId: string;
  /** The doors it was composed with (`gateKey`). */
  readonly opened: readonly string[];
  readonly width: number;
  readonly height: number;
  /** The seed with a null where each packed grid was; a grid that would not pack stays in it. */
  readonly rest: unknown;
  readonly grids: readonly PackedGrid[];
}

/** What a packed composition hands over rather than copies. */
export function transferredBuffers(packed: PackedComposition): ArrayBuffer[] {
  return packed.grids.map((grid) => grid.data.buffer as ArrayBuffer);
}

/**
 * The seed packed. A grid is packed only if it is exactly the map's size and
 * every value in it comes back the same - whole numbers a 32-bit integer
 * holds, true or false, or text - so a grid of anything else travels as it is,
 * slower and the same.
 */
export function packComposition(mapId: string, opened: readonly string[], seed: CompositionSeed): PackedComposition {
  const { width, height } = seed.composed;
  const grids: PackedGrid[] = [];
  const rest = structuredCopyWithout(seed, (path, value) => {
    if (!isGridPath(path)) {
      return false;
    }
    const grid = packGrid(path, value, width, height);
    if (grid === null) {
      return false;
    }
    grids.push(grid);
    return true;
  });
  return { mapId, opened: [...opened], width, height, rest, grids };
}

/** Which parts of a seed are grids: the layers' and the terrain. */
function isGridPath(path: GridPath): boolean {
  return (
    (path.length === 2 && path[0] === 'composed' && path[1] === 'terrain') ||
    (path.length >= 3 && path[0] === 'composed' && path[1] === 'layers')
  );
}

function packGrid(path: GridPath, value: unknown, width: number, height: number): PackedGrid | null {
  if (!Array.isArray(value) || value.length !== height || height === 0) {
    return null;
  }
  const rows = value as unknown[];
  if (!rows.every((row) => Array.isArray(row) && row.length === width)) {
    return null;
  }
  const first = (rows[0] as unknown[])[0];
  if (typeof first === 'boolean') {
    const data = new Uint8Array(width * height);
    for (let y = 0; y < height; y += 1) {
      const row = rows[y] as unknown[];
      for (let x = 0; x < width; x += 1) {
        const cell = row[x];
        if (cell !== true && cell !== false) {
          return null;
        }
        data[y * width + x] = cell ? 1 : 0;
      }
    }
    return { path, kind: 'boolean', data };
  }
  if (typeof first === 'number') {
    const data = new Int32Array(width * height);
    for (let y = 0; y < height; y += 1) {
      const row = rows[y] as unknown[];
      for (let x = 0; x < width; x += 1) {
        const cell = row[x];
        // -0 would come back as 0, and anything not a whole 32-bit number as something else.
        if (typeof cell !== 'number' || (cell | 0) !== cell || Object.is(cell, -0)) {
          return null;
        }
        data[y * width + x] = cell;
      }
    }
    return { path, kind: 'number', data };
  }
  if (typeof first === 'string') {
    const data = new Uint16Array(width * height);
    const names: string[] = [];
    const index = new Map<string, number>();
    for (let y = 0; y < height; y += 1) {
      const row = rows[y] as unknown[];
      for (let x = 0; x < width; x += 1) {
        const cell = row[x];
        if (typeof cell !== 'string') {
          return null;
        }
        let at = index.get(cell);
        if (at === undefined) {
          if (names.length === 0xffff) {
            return null;
          }
          at = names.length;
          names.push(cell);
          index.set(cell, at);
        }
        data[y * width + x] = at;
      }
    }
    return { path, kind: 'text', data, names };
  }
  return null;
}

/**
 * A copy of `value` made of plain objects and arrays, with every part
 * `leaveOut` takes held by a null in its own place, so the grid put back there
 * comes back in the same order of keys. An object reached twice is copied
 * once and reached twice, as a structured clone keeps it: two doorways of the
 * vale share their ends, and a map built on copies of them is not the map
 * the page builds. A seed is plain data (`CompositionSeed`), so a walk of
 * objects and arrays is all of it.
 */
function structuredCopyWithout(
  value: unknown,
  leaveOut: (path: GridPath, value: unknown) => boolean,
  path: GridPath = [],
  copies: Map<object, unknown> = new Map(),
): unknown {
  if (value === null || typeof value !== 'object') {
    return value;
  }
  const known = copies.get(value);
  if (known !== undefined) {
    return known;
  }
  if (Array.isArray(value)) {
    const copy: unknown[] = [];
    copies.set(value, copy);
    value.forEach((item, index) => copy.push(structuredCopyWithout(item, leaveOut, [...path, String(index)], copies)));
    return copy;
  }
  const copy: Record<string, unknown> = {};
  copies.set(value, copy);
  for (const [key, item] of Object.entries(value)) {
    const at = [...path, key];
    copy[key] = leaveOut(at, item) ? null : structuredCopyWithout(item, leaveOut, at, copies);
  }
  return copy;
}

/**
 * Makes a packed composition back into a seed, a row at a time: `step` does
 * as many rows as it can before `stop` says it has had its share, and says
 * whether it has finished; `finish` does the rest at once.
 */
export class CompositionUnpacker {
  private readonly packed: PackedComposition;
  private readonly rows: unknown[][][];
  private grid = 0;
  private row = 0;

  constructor(packed: PackedComposition) {
    this.packed = packed;
    this.rows = packed.grids.map(() => new Array<unknown[]>(packed.height));
  }

  get mapId(): string {
    return this.packed.mapId;
  }

  get opened(): readonly string[] {
    return this.packed.opened;
  }

  /** Whether every grid is whole again. */
  get unpacked(): boolean {
    return this.grid >= this.packed.grids.length;
  }

  /** Rows until `stop()` is true or there are none left; true once every grid is whole. */
  step(stop: () => boolean): boolean {
    const { grids, width, height } = this.packed;
    while (this.grid < grids.length) {
      const { kind, data, names } = grids[this.grid];
      const rows = this.rows[this.grid];
      const start = this.row * width;
      const cells = data.subarray(start, start + width);
      rows[this.row] =
        kind === 'boolean'
          ? Array.from(cells, (cell) => cell === 1)
          : kind === 'text'
            ? Array.from(cells, (cell) => names![cell])
            : Array.from(cells);
      this.row += 1;
      if (this.row === height) {
        this.row = 0;
        this.grid += 1;
      }
      if (this.grid < grids.length && stop()) {
        return false;
      }
    }
    return true;
  }

  /** The whole seed, unpacking whatever is left first. */
  finish(): CompositionSeed {
    this.step(() => false);
    const seed = structuredCopyWithout(this.packed.rest, () => false) as Record<string, unknown>;
    this.packed.grids.forEach((grid, index) => placeAt(seed, grid.path, this.rows[index]));
    return seed as unknown as CompositionSeed;
  }
}

function placeAt(into: Record<string, unknown>, path: GridPath, value: unknown): void {
  let at = into;
  for (const key of path.slice(0, -1)) {
    at = at[key] as Record<string, unknown>;
  }
  at[path[path.length - 1]] = value;
}
