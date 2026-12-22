import { describe, expect, it } from 'vitest';
import { APPROACH_ALERT_MS, APPROACH_SETTLE_MS } from './cutscenes';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import { LETS_GO_AT_MS } from './planetLaunch';
import { NET_GOES_AT_MS, NET_LANDS_AT_MS, NET_LIFTS_AT_MS, NET_SAYS, PLANET_NET_CELL, netLifted, netLyingOn, netOver, netThrown, struggle } from './planetNet';
import { STANDOFF_SIGHT, isPlanetStandoff, planetStandoffFor, standoffApproach } from './planetStandoff';
import { planetSightingFor } from './planetSightings';
import { trainerSightTiles } from './trainerSight';

describe('TEAM PLANET under their own net (mission 11, 22 Dec 2026)', () => {
  it('is the eleventh mission, and says it is a trap to anybody who asks', () => {
    const errand = ladderErrand(11).id;
    expect(planetStandoffFor(errand)).toMatchObject({ net: true, spokenTo: NET_SAYS, pic: 'planet-pair-net' });
    expect(planetSightingFor(errand)).toBeDefined();
    expect(NET_SAYS).toContain('trap');
  });

  it('goes up over their heads and is down on the two of them before either speaks', () => {
    expect(netThrown(NET_GOES_AT_MS - 1)).toBeUndefined();
    expect(netThrown((NET_GOES_AT_MS + NET_LANDS_AT_MS) / 2)).toBeGreaterThan(40);
    expect(netThrown(NET_LANDS_AT_MS - 1)).toBeLessThan(3);
    expect(netThrown(NET_LANDS_AT_MS)).toBeUndefined();
    expect(NET_LANDS_AT_MS).toBeLessThan(APPROACH_ALERT_MS + APPROACH_SETTLE_MS);
    // This way and that at first, and still trying after.
    expect(new Set(Array.from({ length: 8 }, (_each, at) => struggle(at * 100)))).toEqual(new Set([0, 1]));
    expect(Array.from({ length: 30 }, (_each, at) => struggle(1000 + at * 100)).filter((way) => way === 1).length).toBeLessThan(10);
  });

  it('is off them before they are off the ground, and gone, when there is no bell for it to go over', () => {
    expect(NET_LIFTS_AT_MS).toBeLessThan(LETS_GO_AT_MS);
    expect(netLifted(NET_LIFTS_AT_MS)).toBe(0);
    expect(netLifted(LETS_GO_AT_MS)).toBeUndefined();
  });

  it('is laid over the pair of them, and on the ground, by whole pixels', () => {
    const over = netOver([{ x: 4, y: 5 }, { x: 3, y: 5 }]);
    expect(over).toEqual({ x: 64 - PLANET_NET_CELL / 2, y: 96 - PLANET_NET_CELL });
    expect(Object.values(netLyingOn({ x: 7, y: 7 })).every(Number.isInteger)).toBe(true);
  });

  it('has room for the two of them side by side on every raid out for the bell, watching the way to it, and neither ever takes a step', () => {
    const faults: string[] = [];
    let raids = 0;
    for (const landing of straightLandings(11)) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const raid = missionRaid(11, landing, seed);
        const pair = raid?.plan.trainers.find(isPlanetStandoff);
        raids += raid ? 1 : 0;
        if (!raid) {
          continue;
        }
        const where = `${landing} ${seed}`;
        if (!pair?.alongside) {
          faults.push(`${where}: nobody there`);
          continue;
        }
        const [her, him] = [pair.position, pair.alongside.position];
        if (her.y !== him.y || Math.abs(her.x - him.x) !== 1) faults.push(`${where}: not side by side`);
        const look = trainerSightTiles(pair, ({ x, y }) => raid.map.collision[y]?.[x] !== false);
        if (look.length < STANDOFF_SIGHT) faults.push(`${where}: sees ${look.length} tiles`);
        const { walks } = standoffApproach(pair, look.at(-1) ?? her, () => false, true);
        if (walks.some((walk) => walk.length !== 1)) faults.push(`${where}: walked out from under it`);
      }
    }
    expect(faults).toEqual([]);
    expect(raids).toBeGreaterThan(10);
  }, 60_000);
});
