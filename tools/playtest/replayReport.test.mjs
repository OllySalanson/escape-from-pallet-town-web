import { describe, expect, it } from 'vitest';
import { compareScreens, flashes, replayVerdict, showingWords } from './replayReport.mjs';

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
