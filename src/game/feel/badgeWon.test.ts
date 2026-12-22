import { describe, expect, it } from 'vitest';
import { badgeUpMs, badgeWords } from './badgeWon';

describe('a badge held up', () => {
  it('is named first, and then the roads it opened are', () => {
    const roads = ['COAST JETTY', 'REED TRAIL'];
    expect(badgeWords(0, 'CASCADE BADGE', roads)).toBe('CASCADE BADGE!');
    expect(badgeWords(badgeUpMs(roads) - 1, 'CASCADE BADGE', roads)).toBe('COAST JETTY AND REED TRAIL OPEN!');
    expect(badgeWords(badgeUpMs(['A', 'B', 'C']) - 1, 'SOUL BADGE', ['A', 'B', 'C'])).toBe('A, B AND C OPEN!');
  });

  it('is put away sooner where it opened no road', () => {
    expect(badgeWords(badgeUpMs([]) - 1, 'MILL BADGE', [])).toBe('MILL BADGE!');
    expect(badgeUpMs([])).toBeLessThan(badgeUpMs(['ONE']));
  });
});
