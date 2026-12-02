import { describe, expect, it } from 'vitest';
import { compassStepCosts, GRASS_STEP_COST, SHIMMER_STEP_COST } from './compassRoute';
import { routeDistances, routeDistancesFrom, stepDistances } from './mapStructure';
import { aheadAlongWalk } from './raidCompass';
import { aheadOnWalk } from './raidStake';

/** A grid from rows of text: `#` a wall, `"` tall grass, anything else open ground. */
function ground(rows: readonly string[]) {
  const collision = rows.map((row) => [...row].map((cell) => cell === '#'));
  const tallGrass = rows.map((row) => [...row].map((cell) => cell === '"'));
  return { collision, tallGrass, width: rows[0].length };
}

/** Every tile walked from `from` down the field to its goal, following the walker one step at a time. */
function walkDown(field: readonly Int32Array[], from: { x: number; y: number }, costs: ReturnType<typeof compassStepCosts>) {
  const walked = [from];
  let here = from;
  for (let step = 0; step < 100; step += 1) {
    const next = aheadAlongWalk(field, here, 1, costs);
    if (next.x === here.x && next.y === here.y) {
      break;
    }
    walked.push(next);
    here = next;
  }
  return walked;
}

describe("the compass's walk keeps to the road", () => {
  // A meadow of tall grass straight between the landing (left) and the job
  // (right), with a road round the top: four more steps the road's way.
  const meadow = ground([
    '..........',
    '.########.',
    '.""""""""..',
    '..........',
  ].map((row) => row.slice(0, 10)));
  const job = { x: 9, y: 2 };
  const landing = { x: 0, y: 2 };

  it('is exactly the step count where nothing is priced', () => {
    const plain = ground(['.....', '.##..', '.....']);
    const costs = compassStepCosts(plain.tallGrass, plain.width);
    expect(routeDistances(plain.collision, { x: 4, y: 2 }, costs)).toEqual(stepDistances(plain.collision, { x: 4, y: 2 }));
  });

  it('prices a step onto tall grass at GRASS_STEP_COST', () => {
    const costs = compassStepCosts(meadow.tallGrass, meadow.width);
    const field = routeDistances(meadow.collision, job, costs);
    // Shortest walk across the meadow is nine steps, eight of them onto grass.
    expect(stepDistances(meadow.collision, job)[landing.y][landing.x]).toBe(9);
    expect(field[landing.y][landing.x]).toBeLessThan(8 * GRASS_STEP_COST + 1);
  });

  it('goes round by the road rather than wading the meadow', () => {
    const costs = compassStepCosts(meadow.tallGrass, meadow.width);
    const field = routeDistances(meadow.collision, job, costs);
    const walked = walkDown(field, landing, costs);
    expect(walked.at(-1)).toEqual(job);
    // Not one step of it is onto the grass.
    expect(walked.filter((tile) => meadow.tallGrass[tile.y][tile.x])).toEqual([]);
  });

  it('wades through where the grass is the only way', () => {
    const only = ground(['#####', '."""." ', '#####'].map((row) => row.slice(0, 5)));
    const costs = compassStepCosts(only.tallGrass, only.width);
    const field = routeDistances(only.collision, { x: 4, y: 1 }, costs);
    expect(walkDown(field, { x: 0, y: 1 }, costs).at(-1)).toEqual({ x: 4, y: 1 });
  });

  it('never leads onto the shimmering patch while there is another way through the grass', () => {
    // A field of grass three deep: the straight line runs over the patch at (3, 1).
    const field3 = ground(['."""""".', '."""""".', '."""""".'].map((row) => row.slice(0, 8)));
    const patch = { x: 3, y: 1 };
    const costs = compassStepCosts(field3.tallGrass, field3.width, [patch]);
    expect(costs.costs[patch.y * field3.width + patch.x]).toBe(SHIMMER_STEP_COST);
    const goal = { x: 7, y: 1 };
    const walked = walkDown(routeDistances(field3.collision, goal, costs), { x: 0, y: 1 }, costs);
    expect(walked.at(-1)).toEqual(goal);
    expect(walked).not.toContainEqual(patch);
  });

  it("aims the way mark's run along the road too", () => {
    const costs = compassStepCosts(meadow.tallGrass, meadow.width);
    const field = routeDistances(meadow.collision, job, costs);
    // From the landing the road starts north or south; straight east is the grass.
    expect(aheadOnWalk(field, landing, job, undefined, undefined, costs).x).toBe(landing.x);
  });
});

describe('a walk grown from several tiles at once (routeDistancesFrom)', () => {
  const plain = ground(['.........', '.#######.', '.........']);
  const costs = compassStepCosts(plain.tallGrass, plain.width);

  it('is routeDistances from one seed at no cost', () => {
    expect(routeDistancesFrom(plain.collision, [{ tile: { x: 8, y: 2 }, cost: 0 }], costs)).toEqual(
      routeDistances(plain.collision, { x: 8, y: 2 }, costs),
    );
  });

  it("gives each tile the cheapest of every seed's cost and the walk to it, however far apart the seeds start", () => {
    const left = { x: 0, y: 0 };
    const right = { x: 8, y: 0 };
    const field = routeDistancesFrom(plain.collision, [{ tile: right, cost: 40 }, { tile: left, cost: 3 }], costs);
    const fromLeft = routeDistances(plain.collision, left, costs);
    const fromRight = routeDistances(plain.collision, right, costs);
    for (let y = 0; y < 3; y += 1) {
      for (let x = 0; x < 9; x += 1) {
        const expected = fromLeft[y][x] < 0 ? -1 : Math.min(3 + fromLeft[y][x], 40 + fromRight[y][x]);
        expect(field[y][x], `${x},${y}`).toBe(expected);
      }
    }
  });

  it('never starts from a seed on a wall', () => {
    const field = routeDistancesFrom(plain.collision, [{ tile: { x: 3, y: 1 }, cost: 0 }], costs);
    expect([...field.flatMap((row) => [...row])].every((value) => value === -1)).toBe(true);
  });
});
