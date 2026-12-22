import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import {
  CANOPY_BAND,
  CAPTION_BAND,
  FIGURE_BAND,
  FLOOR_FURNITURE_DEPTH,
  HARBOUR_CLOUD_DEPTH,
  HARBOUR_CLOUD_SPILL_DEPTH,
  HARBOUR_FREEZE_DEPTH,
  INTERIOR_DIM_DEPTH,
  MARKER_BAND,
  NIGHT_WASH_OVER,
  ON_AIR_BEAM_DEPTH,
  RAID_CLOUD_DEPTH,
  RAID_CLOUD_SPILL_DEPTH,
  RAID_NIGHT_DEPTH,
  RAID_NIGHT_LIGHTS_DEPTH,
  RAIN_DEPTH,
  ROOF_BAND,
  SPEECH_DEPTH,
  TERRAIN_DEPTH,
  WATCH_SHADING_DEPTH,
  atRow,
  overTheTrees,
} from './depths';
import { getWorldMap, worldMapIds } from '../worldMap';
import { PLAYER_MARKER_DEPTH } from './characterPresentation';
import { WASH_DEPTH } from '../base/harbourNight';

/** Maps are at most this tall, so a row offset must never reach the next band. */
const TALLEST_MAP_ROWS = 64;

describe('what is drawn over what on the overworld', () => {
  it('puts a caption over the art it explains and under everyone on the map', () => {
    expect(TERRAIN_DEPTH).toBeLessThan(WATCH_SHADING_DEPTH);
    expect(WATCH_SHADING_DEPTH).toBeLessThan(MARKER_BAND);
    expect(MARKER_BAND).toBeLessThan(CAPTION_BAND);
    // The rule the whole finding turns on: writing may never cover a figure,
    // and least of all the player or the hunter.
    expect(CAPTION_BAND).toBeLessThan(FIGURE_BAND);
  });

  it('lays a rug in the house over the floor and its three tile layers, under everything that stands', () => {
    // The base draws its ground, overlay and detail layers at rows 0 to 2 of the terrain band.
    expect(atRow(TERRAIN_DEPTH, 2)).toBeLessThan(FLOOR_FURNITURE_DEPTH);
    expect(FLOOR_FURNITURE_DEPTH).toBeLessThan(WATCH_SHADING_DEPTH);
  });

  it('keeps a whole map of row offsets inside its own band', () => {
    for (const band of [MARKER_BAND, CAPTION_BAND, FIGURE_BAND]) {
      expect(atRow(band, 0)).toBe(band);
      expect(atRow(band, TALLEST_MAP_ROWS)).toBeLessThan(band + 0.1);
    }
    expect(atRow(MARKER_BAND, TALLEST_MAP_ROWS)).toBeLessThan(CAPTION_BAND);
    expect(atRow(CAPTION_BAND, TALLEST_MAP_ROWS)).toBeLessThan(FIGURE_BAND);
    // The player's head chevron clears every figure on the map, which is what
    // keeps the player findable when someone is standing in front of them.
    expect(atRow(FIGURE_BAND, TALLEST_MAP_ROWS)).toBeLessThan(PLAYER_MARKER_DEPTH);
  });

  it('sorts within a band so the southern object is drawn in front', () => {
    expect(atRow(FIGURE_BAND, 9)).toBeLessThan(atRow(FIGURE_BAND, 10));
  });

  it('lays the harbour’s cloud over everybody under it, and its edge under everybody beside it', () => {
    // Over the frozen square's people, crowns and roofs, and over the grey of it.
    expect(atRow(FIGURE_BAND, TALLEST_MAP_ROWS)).toBeLessThan(HARBOUR_FREEZE_DEPTH);
    expect(CANOPY_BAND).toBeLessThan(HARBOUR_FREEZE_DEPTH);
    expect(HARBOUR_FREEZE_DEPTH).toBeLessThan(HARBOUR_CLOUD_DEPTH);
    // Under the rain and the player's own chevron, so a player at its edge is never lost.
    expect(HARBOUR_CLOUD_DEPTH).toBeLessThan(RAIN_DEPTH);
    expect(HARBOUR_CLOUD_DEPTH).toBeLessThan(PLAYER_MARKER_DEPTH);
    // The edge spilt over open ground: over the night's wash, under every caption and figure.
    expect(WASH_DEPTH).toBeLessThan(HARBOUR_CLOUD_SPILL_DEPTH);
    expect(HARBOUR_CLOUD_SPILL_DEPTH).toBeLessThan(CAPTION_BAND);
  });

  it('lays a raid’s night over the map’s own art and under everything the raid says', () => {
    // Over the ground, its overlay and its detail, where the buildings are drawn.
    expect(atRow(TERRAIN_DEPTH, 2)).toBeLessThan(RAID_NIGHT_DEPTH);
    expect(RAID_NIGHT_DEPTH).toBeLessThan(RAID_NIGHT_LIGHTS_DEPTH);
    // Under a trainer's watched lane and a room's dim, and every mark from the
    // vale's first row down: a mark is its band plus its row, so a wash laid
    // where the harbour's is washed the finds of the vale's north alone.
    expect(RAID_NIGHT_LIGHTS_DEPTH).toBeLessThan(WATCH_SHADING_DEPTH);
    expect(RAID_NIGHT_LIGHTS_DEPTH).toBeLessThan(INTERIOR_DIM_DEPTH);
    expect(RAID_NIGHT_LIGHTS_DEPTH).toBeLessThan(atRow(MARKER_BAND, 0));
    // What stands over it takes it again as a copy a hair over its own art,
    // and that copy stays under whatever is next above: a crown under a lid,
    // a lid under the cloud, the cloud's edge under every caption.
    expect(CANOPY_BAND + NIGHT_WASH_OVER).toBeLessThan(ROOF_BAND);
    expect(ROOF_BAND + 0.01 + NIGHT_WASH_OVER).toBeLessThan(RAID_CLOUD_DEPTH);
    expect(RAID_CLOUD_SPILL_DEPTH + NIGHT_WASH_OVER).toBeLessThan(CAPTION_BAND);
  });

  it('stands the beam on a player on air in front of everything behind them, under the rain and their own chevron', () => {
    expect(atRow(FIGURE_BAND, TALLEST_MAP_ROWS)).toBeLessThan(ON_AIR_BEAM_DEPTH);
    expect(CANOPY_BAND).toBeLessThan(ON_AIR_BEAM_DEPTH);
    expect(ROOF_BAND).toBeLessThan(ON_AIR_BEAM_DEPTH);
    expect(ON_AIR_BEAM_DEPTH).toBeLessThan(RAIN_DEPTH);
    expect(ON_AIR_BEAM_DEPTH).toBeLessThan(PLAYER_MARKER_DEPTH);
    // Under a speech bubble and a "!" over a head (`base/speechBubble.ts`, `drawEmoteBubble`), so neither is dotted by it.
    expect(ON_AIR_BEAM_DEPTH).toBeLessThan(SPEECH_DEPTH);
  });

  it('says every word over every light and mark, on the last row of the tallest map', async () => {
    const tallest = Math.max(...worldMapIds().map((id) => getWorldMap(id).height));
    // Which is what an offset for its row and nothing else does not do.
    expect(atRow(CANOPY_BAND, tallest)).toBeGreaterThan(SPEECH_DEPTH);
    for (const row of [0, TALLEST_MAP_ROWS, tallest]) {
      expect(overTheTrees(row)).toBeGreaterThanOrEqual(CANOPY_BAND);
      // A mark over a head is over a light on the ground, and what is pictured on its card is over the card.
      expect(overTheTrees(row)).toBeLessThan(overTheTrees(row, 0.1));
      expect(overTheTrees(row, 0.1) + 0.0001).toBeLessThan(SPEECH_DEPTH);
    }
    const scene = await readFile(new URL('../scenes/WorldScene.ts', import.meta.url), 'utf8');
    expect(scene).not.toMatch(/atRow\(CANOPY_BAND/);
  });

  it('is the only place the overworld names a depth', async () => {
    const scene = await readFile(new URL('../scenes/WorldScene.ts', import.meta.url), 'utf8');

    // A raw `setDepth(3 + y / 1000)` is how captions ended up above the player
    // in the first place: three call sites, three opinions. Every band in the
    // scene comes from here now, so the rule is changed once or not at all.
    expect(scene).not.toMatch(/setDepth\(\s*\d+(\.\d+)?\s*\+/);
    expect(scene.match(/atRow\(/g)?.length ?? 0).toBeGreaterThan(10);
  });
});
