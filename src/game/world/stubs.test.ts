import { describe, expect, it } from 'vitest';
import { readPng } from '../../../tools/tileset/tileSheet.mjs';
import { getWorldMap } from '../worldMap';
import valeFile from './maps/greystoneVale.json';
import type { MapFile } from './mapFile';
import { PLAYER_MAP_TILESET } from './tileset/playerMapTileset';
import { STANDING_STONE_SOURCE } from './tileset/standingStoneSheet';

/**
 * Rosa, on her phone in THE WEST BANK (usability test, 12 Dec 2026): a step
 * was stopped dead by "a tiny brown thing in the grass" - the CC0 sheet's small
 * stump at (134,165), a stub a few pixels high on a tile of bare grass, and
 * solid. It is still solid, because the vale's exits and lanes are walled with
 * stumps on purpose; it is drawn to fill its tile, so it reads as the wall it is.
 */
describe('the small stumps', () => {
  const vale = getWorldMap('greystone-vale');
  const file = valeFile as unknown as MapFile;
  const sheet = readPng(new URL('../../../public/assets/standing-stones.png', import.meta.url).pathname) as {
    width: number;
    height: number;
    data: Uint8Array;
  };
  const { source } = STANDING_STONE_SOURCE;

  /** The opaque pixels of one tile of the painted sheet, by row. */
  const inkOf = (tile: number) => {
    const index = tile - source.firstIndex;
    const left = (index % source.columns) * 16;
    const top = Math.floor(index / source.columns) * 16;
    return Array.from({ length: 16 }, (_row, y) =>
      Array.from({ length: 16 }, (_column, x) => sheet.data[((top + y) * sheet.width + left + x) * 4 + 3] > 0),
    );
  };

  it("are still the wall they were: Rosa's, north of where she stood, and every one the vale stands", () => {
    expect(file.buildings).toContainEqual({ x: 134, y: 165, kind: 'stump' });
    const stubs = file.buildings.filter((b) => b.kind === 'stump' || b.kind === 'dead-stump');
    expect(stubs.length).toBeGreaterThan(0);
    expect(stubs.filter((b) => !vale.collision[b.y][b.x])).toEqual([]);
  });

  it.each(['stump', 'deadStump'] as const)('%s is painted to fill its tile, as a wall is', (name) => {
    const prop = PLAYER_MAP_TILESET.props[name];
    expect(prop.cells).toHaveLength(1);
    expect(prop.cells[0].solid).toBe(true);
    expect(prop.cells[0].tile).toBeGreaterThanOrEqual(source.firstIndex);
    expect(prop.cells[0].tile).toBeLessThan(source.firstIndex + source.columns * source.rows);
    const ink = inkOf(prop.cells[0].tile);
    expect(ink.length).toBe(16);
    // Edge to edge across its foot, and most of the tile inked: the CC0 stub
    // it replaces inked well under a third of its tile and touched no edge.
    expect(ink.some((row) => row[0] && row[15])).toBe(true);
    expect(ink[15].some(Boolean)).toBe(true);
    expect(ink.flat().filter(Boolean).length).toBeGreaterThan(256 * 0.6);
  });
});
