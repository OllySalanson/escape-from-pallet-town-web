import { tileReader, type TileSource } from './catalogue';
import { TILE_ANIMATION_SOURCE } from '../tileAnimation';
import { FRLG_TILESET } from './frlgTileset';
import { BASE_SHEET_SOURCE } from '../../base/baseSheet';
import { HOME_SHEET_SOURCE } from '../../base/homeSheet';
import { KANTO_SHEET_SOURCE } from './kantoTileset';
import { TOWN_SHEET_SOURCE } from './townSheet';
import { AREA_SHEET_SOURCE } from './areaSheet';
import { ICE_SHEET_SOURCE } from './iceSheet';
import { EMBER_SHEET_SOURCE } from './emberSheet';
import { BOARDS_SHEET_SOURCE } from './boardsSheet';
import { STANDING_STONE_SOURCE } from './standingStoneSheet';
import { SHIP_SHEET_SOURCE } from './shipSheet';
import { HIDEOUT_SHEET_SOURCE } from './hideoutSheet';
import { GYM_SHEET_SOURCE } from './gymSheet';
import { RAID_ARENA_SHEET_SOURCE } from '../../base/raidArenaSheet';
import { ARENA_HALL_SOURCE } from '../../base/arenaHallSheet';
import { PROMENADE_SHEET_SOURCE } from '../../base/promenadeSheet';
import { GAME_CORNER_SHEET_SOURCE } from '../../base/gameCornerSheet';
import { DOJO_SHEET_SOURCE } from '../../base/dojoSheet';
import { LIBRARY_SHEET_SOURCE } from '../../base/librarySheet';
import { OVERWORLD } from './overworldSheet';

/**
 * The images the game draws maps from, and where each one's tiles sit in the
 * shared numbering a map's layers use.
 *
 * Two sheets, and the split between them is not a matter of taste. The shipped
 * `tileset.png` is GBA Pokemon art - 91% of its colours are exact 15-bit GBA
 * values, and its grass sits at hue 152. ArMM1998's CC0 `Overworld.png` is hue
 * 123 and 11%: a different colour of green, not a different shade. So the two
 * grounds cannot meet. Objects can: `character.png`, the sprite every figure in
 * the game is drawn from, comes from the Zelda-like pack and has stood on GBA
 * grass since the first commit without anyone noticing.
 *
 * Hence the rule the catalogues keep: **ground from one family, objects from
 * either.** The first indices are round numbers with a wide gap so a tile
 * number in a dump says at a glance which sheet it came from.
 */
export const CLASSIC = tileReader(
  { textureKey: 'classicTiles', imagePath: 'assets/tileset.png', columns: 8, rows: 13 },
  0,
);

export { OVERWORLD };

/**
 * Every image the loader has to fetch, whatever any one map uses.
 *
 * The FireRed/LeafGreen sheet numbers itself, declared beside its own catalogue
 * because that is where its dimensions are known. Any catalogue may compose any
 * of these, so no two spans here may overlap - `catalogue.test.ts` holds that
 * for the whole list rather than for the catalogues that happen to exist.
 */
export const TILE_SOURCES: readonly TileSource[] = [
  CLASSIC.source,
  OVERWORLD.source,
  ...FRLG_TILESET.sources,
  // The base's own cuts - its rooms and Bill's cottage (`base/baseSheet.ts`).
  BASE_SHEET_SOURCE.source,
  // Kanto's own outdoor pieces - the route conifer, the town fence and paving,
  // Viridian's buildings (`kantoTileset.ts`).
  KANTO_SHEET_SOURCE.source,
  // The player's own house, drawn from FireRed's interior tileset (`base/homeSheet.ts`).
  HOME_SHEET_SOURCE.source,
  // Kanto's town buildings, cut from FireRed's own maps (`townSheet.ts`).
  TOWN_SHEET_SOURCE.source,
  // The insides of a player's buildings, cut from FireRed's own rooms
  // (`areaSheet.ts`).
  AREA_SHEET_SOURCE.source,
  // A cave dressed as ice: FireRed's Icefall Cave (`iceSheet.ts`).
  ICE_SHEET_SOURCE.source,
  // A cave dressed as a volcano: FireRed's Mt. Ember (`emberSheet.ts`).
  EMBER_SHEET_SOURCE.source,
  // A boardwalk: FireRed's plank decking (`boardsSheet.ts`).
  BOARDS_SHEET_SOURCE.source,
  // The vale's strange stones, painted for it (`standingStoneSheet.ts`).
  STANDING_STONE_SOURCE.source,
  // The Wreck, and her hold dressed as FireRed's S.S. Anne (`shipSheet.ts`).
  SHIP_SHEET_SOURCE.source,
  // A room dressed as the Rocket Hideout or the Power Plant (`hideoutSheet.ts`).
  HIDEOUT_SHEET_SOURCE.source,
  // A room dressed as Cerulean Gym or Fuchsia Gym (`gymSheet.ts`).
  GYM_SHEET_SOURCE.source,
  // FireRed's own tile animations for the ground sheets' sea, surf and
  // flowers (`world/tileAnimation.ts`).
  TILE_ANIMATION_SOURCE.source,
  // THE RAID ARENA's own front (`base/raidArenaSheet.ts`).
  RAID_ARENA_SHEET_SOURCE.source,
  // THE PROMENADE's own art and THE GAME CORNER's front (`base/promenadeSheet.ts`),
  // and the Game Corner's two rooms (`base/gameCornerSheet.ts`).
  PROMENADE_SHEET_SOURCE.source,
  GAME_CORNER_SHEET_SOURCE.source,
  // THE BATTLE ARENA's room, Saffron's Fighting Dojo (`base/dojoSheet.ts`).
  DOJO_SHEET_SOURCE.source,
  ARENA_HALL_SOURCE.source,
  // THE GREAT LIBRARY: its front and its room, drawn for it (`base/librarySheet.ts`).
  LIBRARY_SHEET_SOURCE.source,
];
