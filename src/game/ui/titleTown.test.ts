import { describe, expect, it } from 'vitest';
import { WORLD_MAPS } from '../worldMap';
import { TITLE_TOWN } from './titleScenery';
import { cutTitleTown, TITLE_TOWN_BAND } from './titleTown';

describe('the town behind the title', () => {
  it('is the band of Viridian City the map draws today: if not, run `npx vite-node tools/title/bakeTitleTown.mts`', () => {
    expect(TITLE_TOWN_BAND).toEqual(cutTitleTown(WORLD_MAPS[TITLE_TOWN.map]));
  });

  it('is the band TITLE_TOWN names, every row the width of the town', () => {
    expect(TITLE_TOWN_BAND).toMatchObject({ map: TITLE_TOWN.map, top: TITLE_TOWN.top, rows: TITLE_TOWN.rows });
    for (const layer of TITLE_TOWN_BAND.layers) {
      expect(layer.tiles).toHaveLength(TITLE_TOWN.rows);
      expect(layer.tiles.every((row) => row.length === TITLE_TOWN_BAND.width)).toBe(true);
    }
  });
});
