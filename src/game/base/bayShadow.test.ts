import { describe, expect, it } from 'vitest';
import { DEFAULT_RAID_PROGRESS } from '../save/SaveManager';
import { TILE_SIZE } from '../worldMap';
import { getBaseMapFor } from './baseMap';
import { BAY_SHADOW_BANK, BAY_SHADOW_LONG, FLOAT_BEHIND, bayShadowAt, bayWay, halfAsWide, onItsRound, onTheBayWay, shadowRuns } from './bayShadow';
import { cloudBankIndex, cloudBankIndexAt } from './harbourCloud';
import { openWater } from './harbourFishing';

const round = Array.from({ length: Math.floor(bayWay(1) / 4) }, (_, at) => at * 4);

describe('the big one in THE COVE, which came down the river with TEAM PLANET on its line', () => {
  it('is out on open water the whole of its way, under nobody and through nothing', () => {
    const yard = getBaseMapFor(DEFAULT_RAID_PROGRESS);
    const open = openWater(yard);
    const faults = new Set<string>();
    for (const laps of [0, 1]) {
      for (let along = BAY_SHADOW_LONG; along <= bayWay(laps); along += 4) {
        for (const { x, y, width } of shadowRuns((back) => onTheBayWay(along - back, laps))) {
          for (const px of [x, x + width - 1]) {
            const tile = { x: Math.floor(px / TILE_SIZE), y: Math.floor(y / TILE_SIZE) };
            if (!open[tile.y]?.[tile.x]) faults.add(`${tile.x},${tile.y}`);
            // Its bank's own water, so it is never seen while that is under the cloud.
            if (cloudBankIndexAt(tile) !== cloudBankIndex(BAY_SHADOW_BANK)) faults.add(`${tile.x},${tile.y} is not THE COVE`);
          }
        }
      }
    }
    expect([...faults]).toEqual([]);
  });

  it('never jumps from one part of its way to the next, and goes out below where it came in', () => {
    for (let at = 1; at < round.length; at += 1) {
      const [from, to] = [onItsRound(round[at - 1]), onItsRound(round[at])];
      expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeLessThan(4.2);
    }
    const [first, last] = [onItsRound(0), onItsRound(bayWay(1))];
    expect(last.x).toBeCloseTo(first.x, 5);
    expect(last.y).toBeGreaterThan(first.y);
  });

  it('is there as the player comes out, goes, and comes back', () => {
    expect(bayShadowAt(0)?.plain).toBe(1);
    expect(bayShadowAt(0)!.along).toBeGreaterThan(FLOAT_BEHIND);
    const minute = Array.from({ length: 180 }, (_, at) => bayShadowAt(at * 500));
    expect(minute.some((seen) => seen === null)).toBe(true);
    const lost = minute.indexOf(null);
    expect(minute.slice(lost).some((seen) => seen !== null)).toBe(true);
    // Up out of the deep and down into it, and never there all at once.
    for (let at = 1; at < minute.length; at += 1) {
      const [was, is] = [minute[at - 1]?.plain ?? 0, minute[at]?.plain ?? 0];
      expect(Math.abs(is - was)).toBeLessThan(0.35);
    }
  });

  it('is one thickness of dark, longer than it is wide', () => {
    const runs = shadowRuns((back) => ({ x: 200 - back, y: 100 }));
    const drawn = new Set<string>();
    for (const { x, y, width } of runs) {
      for (let px = x; px < x + width; px += 1) {
        expect(drawn.has(`${px},${y}`)).toBe(false);
        drawn.add(`${px},${y}`);
      }
    }
    const [left, right] = [Math.min(...runs.map(({ x }) => x)), Math.max(...runs.map(({ x, width }) => x + width))];
    const rows = new Set(runs.map(({ y }) => y)).size;
    expect(right - left).toBeGreaterThan(BAY_SHADOW_LONG - 6);
    expect(rows).toBeGreaterThan(10);
    expect(rows).toBeLessThan(BAY_SHADOW_LONG / 2);
    // Fat behind the head.
    expect(halfAsWide(0.2, BAY_SHADOW_LONG)).toBeGreaterThan(halfAsWide(-0.55, BAY_SHADOW_LONG));
  });
});
