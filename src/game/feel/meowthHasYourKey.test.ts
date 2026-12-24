import { describe, expect, it } from 'vitest';
import { missionOfBank } from '../base/bankMissions';
import { ARENA_RUNNER, getBaseMap } from '../base/baseMap';
import type { GridPosition } from '../movement/gridMovement';
import { COMES_AT_MS, laughsAtMs, meowthAt, stopsAtMs, thiefsWay } from './meowthHasYourKey';

const { shore: POLICEMAN } = missionOfBank(1)!;
const { collision } = getBaseMap();
const open = ({ x, y }: GridPosition): boolean => collision[y]?.[x] === false;
const way = thiefsWay(POLICEMAN, ARENA_RUNNER, open)!;

describe("MEOWTH with the player's key", () => {
  it('has a clear way behind the POLICEMAN and up the avenue, on the harbour as it is', () => {
    expect(way).not.toBeNull();
    expect(way.comes.at(-1)).toEqual(way.goes[0]);
    const all = [...way.comes, ...way.goes.slice(1)];
    expect(all.slice(1).every((tile, at) => Math.abs(tile.x - all[at].x) + Math.abs(tile.y - all[at].y) === 1)).toBe(true);
    // Behind him and never through him, out from under the cloud on the house's side, and out of sight up the runner.
    expect(all.some(({ x, y }) => x === POLICEMAN.x && y === POLICEMAN.y)).toBe(false);
    expect(way.comes[0].x).toBeGreaterThan(POLICEMAN.x + 4);
    expect(way.goes.at(-1)!.y).toBeLessThan(POLICEMAN.y - 13);
  });

  it('is not there at all where somebody is stood in its way', () => {
    expect(thiefsWay(POLICEMAN, ARENA_RUNNER, (tile) => open(tile) && !(tile.x === 31 && tile.y === POLICEMAN.y - 1))).toBeNull();
  });

  it('comes once he has begun, stops, turns round to them and laughs', () => {
    expect(meowthAt(way, COMES_AT_MS - 1, null)).toBeNull();
    expect(meowthAt(way, COMES_AT_MS, null)).toMatchObject({ ...way.comes[0], facing: 'left', stopped: false });
    const stops = stopsAtMs(way);
    // Before he has finished saying it.
    expect(stops).toBeLessThan(1300);
    expect(meowthAt(way, stops, null)).toMatchObject({ ...way.goes[0], facing: 'left', stopped: true });
    expect(meowthAt(way, stops + 200, null)).toMatchObject({ facing: 'down', lift: 0 });
    const laughing = Array.from({ length: 51 }, (_, step) => meowthAt(way, laughsAtMs(way) + step * 10, null)!);
    expect(Math.max(...laughing.map(({ lift }) => lift))).toBe(4);
    expect(new Set(laughing.map(({ swings }) => Math.sign(swings)))).toEqual(new Set([-1, 0, 1]));
  });

  it('is off up the runner from where it stands, and gone', () => {
    const told = laughsAtMs(way) + 900;
    const off = Array.from({ length: 200 }, (_, step) => meowthAt(way, told + step * 10, step * 10));
    expect(off[0]).toMatchObject({ ...way.goes[0], facing: 'up' });
    const gone = off.findIndex((now) => now === null);
    expect(gone * 10).toBeLessThan(1300);
    expect(off.slice(gone).every((now) => now === null)).toBe(true);
    const last = off[gone - 1]!;
    expect(last.y).toBeLessThan(way.goes.at(-1)!.y + 1);
  });

  it('never jumps from one place to another, read past at any moment', () => {
    for (const told of [0, 100, 300, 700, stopsAtMs(way) + 20, 4000]) {
      let last: { readonly x: number; readonly y: number } | null = null;
      for (let ms = 0; ms < told + 3000; ms += 1000 / 60) {
        const now = meowthAt(way, ms, ms < told ? null : ms - told);
        if (now && last) {
          expect(Math.abs(now.x - last.x) + Math.abs(now.y - last.y), `told at ${told}, ${ms} ms`).toBeLessThan(0.3);
        }
        last = now;
      }
      expect(last).toBeNull();
    }
  });
});
