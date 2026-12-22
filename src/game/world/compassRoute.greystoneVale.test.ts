import { describe, expect, it } from 'vitest';
import { getWorldMap } from '../worldMap';
import { frontDoorFor } from '../run/runGeneration';
import { compassStepCosts } from './compassRoute';
import { extractionPointsOn } from './extractionPoints';
import { routeDistances, stepCostAt, type StepCosts } from './mapStructure';
import { compassWalk } from './missionWalk';
import { playerLinks } from './sailing';
import { cloudOver } from './valeCloud';

/**
 * The fresh-player playtest of 2 Dec 2026 followed the compass from Mill
 * Square and met twelve wild fights on one walk to a gate. Walked from the
 * vale's front door to every way out the walk reaches on foot, the compass's
 * walk keeps off the tall grass the shortest walk wades, for a few steps more.
 */
describe('the compass on Greystone Vale walks the road out of Mill Square', () => {
  const map = getWorldMap('greystone-vale');
  const door = frontDoorFor('greystone-vale')!;
  const width = map.collision[0].length;
  const links = playerLinks(map);
  const priced = compassStepCosts(map.tallGrass, width);
  const unpriced = compassStepCosts(map.tallGrass.map((row) => row.map(() => false)), width);

  /** The walk down a field from the front door, a neighbour at a time, until it arrives or a door is the next step. */
  const walk = (goal: { x: number; y: number }, costs: StepCosts) => {
    const field = routeDistances(map.collision, goal, costs, links);
    let here = door.position;
    let steps = 0;
    let grass = 0;
    for (let guard = 0; guard < 5_000 && field[here.y][here.x] > 0; guard += 1) {
      const value = field[here.y][here.x];
      const next = [
        { x: here.x, y: here.y - 1 },
        { x: here.x + 1, y: here.y },
        { x: here.x, y: here.y + 1 },
        { x: here.x - 1, y: here.y },
      ].find((tile) => field[tile.y]?.[tile.x] === value - stepCostAt(costs, tile.x, tile.y));
      if (!next) {
        break;
      }
      here = next;
      steps += 1;
      grass += map.tallGrass[here.y][here.x] ? 1 : 0;
    }
    return { steps, grass, arrived: here.x === goal.x && here.y === goal.y };
  };

  const ways = extractionPointsOn('greystone-vale')
    .map((exit) => ({ exit, shortest: walk(exit.position, unpriced), compass: walk(exit.position, priced) }))
    .filter(({ shortest, compass }) => shortest.arrived && compass.arrived);

  it('reaches several ways out on foot', () => {
    expect(ways.length).toBeGreaterThanOrEqual(5);
  });

  it('wades a tenth of the grass the shortest walk does, or less', () => {
    const shortestGrass = ways.reduce((sum, way) => sum + way.shortest.grass, 0);
    const compassGrass = ways.reduce((sum, way) => sum + way.compass.grass, 0);
    expect(shortestGrass).toBeGreaterThan(0);
    expect(compassGrass * 10).toBeLessThanOrEqual(shortestGrass);
  });

  it('is never a fifth longer than the shortest walk', () => {
    for (const { exit, shortest, compass } of ways) {
      expect(compass.steps, exit.label).toBeLessThanOrEqual(Math.ceil(shortest.steps * 1.2));
    }
  });
});

describe("the compass on the way to PINE HOLLOW's amber", () => {
  // Two new phone players drifted into the trees south of the wood, and from
  // there it led through 50 squares of tall grass (22 Dec 2026).
  it('leads round the wood from where a player drifts to, as it does from the landing', () => {
    const map = getWorldMap('greystone-vale', [...cloudOver(5)]);
    for (const from of [frontDoorFor('greystone-vale')!.position, { x: 200, y: 157 }]) {
      const walk = compassWalk(map, map.collision, from, { x: 220, y: 100 })!;
      expect(walk.at(-1)).toEqual({ x: 220, y: 100 });
      expect(walk.filter((tile) => map.tallGrass[tile.y][tile.x]).length, `from ${from.x},${from.y}`).toBeLessThan(10);
    }
  });
});
