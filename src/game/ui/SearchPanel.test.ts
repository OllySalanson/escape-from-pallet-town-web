import { describe, expect, it } from 'vitest';
import { SEARCH_ARRIVAL_MS, isUnderABox, searchArrivalOffset, searchRowWords } from './SearchPanel';
import { touchWording } from '../input/touchWords';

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

describe('the search panel under a box', () => {
  // VILLAGE PUMP on a 390x844 iPhone, and BLUE's line said over it.
  const seat = { x: 236, y: 384, width: 150, height: 72 };
  const box = { x: 43, y: 372, width: 301, height: 70 };

  it('stands aside for a box over any of it, rather than showing its edge past the box', () => {
    expect(isUnderABox(seat, box)).toBe(true);
  });

  it('stands aside for a question, which is two boxes, when either is over it', () => {
    expect(isUnderABox(seat, [{ x: 0, y: 0, width: 100, height: 40 }, box])).toBe(true);
  });

  it('stays for a box seated clear of it, and when there is none', () => {
    expect(isUnderABox(seat, { x: 43, y: 8, width: 301, height: 70 })).toBe(false);
    expect(isUnderABox(seat, null)).toBe(false);
  });
});

describe('a row of the search', () => {
  it('names its number key as a keycap on a keyboard', () => {
    expect(searchRowWords({ key: '1', text: 'POTION x2' }, false)).toBe('[1] POTION x2');
  });

  it('is the thing alone on a phone, which a finger taps, never a button of the pad', () => {
    const row = searchRowWords({ key: '1', text: 'POTION x2' }, true);
    expect(row).toBe('POTION x2');
    expect(touchWording(row)).toBe('POTION x2');
  });

  it('says a taken row the same way either way', () => {
    expect(searchRowWords({ key: null, text: 'POTION - TAKEN' }, false)).toBe('POTION - TAKEN');
    expect(searchRowWords({ key: null, text: 'POTION - TAKEN' }, true)).toBe('POTION - TAKEN');
  });
});
