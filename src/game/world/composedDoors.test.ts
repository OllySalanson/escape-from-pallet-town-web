import { describe, expect, it } from 'vitest';
import { gateKey, gatesForMap, NIGHT_KEY } from './gates';
import { composeMapFile, composeMapFileWhole, type ComposedMap } from './mapAreas';
import { builtInFileMap } from './playerMaps';

/**
 * A grid composed from the last one with its landmark doors laid again
 * (`composeMapFile`) is the grid composed whole with every door drawn into
 * its sketch (`composeMapFileWhole`), cell for cell, through the door states
 * Greystone Vale is asked for: the hall's, a raid's under the portal's cloud,
 * a night raid's, a save that has beaten keepers and cut trees.
 */

const LAYER_NAMES = ['ground', 'overlay', 'detail', 'canopy', 'brim', 'roofGround', 'roof'] as const;

/** The first cell two grids disagree on, or nothing. */
function firstDifference(got: ComposedMap, want: ComposedMap): string | undefined {
  if (got.width !== want.width || got.height !== want.height) {
    return `size ${got.width}x${got.height} against ${want.width}x${want.height}`;
  }
  const grids: [string, readonly (readonly unknown[])[], readonly (readonly unknown[])[]][] = [
    ...LAYER_NAMES.flatMap((name) =>
      (['tiles', 'tints', 'flips'] as const).map(
        (part): [string, readonly (readonly unknown[])[], readonly (readonly unknown[])[]] => [
          `${name}.${part}`,
          got.layers[name][part],
          want.layers[name][part],
        ],
      ),
    ),
    ['brimDepth', got.layers.brimDepth, want.layers.brimDepth],
    ['collision', got.layers.collision, want.layers.collision],
    ['tallGrass', got.layers.tallGrass, want.layers.tallGrass],
    ['crowned', got.layers.crowned, want.layers.crowned],
    ['terrain', got.terrain, want.terrain],
  ];
  for (const [name, a, b] of grids) {
    for (let y = 0; y < want.height; y += 1) {
      for (let x = 0; x < want.width; x += 1) {
        if (a[y][x] !== b[y][x]) {
          return `${name} at ${x},${y}: ${String(a[y][x])} against ${String(b[y][x])}`;
        }
      }
    }
  }
  if (JSON.stringify(got.doorways) !== JSON.stringify(want.doorways)) {
    return 'doorways';
  }
  return JSON.stringify(got.areas) === JSON.stringify(want.areas) ? undefined : 'areas';
}

describe('a grid composed again for other doors', () => {
  it('is the grid composed whole, cell for cell, and is laid from the last one wherever only landmarks change', () => {
    const vale = builtInFileMap('greystone-vale')!;
    const gates = gatesForMap('greystone-vale');
    const keys = (kind: (gate: (typeof gates)[number]) => boolean): string[] => [...new Set(gates.filter(kind).map(gateKey))];
    const cloud = keys((gate) => gate.cloud !== undefined);
    const keepers = keys((gate) => gate.bossId !== undefined);
    const cuts = keys((gate) => gate.fieldMove !== undefined);
    expect(cloud.length).toBeGreaterThan(0);
    expect(keepers.length).toBeGreaterThan(1);
    expect(cuts.length).toBeGreaterThan(0);

    // [the doors named, whether the grid before can be laid again: the night door turns trees to sand]
    const steps: readonly (readonly [string, readonly string[], boolean])[] = [
      ['a night raid', [NIGHT_KEY], false],
      ['a night raid under the cloud', [NIGHT_KEY, ...cloud], true],
      ['the hall', [], false],
      ["a first raid, under the portal's cloud", cloud, true],
      ['a keeper beaten and a tree cut', [keepers[0], cuts[0]], true],
      ['every keeper beaten and every tree cut', [...keepers, ...cuts], true],
      ['a raid under the cloud with one keeper beaten', [...cloud, keepers[1]], true],
    ];
    let before: ComposedMap | undefined;
    for (const [name, opened, laidAgain] of steps) {
      const got = composeMapFile(vale.file, opened, vale.id);
      expect(firstDifference(got, composeMapFileWhole(vale.file, opened, vale.id)), name).toBeUndefined();
      // Laid again, a row no door touches is the grid before's own row.
      expect(before !== undefined && got.layers.ground.tiles[0] === before.layers.ground.tiles[0], name).toBe(
        before !== undefined && laidAgain,
      );
      before = got;
    }
  });
});
