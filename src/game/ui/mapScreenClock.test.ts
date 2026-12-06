import { describe, expect, it, vi } from 'vitest';

vi.mock('phaser', () => ({
  default: {
    Scene: class {},
    Input: { Keyboard: { KeyCodes: {}, JustDown: () => false } },
    Scenes: { Events: { SHUTDOWN: 'shutdown' } },
    Scale: { Events: { RESIZE: 'resize' } },
  },
}));

const { chartClockMarkup, chartKeysLine } = await import('./MapScreen');
const { CLOCK_RUNNING, CLOCK_STOPPED } = await import('./pixelUi');

/**
 * The non-gamer playtest of 3 Dec 2026, finding 9: the pack said CLOCK
 * STOPPED, so the player learned that a screen over a raid stops the clock,
 * and then lost time on THE MAP, which said nothing while the clock ran on.
 */
describe("THE MAP's clock over a raid", () => {
  it('says in words that it is still running, beside the time', () => {
    const bar = chartClockMarkup(4 * 60_000 + 56_000);
    expect(bar).toContain(`>${CLOCK_RUNNING}<`);
    expect(bar).toContain('data-chart-clock>4:56<');
    expect(bar.indexOf(CLOCK_RUNNING)).toBeLessThan(bar.indexOf('data-chart-clock'));
  });

  it('is said the way the pack says its clock is stopped', () => {
    expect(CLOCK_RUNNING.split(' ')[0]).toBe(CLOCK_STOPPED.split(' ')[0]);
  });
});

/** Newcomer bug hunt, 6 Dec 2026: THE MAP named only its Z, and never how to leave it. */
describe("THE MAP's keys line", () => {
  it('names the arrows only where they pan, Z by what it shows next, and always the way out', () => {
    expect(chartKeysLine('close', true)).toBe('ARROWS move · Z whole · ESC back');
    expect(chartKeysLine('whole', true)).toBe('Z closer · ESC back');
    expect(chartKeysLine('whole', false)).toBe('ESC back');
  });
});
