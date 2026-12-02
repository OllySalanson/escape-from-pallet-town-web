import { describe, expect, it } from 'vitest';
import type { LatticeTiles } from './catalogue';
import { gladeTile, latticeTile, latticeTip, woodGlades } from './lattice';

/**
 * The cells are numbered so a failure reads as the cell FireRed would have
 * drawn: 1x is the west half and 2x the east, and the tens say which part of a
 * tree the tile is.
 */
const TILES: LatticeTiles = {
  tip: [11, 12],
  body: [21, 22],
  bodyEdge: [31, 32],
  overlap: [41, 42],
  overlapEdge: [51, 52],
  base: [61, 62],
  baseEdge: [71, 72],
  stray: 99,
};

/** A wood drawn as character art, `T` for wood, the way a map draws one. */
function wood(rows: readonly string[]) {
  const isTree = (x: number, y: number): boolean => rows[y]?.[x] === 'T';
  return {
    tile: (x: number, y: number) => latticeTile(TILES, isTree, x, y),
    tip: (x: number, y: number) => latticeTip(TILES, isTree, x, y),
  };
}

describe('the conifer lattice', () => {
  it('draws a lone tree as a tip over the ground, a body and a base, open on both sides', () => {
    // Bodies on even rows and trees on even columns: this one's body is row 2
    // and its base row 3, in columns 2 and 3.
    const lone = wood(['....', '....', '..TT', '..TT', '....']);
    expect([lone.tile(2, 2), lone.tile(3, 2)]).toEqual([31, 32]);
    expect([lone.tile(2, 3), lone.tile(3, 3)]).toEqual([71, 72]);
    expect([lone.tip(2, 1), lone.tip(3, 1)]).toEqual([11, 12]);
    // Ground beside a tree, or above its tip, carries nothing.
    expect(lone.tip(1, 1)).toBe(-1);
    expect(lone.tip(2, 0)).toBe(-1);
  });

  it('joins the shadows of two trees side by side at their bases, and not at their bodies', () => {
    const pair = wood(['TTTT', 'TTTT', '....']);
    // First row of a wood: nothing above, so the bodies stay open-cornered.
    expect([0, 1, 2, 3].map((x) => pair.tile(x, 0))).toEqual([31, 32, 31, 32]);
    // The bases meet in the middle and are open at the ends.
    expect([0, 1, 2, 3].map((x) => pair.tile(x, 1))).toEqual([71, 62, 61, 72]);
  });

  it('stacks trees on a two-row period, the base of one holding the tip of the next', () => {
    const stack = wood(['TTTT', 'TTTT', 'TTTT', 'TTTT', '....']);
    // Rows: 0 body, 1 base with a tree below, 2 body with a tree above, 3 base.
    expect([0, 1, 2, 3].map((x) => stack.tile(x, 1))).toEqual([51, 42, 41, 52]);
    expect([0, 1, 2, 3].map((x) => stack.tile(x, 2))).toEqual([31, 22, 21, 32]);
    expect([0, 1, 2, 3].map((x) => stack.tile(x, 3))).toEqual([71, 62, 61, 72]);
  });

  it('draws a tile of wood no whole tree covers as a bush, never as half a tree', () => {
    // Column 1 to 2 is off the lattice: the west half of no tree.
    const off = wood(['.TT.', '.TT.']);
    expect([off.tile(1, 0), off.tile(2, 0), off.tile(1, 1), off.tile(2, 1)]).toEqual([99, 99, 99, 99]);
    // A body row with no base under it is no tree either.
    const flat = wood(['TT', '..']);
    expect([flat.tile(0, 0), flat.tile(1, 0)]).toEqual([99, 99]);
  });

  it('only ever hangs a tip on the row above a body, which is an odd row', () => {
    const tree = wood(['..', 'TT', 'TT']);
    // Row 0 is even: FireRed's bodies are on even rows, so a tip is never there.
    expect([tree.tip(0, 0), tree.tip(1, 0)]).toEqual([-1, -1]);
    const lower = wood(['..', '..', 'TT', 'TT']);
    expect([lower.tip(0, 1), lower.tip(1, 1)]).toEqual([11, 12]);
  });
});

describe('a glade in a wood', () => {
  const GLADE_TILES: LatticeTiles = { ...TILES, glade: [97, 98] };
  const SCREEN = { width: 25, height: 16 };
  const all = (x: number, y: number, width: number, height: number) =>
    x >= 0 && y >= 0 && x < width && y < height;
  const cells = (glades: ReadonlySet<string>) =>
    [...glades].map((key) => key.split(',').map(Number) as [number, number]);

  it('leaves no screen of a wood without one, wherever the screen stands', () => {
    const width = 200;
    const height = 120;
    const glades = woodGlades((x, y) => all(x, y, width, height), width, height);
    for (let top = 0; top + SCREEN.height <= height; top += 1) {
      for (let left = 0; left + SCREEN.width <= width; left += 1) {
        const seen = cells(glades).some(
          ([c, r]) => 2 * c >= left && 2 * c + 1 < left + SCREEN.width && 2 * r >= top && 2 * r + 1 < top + SCREEN.height,
        );
        expect(seen, `the screen at ${left},${top}`).toBe(true);
      }
    }
  });

  it('is closed in by wood, and always has a tree between it and the next', () => {
    const width = 120;
    const height = 80;
    // A clearing in the middle of the wood, and the edge of the map.
    const clearing = (x: number, y: number) => x >= 40 && x < 56 && y >= 30 && y < 40;
    const glades = cells(woodGlades((x, y) => all(x, y, width, height) && !clearing(x, y), width, height));
    expect(glades.length).toBeGreaterThan(0);
    for (const [c, r] of glades) {
      for (let y = 2 * r - 2; y < 2 * r + 4; y += 1) {
        for (let x = 2 * c - 2; x < 2 * c + 4; x += 1) {
          expect(all(x, y, width, height) && !clearing(x, y), `the wood round ${c},${r}`).toBe(true);
        }
      }
      for (const [oc, or] of glades) {
        if (oc === c && or === r) continue;
        expect(Math.max(Math.abs(oc - c), Math.abs(or - r))).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('stands two trees deep wherever the wood is thick enough, never a nook off a lane', () => {
    const width = 120;
    const height = 80;
    // A lane two tiles wide straight across the wood.
    const lane = (_x: number, y: number) => y === 40 || y === 41;
    const isTree = (x: number, y: number) => all(x, y, width, height) && !lane(x, y);
    for (const [c, r] of cells(woodGlades(isTree, width, height))) {
      for (let y = 2 * r - 4; y < 2 * r + 6; y += 1) {
        for (let x = 2 * c - 4; x < 2 * c + 6; x += 1) {
          expect(isTree(x, y), `the wood two trees round ${c},${r}`).toBe(true);
        }
      }
    }
  });

  it('is the same glade every time the map is drawn', () => {
    const draw = () => [...woodGlades((x, y) => all(x, y, 90, 60), 90, 60)].sort();
    expect(draw()).toEqual(draw());
  });

  it('grows a bush or flowers in its open row, and nothing under the tip of the tree below', () => {
    const plantings = new Set<string>();
    for (let c = 0; c < 40; c += 1) {
      const top = [gladeTile(GLADE_TILES, 2 * c, 0), gladeTile(GLADE_TILES, 2 * c + 1, 0)];
      plantings.add(top.join(' '));
      for (const tile of top) expect([-1, 97, 98]).toContain(tile);
      expect(gladeTile(GLADE_TILES, 2 * c, 1)).toBe(-1);
      expect(gladeTile(GLADE_TILES, 2 * c + 1, 1)).toBe(-1);
    }
    // Not every glade the same planting.
    expect(plantings.size).toBeGreaterThan(3);
  });

  it('shows the trees round it their open sides, and the tree below hangs its tip into it', () => {
    const glade = (x: number, y: number) => x >= 4 && x < 6 && y >= 4 && y < 6;
    const isTree = (x: number, y: number) => all(x, y, 12, 12) && !glade(x, y);
    // The tree west of it: its body's east cell is open on that side.
    expect(latticeTile(TILES, isTree, 3, 4)).toBe(TILES.bodyEdge[1]);
    // The tree above it: its base stands on open ground, no tip drawn into it.
    expect(latticeTile(TILES, isTree, 4, 3)).toBe(TILES.base[0]);
    // The tree below it hangs its tip into the glade's bottom row.
    expect(latticeTip(TILES, isTree, 4, 5)).toBe(TILES.tip[0]);
  });
});
