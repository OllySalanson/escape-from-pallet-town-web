import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readPng } from '../../../tools/tileset/tileSheet.mjs';
import { PIT_TIERS } from './arenaHall';
import { paintPodium, paintTier } from './arenaPit';
import { paintStands } from './arenaStands';
import {
  ARENA_PODIUM_TEXTURE,
  ARENA_STANDS_TEXTURE,
  ARENA_STILL_TEXTURES,
  ARENA_STILL_TIERS,
  arenaStillPath,
  arenaTierTexture,
  cellsFromMask,
} from './arenaStillArt';
import { ARENA_STILL_CELLS } from './generated/arenaStillCells';
import { SPARSE_CELL, inkedCells } from './sparsePicture';
import type { PaintedPicture } from '../world/minimap';

/**
 * THE RAID ARENA's still pictures are loaded, not painted, so each file must
 * be what its painter paints: a painter changed without
 * `npx vite-node scripts/draw-arena-still.mts` run again is a hall that looks
 * as it did before the change.
 */
const PAINTERS: Readonly<Record<string, () => PaintedPicture>> = {
  [ARENA_STANDS_TEXTURE]: paintStands,
  [ARENA_PODIUM_TEXTURE]: paintPodium,
  ...Object.fromEntries(Array.from({ length: PIT_TIERS }, (_tier, tier) => [arenaTierTexture(tier), () => paintTier(tier)])),
};

const shipped = (texture: string) =>
  readPng(new URL(`../../../public/${arenaStillPath(texture)}`, import.meta.url).pathname) as {
    width: number;
    height: number;
    data: Uint8Array;
  };

describe("THE RAID ARENA's still pictures", () => {
  it('are every ring of steps the pit has, the podium and the stands', () => {
    expect(ARENA_STILL_TIERS).toBe(PIT_TIERS);
    expect([...ARENA_STILL_TEXTURES].sort()).toEqual(Object.keys(PAINTERS).sort());
  });

  it.each(ARENA_STILL_TEXTURES)('ships %s as its painter paints it, byte for byte, and the squares of it with ink', (texture) => {
    const painted = PAINTERS[texture]();
    const file = shipped(texture);
    expect([file.width, file.height]).toEqual([painted.width, painted.height]);
    // Compared whole rather than pixel by pixel: one expectation, not a million.
    expect(Buffer.compare(Buffer.from(file.data), Buffer.from(painted.data.buffer))).toBe(0);
    expect(cellsFromMask(ARENA_STILL_CELLS[texture], SPARSE_CELL)).toEqual(
      inkedCells(painted.data, painted.width, painted.height),
    );
  });

  it('is loaded by the boot, so the hall has nothing to paint', () => {
    const boot = readFileSync(new URL('../scenes/BootScene.ts', import.meta.url), 'utf8');
    expect(boot).toMatch(/for \(const texture of ARENA_STILL_TEXTURES\) \{\s+art\.image\(texture, arenaStillPath\(texture\)\);/);
  });
});
