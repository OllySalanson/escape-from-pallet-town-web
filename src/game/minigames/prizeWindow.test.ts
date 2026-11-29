import { describe, expect, it } from 'vitest';
import { prizeWindowMarkup } from './gameCornerView';
import { NO_GAME_CORNER } from './tickets';

const situation = { holding: () => 0, rumourToTell: true };
const now = new Date('2026-11-29T12:00:00Z');

describe("THE PRIZE WINDOW's counter card", () => {
  it('says what a prize costs and what you have when you cannot afford it, never a sum (the cynic\'s row 27)', () => {
    const html = prizeWindowMarkup({ record: NO_GAME_CORNER, now, situation });
    expect(html).toContain('<span class="prize-sum is-short">');
    expect(html).toContain('You have 0</span>');
    expect(html).not.toMatch(/ short<\/span>/);
  });

  it('still shows the sum it comes to when you can', () => {
    const html = prizeWindowMarkup({ record: { ...NO_GAME_CORNER, tickets: 100 }, now, situation });
    expect(html).toMatch(/<span class="prize-sum">.*<span>−<\/span>.*<span>=<\/span>/);
  });
});
