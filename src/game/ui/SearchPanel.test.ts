import { describe, expect, it } from 'vitest';
import { SEARCH_ARRIVAL_MS, searchArrivalOffset } from './SearchPanel';

describe('the search panel arriving', () => {
  it('slides in from off the right edge in steps, and is home once the arrival is over', () => {
    const width = 120;
    const offsets = [0, 30, 60, 90, SEARCH_ARRIVAL_MS, SEARCH_ARRIVAL_MS + 500].map((ms) => searchArrivalOffset(ms, width, false));
    // Wholly off the screen (its width and the edge margin), then a quarter nearer each step.
    expect(offsets).toEqual([124, 93, 62, 31, 0, 0]);
  });

  it('does not move under reduced motion', () => {
    expect(searchArrivalOffset(0, 120, true)).toBe(0);
  });
});
