import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { getWorldMap } from '../worldMap';
import { extractionPointsOn } from './extractionPoints';
import { rideInReach } from './rideReach';

const map = getWorldMap('greystone-vale');
const rides = extractionPointsOn('greystone-vale');
const blocked = ({ x, y }: GridPosition): boolean => map.collision[y]?.[x] !== false;
const EIGHT = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => ({ x, y }))).filter(({ x, y }) => x !== 0 || y !== 0);

/** How many steps it is from one tile to the other, walked, up to four. */
function walked(from: GridPosition, to: GridPosition): number {
  let edge = [from];
  const seen = new Set<string>();
  for (let steps = 0; steps <= 4; steps += 1) {
    if (edge.some(({ x, y }) => x === to.x && y === to.y)) {
      return steps;
    }
    edge = edge
      .flatMap(({ x, y }) => [{ x: x + 1, y }, { x: x - 1, y }, { x, y: y + 1 }, { x, y: y - 1 }])
      .filter((tile) => !blocked(tile) && !seen.has(`${tile.x},${tile.y}`));
    edge.forEach(({ x, y }) => seen.add(`${x},${y}`));
  }
  return Number.POSITIVE_INFINITY;
}

describe('the ride home a player is touching', () => {
  it('is the one on any of the eight tiles round them that is a step or two away, at every gate there is', () => {
    let corners = 0;
    for (const ride of rides) {
      expect(rideInReach(ride.position, rides, blocked)?.label).toBe(ride.label);
      const { x, y } = ride.position;
      const round = EIGHT.map((by) => ({ x: x + by.x, y: y + by.y })).filter((tile) => !blocked(tile));
      for (const tile of round) {
        const near = walked(tile, ride.position) <= 2;
        expect({ at: ride.label, tile, reaches: rideInReach(tile, rides, blocked)?.label }).toEqual({ at: ride.label, tile, reaches: near ? ride.label : undefined });
        corners += near && tile.x !== x && tile.y !== y ? 1 : 0;
      }
    }
    // Most gates have a corner to stand at, which is where the press did nothing.
    expect(corners).toBeGreaterThan(rides.length / 2);
  });

  it('is never through a fence: the ground behind SERVICE GATE is a walk away from it', () => {
    const { position } = rides.find(({ label }) => label === 'SERVICE GATE')!;
    const behind = { x: position.x - 1, y: position.y + 1 };
    expect(blocked(behind)).toBe(false);
    expect(rideInReach(behind, rides, blocked)).toBeUndefined();
  });

  it('is not one behind a shut gate, nor one two tiles off', () => {
    const ride = { position: { x: 5, y: 5 } };
    expect(rideInReach({ x: 4, y: 5 }, [ride], ({ x, y }) => x === 5 && y === 5)).toBeUndefined();
    expect(rideInReach({ x: 3, y: 5 }, [ride], () => false)).toBeUndefined();
  });

  it('is the nearest of two', () => {
    const corner = { position: { x: 4, y: 4 } };
    const beside = { position: { x: 6, y: 5 } };
    expect(rideInReach({ x: 5, y: 5 }, [corner, beside], () => false)).toBe(beside);
  });
});
