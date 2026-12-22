import { describe, expect, it } from 'vitest';
import { partTag } from './partTag';

describe('a part tag', () => {
  it('is green when there is enough, and a chip of what is spare against what it takes when not', () => {
    expect(partTag('<i></i>', 3, 3)).toBe('<span class="part-tag"><i></i><small>×3</small></span>');
    // Part full: grey, with the green come in as far as the parts have (`partFill`).
    expect(partTag('<i></i>', 3, 2)).toBe('<span class="part-tag is-short" style="--have:67%"><i></i><small>2 of 3</small></span>');
    expect(partTag('<i></i>', 3, 0)).toBe('<span class="part-tag is-short"><i></i><small>0 of 3</small></span>');
  });

  // The card on the right drew a short part as a cross, its icon and "×3" -
  // two multiply signs - under cards that said "0 of 3" (the first session's
  // look, 9 Dec 2026).
  it('never draws a cross beside a count', () => {
    expect(partTag('<i></i>', 3, 0)).not.toContain('cost-mark');
    expect(partTag('<i></i>', 3, 0)).not.toContain('×');
  });
});
