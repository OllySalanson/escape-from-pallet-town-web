import type { WorldMapDefinition } from '../worldMap';
import { TITLE_TOWN } from './titleScenery';
import baked from './generated/titleTown.json';

/**
 * The band of Viridian City the title drifts over (`TITLE_TOWN`), as tiles.
 *
 * The title used to build the whole of Viridian City for it - its sketch,
 * collision, figures and doors - to draw 31 rows of five layers: half a second
 * of the boot on a laptop, before anything was on the screen (6 Dec 2026). The
 * band is cut from the map once, by `tools/title/bakeTitleTown.mts`, into
 * `generated/titleTown.json`, and `titleTown.test.ts` fails a file that is not
 * what the map draws. The file is generated: never edit or hand-merge it; run
 * the tool again.
 */
export interface TitleTownBand {
  readonly map: string;
  readonly top: number;
  readonly rows: number;
  /** The whole map's width in tiles: the band runs the width of the town. */
  readonly width: number;
  /** The sheets the tiles are drawn from, as the map registers them. */
  readonly sources: readonly { readonly textureKey: string; readonly firstIndex: number }[];
  /** Ground, overlay, detail, canopy and brim, bottom first: each tile, and its tint (-1 for none). */
  readonly layers: readonly { readonly name: string; readonly tiles: number[][]; readonly tints: number[][] }[];
}

/** The layers the title draws, bottom first. */
const TITLE_LAYERS = ['ground', 'overlay', 'detail', 'canopy', 'brim'] as const;

/** The band, cut from the map as it is built today: what the tool writes and the test compares. */
export function cutTitleTown(map: WorldMapDefinition): TitleTownBand {
  const rows = (grid: readonly (readonly number[])[]): number[][] =>
    grid.slice(TITLE_TOWN.top, TITLE_TOWN.top + TITLE_TOWN.rows).map((row) => [...row]);
  return {
    map: TITLE_TOWN.map,
    top: TITLE_TOWN.top,
    rows: TITLE_TOWN.rows,
    width: map.width,
    sources: map.tileset.sources.map(({ textureKey, firstIndex }) => ({ textureKey, firstIndex })),
    layers: TITLE_LAYERS.map((name) => ({ name, tiles: rows(map.layers[name].tiles), tints: rows(map.layers[name].tints) })),
  };
}

/** The band as the game ships it. */
export const TITLE_TOWN_BAND: TitleTownBand = baked;
