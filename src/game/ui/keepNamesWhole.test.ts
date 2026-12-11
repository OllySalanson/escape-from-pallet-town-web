import { describe, expect, it } from 'vitest';

import { keepNamesWhole } from './keepNamesWhole';

describe('a line with its names kept whole', () => {
  it('keeps every name on one line, and breaks only between things', () => {
    const nb = ' ';
    expect(keepNamesWhole('They took Pidgey, 2 Potions, 2 Poké Balls and your Raid Pack for good.')).toBe(
      `They took Pidgey, 2${nb}Potions, 2${nb}Poké${nb}Balls and your Raid${nb}Pack for good.`,
    );
    expect(keepNamesWhole('Charmander is your partner, and a wipe never takes your partner. THE LOCKER was empty.')).toBe(
      `Charmander is your partner, and a wipe never takes your partner. THE${nb}LOCKER was empty.`,
    );
    expect(keepNamesWhole('The only one you brought. You went down beside it.')).toBe('The only one you brought. You went down beside it.');
  });
});
