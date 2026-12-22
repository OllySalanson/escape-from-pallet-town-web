import { describe, expect, it } from 'vitest';
import { FLIGHT_MS, flightPath } from './bagFlight';

describe('a thing on its way between the chest and the bag', () => {
  const from = { x: 300, y: 600 };
  const to = { x: 720, y: 210 };
  const path = flightPath(from, to, 3);

  it('leaves from where it lay and lands where it goes', () => {
    expect(path[0]).toEqual(from);
    expect(path.at(-1)).toEqual(to);
  });

  it('goes over in an arc, a whole game pixel at a time', () => {
    for (const { x, y } of path) {
      expect([x % 3, y % 3].map(Math.abs)).toEqual([0, 0]);
    }
    const middle = path[Math.floor(path.length / 2)];
    expect(middle.y).toBeLessThan((from.y + to.y) / 2 - 20);
  });

  it('is down again before anybody has pressed twice', () => {
    expect(FLIGHT_MS).toBeLessThanOrEqual(250);
  });
});
