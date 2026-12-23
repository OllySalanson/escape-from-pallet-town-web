import { describe, expect, it } from 'vitest';
import type { GridPosition } from '../movement/gridMovement';
import { STEP_DURATION_MS } from '../movement/stepClock';
import { ladderErrand, missionRaid, straightLandings } from './missionWalk';
import {
  BOLTS_AT_MS,
  HAT_DROPS_AT_MS,
  HAT_STEP_MS,
  HatRun,
  LAPS,
  PEEPS_AT_MS,
  PLANET_HAT_ERRAND,
  getsUp,
  hatLifted,
  hatSeat,
  ringRound,
  rugTiles,
  starsRound,
  type InTheWay,
} from './planetHat';
import { planetSightingFor } from './planetSightings';
import { planetStandoffFor } from './planetStandoff';

const HAT = { position: { x: 10, y: 10 }, start: { x: 10, y: 9 } };
const RING = ringRound(HAT.position);
const same = (a: GridPosition, b: GridPosition): boolean => a.x === b.x && a.y === b.y;
const beside = (a: GridPosition, b: GridPosition): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const nobody: InTheWay = { player: { at: { x: 0, y: 0 }, to: null }, partner: undefined };

/** Plays a run in `frame`s with somebody walking the ring from `from`, one way or the other or stood, once they have watched it for `watches`. */
function played({ from, way, heel = false, frame = 16, watches = 0 }: { readonly from: number; readonly way: 1 | -1 | 0; readonly heel?: boolean; readonly frame?: number; readonly watches?: number }) {
  const at = (index: number): GridPosition => RING[((index % RING.length) + RING.length) % RING.length];
  const run = new HatRun(HAT, at(from));
  let ms = 0;
  for (; !run.ended && ms < 20_000; ms += frame) {
    const walked = Math.max(0, Math.floor((ms - watches) / STEP_DURATION_MS));
    run.update(frame, {
      player: { at: at(from + walked * way), to: way === 0 || ms < watches ? null : at(from + (walked + 1) * way) },
      partner: heel ? at(from + (walked - 1) * (way || 1)) : undefined,
    });
  }
  return { run, ms };
}

describe('MEOWTH in the SUN HAT, round the picnic (the last mission, 23 Dec 2026)', () => {
  it('is the last raid of all, with nobody to fight and nobody else about', () => {
    expect(ladderErrand(14).id).toBe(PLANET_HAT_ERRAND);
    expect(planetStandoffFor(PLANET_HAT_ERRAND)).toBeUndefined();
    expect(planetSightingFor(PLANET_HAT_ERRAND)).toBeUndefined();
  });

  it('has a look out from under the hat, and the hat drops over its eyes before it goes anywhere', () => {
    expect(hatLifted(0)).toBe(0);
    expect(hatLifted(PEEPS_AT_MS)).toBeGreaterThan(5);
    expect(hatLifted(HAT_DROPS_AT_MS - 1)).toBeGreaterThan(5);
    expect(hatLifted(BOLTS_AT_MS)).toBe(0);
    const run = new HatRun(HAT, { x: 10, y: 12 });
    run.update(BOLTS_AT_MS - 1, nobody);
    expect([run.running, run.tile]).toEqual([false, HAT.start]);
    run.update(HAT_STEP_MS, nobody);
    expect([run.running, same(run.tile, HAT.start), beside(run.tile, HAT.start)]).toEqual([true, true, 0]);
    run.update(2, nobody);
    expect(beside(run.tile, HAT.start)).toBe(1);
  });

  it('is up before anybody is near enough to lift it, from every side', () => {
    expect(getsUp(HAT, { x: 10, y: 4 })).toBe(false);
    expect(getsUp(HAT, { x: 10, y: 16 })).toBe(false);
    for (const tile of RING) {
      expect(getsUp(HAT, tile)).toBe(true);
    }
  });

  it('sets off away from whoever woke it', () => {
    expect(new HatRun(HAT, { x: 14, y: 10 }).next).toEqual({ x: 9, y: 9 });
    expect(new HatRun(HAT, { x: 6, y: 10 }).next).toEqual({ x: 11, y: 9 });
  });

  it('is never lost, whatever anybody does: chased, met, waited for or left', () => {
    const start = RING.findIndex((tile) => same(tile, HAT.start));
    for (let from = 0; from < RING.length; from += 1) {
      if (from === start) continue;
      for (const way of [1, -1, 0] as const) {
        for (const heel of [true, false]) {
          const { run, ms } = played({ from, way, heel });
          expect(['you', 'partner'], `from ${from}, ${way}, ${heel}`).toContain(run.ended);
          // Twice round at the most, for somebody who never thinks to turn.
          expect(ms, `from ${from}, ${way}`).toBeLessThan(BOLTS_AT_MS + 5_200);
        }
      }
    }
  });

  it('is quicker to turn round and meet than to chase', () => {
    const longest = (way: 1 | -1): number => {
      // The far side of the rug from it, going the way it goes or the other.
      const goes = RING.findIndex((tile) => same(tile, new HatRun(HAT, RING[6]).next)) > 1 ? 1 : -1;
      return played({ from: 6, way: (goes * way) as 1 | -1, watches: BOLTS_AT_MS }).ms;
    };
    expect(longest(-1)).toBeLessThan(longest(1));
    expect(longest(-1)).toBeLessThan(BOLTS_AT_MS + 900);
  });

  // Filmed, 23 Dec 2026: whoever never slowed down was on the hat before it had set off, and had it without a run.
  it('is seen to run by somebody who walks straight up to it and never slows down, and then has them', () => {
    for (const [across, down] of [[1, 0], [-1, 0], [0, -1]] as const) {
      for (const frame of [16, 50, 100]) {
        // From out of its sight to where it was, and stood there.
        const walk = Array.from({ length: 7 }, (_each, index) => ({ x: HAT.start.x + across * (6 - index), y: HAT.start.y + down * (6 - index) }));
        const woke = walk.findIndex((tile) => getsUp(HAT, tile));
        expect(woke).toBeGreaterThan(0);
        const run = new HatRun(HAT, walk[woke]);
        let [ms, ran] = [0, 0];
        for (; !run.ended && ms < 9000; ms += frame) {
          const on = Math.min(walk.length - 1, woke + Math.floor(ms / STEP_DURATION_MS));
          run.update(frame, { player: { at: walk[on], to: walk[on + 1] ?? null }, partner: undefined });
          ran += run.running ? frame : 0;
        }
        const from = `${across},${down} at ${frame}ms`;
        expect(run.ended, from).toBe('you');
        expect(ran, from).toBeGreaterThan(600);
        expect(ms, from).toBeLessThan(2200);
      }
    }
  });

  it('is not caught by being just behind it', () => {
    const run = new HatRun(HAT, { x: 14, y: 10 });
    run.update(BOLTS_AT_MS + HAT_STEP_MS * 0.7, nobody);
    const behind = RING[(RING.findIndex((tile) => same(tile, run.tile)) + 1) % RING.length];
    run.update(1, { player: { at: behind, to: run.tile }, partner: undefined });
    expect(run.ended).toBeUndefined();
  });

  it('has its hat had off it by somebody pressing OK, in no time at all, and not from across the glade', () => {
    const run = new HatRun(HAT, { x: 12, y: 9 });
    // Still having its look at them: it is off.
    expect(run.grabbedFrom({ x: 12, y: 9 })).toBe(false);
    expect(run.running).toBe(true);
    run.update(180, nobody);
    expect(run.grabbedFrom({ x: 12, y: 3 })).toBe(false);
    expect(run.ended).toBeUndefined();
    expect(run.grabbedFrom({ x: 11, y: 9 })).toBe(true);
    expect(run.ended).toBe('you');
    // And once is all.
    expect(run.grabbedFrom({ x: 11, y: 9 })).toBe(false);
  });

  it('is giddy when nobody goes near it, and comes to a stop where the hat was', () => {
    const run = new HatRun(HAT, { x: 14, y: 10 });
    let ms = 0;
    for (; !run.ended; ms += 16) run.update(16, nobody);
    expect(run.ended).toBe('giddy');
    expect(run.tile).toEqual(HAT.start);
    expect(ms).toBeLessThan(BOLTS_AT_MS + (LAPS * RING.length + 1) * HAT_STEP_MS);
  });

  it('runs into the same person on a slow machine', () => {
    for (const way of [1, -1, 0] as const) {
      const [smooth, slow] = [16, 100].map((frame) => played({ from: 6, way, frame }));
      expect(slow.run.ended).toBe(smooth.run.ended);
      // One tile further behind it is caught up with half a second later.
      expect(Math.abs(slow.ms - smooth.ms)).toBeLessThan(700);
    }
  });

  it('has three stars going round, some of them behind its head', () => {
    const stars = starsRound(200);
    expect(stars).toHaveLength(3);
    expect(new Set(stars.map(({ behind }) => behind)).size).toBe(2);
  });

  it('is beside the picnic on nearly every raid, with a way all round it and the hat on the ring', () => {
    const open = { open: () => true, walked: () => true, inGrass: () => false };
    const seat = hatSeat({ x: 20, y: 20 }, open, ({ y }) => 40 - y)!;
    // On the far side from whoever is coming.
    expect(seat.start.y).toBe(seat.position.y - 1);
    expect(hatSeat({ x: 20, y: 20 }, { ...open, inGrass: () => true }, () => 0)).toBeUndefined();

    const faults: string[] = [];
    let raids = 0;
    let picnics = 0;
    for (const landing of straightLandings(14)) {
      for (let seed = 1; seed <= 12; seed += 1) {
        const raid = missionRaid(14, landing, seed);
        raids += raid ? 1 : 0;
        const hat = raid?.plan.planetHat;
        if (!raid || !hat) continue;
        picnics += 1;
        const { map, thing, plan } = raid;
        const where = `${landing} ${seed}`;
        const [rug, ring] = [rugTiles(hat.position), ringRound(hat.position)];
        if (![...rug, ...ring].every(({ x, y }) => map.collision[y]?.[x] === false)) faults.push(`${where}: in a wall`);
        if (!same(thing, hat.start) || !ring.some((tile) => same(tile, hat.start))) faults.push(`${where}: the hat is not on the ring`);
        if (plan.trainers.some(({ position }) => [...rug, ...ring].some((tile) => same(tile, position)))) faults.push(`${where}: on somebody`);
        if (plan.loot[hat.mapId].some((piece) => rug.some((tile) => same(tile, piece.position)))) faults.push(`${where}: a find under the rug`);
      }
    }
    expect(faults).toEqual([]);
    expect(picnics / raids).toBeGreaterThan(0.9);
  }, 60_000);
});
