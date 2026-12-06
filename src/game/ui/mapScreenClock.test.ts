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
const { helpLineKeys, touchHelpLine } = await import('../input/touchWords');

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

/**
 * The phone hunt, 6 Dec 2026: the line had no `data-keys`, so the pad reworded
 * it a word at a time and a phone read "closer · BACK back", with no key on
 * the tray to zoom by. Said whole, as every screen's keys line is.
 */
describe("THE MAP's keys line on a phone", () => {
  it("is the tray's CLOSER and WHOLE, the D-PAD where it pans, and BACK once", () => {
    expect(touchHelpLine(chartKeysLine('whole', true))).toBe('[CLOSER] · BACK');
    expect(touchHelpLine(chartKeysLine('close', true))).toBe('D-PAD move · [WHOLE] · BACK');
    expect(touchHelpLine(chartKeysLine('whole', false))).toBe('BACK');
  });

  it('puts the zoom on the tray, as the key the line names', () => {
    expect(helpLineKeys(chartKeysLine('whole', true))).toEqual([{ code: 'KeyZ', label: 'CLOSER' }]);
    expect(helpLineKeys(chartKeysLine('close', true))).toEqual([{ code: 'KeyZ', label: 'WHOLE' }]);
  });
});
