import { tileReader, type PropDefinition } from './catalogue';

/**
 * The vale's strange stones: a tall standing stone with a shorter one leaning on
 * it, painted in FireRed's conventions by `scripts/draw-standing-stones.mts`
 * because FireRed has none (provenance: `public/assets/ASSET_PROVENANCE.md`).
 * Map files planted Birth Island's triangle under this name, and it read as a
 * hole in the picture (the vale screen hunt, 2 Dec 2026).
 *
 * Numbered from 33000, clear of every other sheet the loader fetches
 * (`catalogue.test.ts` holds the whole list apart).
 */
export const STANDING_STONE_SOURCE = tileReader(
  { textureKey: 'standingStones', imagePath: 'assets/standing-stones.png', columns: 4, rows: 2 },
  33000,
);

/**
 * Two tiles by two, as the triangle it replaces stood: the stones' heads are
 * drawn over the player, who passes behind them, and their feet are the wall.
 */
export const STANDING_STONE: PropDefinition = {
  label: 'standing stone',
  width: 2,
  height: 2,
  cells: [
    { tile: STANDING_STONE_SOURCE.at(0, 0), solid: false, canopy: true, walkedUnder: true },
    { tile: STANDING_STONE_SOURCE.at(1, 0), solid: false, canopy: true, walkedUnder: true },
    { tile: STANDING_STONE_SOURCE.at(0, 1), solid: true },
    { tile: STANDING_STONE_SOURCE.at(1, 1), solid: true },
  ],
};

/**
 * The two small stumps a map file plants (`stump`, `dead-stump`), painted beside
 * the stones and solid as they always were. The CC0 sheet's own were a stub a
 * few pixels high on a tile of bare grass, and Rosa's step was stopped dead by
 * one she took for something in the grass (THE WEST BANK, usability test, 12
 * Dec 2026). These fill their tile, so the wall is drawn where the wall is.
 */
export const SMALL_STUMP: PropDefinition = {
  label: 'stump',
  width: 1,
  height: 1,
  cells: [{ tile: STANDING_STONE_SOURCE.at(2, 1), solid: true }],
};

/** The dead one: weathered grey, its face split across. */
export const DEAD_SMALL_STUMP: PropDefinition = {
  label: 'stump',
  width: 1,
  height: 1,
  cells: [{ tile: STANDING_STONE_SOURCE.at(3, 1), solid: true }],
};
