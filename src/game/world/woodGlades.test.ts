import { describe, expect, it } from 'vitest';
import valeFile from './maps/greystoneVale.json';
import { sketchMapFile, type MapFile } from './mapFile';
import { buildMapLayers } from './tiles';
import { PLAYER_MAP_TILESET } from './tileset/playerMapTileset';

/**
 * The vale screen hunt of 2 Dec 2026 found 186 of the vale's 384 outdoor
 * screens only trees or only sea, and a screen of wood was one pine over and
 * over. Every screen of wood now has a tree missing somewhere in it, with a bush
 * or flowers in the gap (`woodGlades` in `tileset/lattice.ts`) - and the wood is
 * as solid as it was, so no route changes with it.
 */
describe("Greystone Vale's woods", () => {
  const file = valeFile as unknown as MapFile;
  const sketch = sketchMapFile(file);
  const layers = buildMapLayers(sketch, PLAYER_MAP_TILESET);
  const lattice = PLAYER_MAP_TILESET.materials.tree.lattice!;
  const treeCells = new Set(
    [lattice.body, lattice.bodyEdge, lattice.overlap, lattice.overlapEdge, lattice.base, lattice.baseEdge].flat(),
  );
  const isWood = (x: number, y: number) => sketch.surfaceAt(x, y) === 'tree';
  const SCREEN = { width: 25, height: 16 };

  it('never show a whole screen of one pine', () => {
    const plain: string[] = [];
    for (let top = 0; top + SCREEN.height <= file.height; top += SCREEN.height) {
      for (let left = 0; left + SCREEN.width <= file.width; left += SCREEN.width) {
        let allWood = true;
        let gap = false;
        for (let y = top; y < top + SCREEN.height && allWood; y += 1) {
          for (let x = left; x < left + SCREEN.width; x += 1) {
            if (!isWood(x, y)) {
              allWood = false;
              break;
            }
            if (!treeCells.has(layers.overlay.tiles[y][x])) gap = true;
          }
        }
        if (allWood && !gap) plain.push(`${left},${top}`);
      }
    }
    expect(plain).toEqual([]);
  });

  it('are solid wherever a tree is missing from them', () => {
    const open: string[] = [];
    for (let y = 0; y < file.height; y += 1) {
      for (let x = 0; x < file.width; x += 1) {
        if (isWood(x, y) && !layers.collision[y][x]) open.push(`${x},${y}`);
      }
    }
    expect(open).toEqual([]);
  });
});
