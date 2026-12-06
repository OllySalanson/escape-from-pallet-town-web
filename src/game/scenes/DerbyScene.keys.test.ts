import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({ default: { Scene: class {} } }));

const { arrowOf } = await import('./DerbyScene');

describe('the keys that choose a line in THE DERBY', () => {
  it('reads the arrows and W A S D', () => {
    expect(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].map(arrowOf)).toEqual(['up', 'down', 'left', 'right']);
    expect(['w', 's', 'a', 'd'].map(arrowOf)).toEqual(['up', 'down', 'left', 'right']);
  });

  // Break-it test, 23 Nov 2026: with Caps Lock on, W A S D chose nothing.
  it('reads W A S D with Caps Lock on', () => {
    expect(['W', 'S', 'A', 'D'].map(arrowOf)).toEqual(['up', 'down', 'left', 'right']);
  });

  it('reads nothing else as an arrow', () => {
    expect(['x', 'Enter', ' ', 'Shift', 'Arrow'].map(arrowOf)).toEqual([null, null, null, null, null]);
  });
});

const { derbySideWidth, derbyStandingsLines } = await import('./DerbyScene');

/** The phone hunt, 6 Dec 2026: "4 TESS-SWIMS" ran into the edge of the standings' window. */
describe("THE DERBY's side column", () => {
  it('keeps as much paper right of the longest line of standings as left of it', () => {
    // Nine in from the column's edge on the left, so eighteen more than the line.
    expect(derbySideWidth(74)).toBe(92);
    expect(derbySideWidth(73.2)).toBe(92);
  });

  it('is never narrower than it was for a field of short names', () => {
    expect(derbySideWidth(40)).toBe(88);
  });

  it('is measured against every runner in every place, so the widest digit is counted too', () => {
    expect(derbyStandingsLines(['YOU', 'TESS-SWIMS'])).toEqual(['1 YOU', '2 YOU', '1 TESS-SWIMS', '2 TESS-SWIMS']);
  });
});
