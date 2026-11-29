import { describe, expect, it } from 'vitest';
import { compareScreens, eventFlashes, flashes, fromRestart, replayVerdict, showingWords, steadiestStart } from './replayReport.mjs';

const frames = Array.from({ length: 10 }, () => 16);
// The crate that flashed: the search opened on the step onto it and the held
// arrow shut it on the next frame.
const flashed = [
  [0, 'world vale 3,4 left walking'],
  [4, 'world vale 2,4 left searching Crate'],
  [5, 'world vale 2,4 left walking'],
  [9, 'world vale 1,4 left'],
];
// The fix: the search stays up.
const stayed = [
  [0, 'world vale 3,4 left walking'],
  [4, 'world vale 2,4 left searching Crate'],
];

describe('what a replay found', () => {
  it('reads what is showing, not where the player stands', () => {
    expect(showingWords('world vale 2,4 left searching Crate | pack-screen')).toEqual(['world', 'vale', 'searching', 'Crate', 'pack-screen']);
  });

  it('finds what showed for a frame and went again', () => {
    expect(flashes(flashed, frames).map((flash) => [flash.word, flash.from, flash.frames, flash.atMs])).toEqual([
      ['searching', 4, 1, 64],
      ['Crate', 4, 1, 64],
    ]);
    expect(flashes(stayed, frames)).toEqual([]);
    // A word gone because the scene changed is a hand-over, not a flash.
    expect(flashes([[0, 'base yard 1,1 up'], [3, 'base yard 1,1 up leaving'], [4, 'world vale 2,2 down']], frames)).toEqual([]);
  });

  it('says how long the two agreed and where they parted', () => {
    expect(compareScreens(flashed, flashed, 9).firstDifference).toBeNull();
    expect(compareScreens(flashed, stayed, 9).firstDifference).toEqual({
      frame: 5,
      recorded: 'world vale 2,4 left walking',
      replayed: 'world vale 2,4 left searching Crate',
    });
  });

  it('says the problem appears where the replay flashes as the recording did, or matches what was looked for', () => {
    expect(replayVerdict({ recorded: flashed, replayed: flashed, frames }).appears).toBe(true);
    expect(replayVerdict({ recorded: flashed, replayed: stayed, frames }).appears).toBe(false);
    expect(replayVerdict({ recorded: stayed, replayed: stayed, frames, lookFor: /searching Crate/ }).appears).toBe(true);
  });
});

describe('what the game said happened', () => {
  it('finds a search opened and shut inside a frame, which no screen line shows', () => {
    const events = [[4, 64, 'Search opened: Crate'], [4, 64, 'Search shut: Crate'], [6, 96, 'Search opened: Bag'], [9, 144, 'Search shut: Bag']];
    expect(eventFlashes(events, frames).map((flash) => [flash.word, flash.from, flash.frames])).toEqual([['Search: Crate', 4, 0]]);
    expect(replayVerdict({ recorded: stayed, replayed: stayed, frames, recordedEvents: events, replayedEvents: events }).appears).toBe(true);
    expect(replayVerdict({ recorded: stayed, replayed: stayed, frames, recordedEvents: events, replayedEvents: events.slice(2) }).appears).toBe(false);
  });

  it('starts a replay from the first keyframe the game stood still at', () => {
    const recording = {
      frames: [10, 10, 10, 10, 10],
      inputs: [[1, 10, 'kd', 'ArrowUp'], [3, 30, 'ku', 'ArrowUp']],
      screens: [[0, 'base jumping'], [2, 'world vale 1,1 down']],
      events: [[3, 30, 'Search opened: Crate']],
      storage: { a: '1' },
      startScenes: ['base'],
      startSteady: false,
      durationMs: 50,
      restarts: [{ frame: 2, t: 20, scenes: ['world'], steady: true, storage: { a: '2' } }],
    };
    expect(steadiestStart(recording)).toBe(1);
    expect(steadiestStart({ ...recording, startSteady: true })).toBe(0);
    expect(steadiestStart({ ...recording, startSteady: true }, 3)).toBe(1);
    expect(steadiestStart({ ...recording, startSteady: true }, 1)).toBe(0);
    const later = fromRestart(recording, 1);
    expect(later.storage).toEqual({ a: '2' });
    expect(later.frames).toEqual([10, 10, 10]);
    expect(later.inputs).toEqual([[1, 10, 'ku', 'ArrowUp']]);
    expect(later.screens).toEqual([[0, 'world vale 1,1 down']]);
    expect(later.events).toEqual([[1, 10, 'Search opened: Crate']]);
    expect(later.durationMs).toBe(30);
  });
});
