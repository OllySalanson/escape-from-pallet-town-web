import type { GridPosition } from '../movement/gridMovement';

/**
 * The pictures of THE RAID ARENA's hall that are the same for every save and
 * every visit: the stands round it, and the pit's podium and its four rings of
 * steps. Each has a painter (`paintStands` in `arenaStands.ts`, `paintPodium`
 * and `paintTier` in `arenaPit.ts`), and `scripts/draw-arena-still.mts` writes
 * what it paints to a file of its own, which the boot loads (`BootScene`). So
 * the hall stands them up rather than painting their 3.6 million pixels as the
 * player walks in, which was two and a half seconds of one frame at NEW GAME on
 * a phone at a quarter of a laptop's speed (the phone hunt, 9 Dec 2026).
 * `arenaStillArt.test.ts` holds each file to its painter, byte for byte, and
 * the squares of each with anything in them to `generated/arenaStillCells.ts`.
 *
 * Nothing here may import a painter: the boot is in the game's first part,
 * and a painter would bring the hall into it (`laterScenes.ts`).
 */
export const ARENA_STANDS_TEXTURE = 'arena-stands';
export const ARENA_PODIUM_TEXTURE = 'arena-podium';
export const arenaTierTexture = (tier: number): string => `arena-tier-${tier}`;
/** How many rings of steps the pit has: `PIT_TIERS` in `arenaHall.ts`, which the test holds this to. */
export const ARENA_STILL_TIERS = 4;

/** Every still picture's texture, each loaded from `assets/<texture>.png`. */
export const ARENA_STILL_TEXTURES: readonly string[] = [
  ARENA_STANDS_TEXTURE,
  ARENA_PODIUM_TEXTURE,
  ...Array.from({ length: ARENA_STILL_TIERS }, (_tier, tier) => arenaTierTexture(tier)),
];

export const arenaStillPath = (texture: string): string => `assets/${texture}.png`;

/**
 * The squares of a picture with anything in them (`SPARSE_CELL` square), from
 * a mask of one character a square, `#` for ink, a line a row: what
 * `generated/arenaStillCells.ts` holds for each still picture.
 */
export function cellsFromMask(mask: string, cell: number): readonly GridPosition[] {
  const cells: GridPosition[] = [];
  mask.split('\n').forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === '#') {
        cells.push({ x: x * cell, y: y * cell });
      }
    }
  });
  return cells;
}

/** The mask `cellsFromMask` reads, for a picture's inked squares. */
export function maskFromCells(cells: readonly GridPosition[], width: number, height: number, cell: number): string {
  const columns = Math.ceil(width / cell);
  const rows = Array.from({ length: Math.ceil(height / cell) }, () => Array<string>(columns).fill('.'));
  for (const { x, y } of cells) {
    rows[y / cell][x / cell] = '#';
  }
  return rows.map((row) => row.join('')).join('\n');
}
