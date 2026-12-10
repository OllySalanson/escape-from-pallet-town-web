import type { GridPosition } from '../movement/gridMovement';
import type { StepCosts } from './mapStructure';

/**
 * **The compass walks the road, not the grass.**
 *
 * The compass (`raidCompass.ts`) points a few steps along the walk to where
 * the raid is going. That walk was the shortest one, and the shortest one on
 * the vale cuts straight across tall grass wherever there is any: a new
 * friend who did nothing but follow it met twelve wild fights between a job
 * and its gate, and in their second raid it walked a level-5 team onto the
 * glittering patch beside the walk, where a level-7 Farfetch'd was waiting
 * (fresh-player playtest, 2 Dec 2026). Both raids ended in a wipe nothing on
 * screen had warned of.
 *
 * So the walk it points along is the cheapest one, stepping onto a tile of tall
 * grass priced at `GRASS_STEP_COST` plain steps: a road a few steps longer
 * beats wading, and where the grass is the only way through, through it goes.
 * The shimmering patch is priced at `SHIMMER_STEP_COST`, so the compass never
 * leads onto it: it is gone for, never trodden on (`shimmer.ts`). So is the
 * ground a guard still standing above a fresh team's level holds, its tile and
 * its reach (`guards.ts`, `outlevelsAFreshTeam` in `standingBoard.ts`): the
 * compass leads round such a guard wherever there is a way round, and through
 * only where there is none (`WorldScene.routeCosts`; the mid-game look, 10 Dec
 * 2026, where it led a mission's team into a level 11 ONIX and under a level 9
 * DODUO it could have gone round). A gentle guard at or below that level - the
 * WEEDLE at HIVE ROW, the MEOWTH at MEOWTH'S HOARD - is priced as its ground
 * is: it teaches the rule with a fight every starter wins, so the road may
 * pass it.
 *
 * Only the needle's way is priced. How far a thing is - the gym's door being
 * near, which piece of money is still ahead - is still counted in steps
 * (`WorldScene.wayField`).
 */

/** What stepping onto tall grass costs the compass's walk, in plain steps. */
export const GRASS_STEP_COST = 3;

/** What stepping onto the shimmering patch, or the ground of a standing guard above a fresh team's level, costs it: never worth it while there is any other way. */
export const SHIMMER_STEP_COST = 40;

/**
 * The price of every tile of a map for the compass's walk: plain ground 1,
 * tall grass `GRASS_STEP_COST`, and each tile of `avoid` (the shimmering
 * patch, and the tile and reach of every standing guard above a fresh team's
 * level) `SHIMMER_STEP_COST`.
 */
export function compassStepCosts(
  tallGrass: readonly (readonly boolean[])[],
  width: number,
  avoid: readonly GridPosition[] = [],
): StepCosts {
  const height = tallGrass.length;
  const costs = new Uint8Array(width * height).fill(1);
  for (let y = 0; y < height; y += 1) {
    const row = tallGrass[y];
    const reach = Math.min(width, row.length);
    for (let x = 0; x < reach; x += 1) {
      if (row[x]) {
        costs[y * width + x] = GRASS_STEP_COST;
      }
    }
  }
  for (const tile of avoid) {
    if (tile.x >= 0 && tile.y >= 0 && tile.x < width && tile.y < height) {
      costs[tile.y * width + tile.x] = SHIMMER_STEP_COST;
    }
  }
  return { width, costs };
}
