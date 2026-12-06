import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Scenes: { Events: { SHUTDOWN: 'shutdown', DESTROY: 'destroy' } },
  },
}));

import { scrollClearOfStripBy } from './MenuOverlay';

// A pane whose rows scroll under the line at 100 and whose MORE strip starts at 300.
const LINE = 100;
const STRIP = 300;

describe('scrollClearOfStripBy', () => {
  it('leaves a row standing clear of the strip where it is', () => {
    expect(scrollClearOfStripBy({ top: 150, bottom: 290 }, LINE, STRIP)).toBe(0);
  });

  it('scrolls a row half under the strip up until its foot is clear', () => {
    expect(scrollClearOfStripBy({ top: 250, bottom: 340 }, LINE, STRIP)).toBe(40);
  });

  it('scrolls in whole pixels, never leaving a sliver of foot under the strip', () => {
    expect(scrollClearOfStripBy({ top: 250, bottom: 320.4 }, LINE, STRIP)).toBe(21);
  });

  it('never scrolls a row taller than the room up past its own top', () => {
    // TEACH A MOVE's first card at 1920x1080: taller than the room, scrolled
    // all the way clear its name went under the heading.
    expect(scrollClearOfStripBy({ top: 110, bottom: 380 }, LINE, STRIP)).toBe(10);
  });

  it('does not scroll a tall row whose top already stands on the line', () => {
    expect(scrollClearOfStripBy({ top: 100, bottom: 380 }, LINE, STRIP)).toBe(0);
  });
});
