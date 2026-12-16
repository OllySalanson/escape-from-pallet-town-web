import { describe, expect, it } from 'vitest';
import {
  CLOSE_CALL_CLOCK_MS,
  closeCallLine,
  MARKS_KEPT,
  clockLine,
  fellLine,
  marksOn,
  markToName,
  newWalk,
  noteWalked,
  outLine,
  readRaidMemory,
  remembering,
  replayAt,
  REPLAY_MS,
  replayRuns,
  trailDots,
} from './raidMemory';

const walked = (steps: number) => {
  const walk = newWalk();
  for (let step = 0; step < steps; step += 1) {
    noteWalked(walk, { x: step % 300, y: 40 + Math.floor(step / 300) });
  }
  return walk;
};

describe('how close a raid out was', () => {
  const left = (ms: number, reads: string) => ({ ms, reads });

  it('says nothing of a raid with time in hand and nobody behind it', () => {
    expect(closeCallLine(left(CLOSE_CALL_CLOCK_MS + 1, '0:31'), null)).toBeNull();
  });

  it('names the clock once it has gone red, and that before anybody on its tail', () => {
    expect(closeCallLine(left(8000, '0:08'), null)).toBe('OUT WITH 0:08 LEFT');
    expect(closeCallLine(left(CLOSE_CALL_CLOCK_MS, '0:30'), 'Blue')).toBe('OUT WITH 0:30 LEFT');
    // Out after 0:00, in the hunters' grace: there is no clock left to name,
    // so it is named as the chip named it then.
    expect(closeCallLine({ ms: 0, reads: '0:00', pastTheEnd: true }, 'Blue')).toBe('OUT WITH THE HUNTERS ENRAGED');
  });

  it('names whoever was on its tail, and fits a mark', () => {
    expect(closeCallLine(left(200_000, '3:20'), 'LORELEI')).toBe('OUT WITH LORELEI ON YOUR TAIL');
    expect(closeCallLine(left(200_000, '3:20'), 'LORELEI')!.length).toBeLessThanOrEqual(40);
  });
});

describe("the pit's memory of a raid", () => {
  it('leaves a mark where it ended, whatever was last walked, and the walk of the raid just gone', () => {
    const memory = remembering(undefined, 'greystone-vale', walked(10), { kind: 'fell', line: fellLine('Charizard') });
    expect(memory?.marks).toEqual([{ mapId: 'greystone-vale', x: 9, y: 40, kind: 'fell', line: 'CHARIZARD FELL HERE' }]);
    const dots = trailDots(memory, 'greystone-vale');
    expect(dots[0]).toEqual({ x: 0, y: 40 });
    expect(dots[dots.length - 1]).toEqual({ x: 9, y: 40 });
    expect(trailDots(memory, 'somewhere-else')).toEqual([]);
  });

  it('leaves nothing if the raid never set foot outdoors', () => {
    expect(remembering(undefined, 'greystone-vale', newWalk(), { kind: 'out', line: outLine('x') })).toBeUndefined();
    expect(remembering(undefined, 'greystone-vale', undefined, { kind: 'out', line: outLine('x') })).toBeUndefined();
  });

  it('keeps the last dozen, oldest going first, and only the last raid\'s walk', () => {
    let memory = undefined as ReturnType<typeof remembering>;
    for (let raid = 0; raid < MARKS_KEPT + 3; raid += 1) {
      memory = remembering(memory, 'greystone-vale', walked(raid + 1), { kind: 'out', line: outLine(`Exit ${raid}`) });
    }
    expect(memory?.marks).toHaveLength(MARKS_KEPT);
    expect(memory?.marks[0].line).toBe('OUT BY EXIT 3');
    const on = marksOn(memory, 'greystone-vale');
    expect(on[on.length - 1].age).toBe(0);
    expect(on[0].age).toBe(MARKS_KEPT - 1);
    expect(trailDots(memory, 'greystone-vale').length).toBeLessThan(10);
  });

  it('holds a long walk to a size a save can carry, thinned rather than cut off', () => {
    const walk = walked(6000);
    expect(walk.points.length).toBeLessThanOrEqual(530);
    const memory = remembering(undefined, 'greystone-vale', walk, { kind: 'out', line: outLine('x') });
    const dots = trailDots(memory, 'greystone-vale');
    expect(dots[0].y).toBe(40);
    expect(dots[dots.length - 1]).toEqual(walk.last);
  });

  it('says what happened in few enough words for a plate', () => {
    expect(clockLine()).toBe('THE CLOCK RAN OUT HERE');
    expect(outLine('A Very Long Name For A Way Out Of Somewhere Indeed').length).toBeLessThanOrEqual(40);
    expect(fellLine('Bulbasaur')).toBe('BULBASAUR FELL HERE');
  });

  it('reads back only what is one, from any old save', () => {
    expect(readRaidMemory(undefined)).toBeUndefined();
    expect(readRaidMemory('lots')).toBeUndefined();
    const read = readRaidMemory({
      marks: [
        { mapId: 'a', x: 1, y: 2, kind: 'out', line: 'OUT' },
        { mapId: 'a', x: -1, y: 2, kind: 'out', line: 'OUT' },
        { mapId: 'a', x: 1, y: 2, kind: 'exploded', line: 'OUT' },
        null,
      ],
      trail: { mapId: 'a', points: [1, 2, 3] },
    });
    expect(read?.marks).toHaveLength(1);
    expect(read?.trail?.points).toEqual([1, 2]);
    expect(readRaidMemory({ marks: [], trail: { mapId: 'a', points: 'no' } })?.trail).toBeUndefined();
  });
});

/**
 * The pit plays the raid just gone back (the first-hour plan's "the pit
 * replays the raid from above: Sam's route in yellow, and a red one a step
 * behind it all the way"): every walked point keeps when it was walked on the
 * raid's clock, the hunter after the player is walked down the same way, and
 * the replay is both scaled to its own few seconds.
 */
describe("the pit's replay of a raid", () => {
  /** A walk east along a row, a step every 300ms of raid clock, starting at `fromMs`. */
  const timed = (steps: number, fromMs = 0, row = 40) => {
    const walk = newWalk();
    for (let step = 0; step < steps; step += 1) {
      noteWalked(walk, { x: step, y: row }, fromMs + step * 300);
    }
    return walk;
  };

  it('keeps when every point of the walk was walked, through a long walk thinned', () => {
    const memory = remembering(undefined, 'greystone-vale', timed(30), { kind: 'out', line: outLine('x') });
    const times = memory?.trail?.times ?? [];
    expect(times).toHaveLength((memory?.trail?.points.length ?? 0) / 2);
    expect(times[0]).toBe(0);
    expect(times[times.length - 1]).toBe(29 * 300);
    const long = timed(6000);
    expect(long.times).toHaveLength(long.points.length / 2);
    expect([...long.times!].sort((a, b) => a - b)).toEqual(long.times);
  });

  it('remembers the hunter after the player beside the walk, who it was, the gasp and whether it was beaten, and reads them back', () => {
    const memory = remembering(undefined, 'greystone-vale', timed(30), { kind: 'out', line: outLine('x') }, { walk: timed(20, 3_000, 41), by: 'blue', gasped: true, beaten: true });
    expect(memory?.chase?.times[0]).toBe(3_000);
    expect(memory?.chase).toMatchObject({ by: 'blue', gasped: true, beaten: true });
    const read = readRaidMemory(JSON.parse(JSON.stringify(memory)));
    expect(read?.trail?.times).toEqual(memory?.trail?.times);
    expect(read?.chase).toEqual(memory?.chase);
    // Times that are not one a point, or go backwards, are no times to play by.
    expect(readRaidMemory({ marks: [], trail: { mapId: 'a', points: [1, 2, 3, 4], times: [5] } })?.trail?.times).toBeUndefined();
    expect(readRaidMemory({ marks: [], trail: { mapId: 'a', points: [1, 2, 3, 4], times: [9, 5] } })?.trail?.times).toBeUndefined();
  });

  it('plays the raid back in its few seconds, the hunter coming in when it came in', () => {
    const memory = remembering(undefined, 'greystone-vale', timed(30), { kind: 'out', line: outLine('x') }, { walk: timed(10, 6_000, 41) });
    expect(replayAt(memory, 'somewhere-else', 0)).toBeNull();
    const start = replayAt(memory, 'greystone-vale', 0)!;
    expect(start.route).toEqual([{ x: 0, y: 40 }]);
    expect(start.chase).toEqual([]);
    // The hunter came in six seconds into an 8.7-second raid: not by half way, and by four fifths.
    const half = replayAt(memory, 'greystone-vale', REPLAY_MS / 2)!;
    expect(half.route.length).toBeGreaterThan(1);
    expect(half.chase).toEqual([]);
    const late = replayAt(memory, 'greystone-vale', REPLAY_MS * 0.8)!;
    expect(late.chase.length).toBeGreaterThan(0);
    expect(late.route.length).toBeGreaterThan(late.chase.length);
    const end = replayAt(memory, 'greystone-vale', REPLAY_MS)!;
    expect(end.route[end.route.length - 1]).toEqual({ x: 29, y: 40 });
    expect(end.done).toBe(true);
    // Between two points, its walker is part of the way along: it glides.
    const between = replayAt(memory, 'greystone-vale', REPLAY_MS * 0.31)!;
    const head = between.route[between.route.length - 1];
    expect(Number.isInteger(head.x)).toBe(false);
    expect(head.y).toBe(40);
    // A stretch nobody walked in is cut short: a walk done in nine seconds, a
    // half-minute stood at a cache, and the hunter's run in at the end still
    // has a good share of the replay rather than its last blink.
    const waited = remembering(undefined, 'greystone-vale', timed(30), { kind: 'fell', line: fellLine('x') }, { walk: timed(10, 40_000, 41) });
    // Raid time 8.7 seconds walked, 31 stood (played as 1.2) and 2.7 run in: a fifth of the replay is the run.
    const run = replayAt(waited, 'greystone-vale', REPLAY_MS * 0.8)!;
    expect(run.route[run.route.length - 1]).toEqual({ x: 29, y: 40 });
    expect(run.chase.length).toBeGreaterThan(0);
    expect(replayAt(waited, 'greystone-vale', REPLAY_MS / 2)!.chase).toEqual([]);
    // A walk kept before the replay is only drawn.
    const old = remembering(undefined, 'greystone-vale', walked(10), { kind: 'out', line: outLine('x') });
    expect(replayAt({ ...old!, trail: { mapId: 'greystone-vale', points: old!.trail!.points } }, 'greystone-vale', 0)).toBeNull();
  });
});

describe("the replay's runs", () => {
  it('cuts a walk where it jumps, and never glides across a jump', () => {
    expect(replayRuns([{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 40, y: 0 }, { x: 43, y: 0 }])).toEqual([
      [{ x: 0, y: 0 }, { x: 3, y: 0 }],
      [{ x: 40, y: 0 }, { x: 43, y: 0 }],
    ]);
    expect(replayRuns([])).toEqual([]);
    const walk = newWalk();
    noteWalked(walk, { x: 0, y: 0 }, 0);
    noteWalked(walk, { x: 1, y: 0 }, 100);
    noteWalked(walk, { x: 2, y: 0 }, 200);
    noteWalked(walk, { x: 50, y: 0 }, 300);
    const memory = remembering(undefined, 'greystone-vale', walk, { kind: 'out', line: outLine('x') });
    for (let ms = 0; ms <= REPLAY_MS; ms += 100) {
      const frame = replayAt(memory, 'greystone-vale', ms)!;
      expect(frame.route.every((point) => point.x <= 2 || point.x === 50)).toBe(true);
    }
  });
});

describe('which mark the rim names', () => {
  const old = { mark: { age: 1, line: 'CHARMANDER FELL HERE' }, away: 10 };
  const last = { mark: { age: 0, line: 'OUT BY GOAT TRACK' }, away: 90 };
  const older = { mark: { age: 4, line: 'OUT BY DEER GAP' }, away: 5 };

  it('names the raid just played back before a nearer, older one', () => {
    expect(markToName([old, last, older])).toBe(last);
  });

  it('names the nearest when the last raid is not in view', () => {
    expect(markToName([old, older])).toBe(older);
    expect(markToName([])).toBeUndefined();
  });

  it('names the haul before anything', () => {
    const haul = { age: 0, line: 'YOUR HAUL' };
    const lying = { mark: haul, away: 200 };
    expect(markToName([last, lying, old], haul)).toBe(lying);
  });
});
