import { tileReader, withDoorway, type PropDefinition } from '../world/tileset/catalogue';
import { COLOSSEUM_IN_PIECE, RAID_ARENA_CROWD, RAID_ARENA_PIECES, RAID_ARENA_SHEET_SIZE, TUNNEL_CELLS } from './generated/raidArenaPieces';

/**
 * THE RAID ARENA's outside, drawn by `scripts/draw-raid-arena.mjs` onto
 * `public/assets/raid-arena.png`: a colosseum at the top of an avenue of stone
 * statues of the three Kanto fossils, the Pokémon that died out (the captain's
 * pick of 30 Nov 2026, from the first-hour plan). The building is real geometry
 * painted in FireRed's conventions, the statues are carved from FireRed's own
 * fronts, and the four statues stand over each other and over the colosseum's
 * front, so the five are one piece. Every piece's collision is
 * read off its art by the script (`generated/raidArenaPieces.ts`). Numbered
 * from 19000, clear of every other sheet the loader fetches (`catalogue.test.ts`
 * holds the whole list apart).
 */
export const RAID_ARENA_SHEET = {
  imagePath: 'assets/raid-arena.png',
  ...RAID_ARENA_SHEET_SIZE,
} as const;

export const RAID_ARENA_SHEET_SOURCE = tileReader(
  { textureKey: 'raidArena', ...RAID_ARENA_SHEET },
  19000,
);

export { COLOSSEUM_IN_PIECE, RAID_ARENA_PIECES };

export type RaidArenaPieceName = keyof typeof RAID_ARENA_PIECES;

/**
 * The stands' crowd, drawn by the same script onto a picture of its own, a
 * frame a layer: a scattering, a crowd, a full house. The harbour lays the one a
 * save has earned over the colosseum (`arenaCrowd.ts`'s `crowdShare`).
 */
export const RAID_ARENA_CROWD_SHEET = {
  textureKey: 'raidArenaCrowd',
  imagePath: 'assets/raid-arena-crowd.png',
  ...RAID_ARENA_CROWD,
} as const;

/**
 * A piece as a landmark, each cell as the script read it off the art: nothing
 * drawn is the ground showing through, a thin stroke of drawing is walked over
 * (or, on the colosseum's far side, stands against the wood and is solid with
 * it), and anything thicker is solid.
 */
function piece(label: string, name: RaidArenaPieceName): PropDefinition {
  const place = RAID_ARENA_PIECES[name];
  return {
    label,
    width: place.width,
    height: place.height,
    cells: Array.from({ length: place.width * place.height }, (_cell, index) => {
      const x = index % place.width;
      const y = Math.floor(index / place.width);
      const kind = place.cells[y][x];
      return kind === ' '
        ? { tile: -1, solid: false }
        : { tile: RAID_ARENA_SHEET_SOURCE.at(place.column + x, place.row + y), solid: kind === '#' || kind === '^' };
    }),
  };
}

/**
 * THE RAID ARENA itself, 27x26: the colosseum, 23x15, two tiles in from its
 * west edge, with a stone AERODACTYL either side of its tunnel and OMASTAR and
 * KABUTOPS half way down FOSSIL AVENUE, drawn as one picture so each stands in
 * front of what is behind it. The tunnel's mouth, the three middle tiles of
 * the colosseum's bottom row, is its doorway.
 */
export const RAID_ARENA_BUILDING: PropDefinition = withDoorway(
  piece('raid arena', 'arena'),
  TUNNEL_CELLS.map(([x, y]) => [x, y] as const),
);

/** The fire bowls' four frames, in order: the first is the still one a map holds. */
const FIRE_BOWL_FRAMES = ['fireBowl0', 'fireBowl1', 'fireBowl2', 'fireBowl3'] as const;

/**
 * A fire bowl on a stone post, either side of the avenue at its head and its
 * foot. It stands on one tile, the post's foot, and its bowl and its fire are
 * drawn in the row above as a brim, over whoever walks behind it - a lamp's
 * shape (`promenadePost`).
 */
export const FIRE_BOWL: PropDefinition = {
  label: 'fire bowl',
  width: 1,
  height: 1,
  cells: [{ tile: RAID_ARENA_SHEET_SOURCE.at(RAID_ARENA_PIECES.fireBowl0.column, RAID_ARENA_PIECES.fireBowl0.row + 1), solid: true }],
  brim: { tiles: [RAID_ARENA_SHEET_SOURCE.at(RAID_ARENA_PIECES.fireBowl0.column, RAID_ARENA_PIECES.fireBowl0.row)], depth: 16 },
};

/**
 * How long each of the fire's frames shows: FireRed's own pace for every tile
 * it animates (sixteen frames of its sixty a second), so the fire keeps time
 * with the sea and the flowers rather than flickering on a clock of its own.
 */
export const FIRE_BOWL_FRAME_MS = 267;

/**
 * The fire's frames as the harbour's tile animation takes them
 * (`world/tileAnimation.ts`): the still tile a layer holds, and the tile of
 * each frame in turn, the still one first.
 */
export const FIRE_BOWL_ANIMATION = {
  still: RAID_ARENA_SHEET_SOURCE.at(RAID_ARENA_PIECES.fireBowl0.column, RAID_ARENA_PIECES.fireBowl0.row),
  frames: FIRE_BOWL_FRAMES.map((frame) => RAID_ARENA_SHEET_SOURCE.at(RAID_ARENA_PIECES[frame].column, RAID_ARENA_PIECES[frame].row)),
  frameMs: FIRE_BOWL_FRAME_MS,
} as const;

/** One length of the red runner from the tunnel down the avenue, three tiles across: walked on. */
function runnerRow(label: string, name: 'runner' | 'runnerFoot'): PropDefinition {
  const place = RAID_ARENA_PIECES[name];
  return {
    label,
    width: place.width,
    height: 1,
    cells: Array.from({ length: place.width }, (_cell, x) => ({
      tile: RAID_ARENA_SHEET_SOURCE.at(place.column + x, place.row),
      solid: false,
    })),
  };
}

export const RAID_ARENA_RUNNER = runnerRow('arena runner', 'runner');
export const RAID_ARENA_RUNNER_FOOT = runnerRow('arena runner', 'runnerFoot');
