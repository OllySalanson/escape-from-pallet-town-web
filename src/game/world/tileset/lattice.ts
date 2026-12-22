import type { LatticeTiles } from './catalogue';

/**
 * How FireRed stands a wood of its route conifers on a map.
 *
 * A tree is two tiles wide. Its *body* is one row and its *base* the row under
 * it, and both are wall; its *tip* hangs over the tile above the body, which is
 * ground. A wood is trees stacked on a two-row period, so the base of each tree
 * is the row the tip of the tree below is drawn in. That is why a wood has to
 * be drawn on the lattice: trees stand on even columns, bodies on even rows and
 * bases on odd ones, and a wood is whole trees - any tile of it that no whole
 * tree covers is a bush (`stray`), which reads as undergrowth rather than as
 * half a tree.
 *
 * Which of the fourteen cells a tile is depends only on which trees stand
 * round it, so it is read off the drawing rather than written into it:
 *
 * - a **body** takes the plain cell when the tree beside it and the trees above
 *   both stand, because then the shadow of the row above runs across between
 *   them; otherwise the edge cell, whose side is open;
 * - a **base** takes the overlap cell when a tree stands below (its tip is
 *   drawn into this row) and the plain cell when the tree beside it has its
 *   base in the same row, so the two shadows join.
 *
 * Everything here is Phaser-free and asked of the sketch alone. `isTree` answers
 * for any tile, off the map included - off the map counts as wood, so a wood run
 * to the map's edge does not grow a rim there.
 */
export type TreeAt = (x: number, y: number) => boolean;

/** Whether a whole tree stands with its body's west cell at `(2c, 2r)`. */
function treeStands(isTree: TreeAt, c: number, r: number): boolean {
  const x = 2 * c;
  const y = 2 * r;
  return isTree(x, y) && isTree(x + 1, y) && isTree(x, y + 1) && isTree(x + 1, y + 1);
}

/** The cell a tile of the wood is drawn with. */
export function latticeTile(tiles: LatticeTiles, isTree: TreeAt, x: number, y: number): number {
  const c = Math.floor(x / 2);
  const r = Math.floor(y / 2);
  if (!treeStands(isTree, c, r)) {
    return tiles.stray;
  }
  const side = x - 2 * c;
  const beside = side === 0 ? c - 1 : c + 1;
  if (y - 2 * r === 0) {
    const shaded =
      treeStands(isTree, beside, r) &&
      treeStands(isTree, c, r - 1) &&
      treeStands(isTree, beside, r - 1);
    return (shaded ? tiles.body : tiles.bodyEdge)[side];
  }
  const joined = treeStands(isTree, beside, r);
  if (treeStands(isTree, c, r + 1)) {
    return (joined ? tiles.overlap : tiles.overlapEdge)[side];
  }
  return (joined ? tiles.base : tiles.baseEdge)[side];
}

/**
 * The tip a tile of open ground carries, or -1: a tile does when it is the row
 * above a tree's body. Only a tile that is not itself wood is asked - inside a
 * wood the tip is part of the overlap cell.
 */
export function latticeTip(tiles: LatticeTiles, isTree: TreeAt, x: number, y: number): number {
  if (y % 2 === 0) {
    return -1;
  }
  const c = Math.floor(x / 2);
  const r = (y + 1) / 2;
  if (!treeStands(isTree, c, r)) {
    return -1;
  }
  return tiles.tip[x - 2 * c];
}

/**
 * Where a wood has a tree missing, so that no screen of it is one pine over and
 * over (the vale screen hunt, 2 Dec 2026, found 186 of its 384 outdoor screens
 * only trees or only sea). FireRed's own woods do the same: here and there a
 * tree is gone, the trees round it show their open sides, and a bush or a bed
 * of flowers grows in the gap.
 *
 * The wood is cut into blocks of `GLADE_BLOCK` trees, half a screen each way,
 * so every screen of wood holds a whole block. In each block one tree is gone,
 * chosen by a hash of the block, from its trees with two rings of wood round
 * them (or one, where the wood is thinner) and no glade beside them: a glade
 * is always closed in by wood, so nobody looks for a way into it, and two
 * glades always have a tree between them. It is only a picture. The wood is
 * solid where a tree is missing, as it was, so no route, sightline or rule
 * changes with it.
 *
 * Returns the glades' cells, as `"c,r"` of the tree's lattice cell.
 */
export const GLADE_BLOCK = { columns: 6, rows: 4 } as const;

export function woodGlades(isTree: TreeAt, width: number, height: number): ReadonlySet<string> {
  const glades = new Set<string>();
  const cellsWide = Math.floor(width / 2);
  const cellsHigh = Math.floor(height / 2);
  // The same glades by cell number, for asking round every cell of the wood.
  // A glade is always closed in, so never on the edge or off it.
  const gladeCells = new Uint8Array(cellsWide * cellsHigh);
  const isGlade = (c: number, r: number): boolean =>
    c >= 0 && r >= 0 && c < cellsWide && r < cellsHigh && gladeCells[r * cellsWide + c] === 1;
  const closedIn = (c: number, r: number, depth: number): boolean => {
    if (c < depth || r < depth || c + depth >= cellsWide || r + depth >= cellsHigh) {
      return false;
    }
    for (let dr = -depth; dr <= depth; dr += 1) {
      for (let dc = -depth; dc <= depth; dc += 1) {
        if (!treeStands(isTree, c + dc, r + dr)) {
          return false;
        }
      }
    }
    return true;
  };
  for (let br = 0; br * GLADE_BLOCK.rows < cellsHigh; br += 1) {
    for (let bc = 0; bc * GLADE_BLOCK.columns < cellsWide; bc += 1) {
      const block: [number, number][] = [];
      for (let r = br * GLADE_BLOCK.rows; r < (br + 1) * GLADE_BLOCK.rows; r += 1) {
        for (let c = bc * GLADE_BLOCK.columns; c < (bc + 1) * GLADE_BLOCK.columns; c += 1) {
          let apart = true;
          for (let dr = -1; dr <= 1; dr += 1) {
            for (let dc = -1; dc <= 1; dc += 1) {
              if (isGlade(c + dc, r + dr)) apart = false;
            }
          }
          if (apart) block.push([c, r]);
        }
      }
      // Two trees deep if the block has room, so a gap never looks like a nook
      // off the path; one tree deep only where the wood is too thin for that.
      const deep = block.filter(([c, r]) => closedIn(c, r, 2));
      const candidates = deep.length > 0 ? deep : block.filter(([c, r]) => closedIn(c, r, 1));
      if (candidates.length > 0) {
        const [c, r] = candidates[mix(bc, br) % candidates.length];
        glades.add(`${c},${r}`);
        gladeCells[r * cellsWide + c] = 1;
      }
    }
  }
  return glades;
}

/**
 * What a tile of a glade is drawn with, or -1 for the ground alone. The open
 * row is the glade's top one; the bottom one is under the tip of the tree below
 * (`latticeTip`), so nothing grows there.
 */
export function gladeTile(tiles: LatticeTiles, x: number, y: number): number {
  const growth = tiles.glade ?? [];
  if (y % 2 === 1 || growth.length === 0) {
    return -1;
  }
  const c = Math.floor(x / 2);
  const r = Math.floor(y / 2);
  const bush = growth[0];
  const flowers = growth[1] ?? bush;
  // Six plantings, so neighbouring glades are not twins.
  const PLANTINGS: readonly (readonly [number, number])[] = [
    [bush, -1],
    [-1, bush],
    [flowers, flowers],
    [bush, flowers],
    [flowers, -1],
    [-1, -1],
  ];
  return PLANTINGS[mix(c, r) % PLANTINGS.length][x - 2 * c];
}

/** A small, stable hash of two whole numbers, the same on every machine. */
function mix(a: number, b: number): number {
  let h = Math.imul(a + 0x9e37, 0x85ebca6b) ^ Math.imul(b + 0x7f4a, 0xc2b2ae35);
  h ^= h >>> 15;
  h = Math.imul(h, 0x27d4eb2f);
  h ^= h >>> 13;
  return h >>> 0;
}
