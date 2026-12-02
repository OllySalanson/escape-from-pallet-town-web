import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MapSketch } from './mapGrid';
import { brimRuns, buildMapLayers } from './tiles';
import { OVERWORLD_TILESET } from './tileset/overworldTileset';
import { CLASSIC_TILESET } from './tileset/classicTileset';
import { FRLG_TILESET } from './tileset/frlgTileset';
import { POKEMON_GROUND_TILESET } from './tileset/pokemonGround';
import { KANTO_TILESET } from './tileset/kantoTileset';
import { PLAYER_MAP_TILESET, type PlayerMapPropName } from './tileset/playerMapTileset';
import { sketchViridianCity } from './maps/viridianCity';
import { composeMapFile } from './mapAreas';
import type { MapFile } from './mapFile';

/** A small map drawn as character art, the way a real map is authored. */
function sketch(rows: readonly string[]) {
  const map = new MapSketch({ width: rows[0].length, height: rows.length, fill: 'W' });
  map.draw(0, 0, rows);
  return map;
}

describe('building a map from a sketch and a catalogue', () => {
  it('stands a fence on the lane it crosses, and on the grass beside a lane it runs along', () => {
    const across = buildMapLayers(sketch(['..d..', '.FFF.', '..d..']), PLAYER_MAP_TILESET);
    const along = buildMapLayers(sketch(['ddddd', '.FFF.', '.....']), PLAYER_MAP_TILESET);
    const plain = buildMapLayers(sketch(['.....', '.FFF.', '.....']), PLAYER_MAP_TILESET);
    expect(across.ground.tiles[1][2]).not.toBe(plain.ground.tiles[1][2]);
    expect(along.ground.tiles[1][2]).toBe(plain.ground.tiles[1][2]);
  });

  it('reads collision and encounters off the materials, not off the art', () => {
    const layers = buildMapLayers(
      sketch([
        'WWWWW',
        'W.gTW',
        'W,,#W',
        'WWWWW',
      ]),
      OVERWORLD_TILESET,
    );
    expect(layers.collision[1]).toEqual([true, false, false, true, true]);
    expect(layers.tallGrass[1]).toEqual([false, false, true, false, false]);
    expect(layers.collision[2]).toEqual([true, false, false, true, true]);
    expect(layers.tallGrass[2]).toEqual([false, false, false, false, false]);
  });

  /**
   * The single thing that most separates a drawn map from a stamped one, and
   * the one edge a map must never place by hand: it changes every time a bank
   * is nudged, and a missed piece is a bare seam.
   */
  it('draws a shoreline wherever ground meets water, without being asked', () => {
    const { ground } = buildMapLayers(
      sketch([
        'WWWWW',
        'W...W',
        'W...W',
        'W...W',
        'WWWWW',
      ]),
      OVERWORLD_TILESET,
    );
    const shore = OVERWORLD_TILESET.shore!.tiles;
    expect(ground.tiles[1][1]).toBe(shore.waterNorthWest);
    expect(ground.tiles[1][2]).toBe(shore.waterNorth);
    expect(ground.tiles[1][3]).toBe(shore.waterNorthEast);
    expect(ground.tiles[2][1]).toBe(shore.waterWest);
    expect(ground.tiles[2][3]).toBe(shore.waterEast);
    expect(ground.tiles[3][2]).toBe(shore.waterSouth);
    // The middle of the island is plain ground: a bank is only where water is.
    expect(Object.values(shore)).not.toContain(ground.tiles[2][2]);
  });

  it('turns the bank around a corner the water only touches diagonally', () => {
    const { ground } = buildMapLayers(
      sketch([
        '.....',
        '..W..',
        '.....',
      ]),
      OVERWORLD_TILESET,
    );
    const shore = OVERWORLD_TILESET.shore!.tiles;
    expect(ground.tiles[0][1]).toBe(shore.diagonalSouthEast);
    expect(ground.tiles[0][3]).toBe(shore.diagonalSouthWest);
    expect(ground.tiles[2][1]).toBe(shore.diagonalNorthEast);
    expect(ground.tiles[2][3]).toBe(shore.diagonalNorthWest);
  });

  it('leaves ground the sheet has no beach for unbanked', () => {
    // Paving meets water at a kerb, not at a shoreline, so no rim is drawn.
    const { ground } = buildMapLayers(sketch(['WPW']), OVERWORLD_TILESET);
    expect(Object.values(OVERWORLD_TILESET.shore!.tiles)).not.toContain(ground.tiles[0][1]);
  });

  /** A hedge is growth standing on ground, so something has to be under it. */
  it('stands growth on whatever its neighbours are made of', () => {
    const { ground, overlay } = buildMapLayers(
      sketch([
        '.....',
        ',,#,,',
        '.....',
      ]),
      OVERWORLD_TILESET,
    );
    expect(overlay.tiles[1][2]).toBeGreaterThanOrEqual(0);
    // Earth on both sides, so the hedge stands on earth rather than on grass.
    const earth = OVERWORLD_TILESET.materials.earth;
    const earthTiles = new Set([earth.roles.fill, ...(earth.fillVariants ?? [])]);
    expect(earthTiles.has(ground.tiles[1][2])).toBe(true);
    const grass = OVERWORLD_TILESET.materials.grass;
    const grassTiles = new Set([grass.roles.fill, ...(grass.fillVariants ?? [])]);
    expect(grassTiles.has(ground.tiles[1][2])).toBe(false);
  });

  describe('planted landmarks', () => {
    it('carries its own collision, so the art and the wall agree', () => {
      const map = sketch(['......', '......', '......', '......']);
      map.plant(1, 0, 'tree');
      const { detail, canopy, collision } = buildMapLayers(map, FRLG_TILESET);
      // FireRed draws a broadleaf as 3x3 with the trunk on the bottom row, so
      // the crown is over whoever walks behind it and only the trunk is solid.
      expect(canopy.tiles[0][1]).toBeGreaterThanOrEqual(0);
      expect(detail.tiles[1][2]).toBeGreaterThanOrEqual(0);
      expect(detail.tiles[2][1]).toBeGreaterThanOrEqual(0);
      // The crown blocks nothing of its own - what is under it is the map's
      // to shut, and every shipped map does (`crowns.test.ts`) - while
      // everything below the crown is a wall.
      expect(collision[0][1]).toBe(false);
      expect(collision[0][3]).toBe(false);
      expect(collision[1][1]).toBe(true);
      expect(collision[2][3]).toBe(true);
    });

    it('refuses a prop the catalogue does not draw', () => {
      const map = sketch(['...']);
      map.plant(0, 0, 'wyvern');
      expect(() => buildMapLayers(map, FRLG_TILESET)).toThrow(/no prop named 'wyvern'/);
    });

    it('never lets a crown drawn over the figures also be a wall', () => {
      const map = sketch(['......', '......', '......', '......']);
      map.plant(1, 0, 'tree');
      const { canopy, collision } = buildMapLayers(map, FRLG_TILESET);
      for (let y = 0; y < collision.length; y += 1) {
        for (let x = 0; x < collision[y].length; x += 1) {
          if (canopy.tiles[y][x] < 0) continue;
          expect(`canopy at ${x},${y} is solid: ${collision[y][x]}`).toBe(
            `canopy at ${x},${y} is solid: false`,
          );
        }
      }
    });

    /**
     * A landmark used only ever to add walls, so a bridge laid over a river was
     * a drawing of a bridge: the deck was marked as somewhere to stand and the
     * water under it still said no. Every crossing on the Floodplain was a
     * stranded piece of map until this was the rule.
     */
    it('makes the deck of a bridge ground, whatever it is laid over', () => {
      const map = sketch(['....', 'WWWW', 'WWWW', 'WWWW', '....']);
      map.plant(0, 0, 'bridge');
      const { collision } = buildMapLayers(map, FRLG_TILESET);
      for (let y = 0; y < 5; y += 1) {
        expect(`rail at 0,${y} is solid: ${collision[y][0]}`).toBe(`rail at 0,${y} is solid: true`);
        expect(`deck at 1,${y} is solid: ${collision[y][1]}`).toBe(`deck at 1,${y} is solid: false`);
        expect(`deck at 2,${y} is solid: ${collision[y][2]}`).toBe(`deck at 2,${y} is solid: false`);
        expect(`rail at 3,${y} is solid: ${collision[y][3]}`).toBe(`rail at 3,${y} is solid: true`);
      }
    });

    /**
     * The other half of that rule. A crown is not solid either, but it hangs
     * over things rather than standing on them - if it cleared what was under
     * it, every tree on a map's edge would open the edge.
     */
    it('never lets a crown open the water or the thicket it hangs over', () => {
      const map = sketch(['WWWTTT', '......', '......']);
      map.plant(0, 0, 'tree');
      map.plant(3, 0, 'tree');
      const { collision } = buildMapLayers(map, FRLG_TILESET);
      expect(collision[0]).toEqual([true, true, true, true, true, true]);
    });

    it('rolls no encounters on a deck laid over tall grass', () => {
      const map = sketch(['gggg', 'gggg', 'gggg', 'gggg', 'gggg']);
      map.plant(0, 0, 'bridge');
      const { tallGrass } = buildMapLayers(map, FRLG_TILESET);
      expect(tallGrass[2][1]).toBe(false);
      expect(tallGrass[2][2]).toBe(false);
    });

    /**
     * The top of a broadleaf's crown is drawn in the tile above its block. It
     * is art and nothing else: drawn over the figures and over any crown in
     * that row, clipped by the top of the map, and never a wall or a place a
     * figure could stand hidden.
     */
    it('draws the top of a crown in the row above the tree, and decides nothing there', () => {
      const map = sketch(['......', '......', '......', '......', '......', '......']);
      map.plant(1, 0, 'tree');
      map.plant(2, 3, 'tree');
      const alone = sketch(['......', '......', '......', '......', '......', '......']);
      alone.plant(1, 0, 'tree');
      const without = buildMapLayers(alone, FRLG_TILESET);
      const { brim, brimDepth, collision, crowned } = buildMapLayers(map, FRLG_TILESET);
      // The tree on the first row has nowhere to draw its brim, and is not refused.
      expect(brim.tiles[0].every((tile) => tile < 0)).toBe(true);
      // The lower tree's brim is the row above its crown, as wide as the tree.
      expect(brim.tiles[2].map((tile) => tile >= 0)).toEqual([false, false, true, true, true, false]);
      expect(brimDepth[2]).toEqual([0, 0, 5, 5, 5, 0]);
      // Over the upper tree's trunk, which is the wall it was before.
      expect(collision[2]).toEqual(without.collision[2]);
      expect(crowned[2]).toEqual(without.crowned[2]);
      expect(
        brimRuns({ brimDepth }, { left: 0, top: 0, right: 5, bottom: 5 }, 16),
      ).toEqual([{ x: 32, y: 43, width: 48, height: 5 }]);
    });

    it('refuses a prop that runs off the map rather than losing half of it', () => {
      const map = sketch(['...']);
      map.plant(2, 0, 'tree');
      expect(() => buildMapLayers(map, FRLG_TILESET)).toThrow(/runs off the map/);
    });
  });

  it('draws the same sketch from any catalogue', () => {
    const rows = ['WWWWW', 'W.gTW', 'W,,#W', 'WWWWW'];
    for (const catalogue of [CLASSIC_TILESET, OVERWORLD_TILESET, POKEMON_GROUND_TILESET, FRLG_TILESET]) {
      const layers = buildMapLayers(sketch(rows), catalogue);
      expect(layers.collision[1]).toEqual([true, false, false, true, true]);
      expect(layers.ground.tiles.every((row) => row.every((tile) => tile >= 0))).toBe(true);
    }
  });

  /**
   * A lane that turns a corner is whole on all four sides and missing only a
   * diagonal. The sheet has a tile for exactly that, and for a whole map's life
   * it was never drawn: only four neighbours were asked, so the corner came out
   * as plain fill and the fringe either side of it stopped dead in a notch.
   */
  it('turns a path round an inside corner with the corner the sheet draws for it', () => {
    const { ground } = buildMapLayers(
      sketch([
        '......',
        '.,,,,.',
        '.,,,,.',
        '.,,...',
        '.,,...',
        '......',
      ]),
      FRLG_TILESET,
    );
    const earth = FRLG_TILESET.materials.earth.roles;
    // 2,2 has earth on all four sides and grass only to its south-east.
    expect(ground.tiles[2][2]).toBe(earth['inner-se']);
    expect(ground.tiles[2][2]).not.toBe(earth.fill);
    // And a tile whole on every side, diagonals included, is still plain fill.
    const wide = buildMapLayers(sketch(['.....', '.,,,.', '.,,,.', '.,,,.', '.....']), FRLG_TILESET);
    expect(wide.ground.tiles[2][2]).toBe(earth.fill);
  });

  /**
   * A ford is a paler reach of the same river. Drawn with a bank against the
   * deep water either side of it, it read as a pool of its own and cut the
   * river into three; it is banked where it meets land and nowhere else.
   */
  it('draws no bank between a ford and the deep water it crosses', () => {
    const { ground } = buildMapLayers(
      sketch([
        '.......',
        'WWwwwWW',
        'WWwwwWW',
        'WWwwwWW',
        '.......',
      ]),
      FRLG_TILESET,
    );
    const ford = FRLG_TILESET.materials.ford.roles;
    const water = FRLG_TILESET.materials.water.roles;
    // The ford's west column meets deep water: mid-river it is plain shallows,
    // and at the banks an edge facing the land, never a corner.
    expect(ground.tiles[2][2]).toBe(ford.fill);
    expect(ground.tiles[1][2]).toBe(ford['edge-n']);
    expect(ground.tiles[3][2]).toBe(ford['edge-s']);
    // And the river beside it carries on as river.
    expect(ground.tiles[2][1]).toBe(water.fill);
    expect(ground.tiles[1][1]).toBe(water['edge-n']);
  });
});

describe('a landmark planted on a wood (a map made before the maker cleared one)', () => {
  /** A wood with a gym planted over its top edge: its roof on grass, its walls in the trees. */
  function gymOnTheWood(): MapSketch<PlayerMapPropName> {
    const rows = Array.from({ length: 16 }, (_, y) => (y >= 6 ? 'T'.repeat(16) : '.'.repeat(16)));
    const map = new MapSketch<PlayerMapPropName>({ width: 16, height: 16, fill: '.' });
    map.draw(0, 0, rows);
    map.plant(5, 3, 'gym');
    return map;
  }
  const gym = KANTO_TILESET.props.gym;
  const layers = buildMapLayers(gymOnTheWood(), PLAYER_MAP_TILESET);
  const lattice = PLAYER_MAP_TILESET.materials.tree.lattice!;

  it('draws no tip of a tree under it over its roof', () => {
    for (let y = 3; y < 3 + gym.height; y += 1) {
      for (let x = 5; x < 5 + gym.width; x += 1) {
        expect(layers.canopy.tiles[y][x], `${x},${y}`).toBe(-1);
      }
    }
  });

  it('draws no half of a tree round it: a tree it stands half on is a bush where it shows', () => {
    // The gym is 6 wide from column 5, so the trees in columns 4-5 and 10-11
    // are half under it.
    for (let y = 6; y < 3 + gym.height; y += 1) {
      expect(layers.overlay.tiles[y][4], `4,${y}`).toBe(lattice.stray);
      expect(layers.overlay.tiles[y][11], `11,${y}`).toBe(lattice.stray);
    }
  });

  it('keeps its collision: the wood under it is still as solid as it was', () => {
    expect(layers.collision[7][4]).toBe(true);
    expect(layers.collision[7][7]).toBe(true);
  });

  it('changes nothing on a map with no landmark on its wood', () => {
    const viridian = sketchViridianCity();
    const onWood = viridian.props().flatMap((planted) => {
      const prop = KANTO_TILESET.props[planted.name];
      return prop.cells.flatMap((cell, index) => {
        const x = planted.x + (index % prop.width);
        const y = planted.y + Math.floor(index / prop.width);
        return cell.tile >= 0 && !cell.canopy && viridian.materialAt(x, y) === 'tree' ? [`${planted.name}@${x},${y}`] : [];
      });
    });
    // Viridian City is the one shipped map drawn on the lattice: nothing of it stands in its wood.
    expect(onWood).toEqual([]);
  });
});

/**
 * Where two of a range's rock tiles meet: whole, as they meet inside one mound,
 * or one rock's rim or foot standing in front of the other. Anything else is a
 * seam - a plateau's flat top laid across a face - and the vale screen hunt of
 * 2 Dec 2026 found 994 of them.
 */
function rockSeams(terrain: readonly (readonly string[])[], overlay: readonly (readonly number[])[]): string[] {
  const mound = KANTO_TILESET.materials.cliff.mound!;
  const cellOf = new Map<number, [number, number]>();
  mound.forEach((row, r) => row.forEach((index, c) => cellOf.set(index, [r, c])));
  const last = mound.length - 1;
  const end = mound[0].length - 1;
  // Every pair of cells that sits side by side, or one over the other, in a whole mound.
  const across = new Set<string>();
  const down = new Set<string>();
  for (let width = 1; width <= 10; width += 1) {
    for (let height = 1; height <= 10; height += 1) {
      const rows = Array.from({ length: height + 2 }, (_r, y) =>
        Array.from({ length: width + 2 }, (_c, x) =>
          x > 0 && y > 0 && x <= width && y <= height ? 'C' : '.',
        ).join(''),
      );
      const whole = buildMapLayers(sketch(rows), KANTO_TILESET).overlay.tiles;
      for (let y = 1; y <= height; y += 1) {
        for (let x = 1; x <= width; x += 1) {
          if (x < width) across.add(`${whole[y][x]},${whole[y][x + 1]}`);
          if (y < height) down.add(`${whole[y][x]},${whole[y + 1][x]}`);
        }
      }
    }
  }
  const seams: string[] = [];
  for (let y = 0; y < terrain.length; y += 1) {
    for (let x = 0; x < terrain[y].length; x += 1) {
      if (terrain[y][x] !== 'cliff') continue;
      const [row, column] = cellOf.get(overlay[y][x]) ?? [-1, -1];
      if (terrain[y][x + 1] === 'cliff' && !across.has(`${overlay[y][x]},${overlay[y][x + 1]}`)) {
        const [, next] = cellOf.get(overlay[y][x + 1]) ?? [-1, -1];
        if (column !== end && next !== 0) seams.push(`${x},${y} across`);
      }
      if (terrain[y + 1]?.[x] === 'cliff' && !down.has(`${overlay[y][x]},${overlay[y + 1][x]}`)) {
        // The top of the rock below: a rim, or the face of a mound too short for one.
        const [below] = cellOf.get(overlay[y + 1][x]) ?? [-1, -1];
        if (row !== last && below !== 0 && below < last - 1) seams.push(`${x},${y} down`);
      }
    }
  }
  return seams;
}

describe('a range of rock', () => {
  const terrainOf = (rows: readonly string[]) =>
    rows.map((row) => [...row].map((letter) => (letter === 'C' ? 'cliff' : 'grass')));

  it('draws a rectangle as one whole mound, as it always has', () => {
    const rows = ['..........', '.CCCCCCCC.', '.CCCCCCCC.', '.CCCCCCCC.', '.CCCCCCCC.', '.CCCCCCCC.', '.CCCCCCCC.', '..........'];
    const { overlay } = buildMapLayers(sketch(rows), KANTO_TILESET);
    const mound = KANTO_TILESET.materials.cliff.mound!;
    expect(overlay.tiles[1][1]).toBe(mound[0][0]);
    expect(overlay.tiles[1][8]).toBe(mound[0][7]);
    expect(overlay.tiles[6][1]).toBe(mound[5][0]);
    expect(overlay.tiles[3][4]).toBe(mound[2][2]);
    expect(rockSeams(terrainOf(rows), overlay.tiles)).toEqual([]);
  });

  it('draws a range that widens and turns as rock in front of rock, never a slab across a face', () => {
    // The Peaks canyon's wall, four wide, with a spur two wide on its west side.
    const rows = [
      '..........',
      '....CCCC..',
      '....CCCC..',
      '....CCCC..',
      '..CCCCCC..',
      '..CCCCCC..',
      '..CCCCCC..',
      '..CCCCCC..',
      '..CCCCCC..',
      '....CCCC..',
      '....CCCC..',
      '....CCCC..',
      '..........',
    ];
    const { overlay, ground } = buildMapLayers(sketch(rows), KANTO_TILESET);
    expect(rockSeams(terrainOf(rows), overlay.tiles)).toEqual([]);
    // Where the spur stands behind the wall, what shows round the wall's rim is rock, not lawn.
    const rock = KANTO_TILESET.materials.cliff.mound![2][2];
    expect(ground.tiles[5][4]).toBe(rock);
    expect(ground.tiles[5][2]).not.toBe(rock);
  });

  it('draws every range in Greystone Vale without a seam', () => {
    const file = JSON.parse(readFileSync(new URL('./maps/greystoneVale.json', import.meta.url), 'utf8')) as MapFile;
    const { layers, terrain } = composeMapFile(file);
    // The outdoors: a cave's rock under it is another sheet's, drawn another way.
    const outdoors = terrain.slice(0, file.height).map((row) => row.slice(0, file.width));
    expect(rockSeams(outdoors, layers.overlay.tiles)).toEqual([]);
  });

  it('stands on the sea, the ice or the sand round it, not on a square of lawn', () => {
    const layers = buildMapLayers(
      sketch(['WWWWWWWW', 'WCCCCCCW', 'WCCCCCCW', 'WCCCCCCW', 'WCCCCCCW', 'WCCCCCCW', 'WWWWWWWW']),
      PLAYER_MAP_TILESET,
    );
    const sea = buildMapLayers(sketch(['WWW', 'WWW', 'WWW']), PLAYER_MAP_TILESET).ground.tiles[1][1];
    const lawn = buildMapLayers(sketch(['...', '...', '...']), PLAYER_MAP_TILESET).ground.tiles[1][1];
    expect(layers.ground.tiles[1][1]).toBe(sea);
    expect(layers.ground.tiles[1][1]).not.toBe(lawn);
    const iced = buildMapLayers(sketch(['iiiiiiii', 'iCCCCCCi', 'iCCCCCCi', 'iCCCCCCi', 'iCCCCCCi', 'iCCCCCCi', 'iiiiiiii']), PLAYER_MAP_TILESET);
    expect(iced.ground.tiles[5][6]).toBe(PLAYER_MAP_TILESET.materials.ice.roles.fill);
  });
});

describe('a beach', () => {
  it('meets turf with the sand road\'s own fringe, and the sea with its surf', () => {
    const { ground } = buildMapLayers(
      sketch(['.....', '.....', '~~~~~', '~~~~~', '~~~~~', 'WWWWW']),
      PLAYER_MAP_TILESET,
    );
    const sand = PLAYER_MAP_TILESET.materials.sand.roles;
    const beach = PLAYER_MAP_TILESET.materials.beach.roles;
    expect(ground.tiles[2][2]).toBe(sand['edge-n']);
    // In the middle of the sands it is beach, and by the sea the surf is drawn.
    expect(ground.tiles[3][2]).toBe(beach.fill);
    expect(ground.tiles[4][2]).not.toBe(sand['edge-s']);
  });
});
