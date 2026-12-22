import { linkKey, type GridLinks, type GridPosition } from '../movement/gridMovement';
import type { WorldMapDefinition } from '../worldMap';
import { guardedTiles, outlevelsAFreshTeam } from './guards';
import { routeDistances, stepCostAt, type StepCosts } from './mapStructure';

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
 * its reach (`guards.ts`, `outlevelsAFreshTeam`): the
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

/**
 * What stepping onto tall grass costs the compass's walk, in plain steps.
 *
 * At 3 it changed its mind on a player who drifted: led round PINE HOLLOW from
 * the landing, but from the trees south of it straight through, 50 squares of
 * tall grass on the way to mission 6's OLD AMBER, and two new phone players went
 * that way, each into three fights running (22 Dec 2026). From there 27 raids in 48
 * led through 20 squares of grass or more. At 4 it is the 6 whose amber lies in
 * that grass, and the ladder's other early missions walk as they did.
 */
export const GRASS_STEP_COST = 4;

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

/**
 * What each tile of `map` costs the compass's walk as a raid starts, as
 * `WorldScene.routeCosts` prices it: tall grass dearer, and the shimmering
 * patch and the tile and reach of every guard above a fresh team's level
 * (`outlevelsAFreshTeam`) never worth it while there is another way. A gentle
 * guard is left on the road.
 */
export function compassCosts(map: WorldMapDefinition, shimmer?: GridPosition): StepCosts {
  const guarded = guardedTiles(
    map.entities.filter((entity) => outlevelsAFreshTeam(entity.wildLevel)),
    (tile) => map.collision[tile.y]?.[tile.x] !== false,
  );
  return compassStepCosts(map.tallGrass, map.width, [...(shimmer ? [shimmer] : []), ...guarded]);
}

/**
 * The compass's walk from `from` to `to` over `collision`: downhill on the
 * field grown from `to` (`routeDistances`), keeping to the way it last went
 * while that is still downhill, else north, east, south, west, as
 * `aheadAlongWalk` steps it, and through the map's doorways. Where two ways
 * tie it keeps straight on, as the walk ahead the scene reports does
 * (`aheadOnWalk`, which the playtester walks); the needle, chosen afresh from
 * each tile, can take the other, so a guard over one of two equal lanes is
 * met here where a needle-follower might pass it by. Undefined if `to` cannot
 * be walked to.
 */
export function compassWalkOver(
  collision: readonly (readonly boolean[])[],
  width: number,
  from: GridPosition,
  to: GridPosition,
  costs: StepCosts,
  links?: GridLinks,
): GridPosition[] | undefined {
  const field = routeDistances(collision, to, costs, links);
  const value = (tile: GridPosition): number => field[tile.y]?.[tile.x] ?? -1;
  if (value(from) < 0) {
    return undefined;
  }
  const downhill = (here: GridPosition, next: GridPosition): boolean =>
    value(next) >= 0 && value(next) === value(here) - stepCostAt(costs, next.x, next.y);
  const ways: readonly GridPosition[] = [
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: -1, y: 0 },
  ];
  const tiles: GridPosition[] = [];
  let here = from;
  let heading: GridPosition | null = null;
  while (value(here) > 0) {
    let next: GridPosition | undefined;
    const tries: readonly GridPosition[] = heading ? [heading, ...ways] : ways;
    for (const way of tries) {
      const tile = { x: here.x + way.x, y: here.y + way.y };
      if (tile.x >= 0 && tile.x < width && downhill(here, tile)) {
        next = tile;
        heading = way;
        break;
      }
    }
    for (let direction = 0; next === undefined && links !== undefined && direction < 4; direction += 1) {
      const linked = links.get(linkKey(here.y * width + here.x, direction));
      const tile = linked === undefined ? undefined : { x: linked % width, y: Math.floor(linked / width) };
      if (tile && downhill(here, tile)) {
        next = tile;
        heading = null;
      }
    }
    if (next === undefined) {
      return undefined;
    }
    tiles.push(next);
    here = next;
  }
  return tiles;
}
