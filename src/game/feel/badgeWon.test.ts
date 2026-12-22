import { describe, expect, it } from 'vitest';
import { badgeUpMs, badgeWords } from './badgeWon';

describe('a badge held up', () => {
  it('is named first, and then each road it opened, one at a time', () => {
    const roads = ['COAST JETTY', 'REED TRAIL'];
    const said = Array.from({ length: badgeUpMs(roads) / 10 }, (_one, index) => badgeWords(index * 10, 'CASCADE BADGE', roads));
    expect([...new Set(said)]).toEqual(['CASCADE BADGE!', 'COAST JETTY OPEN!', 'REED TRAIL OPEN!']);
  });

  it('is put away sooner where it opened no road', () => {
    expect(badgeWords(badgeUpMs([]) - 1, 'MILL BADGE', [])).toBe('MILL BADGE!');
    expect(badgeUpMs([])).toBeLessThan(badgeUpMs(['ONE']));
  });
});
